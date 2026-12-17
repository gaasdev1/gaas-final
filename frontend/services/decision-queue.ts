export type PendingDecision={request_id:string;content_id:string;session_id:string;swipe_type:'left'|'right'|'superlike';expected_version:number;expected_catalog_updated_at?:string;title:string;phase:'queued'|'sending'|'uncertain'|'rejected';message?:string;created_at?:string;http_status?:number;backend_code?:string};
type Storage={getItem(key:string):Promise<string|null>;setItem(key:string,value:string):Promise<unknown>};
type Transport={send(record:PendingDecision,account:string):Promise<any>;receipt(id:string,account:string):Promise<any>};
export type ReceiptCheck={status:number|'network'|'invalid_confirmation';checked_at:string;confirmed:boolean};
type QueueState={account?:string;records:PendingDecision[];history:PendingDecision[];loading:boolean;error:string;lastReceipt?:any;lastRejection?:PendingDecision;receiptChecks:Record<string,ReceiptCheck>;reconciledCount:number};
const key=(account:string)=>'gaas_decisions_v1:'+account;

export class DecisionQueue {
 private state:QueueState={records:[],history:[],loading:false,error:'',receiptChecks:{},reconciledCount:0};private listeners=new Set<()=>void>();private epoch=0;private pumping=false;private writes:Promise<unknown>=Promise.resolve();
 private local={snapshot:this.state};
 private admissions=new Set<PendingDecision>();
 private pumpWaiters:Array<()=>void>=[];
 private acceptedAt=new Map<string,number>();
 private confirmed=new Map<string,number>();private reconciliation?:{epoch:number;task:Promise<void>};
 constructor(private storage:Storage,private transport:Transport,private identity:()=>string|undefined,private observe:(event:string,fields:Record<string,unknown>)=>void=()=>{}){}
 getState=()=>this.state;
 subscribe=(listener:()=>void)=>{this.listeners.add(listener);return()=>{this.listeners.delete(listener);};};
 private publish(update:Partial<QueueState>){this.state={...this.state,...update,records:[...(update.records??this.state.records)]};this.local.snapshot=this.state;this.listeners.forEach(fn=>fn());}
 private persist(admission?:PendingDecision){
  const local=this.local,account=local.snapshot.account;
  if(!account)return Promise.resolve(false);
  const write=this.writes.catch(()=>{}).then(async()=>{
   if(admission&&local!==this.local)return false;
   const {records,history}=local.snapshot;
   // An admission only becomes visible to the sender after its own storage write.
   await this.storage.setItem(key(account),JSON.stringify([...records,...(admission?[admission]:[]),...history]));
   if(admission){
    const records=[...local.snapshot.records,admission];
    if(local===this.local)this.publish({records});
    else local.snapshot={...local.snapshot,records};
   }
   return true;
  });
  this.writes=write;
  return write;
 }
 private valid(epoch:number,account:string){return this.epoch===epoch&&this.state.account===account&&this.identity()===account;}
 async setAccount(account?:string){
  if(this.state.account===account)return;const epoch=++this.epoch;this.local={snapshot:this.state};this.admissions.clear();this.confirmed.clear();this.acceptedAt.clear();this.publish({account,records:[],history:[],loading:!!account,error:'',lastReceipt:undefined,lastRejection:undefined,receiptChecks:{},reconciledCount:0});if(!account)return;
  try{await this.writes.catch(()=>{});const raw=await this.storage.getItem(key(account));if(!this.valid(epoch,account))return;
   const entries=raw?JSON.parse(raw):[];
   if(!Array.isArray(entries)||entries.some(r=>!r||typeof r.request_id!=='string'||typeof r.content_id!=='string'||typeof r.session_id!=='string'||!['queued','sending','uncertain','rejected'].includes(r.phase)))throw Error('Invalid local queue');
   const records=entries.filter(r=>r.phase!=='rejected');
   if(records.length>24)throw Error('Invalid local queue');
   const interrupted=records.some(r=>r.phase==='sending');
   this.publish({records:records.map(r=>r.phase==='sending'?{...r,phase:'uncertain',message:'Invio interrotto: verifica la conferma del server.'}:r),history:entries.filter(r=>r.phase==='rejected'),loading:false});
   if(interrupted)await this.persist();
   await this.reconcile();void this.pump();
  }catch{if(this.valid(epoch,account))this.publish({loading:false,error:'Non riesco a recuperare la coda locale. Non aggiungere nuove scelte finché non è disponibile.'});}
 }
 async enqueue(input:Omit<PendingDecision,'phase'>,confirmedCount=0){
  const account=this.state.account,epoch=this.epoch;
  if(!account||!this.valid(epoch,account)||this.state.loading||this.state.error||this.state.records.length+this.admissions.size>=24)return false;
  if([...this.state.records,...this.admissions].some(r=>r.session_id===input.session_id&&r.content_id===input.content_id))return false;
  const storedAt=performance.now();if(this.acceptedAt.size>=128)this.acceptedAt.delete(this.acceptedAt.keys().next().value!);this.acceptedAt.set(input.request_id,storedAt);
  const record:PendingDecision={...input,created_at:input.created_at??new Date().toISOString(),phase:'queued'};
  this.admissions.add(record);
  try{if(!await this.persist(record)||!this.valid(epoch,account))return false;this.observe('decision_storage',{request_id:input.request_id,duration_ms:Math.max(0,performance.now()-storedAt)});const created=Date.parse(record.created_at??'');if(Number.isFinite(created))this.observe('decision_accepted',{request_id:input.request_id,duration_ms:Math.max(0,Date.now()-created),local_queue:this.state.records.length});void this.pump();return true;}
  catch{if(this.valid(epoch,account)){this.acceptedAt.delete(input.request_id);this.publish({error:'Memoria locale non disponibile: questa scelta non è stata inviata. La card resta disponibile.'});}return false;}
  finally{this.admissions.delete(record);}
 }
 async drain():Promise<boolean>{
  while(true){
   const account=this.state.account;
   if(!account||!this.valid(this.epoch,account)||this.state.loading||this.state.error)return false;
   if(this.pumping){await new Promise<void>(resolve=>this.pumpWaiters.push(resolve));continue;}
   if(this.admissions.size){await this.writes.catch(()=>{});continue;}
   if(this.state.records.some(record=>record.phase==='queued')){
    await this.pump();continue;
   }
   return this.state.records.length===0;
  }
 }
 private async confirm(record:PendingDecision,result:any,epoch:number,account:string){
  if(result?.interaction_saved!==true||result.request_id!==record.request_id||result.guided_session?.id!==record.session_id)throw Error('Unconfirmed response');
  if(!this.valid(epoch,account)||!this.state.records.includes(record)&&!this.state.history.includes(record))return false;
  this.observe('receipt_validated',{request_id:record.request_id,...(this.acceptedAt.has(record.request_id)?{duration_ms:Math.max(0,performance.now()-this.acceptedAt.get(record.request_id)!)}:{})});this.acceptedAt.delete(record.request_id);
  this.confirmed.set(record.session_id,Math.max(this.confirmed.get(record.session_id)??0,result.guided_session.decision_count));
  const created=Date.parse(record.created_at??'');if(Number.isFinite(created))this.observe('decision_delivery',{request_id:record.request_id,duration_ms:Math.max(0,Date.now()-created)});
  this.publish({records:this.state.records.filter(r=>r!==record),history:this.state.history.filter(r=>r!==record),lastReceipt:result});
  try{await this.persist();}catch{if(this.valid(epoch,account))this.publish({error:'Il server ha confermato la scelta. Non riesco ad aggiornare i dati locali.'});}
  return true;
 }
 private async sendMeasured(record:PendingDecision,account:string,epoch:number){
  const started=performance.now();
  try{return await this.transport.send({...record},account);}
  finally{if(this.valid(epoch,account))this.observe('decision_request',{request_id:record.request_id,duration_ms:Math.max(0,performance.now()-started)});}
 }
 async pump(){
  if(this.pumping)return;this.pumping=true;
  try{while(true){const account=this.state.account,epoch=this.epoch;
   if(!account||!this.valid(epoch,account)||this.state.error)break;
   const record=this.state.records.find(r=>r.phase==='queued');if(!record)break;
   if(this.acceptedAt.has(record.request_id))this.observe('queue_wait',{request_id:record.request_id,duration_ms:Math.max(0,performance.now()-this.acceptedAt.get(record.request_id)!)});
   record.phase='sending';this.publish({});
   try{await this.persist();}catch{if(this.valid(epoch,account))this.publish({error:'Impossibile conservare lo stato di invio. Nessuna nuova richiesta è partita.'});break;}
   if(!this.valid(epoch,account))break;
   const created=Date.parse(record.created_at??'');if(Number.isFinite(created))this.observe('decision_sending',{request_id:record.request_id,duration_ms:Math.max(0,Date.now()-created),local_queue:this.state.records.length});
   try{await this.confirm(record,await this.sendMeasured(record,account,epoch),epoch,account);}
   catch(error:any){if(!this.valid(epoch,account))break;
    if(!this.state.records.includes(record))continue;
    const status=error?.response?.status,code=error?.response?.data?.detail?.code;
    if(status>=400&&status<500&&status!==408){
     const rejection:PendingDecision={...record,phase:'rejected',http_status:status,backend_code:typeof code==='string'?code:undefined};
     this.acceptedAt.delete(record.request_id);
     this.publish({records:this.state.records.filter(r=>r!==record),history:[...this.state.history,rejection],lastRejection:rejection});
    }else{
     record.phase='uncertain';record.message='Conferma non ricevuta: la scelta potrebbe essere salvata. Verifica prima di riprovare.';
     this.publish({});
    }
    try{await this.persist();}catch{if(this.valid(epoch,account))this.publish({error:'Non riesco ad aggiornare la coda locale. I dati già memorizzati restano recuperabili.'});break;}
   }
  }}finally{this.pumping=false;this.pumpWaiters.splice(0).forEach(resolve=>resolve());if(!this.state.error&&this.identity()===this.state.account&&this.state.records.some(r=>r.phase==='queued'))void this.pump();}
 }
 reconcile(){
  if(this.reconciliation?.epoch===this.epoch)return this.reconciliation.task;
  const epoch=this.epoch,task=this.readReceipts();this.reconciliation={epoch,task};
  void task.finally(()=>{if(this.reconciliation?.task===task)this.reconciliation=undefined;});return task;
 }
 private async readReceipts(records=this.state.records){
  const account=this.state.account,epoch=this.epoch;if(!account||!this.valid(epoch,account))return;
  for(const record of records){
   if(!this.valid(epoch,account))return;
   let status:ReceiptCheck['status']=200,confirmed=false;
   try{const result=await this.transport.receipt(record.request_id,account);if(!this.valid(epoch,account))return;confirmed=await this.confirm(record,result,epoch,account);}
   catch(error:any){status=error?.response?.status??(error?.message==='Unconfirmed response'?'invalid_confirmation':'network');}
   if(!this.valid(epoch,account))return;
   this.publish({receiptChecks:{...this.state.receiptChecks,[record.request_id]:{status,checked_at:new Date().toISOString(),confirmed}},reconciledCount:this.state.reconciledCount+(confirmed?1:0)});
   // Missing or unavailable receipts never imply failure to commit and never send.
  }
 }
 async retry(id:string){
  const account=this.state.account,epoch=this.epoch;
  await this.reconcile();const record=this.state.records.find(r=>r.request_id===id);
  if(!account||!this.valid(epoch,account)||!record||record.phase!=='uncertain'||this.state.receiptChecks[id]?.status!==404)return;
  // Explicit user action only, reusing the immutable receipt key and payload.
  record.phase='queued';record.message=undefined;this.publish({});await this.persist();void this.pump();
 }
 async verifyArchived(id:string){const record=this.state.history.find(r=>r.request_id===id);if(record)await this.readReceipts([record]);}
}
