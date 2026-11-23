import type {GuidedSession} from './guided';
export function guidedView(session:GuidedSession|undefined,receipt:GuidedSession|undefined,revision:number|undefined){
 if(session?.feed_revision!==revision)return undefined;
 if(!receipt||!session||receipt.id!==session.id||receipt.feed_revision!==revision)return session;
 if(session?.updated_at&&receipt?.updated_at)return receipt.updated_at>session.updated_at?receipt:session;
 const weight:Record<string,number>={ACTIVE:1,READY:2,CHOSEN:3};
 return receipt.decision_count>session.decision_count||(receipt.decision_count===session.decision_count&&(weight[receipt.status]??0)>(weight[session.status]??0))?receipt:session;
}

export function resultAvailable(session:GuidedSession|undefined,revision:number|undefined){return !!session&&session.feed_revision===revision&&['READY','CHOSEN'].includes(session.status)&&session.readiness?.ready!==false&&session.final_items.length>0;}
