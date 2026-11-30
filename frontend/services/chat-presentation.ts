export type ChatFocus='auto'|'title'|'independent';
export type FocusQuestion={request_id:string;original_message:string;reference_id:string};
export type ConversationMessage={id?:string;operation_id?:string;role:'user'|'assistant';content:string;preference_proposal?:any;proposal_status?:string;focus_question?:FocusQuestion;catalog_references?:{id?:string;title:string;release_year?:number;image_url?:string}[]};
export type ChatEnvelope={request_id:string;version:number;message?:string;selected_content_id?:string;proposed_content_ids:string[];focus?:ChatFocus;resolve_focus_request_id?:string;_local_status?:'saving'|'sending'|'uncertain'|'accepted'|'failed';_local_error?:string;_started_at?:number;_replaces_request_id?:string};
export const chatPayload=(e:ChatEnvelope)=>({request_id:e.request_id,version:e.version,message:e.message,selected_content_id:e.selected_content_id,proposed_content_ids:e.proposed_content_ids,...(e.focus?{focus:e.focus}:{}),...(e.resolve_focus_request_id?{resolve_focus_request_id:e.resolve_focus_request_id}:{})});
function hash(value:string){let a=2166136261,b=5381;for(let i=0;i<value.length;i++){a=Math.imul(a^value.charCodeAt(i),16777619);b=Math.imul(b,33)^value.charCodeAt(i);}return (a>>>0).toString(36)+(b>>>0).toString(36);}
export function keyedConversation(messages:ConversationMessage[]){
 const occurrences=new Map<string,number>();return messages.map(message=>{const fingerprint=hash(JSON.stringify([message.role,message.content])),occurrence=(occurrences.get(fingerprint)??0)+1;occurrences.set(fingerprint,occurrence);return {...message,key:message.id??(message.operation_id?message.operation_id+':'+message.role:'legacy:'+fingerprint+':'+occurrence)};});
}
export function visibleLocalMessages(local:ChatEnvelope[],conversation:ConversationMessage[]){const confirmed=new Map(conversation.filter(m=>m.role==='user').map(m=>[m.operation_id,m.content])),replaced=new Set(local.map(m=>m._replaces_request_id).filter(Boolean));return local.filter(m=>m.message&&(!confirmed.has(m.request_id)||(m._local_status==='failed'&&confirmed.get(m.request_id)!==m.message))&&!replaced.has(m.request_id));}
export function shouldReturnToCards(outcome:any,scope:{current:boolean;revision?:number}){return !!scope.current&&outcome?.feed_updated===true&&!outcome?.operation_replayed&&['update_intent','more'].includes(outcome.operation)&&outcome.feed_revision===scope.revision;}
export const nearChatBottom=(y:number,height:number,content:number)=>content-y-height<96;

export function chatRows(conversation:ConversationMessage[],local:ChatEnvelope[],question?:string){
 const committed=keyedConversation(conversation).map(m=>({...m,local:undefined as ChatEnvelope|undefined}));
 const pending=visibleLocalMessages(local,conversation).map(e=>({key:e.request_id+(e._local_status==='failed'?':failed':':user'),id:e.request_id+':user',role:'user' as const,content:e.message??'',local:e,catalog_references:undefined}));
 const readiness=question?[{key:'readiness:'+hash(question),id:'readiness:'+hash(question),role:'assistant' as const,content:question,local:undefined as ChatEnvelope|undefined,catalog_references:undefined}]:[];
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
