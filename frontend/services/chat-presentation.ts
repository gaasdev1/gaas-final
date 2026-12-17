export type ChatFocus='auto'|'title'|'independent';
export type FocusQuestion={request_id:string;original_message:string;reference_id:string};
export type ConversationMessage={id?:string;operation_id?:string;role:'user'|'assistant';content:string;search_start?:boolean;preference_proposal?:any;proposal_status?:string;focus_question?:FocusQuestion;genre_exception?:{version:number;genres:string[]};catalog_references?:{id?:string;title:string;release_year?:number;image_url?:string}[]};
export const genreExceptionMessages={accept:'Usa l’eccezione solo per questa ricerca',decline:'Mantieni l’esclusione'} as const;
export function activeGenreException(conversation:ConversationMessage[],version?:number){
 const question=[...conversation].reverse().find(message=>message.role==='assistant')?.genre_exception;
 return question?.version===version?question:undefined;
}
export type ChatEnvelope={request_id:string;version:number;message?:string;selected_content_id?:string;proposed_content_ids:string[];focus?:ChatFocus;resolve_focus_request_id?:string;_local_status?:'saving'|'sending'|'uncertain'|'accepted'|'failed';_local_error?:string;_started_at?:number;_replaces_request_id?:string};
export const chatPayload=(e:ChatEnvelope)=>({request_id:e.request_id,version:e.version,message:e.message,selected_content_id:e.selected_content_id,proposed_content_ids:e.proposed_content_ids,...(e.focus?{focus:e.focus}:{}),...(e.resolve_focus_request_id?{resolve_focus_request_id:e.resolve_focus_request_id}:{})});
function hash(value:string){let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=Math.imul(b,33)^value.charCodeAt(i);}return (a>>>0).toString(36)+(b>>>0).toString(36);}
function messageOperation(message:ConversationMessage){
 if(message.operation_id)return message.operation_id;
 const suffix=':'+message.role;
 return message.id?.endsWith(suffix)?message.id.slice(0,-suffix.length):undefined;
}
export function keyedConversation(messages:ConversationMessage[]){
 const occurrences=new Map<string,number>(),rows=new Map<string,ConversationMessage&{key:string}>();
 for(const message of messages){
  const operation=messageOperation(message);
  if(operation||message.id){
   const key=operation?operation+':'+message.role:message.id!;
   rows.set(key,{...message,key});
   continue;
  }
  const fingerprint=hash(JSON.stringify([message.role,message.content]));
  const occurrence=(occurrences.get(fingerprint)??0)+1;
  occurrences.set(fingerprint,occurrence);
  const key='legacy:'+fingerprint+':'+occurrence;
  rows.set(key,{...message,key});
 }
 return [...rows.values()];
}
export function visibleLocalMessages(local:ChatEnvelope[],conversation:ConversationMessage[]){
 const confirmed=new Map(conversation.filter(m=>m.role==='user').map(m=>[messageOperation(m),m.content]));
 const replaced=new Set(local.map(m=>m._replaces_request_id).filter(Boolean));
 return [...new Map(local.map(m=>[m.request_id,m])).values()].filter(m=>m.message&&
  (!confirmed.has(m.request_id)||(m._local_status==='failed'&&confirmed.get(m.request_id)!==m.message))&&!replaced.has(m.request_id));
}
export function shouldReturnToCards(outcome:any,scope:{current:boolean;revision?:number}){return !!scope.current&&outcome?.feed_updated===true&&!outcome?.operation_replayed&&['update_intent','more'].includes(outcome.operation)&&outcome.feed_revision===scope.revision;}
export const nearChatBottom=(y:number,height:number,content:number)=>content-y-height<96;

// Match the backend's boundary for a new search, independently of feed revisions.
export function currentChatStart(conversation:ConversationMessage[]){
 for(let index=conversation.length-1;index>=0;index--){
  if(conversation[index].role==='assistant'&&conversation[index].search_start===true)return index;
 }
 return 0;
}

export function chatRows(conversation:ConversationMessage[],local:ChatEnvelope[],question?:string){
 const committed=keyedConversation(conversation).map(m=>({...m,local:undefined as ChatEnvelope|undefined}));
 const committedKeys=new Set(committed.map(message=>message.key));
 const pending=visibleLocalMessages(local,conversation).map(e=>{
  const id=e.request_id+':user';
  // A reused operation with different text is recoverable as a separate draft.
  return {key:committedKeys.has(id)?e.request_id+':failed':id,id,role:'user' as const,content:e.message??'',local:e,catalog_references:undefined};
 });
 const latest=conversation[conversation.length-1];
 const assistant=latest?.role==='assistant'?latest:undefined;
 const activeQuestion=assistant&&(assistant.content.includes(question??'')||assistant.content.trim().endsWith('?')||
  assistant.focus_question||assistant.genre_exception||(assistant.preference_proposal&&!assistant.proposal_status));
 const readiness=question&&!activeQuestion?[{key:'readiness:'+hash(question),id:'readiness:'+hash(question),role:'assistant' as const,content:question,local:undefined as ChatEnvelope|undefined,catalog_references:undefined}]:[];
 return [...committed,...readiness,...pending];
}

// A title reference is always an explicit attachment; independent messages omit it.
export function selectedChatReference(mode:ChatFocus,referenceId?:string){return mode==='title'?referenceId:undefined;}

// A general readiness answer refines this search without attaching the visible
// title. An explicit new search or focus-choice resolution keeps its own scope.
export function readinessChatFocus(mode:ChatFocus,message:string,hasQuestion:boolean,resolving=false):ChatFocus{
 if(/^nuova ricerca\b/i.test(message.trim()))return 'independent';
 const retaining=/\bmantieni (?:gli )?altri criteri\b/i.test(message);
 return (hasQuestion||retaining)&&!resolving&&mode==='independent'?'auto':mode;
}

export type DirectionCue={owner:string;revision:number};
export function mayEnterDirection(cue:DirectionCue|undefined,played:DirectionCue|undefined,current:{owner?:string;revision?:number;cardId?:string;focused:boolean;chatOpen:boolean}){
 return !!cue&&cue!==played&&cue.owner===current.owner&&cue.revision===current.revision&&!!current.cardId&&current.focused&&!current.chatOpen;
}


export function readinessGuidance(readiness?:{question?:string;missing_reasons?:string[]},noCards=false){
 const missing=readiness?.missing_reasons??[];
 if(noCards||missing.includes('no_candidates'))return {
  message:'Nessun titolo rispetta tutti i criteri verificati.',
  question:'Quale criterio vuoi cambiare?',
 };
 if(missing.includes('insufficient_candidate_support')||readiness?.question)return {
  message:'Mi serve un altro indizio.',
  question:readiness?.question?.trim()||undefined,
 };
 if(missing.includes('unstable_result'))return {message:'Sto confrontando le proposte.'};
}
