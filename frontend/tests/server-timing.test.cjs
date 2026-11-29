const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const name=path.resolve(__dirname,'../services',file+'.ts'),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,name);return m.exports;}
const {serverTiming}=load('server-timing');
test('Chat and decision phases share their existing operation ID, without logging other payloads',()=>{
 const {operationIdFromPayload}=load('server-timing'),request_id='00000000-0000-4000-8000-000000000001';
 for(const route of ['/swipes','/swipes/consumption','/discovery/chat'])for(const body of [{request_id},JSON.stringify({request_id})])assert.equal(operationIdFromPayload(route,body),request_id);
 for(const [route,body] of [['/auth/login',{request_id}],['/discovery/chat','bad JSON'],['/discovery/chat',{request_id:'PRIVATE'}]])assert.equal(operationIdFromPayload(route,body),undefined);
});
test('server durations remain distinct from client elapsed time and nested spans',()=>{
 assert.deepEqual(serverTiming('app;dur=140.1,db;dur=61,db_acquire;dur=19.2,catalog;dur=45,ranking;dur=8,readiness;dur=2'),{server_ms:140.1,query_ms:61,acquire_ms:19.2,catalog_ms:45,ranking_ms:8,readiness_ms:2});
});
test('unrecognized headers and nonfinite, negative or descriptive fields never enter diagnostics',()=>{
 for(const value of [null,{},42,undefined,'unknown;dur=10,app;desc="PRIVATE",db;dur=NaN,ranking;dur=-1'])assert.deepEqual(serverTiming(value),{});
 assert.deepEqual(serverTiming('app;dur=Infinity,db;dur=12'),{query_ms:12});
});
test('queue request timing excludes waiting for the durable confirmation write',async()=>{
 const {DecisionQueue}=load('decision-queue');let finishStore,hold=false;const events=[];
 const storage={getItem:async()=>null,setItem:async()=>{if(hold)await new Promise(resolve=>{finishStore=resolve;});}};
 const queue=new DecisionQueue(storage,{receipt:async()=>{},send:async record=>{hold=true;return{interaction_saved:true,request_id:record.request_id,guided_session:{id:'S',decision_count:1}};}},()=> 'TEST',(event,fields)=>events.push({event,...fields}));
 await queue.setAccount('TEST');await queue.enqueue({request_id:'R',content_id:'C',session_id:'S',swipe_type:'right',expected_version:0,title:'TEST ONLY'});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(events.filter(e=>e.event==='decision_storage').length,1);
 assert.equal(events.filter(e=>e.event==='decision_request').length,1);
 assert.equal(typeof finishStore,'function');assert.equal(queue.getState().records.length,0);
 hold=false;finishStore();await new Promise(resolve=>setImmediate(resolve));
});


test('auth locks receipt insertion and commit are correlated durations, never wall-clock stamps',()=>{
 assert.deepEqual(serverTiming('auth;dur=10,account_lock;dur=4,session_lock;dur=3,receipt_insert;dur=2,db_commit;dur=5'),{auth_ms:10,account_lock_ms:4,session_lock_ms:3,receipt_ms:2,commit_ms:5});
});
