// Whole-route visual fixture. All data, Auth and writes are synthetic/in memory.
export * from './pagination-browser-mocks';
export {default} from './pagination-browser-mocks';
import {useEffect,useSyncExternalStore} from 'react';
import {summary} from './motion-fixtures/data';
const visualSummary={...summary,declared_preferences:{...summary.declared_preferences,avoid_genres:['Dramma','Horror'],platform_ids:['QA_PLATFORM']},declared_conflicts:['Dramma'],vocabulary:{...summary.vocabulary,platforms:[{id:'QA_PLATFORM',key:'qa-platform',name:'Piattaforma di prova',verified_offer_count:2}]}};
export const useFocusEffect=(effect:()=>void|(()=>void))=>useEffect(effect,[effect]);
const options={missing:false,long:false,tv:false,fresh:false};let revision=1;
const poster=(i:number)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="${['#14262F','#37282D','#23342B'][i]}"/><stop offset="1" stop-color="#08090B"/></linearGradient><radialGradient id="l"><stop stop-color="#F3D28C"/><stop offset=".8" stop-color="#AC7847"/><stop offset="1" stop-color="#29333A"/></radialGradient></defs><rect width="500" height="750" fill="url(#b)"/><circle cx="320" cy="240" r="145" fill="url(#l)"/><circle cx="300" cy="230" r="133" fill="#101820"/><path d="M0 530L160 370 300 550 400 430 500 540V750H0Z" fill="#15242B"/><path d="M0 610L240 500 500 650V750H0Z" fill="#0B1218"/><text x="36" y="690" fill="#F4F3EF" font-family="sans-serif" font-size="20" letter-spacing="7">GAAS · TEST</text></svg>`);
const index={version:'compatibility-v2',value:74,scale:100,calibrated_probability:false,coverage:.7,sufficiency:'supported',components:[{source:'request',value:.6,weight:.3,points:9,known:true,reason:'Coerenza con la richiesta attuale'},{source:'watched',value:.4,weight:.3,points:6,known:true,reason:'Somiglianza con i contenuti giudicati dopo la visione'}],reasons:['Coerenza con la richiesta attuale','Somiglianza con i contenuti giudicati dopo la visione']};
function cards(){return ['L’ultima luce','Il silenzio tra le stelle','Una strada da ritrovare'].map((title,i)=>({id:'MATCH_QA_'+i,title:options.long&&i===0?'L’ultima luce: una storia molto lunga attraverso tutte le nostre possibilità':title,description:'Descrizione sintetica riservata al collaudo.',content_type:options.tv?'tv':'movie',genres:['Drama','Adventure'],tags:[],moods:[],image_url:options.missing?undefined:poster(i),release_year:2024,runtime_minutes:108,episode_runtime_minutes:45,rating:0,popularity:0,source:'fixture',external_id:'QA_'+i,availability:[],affinity:{version:'compatibility-v2',reasons:index.reasons,compatibility:index}}));}
let chosen:string|undefined;
let confirmed=false;
type TestRecord={request_id:string;content_id:string;session_id:string};
let queue={account:'PAGINATION_QA_ONLY',loading:false,error:'',records:[] as TestRecord[],lastReceipt:undefined as unknown,reconciledCount:0,receiptChecks:{}};
const listeners=new Set<()=>void>();
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);};
const publish=(next:typeof queue)=>{queue=next;listeners.forEach(fn=>fn());};
export const useDecisionQueue=()=>useSyncExternalStore(subscribe,()=>queue,()=>queue);
function session(){
 const available=!options.fresh||confirmed;
 return {id:'MATCH_RESULT_QA_'+revision,category:options.tv?'tv':'movie',feed_revision:revision,status:chosen?'CHOSEN':available?'READY':'ACTIVE',presentable:available,decision_count:available?8:0,target_decisions:null,validated_at:chosen?'2026-12-06T12:02:00Z':confirmed?'2026-12-06T12:01:00Z':'2026-12-06T12:00:00Z',updated_at:chosen?'2026-12-06T12:02:00Z':confirmed?'2026-12-06T12:01:00Z':'2026-12-06T12:00:00Z',readiness:{ready:available,label:available?'Proposte pronte':'Esplora'},result_kind:'adaptive',final_items:available?cards():[],chosen_content_id:chosen??null};
}
export const decisionQueue={enqueue:async(record:TestRecord)=>{
 const expectedRevision=revision;
 publish({...queue,records:[record]});
 setTimeout(()=>{
  if(revision!==expectedRevision)return;
  confirmed=true;
  publish({...queue,records:[],lastReceipt:{interaction_saved:true,request_id:record.request_id,guided_session:session()}});
 },600);
 return true;
}};
export const fixture={configure:(key:keyof typeof options,value:boolean)=>{options[key]=value;revision++;chosen=undefined;confirmed=false;publish({...queue,records:[],lastReceipt:undefined});}};
export const api:any={get:async(route:string)=>{
 if(route==='/profile/taste')return{data:visualSummary};
 if(route==='/discovery/config')return{data:{ready:true,vocabulary:visualSummary.vocabulary}};
 if(route==='/favorites')return{data:cards().map(c=>({...c,watched:true,saved:true,decision_kind:'watched_liked',availability:['rent','buy'].map(mode=>({provider_id:'QA_PROVIDER',name:'Piattaforma di prova',mode,region:'IT',checked_at:'2026-12-06T00:00:00Z',source:'fixture'}))}))};
 if(route==='/discovery/bootstrap')return{data:{config:{ready:true,guided_ready:true,ai_ready:false,vocabulary:{genres:['Drama','Adventure'],platforms:[]}},state:{intent:{category:options.tv?'tv':'movie',personalization:'usual',moods:[],genres:['Drama'],exclude_genres:[],platform_ids:[],platform_required:false,availability_modes:['flatrate'],max_minutes:null,min_year:null,max_year:null,languages:[],popularity:'any',excluded_content_ids:[]},conversation:[],version:revision,feed_revision:revision},page:{items:options.fresh?cards():[],revision,next_offset:null,candidate_count:3,empty_reason:options.fresh?null:'filters_too_restrictive'},guided_session:session()}};
 if(route.startsWith('/sessions/'))return{data:session()};
 throw Error('Unexpected isolated GET '+route);
},post:async(route:string,body:any)=>{
 if(route.endsWith('/choose')){await new Promise(r=>setTimeout(r,900));chosen=body.content_id;return{data:session()};}
 if(route.startsWith('/favorites/'))throw Error('TEST uncertain save; no database used');
 throw Error('Application writes forbidden in fixture: '+route);
}};
