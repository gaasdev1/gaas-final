// Controlled local clocks/transports only. No device, HTTP or application writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const name=path.resolve(__dirname,'../services',file+'.ts'),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,name);return m.exports;}
const {DecisionQueue}=load('decision-queue'),{createMatchTiming}=load('diagnostics');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('accepted local decisions, queue wait and confirmed delivery remain separate under a delayed first save',async t=>{
 let now=1000,finish,sent=0;const events=[],saved=new Map();t.mock.method(Date,'now',()=>now);
 const ack=r=>({interaction_saved:true,request_id:r.request_id,guided_session:{id:'S',decision_count:sent,status:'ACTIVE'}});
 const q=new DecisionQueue({getItem:async k=>saved.get(k),setItem:async(k,v)=>saved.set(k,v)},{receipt:async()=>{throw Error('No receipt expected');},send:async r=>{sent++;if(sent===1)await new Promise(resolve=>{finish=resolve});return ack(r);}},()=> 'TEST',(event,fields)=>events.push({event,...fields}));
 await q.setAccount('TEST');const input=n=>({request_id:'R'+n,content_id:'C'+n,session_id:'S',swipe_type:'right',expected_version:0,title:'TEST ONLY',created_at:new Date(now).toISOString()});
 await q.enqueue(input(1));await tick();now=1100;await q.enqueue(input(2));await tick();
 assert.equal(events.filter(e=>e.event==='decision_accepted').length,2);assert.equal(sent,1);assert.equal(events.filter(e=>e.event==='decision_delivery').length,0);
 now=3000;finish();await tick();await tick();
 assert.equal(sent,2);assert.equal(q.getState().records.length,0);
 assert.equal(events.find(e=>e.event==='decision_sending'&&e.request_id==='R2').duration_ms,1900);
 assert.equal(events.find(e=>e.event==='decision_delivery'&&e.request_id==='R1').duration_ms,2000);
});
test('READY arrival and presentation are separate, scoped and emitted once without private scope keys',()=>{
 let now=0;const events=[];const timing=createMatchTiming(()=>now,(event,fields)=>events.push({event,...fields}));
 timing.presented('unreceived',1,8);assert.equal(events.length,0);
 timing.received('PRIVATE_SCOPE',3,8);now=45;timing.received('PRIVATE_SCOPE',3,8);timing.presented('PRIVATE_SCOPE',3,8);timing.presented('PRIVATE_SCOPE',3,8);
 assert.deepEqual(events,[{event:'match_ready_received',revision:3,count:8},{event:'match_presented',revision:3,count:8,duration_ms:45}]);
 assert(!JSON.stringify(events).includes('PRIVATE_SCOPE'));
});


test('scene and usable actions have separate once-only times from the same confirmed READY',()=>{
 let clock=0;const events=[],timing=load('diagnostics').createMatchTiming(()=>clock,(event,fields)=>events.push({event,...fields}));
 timing.received('PRIVATE',2,8,'00000000-0000-4000-8000-000000000001');clock=15;timing.presented('PRIVATE',2,8);clock=30;timing.scene('PRIVATE');clock=4500;timing.actions('PRIVATE');timing.actions('PRIVATE');
 assert.deepEqual(events.map(e=>e.event),['match_ready_received','match_presented','match_scene_started','match_actions_usable']);assert.equal(events[3].duration_ms,4500);assert(!JSON.stringify(events).includes('PRIVATE'));
});

test('actual scene duration excludes pre-scene wait and completion never replays',()=>{
 let clock=0;const events=[],timing=load('diagnostics').createMatchTiming(()=>clock,(event,fields)=>events.push({event,...fields}));timing.received('S',1,8);clock=900;timing.scene('S');clock=5660;timing.completed('S');timing.completed('S');assert.equal(events.at(-1).event,'match_scene_completed');assert.equal(events.at(-1).duration_ms,4760);assert.equal(events.at(-1).presentation_mode,'full');assert.equal(events.filter(e=>e.event==='match_scene_completed').length,1);
});

test('clarification waits for actual intent and session confirmation, with no fabricated answer',()=>{
 let clock=0;const events=[],timing=load('diagnostics').createClarificationTiming(()=>clock,(event,fields)=>events.push({event,...fields}));
 timing.offered(1,'duration',8);timing.offered(1,'duration',8);clock=5;timing.message('REQUEST',1);clock=20;timing.intent('REQUEST',2);
 assert(!events.some(e=>e.event==='clarification_session_confirmed'));clock=25;timing.session(2,8);clock=30;timing.ready(2,8);timing.ready(2,8);
 assert.deepEqual(events.map(e=>e.event),['clarification_offered','clarification_message','clarification_intent_confirmed','clarification_session_confirmed','clarification_ready']);assert.equal(events.at(-1).duration_ms,25);
 timing.reset();clock=40;timing.ready(2,8);assert.equal(events.length,5);
});

test('declared simulated rhythm: four gestures per second, 80ms acknowledgements, no progressive queue growth',async t=>{
 let clock=0,pending=[],count=0,maxQueue=0;const events=[],sent=[];
 t.mock.method(performance,'now',()=>clock);
 const queue=new DecisionQueue({getItem:async()=>null,setItem:async()=>{}},{receipt:async()=>{throw Error('No receipt expected');},send:r=>new Promise(resolve=>{sent.push(r.request_id);pending.push({due:clock+80,resolve,record:r});})},()=> 'TEST_RATE',(event,fields)=>events.push({event,...fields}));
 await queue.setAccount('TEST_RATE');
 for(clock=0;clock<=5500;clock+=10){
  if(clock<5000&&clock%250===0)assert.equal(await queue.enqueue({request_id:'RATE-'+count,content_id:'CARD-'+count++,session_id:'S',swipe_type:'right',expected_version:0,title:'TEST ONLY'}),true);
  for(const item of pending.filter(p=>p.due<=clock))item.resolve({interaction_saved:true,request_id:item.record.request_id,guided_session:{id:'S',decision_count:sent.length,status:'ACTIVE'}});
  pending=pending.filter(p=>p.due>clock);await tick();await tick();maxQueue=Math.max(maxQueue,queue.getState().records.length);
 }
 assert.equal(sent.length,20);assert.equal(new Set(sent).size,20);assert.equal(queue.getState().records.length,0);assert.equal(maxQueue,1);
 assert.equal(events.filter(e=>e.event==='receipt_validated').length,20);assert.equal(events.filter(e=>e.event==='decision_storage').length,20);
 assert(events.filter(e=>e.event==='queue_wait').every(e=>e.duration_ms===0));
});
