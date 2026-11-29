// Virtual time and synthetic transport only. Delays match measured remote
// ranges; these tests do not claim remote throughput or recommender quality.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/decision-queue.ts'),m=new Module(file);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);const {DecisionQueue}=m.exports;
const tick=()=>new Promise(r=>setImmediate(r));
const input=i=>({request_id:'R'+i,content_id:'C'+i,session_id:'S',swipe_type:'right',expected_version:0,title:'TEST ONLY'});
for(const delay of [1400,3800])test(`4 gestures/s with ${delay}ms acknowledgements: queue grows honestly, drains in order with unique receipts`,async t=>{
 let clock=0,pending=[],maximum=0;const sent=[],ledger=new Map(),saved=new Map(),events=[];t.mock.method(performance,'now',()=>clock);
 const storage={getItem:async k=>saved.get(k)||null,setItem:async(k,v)=>saved.set(k,v)};
 const transport={receipt:async id=>{if(!ledger.has(id))throw{response:{status:404}};return ledger.get(id);},send:r=>new Promise(resolve=>{sent.push(r.request_id);pending.push({at:clock+delay,r,resolve});})};
 const q=new DecisionQueue(storage,transport,()=> 'TEST',(event,fields)=>events.push({event,...fields}));await q.setAccount('TEST');
 for(clock=0;clock<=20*delay+1000;clock+=50){
  if(clock<5000&&clock%250===0)assert.equal(await q.enqueue(input(clock/250)),true);
  for(const flight of pending.filter(x=>x.at<=clock)){const ack={interaction_saved:true,request_id:flight.r.request_id,guided_session:{id:'S',decision_count:ledger.size+1,status:ledger.size+1>=8?'READY':'ACTIVE'}};ledger.set(flight.r.request_id,ack);flight.resolve(ack);}
  pending=pending.filter(x=>x.at>clock);await tick();await tick();maximum=Math.max(maximum,q.getState().records.length);
  if(clock<delay)assert.equal(q.getState().lastReceipt,undefined);
  if(q.getState().lastReceipt?.guided_session.status==='READY')assert(ledger.size>=8);
 }
 assert.deepEqual(sent,Array.from({length:20},(_,i)=>'R'+i));assert.equal(ledger.size,20);assert.equal(q.getState().records.length,0);assert(maximum>10);assert.equal(events.filter(e=>e.event==='receipt_validated').length,20);
 console.log('QUEUE_SIMULATION '+JSON.stringify({delay_ms:delay,gestures_per_second:4,accepted:20,maximum_pending:maximum,drain_budget_ms:20*delay+1000,unique_receipts:ledger.size}));
});

test('reload after commit before lost acknowledgement reconciles, preserves ID and never resends the uncertain write',async()=>{
 const saved=new Map(),ledger=new Map(),calls=[];let finish;
 const storage={getItem:async k=>saved.get(k)||null,setItem:async(k,v)=>saved.set(k,v)};
 const transport={receipt:async id=>{if(!ledger.has(id))throw{response:{status:404}};return ledger.get(id);},send:async record=>{calls.push(record.request_id);const ack={interaction_saved:true,request_id:record.request_id,guided_session:{id:'S',decision_count:1,status:'ACTIVE'}};ledger.set(record.request_id,ack);await new Promise(resolve=>finish=resolve);return ack;}};
 const original=new DecisionQueue(storage,transport,()=> 'TEST');await original.setAccount('TEST');await original.enqueue(input(1));await tick();await original.setAccount(undefined);
 const restored=new DecisionQueue(storage,transport,()=> 'TEST');await restored.setAccount('TEST');assert.equal(restored.getState().records.length,0);assert.equal(restored.getState().lastReceipt.request_id,'R1');finish();await tick();assert.deepEqual(calls,['R1']);
});
