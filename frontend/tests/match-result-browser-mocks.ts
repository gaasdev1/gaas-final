// Whole-route visual fixture. All data, Auth and writes are synthetic/in memory.
export * from './pagination-browser-mocks';
import memoryStorage from './pagination-browser-mocks';
import {useEffect,useSyncExternalStore} from 'react';
import {summary} from './motion-fixtures/data';
export const entryImageReady=()=>{};
const visualSummary={...summary,declared_preferences:{...summary.declared_preferences,avoid_genres:['Dramma','Horror'],platform_ids:['QA_PLATFORM']},declared_conflicts:['Dramma'],vocabulary:{...summary.vocabulary,platforms:[{id:'QA_PLATFORM',key:'qa-platform',name:'Piattaforma di prova',verified_offer_count:2}]}};
export const useFocusEffect=(effect:()=>void|(()=>void))=>useEffect(effect,[effect]);
export const firstUse=new URLSearchParams(location.search).has('firstUse');
export const vaultCinema=new URLSearchParams(location.search).has('vaultCinema');
const vaultWatched=new Set<string>();
export const tonightFixture=new URLSearchParams(location.search).has('tonightEntry');
export default tonightFixture?{
 getAllKeys:async()=>Object.keys(localStorage).filter(key=>key.startsWith('tonight-qa:')).map(key=>key.slice(11)),
 getItem:async(key:string)=>localStorage.getItem('tonight-qa:'+key),
 setItem:async(key:string,value:string)=>{localStorage.setItem('tonight-qa:'+key,value);},
 removeItem:async(key:string)=>{localStorage.removeItem('tonight-qa:'+key);},
}:memoryStorage;
const qaPlatform={id:'QA_APPLE',name:'Apple TV Store',featured_key:'apple',region:'IT',verified_offer_count:2};
let tonightCriteria:any;
const accountListeners=new Set<()=>void>(),routeListeners=new Set<()=>void>();
let profile={id:'PAGINATION_QA_ONLY',onboarding_completed:!firstUse};
let account={status:'ready',revision:tonightFixture||firstUse?1:undefined,profile};
let params:{tonight?:string;entry?:string}={};
let onboardingSaved=false;
export const authSession={revision:1,getState:()=>account,takeBootstrap:()=>undefined,
 subscribe:(listener:()=>void)=>{accountListeners.add(listener);return()=>accountListeners.delete(listener);},
 reloadProfile:async()=>{if(onboardingSaved){profile={...profile,onboarding_completed:true};account={...account,profile};accountListeners.forEach(f=>f());}return profile;},
};
export const router={setParams:(next:typeof params)=>{params={...params,...next};routeListeners.forEach(f=>f());},
 replace:(next:string|{params:typeof params})=>{
  params=typeof next==='string'?{}:next.params;
  location.hash='feed';
  routeListeners.forEach(f=>f());
 },push:()=>{}};
export const useLocalSearchParams=()=>useSyncExternalStore(listener=>{routeListeners.add(listener);return()=>routeListeners.delete(listener);},()=>params);
const changeDirectionFixture=new URLSearchParams(location.search).has('changeDirection');
const matchReadFailure=new URLSearchParams(location.search).get('matchReadFailure');
let matchReads=0;
const options={missing:false,long:false,tv:false,fresh:firstUse||tonightFixture||!!matchReadFailure||changeDirectionFixture};
let revision=1,forYouVersion=0,chatCount=0,firstIntent={genres:[] as string[],max_minutes:null as number|null};
let conversation:{role:string;content:string;operation_id:string}[]=[];

const networkArtwork=typeof location!=='undefined'&&new URLSearchParams(location.search).has('networkArtwork');
const queueError=typeof location!=='undefined'&&new URLSearchParams(location.search).has('queueError');
const gestureTest=typeof location!=='undefined'&&new URLSearchParams(location.search).has('discoverGesture');
const profileCinema=typeof location!=='undefined'&&new URLSearchParams(location.search).has('profileCinema');
const testGenres=['Avventura','Animazione','Commedia','Documentario','Dramma','Famiglia','Musica'];
const poster=(i:number)=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="${['#14262F','#37282D','#23342B'][i]}"/><stop offset="1" stop-color="#08090B"/></linearGradient><radialGradient id="l"><stop stop-color="#F3D28C"/><stop offset=".8" stop-color="#AC7847"/><stop offset="1" stop-color="#29333A"/></radialGradient></defs><rect width="500" height="750" fill="url(#b)"/><circle cx="320" cy="240" r="145" fill="url(#l)"/><circle cx="300" cy="230" r="133" fill="#101820"/><path d="M0 530L160 370 300 550 400 430 500 540V750H0Z" fill="#15242B"/><path d="M0 610L240 500 500 650V750H0Z" fill="#0B1218"/><text x="36" y="690" fill="#F4F3EF" font-family="sans-serif" font-size="20" letter-spacing="7">GAAS · TEST</text></svg>`);
const checked=new Date(Date.now()-86400_000).toISOString();
const index={version:'compatibility-v2',value:74,scale:100,calibrated_probability:false,coverage:.7,sufficiency:'supported',components:[{source:'request',value:.6,weight:.3,points:9,known:true,reason:'Coerenza con la richiesta attuale'},{source:'watched',value:.4,weight:.3,points:6,known:true,reason:'Somiglianza con i contenuti giudicati dopo la visione'}],reasons:['Coerenza con la richiesta attuale','Somiglianza con i contenuti giudicati dopo la visione']};
function cards(){return ['L’ultima luce','Il silenzio tra le stelle','Una strada da ritrovare'].map((title,i)=>({id:'MATCH_QA_'+i,title:changeDirectionFixture&&chatCount>0&&i===0?'Una commedia di collaudo':options.long&&i===0?'L’ultima luce: una storia molto lunga attraverso tutte le nostre possibilità':title,description:tonightFixture?'Dopo anni lontana da casa, una proiezionista torna nel cinema dove è cresciuta. Tra locandine scolorite e vecchi nastri, trova una registrazione che la spinge a ricostruire l’ultima estate prima della chiusura. Una storia di piccoli incontri, scelte rimandate e seconde occasioni.':'Descrizione sintetica riservata al collaudo.',content_type:options.tv?'tv':'movie',genres:['Drama','Adventure'],tags:[],moods:[],image_url:options.missing?undefined:networkArtwork?'/poster-'+i+'.svg':poster(i),release_year:2024,runtime_minutes:108,episode_runtime_minutes:45,rating:0,popularity:0,source:'fixture',external_id:'QA_'+i,availability:(firstUse||tonightFixture)&&i===0?[{provider_id:'QA_APPLE',name:'Apple TV Store',mode:'rent',region:'IT',checked_at:checked,source:'fixture'}]:[],availability_region:firstUse?'IT':undefined,availability_max_age_days:firstUse?14:undefined,affinity:firstUse?undefined:{version:'compatibility-v2',reasons:index.reasons,compatibility:index,support:{supported:true,external_positive_titles:8-i,historical_positive_titles:5,contrary_titles:0}}}));}
let chosen:string|undefined;
let confirmed=false;
type TestRecord={request_id:string;content_id:string;session_id:string};
let queue={account:'PAGINATION_QA_ONLY',loading:false,error:queueError?'Conferma da verificare · prova isolata':'',records:[] as TestRecord[],history:[],lastReceipt:undefined as unknown,reconciledCount:0,receiptChecks:{}};
const listeners=new Set<()=>void>();
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);};
const publish=(next:typeof queue)=>{queue=next;listeners.forEach(fn=>fn());};
export const useDecisionQueue=()=>useSyncExternalStore(subscribe,()=>queue,()=>queue);
function session(){
 const available=!options.fresh||confirmed;
 return {id:'MATCH_RESULT_QA_'+revision,category:options.tv?'tv':'movie',feed_revision:revision,status:chosen?'CHOSEN':available?'READY':'ACTIVE',presentable:available,decision_count:available?8:0,target_decisions:null,validated_at:chosen?'2026-12-06T12:02:00Z':confirmed?'2026-12-06T12:01:00Z':'2026-12-06T12:00:00Z',updated_at:chosen?'2026-12-06T12:02:00Z':confirmed?'2026-12-06T12:01:00Z':'2026-12-06T12:00:00Z',readiness:{ready:available,label:available?'Proposte pronte':'Esplora',...(firstUse&&!available&&chatCount>0?{missing_reasons:['insufficient_candidate_support'],question:'Preferisci un film in italiano?'}:{})},result_kind:'adaptive',final_items:available?cards():[],chosen_content_id:chosen??null};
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
export const fixture={advanceForYou:()=>{forYouVersion++;},configure:(key:keyof typeof options,value:boolean)=>{options[key]=value;revision++;chosen=undefined;confirmed=false;publish({...queue,records:[],lastReceipt:undefined});}};
const discoveryState=()=>({intent:tonightCriteria??{category:options.tv?'tv':'movie',personalization:'usual',moods:[],genres:firstUse?firstIntent.genres:['Drama'],exclude_genres:[],platform_ids:tonightFixture?[qaPlatform.id]:[],platform_required:false,availability_modes:['flatrate'],max_minutes:firstUse?firstIntent.max_minutes:null,min_year:null,max_year:null,languages:[],popularity:'any',excluded_content_ids:[]},conversation,version:revision,feed_revision:revision});
const feedPage=()=>({items:options.fresh?cards().filter(card=>!tonightCriteria?.platform_required||card.availability.some(offer=>tonightCriteria.platform_ids.includes(offer.provider_id)&&tonightCriteria.availability_modes.includes(offer.mode))):[],revision,next_offset:null,candidate_count:3,empty_reason:options.fresh?null:'filters_too_restrictive'});
const vaultHiddenMatches=new Set<string>();
export const api:any={get:async(route:string,config?:{params?:{category?:string}})=>{
 if(route==='/discovery/for-you'){
  const category=config?.params?.category==='tv'?'tv':'movie',examples=cards();
  return {data:{refresh_after:String(forYouVersion),items:Array.from({length:15},(_,index)=>{
   const ordinal=index+forYouVersion,source=examples[ordinal%examples.length];
   return {...source,id:`FOR_YOU_${category}_${ordinal}`,content_type:category,title:ordinal>=3?`${source.title} · ${ordinal+1}`:source.title};
  })}};
 }
 if(route==='/profile/taste')return{data:profileCinema?{
  ...visualSummary,avatar_image:'gaas-avatar:popcorn',preferences_revision:'profile-fixture-only',
  effective_preferences:{...summary.effective_preferences,favorite_genres:testGenres},
  declared_preferences:{...visualSummary.declared_preferences,favorite_genres:testGenres},
  vocabulary:{...visualSummary.vocabulary,genres:[...testGenres,'Horror']},
  search:discoveryState(),
 }:visualSummary};
 if(route==='/discovery/config')return{data:{ready:true,vocabulary:visualSummary.vocabulary}};
 if(vaultCinema&&route==='/favorites/matches')return{data:cards().map((card,index)=>({...card,match_session_id:'VAULT_MATCH_'+index,match_chosen:index===0,match_date:'2026-12-13T16:00:00Z'})).filter(card=>!vaultHiddenMatches.has(card.match_session_id))};
 if(vaultCinema&&route==='/favorites')return{data:cards().flatMap((card,index)=>[
   {...card,content_type:index===1?'tv':'movie',watched:true,saved:true,decision_kind:['watched_liked','watched_disliked',null][index]},
   {...card,id:'UNWATCHED_'+index,title:'Salvato · '+card.title,watched:vaultWatched.has('UNWATCHED_'+index),saved:true,decision_kind:null},
 ])};
 if(route==='/favorites')return{data:cards().map(c=>({...c,watched:true,saved:true,decision_kind:'watched_liked',availability:['rent','buy'].map(mode=>({provider_id:'QA_PROVIDER',name:'Piattaforma di prova',mode,region:'IT',checked_at:'2026-12-06T00:00:00Z',source:'fixture'}))}))};
 if(route==='/discovery/bootstrap')return{data:{config:{ready:true,guided_ready:true,ai_ready:firstUse||tonightFixture||changeDirectionFixture,chat_operations_enabled:true,region:'IT',vocabulary:{genres:['Drama','Adventure'],platforms:tonightFixture?[qaPlatform]:[]}},state:discoveryState(),page:feedPage(),guided_session:session()}};
 if(route==='/discovery/feed')return{data:feedPage()};
 if(route.startsWith('/sessions/')){
  if(matchReadFailure&&confirmed){
   const attempt=++matchReads;
   console.info('FIXTURE_MATCH_READ '+attempt);
   if(matchReadFailure==='cancel'&&attempt===1)throw Object.assign(new Error('Read invalidated'),{code:'ERR_CANCELED'});
   if(matchReadFailure==='outage'&&attempt<=2)throw {response:{status:503}};
   if(matchReadFailure==='obsolete')return{data:{...session(),status:'ACTIVE',presentable:false,readiness:{ready:false},final_items:[],validated_at:'2026-12-06T12:01:01Z'}};
  }
  return{data:session()};
 }
 throw Error('Unexpected isolated GET '+route);
},delete:async(route:string)=>{
 const match=vaultCinema&&/^\/favorites\/matches\/(VAULT_MATCH_[0-2])$/.exec(route);
 if(!match)throw Error('Unexpected isolated DELETE '+route);
 console.info('VAULT_HIDE_MATCH_SENT '+match[1]);
 await new Promise(resolve=>setTimeout(resolve,300));
 if(new URLSearchParams(location.search).has('failMatchRemoval'))throw Error('Simulated confirmation failure');
 vaultHiddenMatches.add(match[1]);
 return{data:{ok:true}};
},put:async(route:string,body:any)=>{
 if(vaultCinema&&route.startsWith('/favorites/UNWATCHED_')&&route.endsWith('/watched')){
  console.info('VAULT_WATCH_SENT');
  await new Promise(resolve=>setTimeout(resolve,300));
  vaultWatched.add(route.split('/')[2]);
  return {data:{consumption_saved:true}};
 }
 if(route!=='/discovery/intent')throw Error('Unexpected isolated PUT '+route);
 fixture.configure('tv',body.intent.category==='tv');
 return{data:discoveryState()};
},post:async(route:string,body:any)=>{
 if(route==='/sessions')return{data:session()};
 if(tonightFixture&&route==='/discovery/reset'){
  if(!body.start_with_criteria)throw Error('Missing explicit start in fixture');
  tonightCriteria=body.intent;
  console.info('TONIGHT_START '+JSON.stringify(tonightCriteria));
  revision++;
  return {data:discoveryState()};
 }
 if(firstUse&&route==='/onboarding'){
  if(body.skip_preferences!==true)throw Error('Missing fixture consent check');
  onboardingSaved=true;
  console.info('FIRST_USE_ONBOARDING_WITHOUT_PREFERENCES');
  return{data:{ok:true}};
 }
 if((firstUse||changeDirectionFixture)&&route==='/discovery/chat'){
  chatCount++;
  console.info('FIRST_USE_CHAT_CALL_'+chatCount);
  await new Promise(resolve=>setTimeout(resolve,300));
  firstIntent={genres:['Drama'],max_minutes:120};revision++;
  conversation=[{role:'user',content:body.message,operation_id:body.request_id},
                {role:'assistant',content:'Cerco un film drammatico sotto i 120 minuti.',operation_id:body.request_id}];
  return {data:{request_id:body.request_id,operation:'update_intent',feed_updated:true,state:discoveryState(),page:feedPage(),guided_session:session()}};
 }
 if(gestureTest&&route.startsWith('/favorites/')){console.info('FIXTURE_VAULT_WRITE');await new Promise(r=>setTimeout(r,220));return{data:{ok:true,created:true}};}
 if(gestureTest&&route==='/swipes/consumption'){console.info('FIXTURE_WATCHED_WRITE');return{data:{consumption_saved:true}};}
 if(route.endsWith('/choose')){await new Promise(r=>setTimeout(r,900));chosen=body.content_id;return{data:session()};}
 if(route.startsWith('/favorites/'))throw Error('TEST uncertain save; no database used');
 throw Error('Application writes forbidden in fixture: '+route);
}};
