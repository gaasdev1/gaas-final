import {useEffect,useRef,useState} from 'react';
import type {Content} from '@/types/content';
import type {DiscoveryState} from './discovery';
import {api,authSession,navigationReadEpoch} from './api';
import {useDecisionQueue} from './decision-sync';
import {clarificationTiming} from './diagnostics';
import {guidedView,hasDeferredResult} from './guided-state';
export type GuidedSession={validation_scope?:number;id:string;search_id?:string;category:string;feed_revision:number;status:'VALIDATING'|'ACTIVE'|'READY'|'CHOSEN'|'SUPERSEDED'|'ABANDONED';decision_count:number;target_decisions:number|null;updated_at?:string;validated_at?:string|null;presentable?:boolean;persisted_status?:string;proposal_key?:string|null;result_notice?:string|null;readiness?:{ready:boolean;label:string;question?:string;blocker_message?:string;question_axis?:string;missing_reasons?:string[];informative_decisions?:number;policy_version:string};result_kind:string|null;final_items:Content[];chosen_content_id:string|null};
export function useGuided(state:DiscoveryState|undefined,enabled:boolean,initial?:GuidedSession){
 const verified=useRef<{value:GuidedSession;epoch:number;dataEpoch:number;at:number}>();
 const noteVerified=(value:GuidedSession,scope:number)=>{verified.current={value,epoch:scope,dataEpoch:navigationReadEpoch?.()??0,at:Date.now()};};
 const [session,setSession]=useState<GuidedSession>();
 const [error,setError]=useState('');
 const [choiceError,setChoiceError]=useState('');
 const [choiceUncertain,setChoiceUncertain]=useState(false);
 const [busy,setBusy]=useState(false);
 const [attempt,setAttempt]=useState(0);
 const epoch=useRef(0),queue=useDecisionQueue();
 const receiptAtReference=useRef(queue.lastReceipt);
 useEffect(()=>{const scope=++epoch.current;let active=true;setChoiceError('');setChoiceUncertain(false);if(!enabled||!state){setSession(undefined);return;}
  if(attempt===0&&initial&&initial.feed_revision===state.feed_revision&&initial.category===state.intent.category&&['VALIDATING','ACTIVE','READY','CHOSEN'].includes(initial.status)){
   receiptAtReference.current=queue.lastReceipt;
   setSession(current=>initial.status==='VALIDATING'?initial:current?.id===initial.id?guidedView(current,initial,state.feed_revision):initial);setBusy(false);setError('');
   if(initial.status==='VALIDATING'&&!hasDeferredResult(initial)){
    void readSession(initial,()=>active&&epoch.current===scope,true).then(value=>{if(value&&active&&epoch.current===scope)noteVerified(value,scope);});
   }
   return()=>{active=false;epoch.current++;};
  }
  setBusy(true);setError('');setSession(undefined);
  void api.post<GuidedSession>('/sessions',{category:state.intent.category,feed_revision:state.feed_revision}).then(r=>{if(active&&epoch.current===scope){noteVerified(r.data,scope);setSession(r.data);}}).catch(()=>{if(active)setError('Non riesco a recuperare la sessione. Ricarica lo stato prima di decidere.');}).finally(()=>{if(active)setBusy(false);});
  return()=>{active=false;epoch.current++;};
 },[state?.feed_revision,enabled,attempt,initial?.id,initial?.updated_at,initial?.validated_at,initial?.validation_scope]);
 useEffect(()=>{
  const ack=queue.lastReceipt;
  const result=ack?.guided_session as GuidedSession|undefined;
  if(!result)return;
  setSession(current=>{
   if(!current||current.id!==result.id||current.feed_revision!==result.feed_revision||current.category!==result.category)return current;
   if(current.status==='VALIDATING'){
    return hasDeferredResult(current)&&ack!==receiptAtReference.current&&ack.interaction_saved===true?result:current;
   }
   return guidedView(current,result,current.feed_revision);
  });
 },[queue.lastReceipt]);
 const receipt=queue.lastReceipt?.guided_session as GuidedSession|undefined;
 const effective=session?.status==='VALIDATING'&&session.feed_revision===state?.feed_revision?session:guidedView(session,receipt,state?.feed_revision);
 const pending=queue.records.filter(r=>r.session_id===effective?.id);
 async function finish(content?:string){
  if(choiceUncertain)return;
  if(!session||session.status==='VALIDATING'||busy||pending.length){setChoiceError('Attendi la conferma delle scelte in corso.');return;}
  const scope=epoch.current;setBusy(true);setChoiceError('');try{const result=(await api.post<GuidedSession>(`/sessions/${session.id}/${content?'choose':'finish'}`,content?{content_id:content}:undefined)).data;if(scope===epoch.current)setSession(current=>current?.id===result.id?guidedView(current,result,result.feed_revision):result);}
  catch(cause){
   if(scope!==epoch.current)return;
   const code=(cause as {response?:{data?:{detail?:{code?:string}}}})?.response?.data?.detail?.code;
   if(code==='result_obsolete'||code==='stale_feed'){
    // A definitive rejection triggers only an authenticated read, never a resend.
    await reload();if(scope===epoch.current)setChoiceError('Le proposte sono cambiate. Continua a esplorare.');
   }else{
    setChoiceUncertain(true);
    setChoiceError('La scelta è da verificare.');
   }
  }
  finally{if(scope===epoch.current)setBusy(false);}
 }
 useEffect(()=>{if(effective)clarificationTiming.session(effective.feed_revision,effective.decision_count);},[effective?.id,effective?.feed_revision,effective?.updated_at]);
 // Reads may be cancelled when a confirmed swipe invalidates navigation data.
 // Retry a transient read once, only while this account and session still apply.
 async function readSession(target:GuidedSession,current:()=>boolean,retry:boolean){
  const revision=authSession.revision,owner=authSession.getState().profile?.id;
  const active=()=>current()&&authSession.revision===revision&&authSession.getState().profile?.id===owner;
  for(let attempt=0;attempt<(retry?2:1)&&active();attempt++){
   try{
    const value=(await api.get<GuidedSession>('/sessions/'+target.id)).data;
    if(!active()||value.id!==target.id||value.feed_revision!==target.feed_revision||value.category!==target.category)return;
    setSession(previous=>previous?.id===value.id?guidedView(previous,value,target.feed_revision):value);
    setError('');
    return value;
   }catch(error){
    const failure=error as {code?:string;response?:{status?:number}};
    const status=failure.response?.status;
    const transient=failure.code==='ERR_CANCELED'||failure.code==='ERR_NETWORK'||failure.code==='ECONNABORTED'||status===408||status===502||status===503||status===504;
    if(!retry||attempt||!transient||!active())return;
    if(failure.code!=='ERR_CANCELED')await new Promise(resolve=>setTimeout(resolve,240));
   }
  }
 }
 async function reload(){
  if(!effective){setAttempt(value=>value+1);return;}
  const scope=epoch.current;
  const result=await readSession(effective,()=>scope===epoch.current,false);
  if(result){setChoiceError('');setChoiceUncertain(false);}
  return result;
 }
 async function verifyPresentation(applicable:()=>boolean,manual=false){
  const target=effective,scope=epoch.current;
  if(!target||!applicable())return;
  const ticket=verified.current;verified.current=undefined;
  if(!manual&&ticket&&ticket.epoch===scope&&ticket.dataEpoch===(navigationReadEpoch?.()??0)&&Date.now()-ticket.at>=0&&Date.now()-ticket.at<=1000&&ticket.value.id===target.id&&ticket.value.updated_at===target.updated_at&&ticket.value.validated_at===target.validated_at)return ticket.value;
  return readSession(target,()=>scope===epoch.current&&applicable(),true);
 }
 return{verifyPresentation,session:effective,notice:effective?.result_notice,error,choiceError,choiceUncertain,busy,pending,finish,reload,provisional:(effective?.decision_count??0)+pending.length};
}
