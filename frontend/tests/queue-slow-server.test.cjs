const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/decision-queue.ts'),m=new Module(file);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);const{DecisionQueue}=m.exports;
const tick=()=>new Promise(r=>setImmediate(r));
test('twenty fast gestures queue in order while each server confirmation costs 3800 virtual ms',async()=>{
 const values=new Map(),storage={getItem:async k=>values.get(k),setItem:async(k,v)=>values.set(k,v)};
 const receipts=new Map(),sent=[],feedback=[],waiting=[];let confirmed=0,virtual=0;
 const transport={send:r=>{sent.push(r.request_id);return new Promise(resolve=>waiting.push(()=>{virtual+=3800;confirmed++;const ack={interaction_saved:true,request_id:r.request_id,guided_session:{id:'S',decision_count:confirmed,status:confirmed>=10?'READY':'ACTIVE'}};receipts.set(r.request_id,ack);resolve(ack);}));},receipt:async id=>{if(!receipts.has(id))throw{response:{status:404}};return receipts.get(id);}};
 const q=new DecisionQueue(storage,transport,()=> 'TEST_A');await q.setAccount('TEST_A');
 for(let i=0;i<20;i++){const started=performance.now();assert.equal(await q.enqueue({request_id:'R'+i,content_id:'C'+i,session_id:'S',swipe_type:i%2?'left':'right',expected_version:0,title:'TEST ONLY'}),true);feedback.push(performance.now()-started);}
 await tick();assert.equal(sent.length,1);assert.equal(q.getState().records.length,20);assert.equal(q.getState().lastReceipt,undefined);
 for(let i=0;i<20;i++){assert.equal(waiting.length,1);waiting.shift()();await tick();await tick();assert.equal(q.getState().lastReceipt.guided_session.decision_count,i+1);if(i<9)assert.notEqual(q.getState().lastReceipt.guided_session.status,'READY');}
 assert.deepEqual(sent,Array.from({length:20},(_,i)=>'R'+i));assert.equal(receipts.size,20);assert.equal(q.getState().records.length,0);assert.equal(virtual,76000);
 const p95=[...feedback].sort((a,b)=>a-b)[18];assert(p95<100);console.info('TEST_ONLY_QUEUE',JSON.stringify({n:20,local_accept_p95_ms:p95,virtual_server_total_ms:virtual,confirmed:receipts.size,duplicates:sent.length-new Set(sent).size}));
 // Reload reads the reconciled snapshot and sends nothing again.
 const reload=new DecisionQueue(storage,transport,()=> 'TEST_A');await reload.setAccount('TEST_A');await tick();assert.equal(reload.getState().records.length,0);assert.equal(sent.length,20);
});
