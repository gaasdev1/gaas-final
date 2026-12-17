// Test entry only: no HTTP, credentials, production storage or real decisions.
import {useSyncExternalStore} from 'react';
const listeners=new Set<()=>void>();const emit=()=>listeners.forEach(f=>f());
let state:any={status:'ready',profile:{id:'PAGINATION_QA_ONLY',onboarding_completed:true}};
export const authSession={getState:()=>state,subscribe:(f:()=>void)=>{listeners.add(f);return()=>listeners.delete(f);},takeBootstrap:()=>undefined};
export const navigationReadEpoch=()=>0;
export const fixture={calls:[] as number[],resolve:undefined as undefined|(()=>void),reject:undefined as undefined|(()=>void),consume:()=>{queue={...queue,records:[{content_id:'QA_CARD',phase:'queued',session_id:'NO_SESSION'}]};emit();}};
let queue:any={account:'PAGINATION_QA_ONLY',loading:false,error:null,records:[],reconciledCount:0,receiptChecks:{}};
export const useDecisionQueue=()=>useSyncExternalStore(f=>{listeners.add(f);return()=>listeners.delete(f);},()=>queue,()=>queue);
export const decisionQueue:any={enqueue:async()=>{throw Error('Real decisions disabled in fixture');}};
const intent={category:'movie',personalization:'usual',moods:[],genres:[],exclude_genres:[],platform_ids:[],platform_required:false,availability_modes:['flatrate'],max_minutes:null,min_year:null,max_year:null,languages:[],popularity:'any',excluded_content_ids:[]};
const image='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="500" height="750"><rect width="500" height="750" fill="#191C22"/><circle cx="250" cy="300" r="130" fill="#30343B"/><text x="250" y="560" text-anchor="middle" fill="#D5FF3F" font-size="36">POSTER TEST</text></svg>');
const card=(id:string)=>({id,title:id==='QA_CARD'?'Card disponibile · test':'Pagina recuperata · test',content_type:'movie',image_url:image,genres:['Drama'],release_year:2024,duration_minutes:90});
const page=(items:any[],next_offset:number|null)=>({items,revision:1,next_offset,candidate_count:100,empty_reason:null});
const session={id:'QA_SESSION',category:'movie',feed_revision:1,status:'ACTIVE',decision_count:0,target_decisions:null,final_items:[],chosen_content_id:null,result_kind:null};
export const api:any={get:async(route:string,options:any)=>{
 if(route==='/discovery/bootstrap')return{data:{config:{ready:true,guided_ready:true,ai_ready:false,vocabulary:{genres:['Drama'],platforms:[]}},state:{intent,conversation:[],version:1,feed_revision:1},page:page([card('QA_CARD')],20),guided_session:session}};
 if(route==='/discovery/feed'){const offset=options.params.offset;fixture.calls.push(offset);emit();return new Promise((resolve,reject)=>{fixture.resolve=()=>resolve({data:page(offset===20?[]:[card('QA_NEXT')],offset===20?40:null)});fixture.reject=()=>reject({response:{status:503}});});}
 throw Error('Unexpected isolated GET '+route);
},post:async()=>{throw Error('All application writes disabled in fixture');}};
export const analyticsPreferences={subscribe:()=>()=>{},getSnapshot:()=>false};
export const betaAnalytics:any=new Proxy({},{get:()=>()=>{}});
export const recordUIEvent=()=>{};export const entryControlsReady=()=>{};
export const matchTiming:any=new Proxy({},{get:()=>()=>{}});export const clarificationTiming:any=new Proxy({},{get:()=>()=>{}});
const saved=new Map<string,string>();
export default {getAllKeys:async()=>[...saved.keys()],getItem:async(k:string)=>saved.get(k)??null,setItem:async(k:string,v:string)=>{saved.set(k,v);},removeItem:async(k:string)=>{saved.delete(k);}};
export const router={setParams:()=>{},push:()=>{},replace:()=>{}};
export const useLocalSearchParams=()=>({});export const useFocusEffect=()=>{};export const Redirect=()=>null;
