type ChatStatus='saving'|'sending'|'accepted'|'uncertain'|'failed';
export type CompanionExpression='greeting'|'neutral'|'typing'|'waiting'|'response'|'suggestions'|'empty'|'error'|'uncertain';
export type CompanionReaction='response'|'suggestions'|'empty';
export type CompanionPhase='idle'|'saving'|'requesting'|'checking'|'uncertain'|'failed';

export function companionExpression({phase,typing,reaction,greeting}:{
 phase:CompanionPhase;typing:boolean;reaction?:CompanionReaction;greeting:boolean;
}):CompanionExpression{
 if(phase==='uncertain')return 'uncertain';
 if(phase==='failed')return 'error';
 if(phase==='requesting')return 'waiting';
 if(phase==='saving'||phase==='checking')return 'neutral';
 if(typing)return 'typing';
 return reaction??(greeting?'greeting':'neutral');
}

export function reactionFromPage({changed,revision,page}:{
 changed:boolean;revision:number;page?:{revision:number;items:unknown[];next_offset:number|null};
}):CompanionReaction{
 if(!changed||page?.revision!==revision)return 'response';
 if(page.items.length)return 'suggestions';
 return page.next_offset===null?'empty':'response';
}

export const companionTiming={greeting:720,transition:240,blink:140,waitHalf:920,reaction:1400} as const;

export const chatCompanionEnabled=process.env.EXPO_PUBLIC_GAAS_CHAT_COMPANION!=='false';

export function chatCompanionPhase({pending,status,committed,busy,loading,recoverable,error}:{
 pending:boolean;status?:ChatStatus;committed:boolean;busy:boolean;loading:boolean;recoverable:boolean;error:boolean;
}):CompanionPhase{
 if(pending&&recoverable)return 'uncertain';
 if(pending&&committed)return busy||loading?'checking':'idle';
 if(pending){
  if((status==='accepted'||status==='sending')&&busy)return 'requesting';
  if(status==='accepted')return 'checking';
  if(status==='saving')return 'saving';
  if(status==='failed')return 'failed';
  return 'uncertain';
 }
 if(error)return 'failed';
 return 'idle';
}
