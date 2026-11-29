// Test-only transport: no network, Auth, model, or application database.
import type {DiscoveryState} from '../services/discovery';
export const initialIntent={category:'movie' as const,moods:[],genres:[],exclude_genres:[],platform_ids:[],platform_required:false,availability_modes:['flatrate'],max_minutes:null,min_year:null,max_year:null,languages:[],popularity:'any' as const,excluded_content_ids:[]};
let state:DiscoveryState={intent:initialIntent,conversation:[],version:1,feed_revision:1};
export const fixture={delay:2500,fail:false,calls:0};
const page=()=>({items:[],revision:state.feed_revision,next_offset:null});
export const authSession={getState:()=>({status:'ready',profile:{id:'CHAT_BROWSER_TEST_ONLY'}}),takeBootstrap:()=>undefined};
export const api={
 get:async(route:string)=>({data:route==='/discovery/bootstrap'?{config:{ready:true,chat_operations_enabled:true,ai_ready:true},state,page:page()}:route==='/discovery/state'?state:page()}),
 post:async(route:string,payload:any)=>{
  if(route.endsWith('/cancel'))return {data:{request_id:payload.request_id,status:'ABANDONED'}};
  fixture.calls++;await new Promise(resolve=>setTimeout(resolve,fixture.delay));
  if(fixture.fail)throw {response:{status:504,data:{detail:{code:'ai_timeout'}}}};
  const search=payload.message.startsWith('Nuova ricerca');
  state={...state,version:state.version+1,feed_revision:state.feed_revision+(search?1:0),conversation:[...state.conversation,{id:payload.request_id+':user',operation_id:payload.request_id,role:'user',content:payload.message},{id:payload.request_id+':assistant',operation_id:payload.request_id,role:'assistant',content:search?'Ricerca simulata applicata.':'Risposta informativa simulata.'}]};
  return {data:{request_id:payload.request_id,operation:search?'update_intent':'inform',feed_updated:search,state}};
 }
};
