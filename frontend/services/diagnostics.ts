let betaObserver:((event:string,fields:Record<string,unknown>)=>void)|undefined;
export function setBetaObserver(observer?:typeof betaObserver){betaObserver=observer;}
// Bounded, content-free diagnostics. Client IDs correlate requests; they do not identify an actor.
const events:Record<string,unknown>[]=[],maxEvents=200;let logged=0;
const numbers=new Set(['serialization_ms','server_ms','query_ms','acquire_ms','connect_ms','catalog_ms','ranking_ms','readiness_ms','persist_ms','duration_ms','render_ms','image_ms','startup_ms','revision','card_index','count','status','query_count','local_queue','auth_ms','commit_ms','receipt_ms','account_lock_ms','session_lock_ms']);
const types=new Set(['request_finished','request_failed','cards_delivered','card_visible','card_image_loaded','decision_pending','consumption_confirmed','vault_saved','decision_confirmed','decision_rejected','preference_confirmed','intent_changed','selection_ready','choice_confirmed','chat_failed','loading_failed']);
types.add('decision_storage');types.add('decision_request');types.add('entry_usable');types.add('decision_sending');types.add('decision_delivery');
for(const event of ['gesture_accepted','decision_feedback','queue_wait','receipt_validated','match_scene_started','match_actions_usable','clarification_offered','clarification_message','clarification_intent_confirmed','clarification_session_confirmed','clarification_ready'])types.add(event);

types.add('chat_local_visible');types.add('chat_response');types.add('chat_feed_ready');types.add('decision_accepted');types.add('match_ready_received');types.add('match_presented');
types.add('message_sent');types.add('match_scene_completed');types.add('search_journey');
for(const field of ['total_ms','active_ms','interaction_count'])numbers.add(field);
export function recordUIEvent(event:string,fields:Record<string,unknown>={}){
 if(!types.has(event))return;
 const safe:Record<string,unknown>={event};
 for(const [key,value] of Object.entries(fields)){
  if(numbers.has(key)&&typeof value==='number'&&Number.isFinite(value))safe[key]=Math.round(value*10)/10;
  if(key==='axis'&&typeof value==='string'&&['duration','genres','language','year','interests'].includes(value))safe[key]=value;
  if(key==='presentation_mode'&&typeof value==='string'&&['full','reduced','skipped'].includes(value))safe[key]=value;
  if(['request_id','operation_id'].includes(key)&&typeof value==='string'&&/^[a-f0-9-]{36}$/i.test(value))safe[key]=value;
  if(key==='route'&&typeof value==='string'&&/^\/(profile(\/taste)?|auth\/(refresh|login|token)|discovery\/(chat|feed|bootstrap|intent|reset|preferences)|swipes(\/consumption)?|sessions(\/:id\/(choose|finish))?|favorites|interaction|onboarding)$/.test(value))safe[key]=value;
 }
 try{betaObserver?.(event,safe);}catch{}
 events.push(safe);if(events.length>maxEvents)events.shift();
 if(logged++<maxEvents)console.info('GAAS_EVENT '+JSON.stringify(safe));
}
export const diagnosticSnapshot=()=>events.map(e=>({...e}));

// Scope keys stay in memory; diagnostics emit only counts and elapsed time.
export function createMatchTiming(now:()=>number,emit:typeof recordUIEvent){
 const received=new Map<string,{at:number;presented:boolean;scene?:boolean;sceneAt?:number;completed?:boolean;actions?:boolean;request_id?:string}>();
 return {
  received(key:string,revision:number,count:number,request_id?:string){if(received.has(key))return;if(received.size>=32)received.delete(received.keys().next().value!);received.set(key,{at:now(),presented:false,request_id});emit('match_ready_received',{revision,count,...(request_id?{request_id}:{})});},
  presented(key:string,revision:number,count:number){const first=received.get(key);if(!first||first.presented)return;first.presented=true;emit('match_presented',{revision,count,duration_ms:Math.max(0,now()-first.at),...(first.request_id?{request_id:first.request_id}:{})});},
  scene(key:string){const first=received.get(key);if(!first||first.scene)return;first.scene=true;first.sceneAt=now();emit('match_scene_started',{duration_ms:Math.max(0,first.sceneAt-first.at),...(first.request_id?{request_id:first.request_id}:{})});},
  completed(key:string,mode:'full'|'reduced'|'skipped'='full'){const first=received.get(key);if(!first||first.sceneAt===undefined||first.completed)return;first.completed=true;emit('match_scene_completed',{duration_ms:Math.max(0,now()-first.sceneAt),presentation_mode:mode,...(first.request_id?{request_id:first.request_id}:{})});},
  actions(key:string){const first=received.get(key);if(!first||first.actions)return;first.actions=true;emit('match_actions_usable',{duration_ms:Math.max(0,now()-first.at),...(first.request_id?{request_id:first.request_id}:{})});},
 };
}
export const matchTiming=createMatchTiming(()=>performance.now(),recordUIEvent);

// On web performance.now() starts at navigation, before Auth/Feed mounts.
// IDs stay in memory only and are never emitted. Wait for both controls and image.
let entryContent:string|undefined,entryReported=false;
const entryImages=new Set<string>();
function reportEntry(){if(!entryReported&&entryContent&&entryImages.has(entryContent)){
 entryReported=true;requestAnimationFrame(()=>recordUIEvent('entry_usable',{startup_ms:performance.now()}));
}}
export function entryControlsReady(content:string){if(entryReported)return;entryContent=content;reportEntry();}
export function entryImageReady(content:string){if(entryReported)return;if(entryImages.size<50)entryImages.add(content);reportEntry();}


// One client monotonic clock; keys never emitted. No text or actor is retained.
export function createClarificationTiming(now:()=>number,emit:typeof recordUIEvent){
 const offered=new Map<number,{at:number;axis:string}>(),messages=new Map<string,{at:number;revision?:number;session?:boolean;ready?:boolean}>(),sessions=new Map<number,{at:number;count:number}>();
 const bound=(map:Map<any,any>)=>{if(map.size>=32)map.delete(map.keys().next().value);};
 const session=(revision:number,count:number)=>{for(const [id,message] of messages)if(message.revision===revision&&!message.session){message.session=true;emit('clarification_session_confirmed',{operation_id:id,revision,count,duration_ms:Math.max(0,(sessions.get(revision)?.at??now())-message.at)});}};
 return {
  offered(revision:number,axis:string,count:number){if(offered.get(revision)?.axis===axis)return;bound(offered);offered.set(revision,{at:now(),axis});emit('clarification_offered',{revision,axis,count});},
  message(id:string,revision:number){bound(messages);messages.set(id,{at:now()});const question=offered.get(revision);emit('clarification_message',{operation_id:id,revision,...(question?{axis:question.axis,duration_ms:Math.max(0,now()-question.at)}:{})});},
  intent(id:string,revision:number){const message=messages.get(id);if(!message)return;message.revision=revision;emit('clarification_intent_confirmed',{operation_id:id,revision,duration_ms:Math.max(0,now()-message.at)});if(sessions.has(revision))session(revision,sessions.get(revision)!.count);},
  session(revision:number,count:number){bound(sessions);sessions.set(revision,{at:now(),count});session(revision,count);},
  ready(revision:number,count:number){for(const [id,message] of messages)if(message.revision===revision&&!message.ready){message.ready=true;emit('clarification_ready',{operation_id:id,revision,count,duration_ms:Math.max(0,now()-message.at)});}},
  reset(){offered.clear();messages.clear();sessions.clear();}
 };
}
export const clarificationTiming=createClarificationTiming(()=>performance.now(),recordUIEvent);
