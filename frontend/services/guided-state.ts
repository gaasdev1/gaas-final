import type {GuidedSession} from './guided';
export function guidedView(session:GuidedSession|undefined,receipt:GuidedSession|undefined,revision:number|undefined){
 if(session?.feed_revision!==revision)return undefined;
 if(!receipt||!session||receipt.id!==session.id||receipt.feed_revision!==revision)return session;
 if(session?.updated_at&&receipt?.updated_at){
  if(receipt.updated_at!==session.updated_at)return receipt.updated_at>session.updated_at?receipt:session;
  // A catalog validation may invalidate READY without mutating the session.
  // Older receipts must not restore it just because the row timestamp is equal.
  if(session.validated_at||receipt.validated_at)return (receipt.validated_at??'')>(session.validated_at??'')?receipt:session;
  return session;
 }
 const weight:Record<string,number>={ACTIVE:1,READY:2,CHOSEN:3};
 return receipt.decision_count>session.decision_count||(receipt.decision_count===session.decision_count&&(weight[receipt.status]??0)>(weight[session.status]??0))?receipt:session;
}

export function resultAvailable(session:GuidedSession|undefined,revision:number|undefined){return !!session&&session.feed_revision===revision&&session.final_items.length>0&&(session.status==='CHOSEN'||(session.status==='READY'&&session.presentable===true&&session.readiness?.ready===true));}

export function hasDeferredResult(session: GuidedSession | undefined) {
 return session?.status === 'VALIDATING' && (session.persisted_status === 'READY' || session.persisted_status === 'CHOSEN');
}
