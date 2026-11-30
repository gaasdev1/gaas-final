// Optional, lossy telemetry. No product transport, storage or decision queue dependencies.
export const EVENT_TYPES = ['search_started','search_observed','card_viewed','action_confirmed','message_sent','message_completed','message_failed','match_presented','proposal_chosen','proposal_rejected','viewing_declared','rating_declared','operation_finished','operation_failed','request_uncertain','search_closed','search_progress'] as const;
export type EventType = typeof EVENT_TYPES[number];
export type AnalyticsEvent = {event_id:string;event_type:EventType;schema_version:1;timestamp:string;build_version:string;algorithm_version:string;session_id:string;search_id?:string;user_pseudo:string;platform:string;source:'client_observed'|'response_confirmed';properties:Record<string,string|number|boolean>};
type Transport=(events:AnalyticsEvent[],signal:AbortSignal)=>Promise<void>;
const uuid=()=> 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
const isUUID=(value:unknown):value is string=>typeof value==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const allowed=new Set(['duration_ms','status','count','reason','decision_kind','operation','rating']);
const enums=new Set(['network','server','rejected','unknown','inactive','explicit','like','dislike','not_now','superlike','watched_liked','watched_disliked','seen','chat','decision','choice','request','liked','disliked','pending','failed','ready','no_candidates','insufficient_decisions','insufficient_interests','insufficient_candidate_support','unsupported_leader','unstable_result']);
export class BetaAnalytics {
 private queue:{event:AnalyticsEvent;bytes:number;attempts:number}[]=[];private bytes=0;private flightBytes=0;private flightCount=0;private timer?:ReturnType<typeof setTimeout>;private controller?:AbortController;private busy=false;private failures=0;private pausedUntil=0;private epoch=0;private pseudo?:string;private session=uuid();private search?:string;private algorithm='unknown';private rawScope?:{raw:string;algorithm:string};private seen=new Set<string>();private searchKeys=new Map<string,string>();private dropped=0;private readinessKey?:string;
 constructor(private transport:Transport,private config:{enabled:boolean;build:string;platform:string},private now=()=>Date.now()){}
 setIdentity(pseudo?:string,preserveScope=false){const scope=preserveScope?this.rawScope:undefined;this.rawScope=undefined;this.stop();this.pseudo=isUUID(pseudo)?pseudo:undefined;this.session=uuid();this.search=undefined;this.searchKeys.clear();this.seen.clear();this.readinessKey=undefined;if(scope)this.setSearch(scope.raw,scope.algorithm);}
 stop(){this.pseudo=undefined;this.epoch++;if(this.timer)clearTimeout(this.timer);this.timer=undefined;this.controller?.abort();this.queue=[];this.bytes=0;this.failures=0;this.pausedUntil=0;}
 setSearch(raw?:string,algorithm='unknown'){
  if(typeof raw!=='string'||!raw||raw.length>256)return;if(typeof algorithm!=='string')algorithm='unknown';this.rawScope={raw,algorithm};if(!this.active())return;
  let key=this.searchKeys.get(raw);if(!key){key=uuid();if(this.searchKeys.size>=64)this.searchKeys.delete(this.searchKeys.keys().next().value!);this.searchKeys.set(raw,key);}
  this.algorithm=/^[a-zA-Z0-9._-]{1,64}$/.test(algorithm)?algorithm:'unknown';if(this.search===key)return;
  const prior=this.search;this.search=key;this.emit(prior?'search_started':'search_observed',{},'client_observed',key);
 }
 observeReadiness(ready:boolean,reasons:string[]=[]){if(!Array.isArray(reasons))reasons=[];const allowed=['no_candidates','insufficient_decisions','insufficient_interests','insufficient_candidate_support','unsupported_leader','unstable_result'];const reason=ready?'ready':reasons.find(value=>allowed.includes(value))??'unknown';const key=(this.search??'unscoped')+':'+reason;if(!this.active()||this.readinessKey===key)return;this.readinessKey=key;this.emit('search_progress',{reason});}
 private active(){return this.config.enabled&&!!this.pseudo;}
 emit(type:EventType,properties:Record<string,unknown>={},source:AnalyticsEvent['source']='client_observed',once?:string,rawSearch?:string){
  try{
   if(!this.active()||!EVENT_TYPES.includes(type))return;
   const dedupe=once?type+':'+once:undefined;if(dedupe&&this.seen.has(dedupe))return;
   const safe:AnalyticsEvent['properties']={};
   for(const [key,value] of Object.entries(properties)){if(!allowed.has(key))continue;if(typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=86400000)safe[key]=Math.round(value*10)/10;else if(typeof value==='string'&&enums.has(value))safe[key]=value;}
   // Stable operation IDs make confirmed receipt re-reads idempotent even across launches.
   let event_id=uuid();if(once&&isUUID(once)&&source==='response_confirmed')event_id=((parseInt(once.slice(0,8),16)^(EVENT_TYPES.indexOf(type)+1))>>>0).toString(16).padStart(8,'0')+once.slice(8);
   const event:AnalyticsEvent={event_id,event_type:type,schema_version:1,timestamp:new Date(this.now()).toISOString(),build_version:/^[a-zA-Z0-9._-]{1,64}$/.test(this.config.build)?this.config.build:'unknown',algorithm_version:this.algorithm,session_id:this.session,...((rawSearch?this.searchKeys.get(rawSearch):this.search)?{search_id:rawSearch?this.searchKeys.get(rawSearch):this.search}:{}),user_pseudo:this.pseudo!,platform:this.config.platform,source,properties:safe};
   const bytes=JSON.stringify(event).length*3;if(bytes>4096||this.queue.length+this.flightCount>=64||this.bytes+this.flightBytes+bytes>65536||this.now()<this.pausedUntil){this.dropped++;return;}
   if(dedupe){if(this.seen.size>=256)this.seen.delete(this.seen.values().next().value!);this.seen.add(dedupe);}
   this.queue.push({event,bytes,attempts:0});this.bytes+=bytes;this.schedule();
  }catch{this.dropped++;}
 }
 private schedule(delay=5000){if(!this.timer&&!this.busy&&this.queue.length){this.timer=setTimeout(()=>{this.timer=undefined;void this.flush();},delay);}}
 async flush(){
  if(this.busy||!this.active()||!this.queue.length)return;if(this.timer)clearTimeout(this.timer);this.timer=undefined;
  if(this.now()<this.pausedUntil){this.queue=[];this.bytes=0;return;}
  const epoch=this.epoch,batch=this.queue.splice(0,8);this.flightBytes=batch.reduce((n,x)=>n+x.bytes,0);this.flightCount=batch.length;this.bytes-=this.flightBytes;this.busy=true;const controller=new AbortController();this.controller=controller;let timeout:ReturnType<typeof setTimeout>|undefined;
  try{
   await Promise.race([this.transport(batch.map(x=>x.event),controller.signal),new Promise<never>((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(Error('analytics timeout'));},750);})]);
   if(epoch===this.epoch)this.failures=0;
  }catch{
   if(epoch===this.epoch){this.failures++;for(const entry of batch){entry.attempts++;if(entry.attempts<2&&this.queue.length<64&&this.bytes+entry.bytes<=65536){this.queue.push(entry);this.bytes+=entry.bytes;}else this.dropped++;}
    if(this.failures>=3){this.pausedUntil=this.now()+60000;this.dropped+=this.queue.length;this.queue=[];this.bytes=0;}}
  }finally{if(timeout)clearTimeout(timeout);this.busy=false;this.flightBytes=0;this.flightCount=0;if(this.controller===controller)this.controller=undefined;this.schedule(this.failures?Math.min(30000,5000*2**this.failures):5000);}
 }
 snapshot(){return {queued:this.queue.length,inflightEvents:this.flightCount,bytes:this.bytes+this.flightBytes,inflight:this.busy?1:0,failures:this.failures,pausedUntil:this.pausedUntil,dropped:this.dropped};}
}
export const analyticsId=uuid;
