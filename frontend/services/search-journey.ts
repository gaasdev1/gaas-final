// Durations/counters only, scoped to owner+search. Never resets on refresh.
type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
export type Journey={version:1;startedAt:number;activeMs:number;interactions:number;readyReceivedAt?:number;presentedAt?:number;activeAtPresentation?:number};
export class SearchJourney{
 private value:Journey;private last:number;private active=false;private writes:Promise<unknown>=Promise.resolve();
 private constructor(private storage:Storage,private key:string,private now:()=>number,value:Journey){this.value=value;this.last=now();}
 static async open(storage:Storage,owner:string,search:string,now=()=>Date.now()){
  const key='gaas_journey_v1:'+owner+':'+search;let value:Journey|undefined;
  try{const saved=JSON.parse(await storage.getItem(key)||'null');if(saved?.version===1&&Number.isFinite(saved.startedAt)&&Number.isFinite(saved.activeMs)&&saved.activeMs>=0&&Number.isFinite(saved.interactions)&&saved.interactions>=0)value=saved;}catch{}
  const clock=new SearchJourney(storage,key,now,value??{version:1,startedAt:now(),activeMs:0,interactions:0});await clock.persist();return clock;
 }
 private persist(){const snapshot=JSON.stringify(this.value);this.writes=this.writes.catch(()=>{}).then(()=>this.storage.setItem(this.key,snapshot));return this.writes;}
 async tick(active:boolean){const now=this.now();if(this.active)this.value.activeMs+=Math.max(0,now-this.last);this.last=now;this.active=active;await this.persist();}
 async interaction(){this.value.interactions++;await this.persist();}
 async mark(stage:'received'|'presented'){const changed=stage==='received'?this.value.readyReceivedAt===undefined:this.value.presentedAt===undefined;const now=this.now();if(this.active)this.value.activeMs+=Math.max(0,now-this.last);this.last=now;if(stage==='received')this.value.readyReceivedAt??=now;else if(this.value.presentedAt===undefined){this.value.presentedAt=now;this.value.activeAtPresentation=this.value.activeMs;}await this.persist();return changed;}
 snapshot(){return {...this.value,totalMs:Math.max(0,this.now()-this.value.startedAt)};}
}
