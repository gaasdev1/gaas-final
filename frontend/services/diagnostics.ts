// Bounded, content-free diagnostics. Client IDs correlate requests; they do not identify an actor.
const events:Record<string,unknown>[]=[],maxEvents=200;let logged=0;
const numbers=new Set(['duration_ms','render_ms','image_ms','startup_ms','revision','card_index','count','status','query_count','local_queue']);
const types=new Set(['request_finished','request_failed','cards_delivered','card_visible','card_image_loaded','decision_pending','consumption_confirmed','vault_saved','decision_confirmed','decision_rejected','preference_confirmed','intent_changed','selection_ready','choice_confirmed','chat_failed','loading_failed']);
types.add('entry_usable');types.add('decision_sending');types.add('decision_delivery');
export function recordUIEvent(event:string,fields:Record<string,unknown>={}){
 if(!types.has(event))return;
 const safe:Record<string,unknown>={event};
 for(const [key,value] of Object.entries(fields)){
  if(numbers.has(key)&&typeof value==='number'&&Number.isFinite(value))safe[key]=Math.round(value*10)/10;
  if(['request_id','operation_id'].includes(key)&&typeof value==='string'&&/^[a-f0-9-]{36}$/i.test(value))safe[key]=value;
  if(key==='route'&&typeof value==='string'&&/^\/(profile(\/taste)?|auth\/(refresh|login|token)|discovery\/(chat|feed|bootstrap|intent|reset|preferences)|swipes(\/consumption)?|sessions(\/:id\/(choose|finish))?|favorites|interaction|onboarding)$/.test(value))safe[key]=value;
 }
 events.push(safe);if(events.length>maxEvents)events.shift();
 if(logged++<maxEvents)console.info('GAAS_EVENT '+JSON.stringify(safe));
}
export const diagnosticSnapshot=()=>events.map(e=>({...e}));

// On web performance.now() starts at navigation, before Auth/Feed mounts.
// IDs stay in memory only and are never emitted. Wait for both controls and image.
let entryContent:string|undefined,entryReported=false;
const entryImages=new Set<string>();
function reportEntry(){if(!entryReported&&entryContent&&entryImages.has(entryContent)){
 entryReported=true;requestAnimationFrame(()=>recordUIEvent('entry_usable',{startup_ms:performance.now()}));
}}
export function entryControlsReady(content:string){if(entryReported)return;entryContent=content;reportEntry();}
export function entryImageReady(content:string){if(entryReported)return;if(entryImages.size<50)entryImages.add(content);reportEntry();}
