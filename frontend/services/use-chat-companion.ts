import {useEffect,useRef,useState} from 'react';
import {companionExpression,companionTiming,type CompanionReaction,chatCompanionEnabled,chatCompanionPhase} from './companion-expression';
import type {ChatEnvelope,ConversationMessage} from './chat-presentation';

export type ChatCompanionCue={requestId:string;reaction:CompanionReaction};

const greetedScopes=new Set<string>();

export function useChatCompanion({open,scope,welcome,draft,pending,local,conversation,loading,busy,error,recoverable,cue}:{
 open:boolean;scope?:string;welcome:boolean;draft:string;pending?:ChatEnvelope;local:ChatEnvelope[];conversation:ConversationMessage[];
 loading:boolean;busy:boolean;error?:string;recoverable:boolean;cue?:ChatCompanionCue;
}){
 const seen=useRef(cue?.requestId),openedScope=useRef(scope);
 const [reaction,setReaction]=useState<ChatCompanionCue>(),[greeting,setGreeting]=useState(false);
 useEffect(()=>{
  setGreeting(false);
  if(!open||!welcome||!scope||!chatCompanionEnabled||greetedScopes.has(scope))return;
  greetedScopes.add(scope);
  setGreeting(true);
  const timer=setTimeout(()=>setGreeting(false),companionTiming.greeting);
  return ()=>clearTimeout(timer);
 },[open,scope,welcome]);
 useEffect(()=>{
  if(!open||openedScope.current!==scope||!chatCompanionEnabled){
   seen.current=cue?.requestId;
   openedScope.current=scope;
   setReaction(undefined);
   return;
  }
  if(!cue||seen.current===cue.requestId)return;
  seen.current=cue.requestId;
  setReaction(cue);
  const timer=setTimeout(()=>setReaction(undefined),companionTiming.reaction);
  return ()=>clearTimeout(timer);
 },[open,scope,cue]);
 const localMessage=pending?local.find(row=>row.request_id===pending.request_id):local.at(-1);
 const committed=!!pending&&conversation.some(message=>message.role==='assistant'&&message.operation_id===pending.request_id);
 const phase=chatCompanionPhase({pending:!!pending,status:localMessage?._local_status??pending?._local_status,committed,busy,loading,recoverable,error:!!error});
 const expression=companionExpression({
  phase,typing:!!draft.trim(),reaction:reaction?.requestId===cue?.requestId?reaction?.reaction:undefined,greeting,
 });
 return {phase,expression};
}
