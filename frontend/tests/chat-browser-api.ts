// Test-only transport: no network, Auth, model, or application database.
import type {DiscoveryState} from '../services/discovery';
export const initialIntent={category:'movie' as const,moods:[],genres:[],exclude_genres:[],platform_ids:[],platform_required:false,availability_modes:['flatrate'],max_minutes:null,min_year:null,max_year:null,languages:[],popularity:'any' as const,excluded_content_ids:[]};
let state:DiscoveryState={intent:initialIntent,conversation:[],version:1,feed_revision:1};
const scenario=new URLSearchParams(location.search);
const persisted=scenario.has('persist')?sessionStorage.getItem('gaas-chat-fixture-only'):null;
if(scenario.has('long'))state={...state,conversation:Array.from({length:80},(_,index)=>({
 id:'qa-'+index,role:index%2===0?'user':'assistant',content:'Messaggio di collaudo '+(index+1)+'. Un film da vedere stasera, magari con un cambio di ritmo.',
}))};

if(scenario.has('history'))state={...state,conversation:[
 {role:'assistant',content:'Risposta confermata della vecchia ricerca.'},
 {role:'assistant',content:'Nuova ricerca per stasera.',search_start:true},
]};

if(persisted)state=JSON.parse(persisted) as DiscoveryState;
export const fixture={delay:scenario.has('fast')?20:2500,fail:false,calls:0,failure:scenario.get('failure')};
const syntheticItem={id:'CHAT_FIXTURE_ONLY_CARD',title:'Titolo della prova locale'};

const page=()=>({items:scenario.has('suggestions')&&state.feed_revision>1?[syntheticItem]:[],revision:state.feed_revision,next_offset:null});
export const authSession={getState:()=>({status:'ready',profile:{id:'CHAT_BROWSER_TEST_ONLY'}}),takeBootstrap:()=>undefined};
export const api={
 get:async(route:string)=>({data:route==='/discovery/bootstrap'?{config:{ready:true,chat_operations_enabled:true,ai_ready:true},state,page:page()}:route==='/discovery/state'?state:route.includes('/requests/')?{status:fixture.failure==='terminal'?'FAILED':'UNCERTAIN',recoverable:false}:page()}),
 post:async(route:string,payload:any)=>{
  if(route.endsWith('/cancel'))return {data:{request_id:payload.request_id,status:'ABANDONED'}};
  fixture.calls++;console.info('FIXTURE_CHAT_SENT');await new Promise(resolve=>setTimeout(resolve,fixture.delay));
  if(fixture.failure==='terminal')throw {response:{status:422,data:{detail:{code:'invalid_catalog_filters'}}}};
  if(fixture.fail||fixture.failure==='timeout')throw {response:{status:504,data:{detail:{code:'ai_timeout'}}}};
  const search=payload.message.startsWith('Nuova ricerca');
  state={...state,version:state.version+1,feed_revision:state.feed_revision+(search?1:0),conversation:[...state.conversation,{id:payload.request_id+':user',operation_id:payload.request_id,role:'user',content:payload.message},{id:payload.request_id+':assistant',operation_id:payload.request_id,role:'assistant',content:search?'Ricerca simulata applicata.':'Risposta informativa simulata.'}]};
  if(scenario.has('persist'))sessionStorage.setItem('gaas-chat-fixture-only',JSON.stringify(state));
  return {data:{request_id:payload.request_id,operation:search?'update_intent':'inform',feed_updated:search,state}};
 }
};
