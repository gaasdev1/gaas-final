const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/decision-queue.ts'),mod=new Module(file);mod.paths=Module._nodeModulePaths(path.dirname(file));mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {DecisionQueue}=mod.exports;
const tick=()=>new Promise(r=>setImmediate(r));const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
const input=(n,session='S')=>({request_id:'R'+n,content_id:'C'+n,session_id:session,swipe_type:'right',expected_version:0,title:'TEST ONLY '+n});
const ack=(r,n=1)=>({interaction_saved:true,request_id:r.request_id,guided_session:{id:r.session_id,decision_count:n,status:n===10?'READY':'ACTIVE'}});
function fixture(send,receipt=async()=>{throw{response:{status:404}}}){let owner='A';const saved=new Map();const storage={getItem:async k=>saved.get(k)||null,setItem:async(k,v)=>saved.set(k,v)};const transport={send,receipt};const q=new DecisionQueue(storage,transport,()=>owner);return{q,saved,storage,transport,owner:v=>owner=v};}

test('rapid different cards persist locally without waiting for the first delayed save; sends stay ordered',async()=>{
 const pending=deferred(),calls=[];const f=fixture(async r=>{calls.push(r.request_id);if(calls.length===1)await pending.promise;return ack(r,calls.length)});await f.q.setAccount('A');
 assert.equal(await f.q.enqueue(input(1)),true);assert.equal(await f.q.enqueue(input(2)),true);await tick();assert.deepEqual(calls,['R1']);assert.equal(f.q.getState().records.length,2);
 pending.resolve();await tick();await tick();assert.deepEqual(calls,['R1','R2']);assert.equal(f.q.getState().records.length,0);
});
test('drain waits for queued decisions to be confirmed before a feed-changing judgment',async()=>{
 const pending=deferred(),calls=[];const f=fixture(async r=>{calls.push(r.request_id);if(calls.length===1)await pending.promise;return ack(r,calls.length)});await f.q.setAccount('A');
 await f.q.enqueue(input(1));await f.q.enqueue(input(2));await tick();let finished=false;const draining=f.q.drain().then(result=>{finished=true;return result;});
 await tick();assert.equal(finished,false);pending.resolve();assert.equal(await draining,true);assert.deepEqual(calls,['R1','R2']);assert.equal(f.q.getState().records.length,0);
});
test('drain refuses to proceed when a previous decision has an uncertain result',async()=>{
 const f=fixture(async()=>{throw Error('OFFLINE')});await f.q.setAccount('A');await f.q.enqueue(input(1));
 assert.equal(await f.q.drain(),false);assert.equal(f.q.getState().records[0].phase,'uncertain');
});
test('same-render double activation creates one intention and one request',async()=>{
 const pending=deferred();let calls=0;const f=fixture(async r=>{calls++;await pending.promise;return ack(r)});await f.q.setAccount('A');
 assert.deepEqual(await Promise.all([f.q.enqueue(input(1)),f.q.enqueue({...input(1),request_id:'OTHER'})]),[true,false]);await tick();assert.equal(calls,1);pending.resolve();await tick();
});
test('HTTP rejection is archived with its code and never blocks the next judgment',async()=>{
 let calls=0;const f=fixture(async()=>{calls++;throw{response:{status:409,data:{detail:{code:'decision_changed'}}}}});await f.q.setAccount('A');await f.q.enqueue(input(1));
 assert.equal(await f.q.drain(),true);assert.equal(calls,1);assert.equal(f.q.getState().records.length,0);
 const rejected=f.q.getState().history[0];assert.equal(rejected.phase,'rejected');assert.equal(rejected.backend_code,'decision_changed');assert.equal(rejected.http_status,409);
});
test('lost response after commit reconciles the immutable receipt without another mutation',async()=>{
 const receipts=new Map();let sends=0;const f=fixture(async r=>{sends++;receipts.set(r.request_id,ack(r));throw Error('RESPONSE_LOST')},async id=>receipts.get(id));await f.q.setAccount('A');await f.q.enqueue(input(1));await tick();assert.equal(f.q.getState().records[0].phase,'uncertain');await f.q.reconcile();assert.equal(sends,1);assert.equal(f.q.getState().records.length,0);
});
test('reload preserves an uncertain intention and does not automatically replay it',async()=>{
 let sends=0;const f=fixture(async()=>{sends++;throw Error('OFFLINE')});await f.q.setAccount('A');await f.q.enqueue(input(1));await tick();
 const restored=new DecisionQueue(f.storage,f.transport,()=> 'A');await restored.setAccount('A');await tick();assert.equal(sends,1);assert.equal(restored.getState().records[0].request_id,'R1');assert.equal(restored.getState().records[0].phase,'uncertain');
 await restored.retry('R1');await tick();assert.equal(sends,2);assert.equal(restored.getState().records[0].request_id,'R1');
});
test('account change retains A data and ignores its late response; no A payload is sent with B identity',async()=>{
 const delayed=deferred(),calls=[];const f=fixture(async(r,account)=>{calls.push([r.request_id,account]);if(account==='A')await delayed.promise;return ack(r)});await f.q.setAccount('A');await f.q.enqueue(input(1));await tick();f.owner('B');await f.q.setAccount('B');await f.q.enqueue(input(2));delayed.resolve();await tick();await tick();
 assert.deepEqual(calls,[['R1','A'],['R2','B']]);assert.equal(f.q.getState().account,'B');assert.ok(JSON.parse(f.saved.get('gaas_decisions_v1:A')).some(r=>r.request_id==='R1'));assert.equal(f.q.getState().lastReceipt.request_id,'R2');
});
test('twenty choices are permitted and only the local pending capacity bounds offline work',async()=>{
 const delayed=deferred();const f=fixture(async r=>{await delayed.promise;return ack(r)});await f.q.setAccount('A');for(let i=0;i<24;i++)assert.equal(await f.q.enqueue(input(i)),true);assert.equal(await f.q.enqueue(input(25)),false);assert.equal(f.q.getState().records.length,24);
});
test('storage failure starts no network request and does not hide an unrecorded card',async()=>{
 let calls=0;const f=fixture(async r=>{calls++;return ack(r)});await f.q.setAccount('A');f.storage.setItem=async()=>{throw Error('STORAGE_FAILED')};assert.equal(await f.q.enqueue(input(1)),false);await tick();assert.equal(calls,0);assert.equal(f.q.getState().records.length,0);assert.ok(f.q.getState().error);
});

test('reconciliation checks the active request and skips historical rejections',async()=>{
 let sends=0;const f=fixture(async()=>{sends++;throw Error('must not send')});const records=['uncertain','rejected'].map((phase,i)=>({...input(i),phase}));f.saved.set('gaas_decisions_v1:A',JSON.stringify(records));await f.q.setAccount('A');
 assert.equal(sends,0);assert.deepEqual(f.q.getState().records,[records[0]]);assert.deepEqual(f.q.getState().history,[records[1]]);
 assert.equal(f.q.getState().receiptChecks.R0.status,404);assert.equal(f.q.getState().receiptChecks.R1,undefined);
 assert.equal(await f.q.drain(),false);
 await f.q.verifyArchived('R1');assert.equal(sends,0);assert.equal(f.q.getState().receiptChecks.R1.status,404);assert.equal(f.q.getState().history.length,1);
});
test('queued confirmations reconcile at startup and archived confirmations require an explicit read',async()=>{
 let sends=0;const f=fixture(async()=>{sends++;throw Error('must not send')},async id=>ack(input(Number(id.slice(1)))));f.saved.set('gaas_decisions_v1:A',JSON.stringify([{...input(1),phase:'queued'},{...input(2),phase:'rejected'}]));await f.q.setAccount('A');await tick();assert.equal(sends,0);assert.equal(f.q.getState().records.length,0);assert.equal(f.q.getState().reconciledCount,1);
 assert.equal(f.q.getState().history.length,1);await f.q.verifyArchived('R2');assert.equal(sends,0);assert.equal(f.q.getState().history.length,0);assert.equal(f.q.getState().reconciledCount,2);
});
test('two archived choices survive reload with the full active capacity and no automatic reads',async()=>{
 const pending=deferred();let reads=0;
 const f=fixture(async r=>{await pending.promise;return ack(r);},async()=>{reads++;throw{response:{status:404}};});
 const history=[1,2].map(n=>({...input(n,'OLD'),phase:'rejected'}));
 f.saved.set('gaas_decisions_v1:A',JSON.stringify(history));
 await f.q.setAccount('A');assert.equal(await f.q.drain(),true);
 assert.deepEqual(f.q.getState().history,history);assert.equal(reads,0);
 for(let i=0;i<24;i++)assert.equal(await f.q.enqueue(input(i)),true);
 assert.equal(await f.q.enqueue(input(25)),false);
 pending.resolve();await f.q.drain();
 assert.deepEqual(JSON.parse(f.saved.get('gaas_decisions_v1:A')),history);
});
test('an uncertain retry cannot run after a receipt check reports an auth failure',async()=>{
 let sends=0;const f=fixture(async()=>{sends++;throw Error('unexpected');},async()=>{throw{response:{status:401}};});
 f.saved.set('gaas_decisions_v1:A',JSON.stringify([{...input(1),phase:'uncertain'}]));
 await f.q.setAccount('A');await f.q.retry('R1');assert.equal(sends,0);assert.equal(f.q.getState().records[0].phase,'uncertain');
});
test('authentication and malformed receipts stay visible and never remove an unconfirmed payload',async()=>{
 const f=fixture(async()=>{throw Error('must not send')},async()=>{throw{response:{status:401}}});const record={...input(1),phase:'uncertain'};f.saved.set('gaas_decisions_v1:A',JSON.stringify([record]));await f.q.setAccount('A');assert.deepEqual(f.q.getState().records,[record]);assert.equal(f.q.getState().receiptChecks.R1.status,401);f.transport.receipt=async()=>({interaction_saved:true,request_id:'WRONG',guided_session:{id:'S'}});await f.q.reconcile();assert.deepEqual(f.q.getState().records,[record]);assert.equal(f.q.getState().receiptChecks.R1.status,'invalid_confirmation');
});
test('simultaneous receipt checks share a read and never replay an uncertain decision',async()=>{
 const delayed=deferred();let calls=0,sends=0;const f=fixture(async()=>{sends++;throw Error()},async()=>{calls++;await delayed.promise;throw{response:{status:404}}});await f.q.setAccount('A');f.saved.set('gaas_decisions_v1:A',JSON.stringify([{...input(1),phase:'uncertain'}]));await f.q.setAccount(undefined);const loading=f.q.setAccount('A');await tick();const reading=f.q.reconcile();delayed.resolve();await Promise.all([loading,reading]);assert.equal(calls,1);assert.equal(sends,0);
});

test('a failed admission during a previous receipt neither sends nor reappears after reload',async()=>{
 const pending=deferred(),admission=deferred(),started=deferred(),calls=[];
 const f=fixture(async r=>{calls.push(r.request_id);if(r.request_id==='R1')await pending.promise;return ack(r)});
 await f.q.setAccount('A');
 await f.q.enqueue(input(1));await tick();
 const write=f.storage.setItem;
 let second;
 f.storage.setItem=async(k,v)=>{
  if(v==='[]'&&!second)second=f.q.enqueue(input(2));
  if(JSON.parse(v).some(r=>r.request_id==='R2'&&r.phase==='queued')){started.resolve();await admission.promise;}
  return write(k,v);
 };
 pending.resolve();await started.promise;await tick();
 const sentDuringWrite=calls.includes('R2');
 admission.reject(Error('STORAGE_FAILED'));
 assert.equal(await second,false);await tick();
 assert.equal(sentDuringWrite,false);assert.deepEqual(calls,['R1']);
 assert.equal(f.q.getState().lastReceipt.request_id,'R1');
 assert.equal(JSON.parse(f.saved.get('gaas_decisions_v1:A')).length,0);
 const restored=new DecisionQueue(f.storage,f.transport,()=> 'A');
 await restored.setAccount('A');assert.equal(await restored.drain(),true);
 assert.deepEqual(calls,['R1']);
});
