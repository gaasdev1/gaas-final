const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),{spawn}=require('node:child_process');
function load(name,resolve){const file=path.resolve(__dirname,'../services',name+'.ts'),m=new Module(file);m.paths=Module._nodeModulePaths(path.dirname(file));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);return m.exports;}
const {BetaAnalytics}=load('beta-analytics'),{DecisionQueue}=load('decision-queue');
const pseudo='b633dca8-7746-4b86-9c75-fbf70aa25007',requestId='048e53d1-979d-4ad0-b91b-df283104fb5c';
const tick=()=>new Promise(r=>setImmediate(r));
const adapter=(transport=async()=>{},enabled=true)=>{const a=new BetaAnalytics(transport,{enabled,build:'test',platform:'web'});a.setIdentity(pseudo);return a;};
test('OFF/no consent/malformed fields never send; privacy allowlist and stable receipts',async()=>{
 let sends=0,events=[];const a=adapter(async rows=>{sends++;events.push(...rows);},false);a.emit('card_viewed');await a.flush();assert.equal(sends,0);a.stop();
 const b=adapter(async rows=>events.push(...rows));b.setIdentity();b.emit('card_viewed');await b.flush();assert.equal(events.length,0);b.setIdentity(pseudo);b.setSearch('PRIVATE_SEARCH','policy-v1');b.emit('action_confirmed',{decision_kind:'like',text:'PRIVATE',token:'PRIVATE',duration_ms:NaN},'response_confirmed',requestId);b.emit('action_confirmed',{},'response_confirmed',requestId);await b.flush();assert.equal(events.filter(e=>e.event_type==='action_confirmed').length,1);assert(!JSON.stringify(events).includes('PRIVATE'));const id=events.find(e=>e.event_type==='action_confirmed').event_id;b.setIdentity(pseudo);b.emit('action_confirmed',{},'response_confirmed',requestId);await b.flush();assert.equal(events.at(-1).event_id,id);b.stop();
});
test('bounded queue plus in-flight, short timeout, finite retries and circuit breaker',async()=>{
 let calls=0;const a=adapter(async()=>{calls++;throw Error('offline');});for(let i=0;i<10000;i++)a.emit('card_viewed',{duration_ms:i});assert(a.snapshot().queued<=64);assert(a.snapshot().bytes<=65536);assert(a.snapshot().dropped>0);await a.flush();await a.flush();await a.flush();assert.equal(calls,3);assert.equal(a.snapshot().queued,0);assert(a.snapshot().pausedUntil>Date.now());a.emit('card_viewed');assert.equal(a.snapshot().queued,0);a.stop();
 const b=adapter((events,signal)=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted')))));b.emit('card_viewed');const started=performance.now(),flight=b.flush();for(let i=0;i<1000;i++)b.emit('card_viewed');assert(b.snapshot().queued+b.snapshot().inflightEvents<=64);assert(b.snapshot().bytes<=65536);await flight;assert(performance.now()-started<1500);assert.equal(b.snapshot().inflight,0);b.stop();
});
test('revocation/account boundary aborts old in-flight, empties queue, no old-owner retry',async()=>{
 let abort=false,sent=[];const a=adapter((events,signal)=>{sent.push(events);return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{abort=true;reject(Error('cancel'));}));});a.emit('card_viewed');const flight=a.flush();a.setIdentity();await flight;assert(abort);assert.equal(a.snapshot().queued,0);assert.equal(a.snapshot().failures,0);a.emit('card_viewed');await a.flush();assert.equal(sent.length,1);a.stop();
});
test('same decision queue paths A/B/C/D yield equivalent receipts, storage and product results',async()=>{
 const results=[];
 for(const mode of ['off','on','unreachable','slow','error','full','malformed']){
  const a=adapter(async(rows,signal)=>{if(['unreachable','error'].includes(mode))throw Error('analytics failure');if(mode==='slow')return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('cancel'))));},mode!=='off');
  if(mode==='full')for(let i=0;i<1000;i++)a.emit('card_viewed');if(mode==='malformed'){a.emit('unknown',{email:'PRIVATE'});a.setSearch({bad:'scope'});a.observeReadiness(false,{bad:'reasons'});a.emit('card_viewed',{duration_ms:NaN,reason:{token:'PRIVATE'}});}
  a.emit('operation_finished',{duration_ms:10});const analyticFlight=a.flush(),productStarted=performance.now();
  let actor='DEDICATED_TEST_ACCOUNT',writes=new Map(),calls=[];const receipt=r=>({interaction_saved:true,request_id:r.request_id,guided_session:{id:'SESSION',decision_count:calls.length,status:'ACTIVE'}});
  const q=new DecisionQueue({getItem:async k=>writes.get(k)||null,setItem:async(k,v)=>writes.set(k,v)},{send:async r=>{calls.push(r.request_id);a.emit('action_confirmed',{},'response_confirmed',r.request_id);return receipt(r);},receipt:async()=>{throw Error('no pending');}},()=>actor);
  await q.setAccount(actor);for(let n=0;n<3;n++){await q.enqueue({request_id:requestId.slice(0,-1)+n,content_id:'CARD'+n,session_id:'SESSION',swipe_type:'right',expected_version:0,title:'TEST ONLY',created_at:'2026-11-30T00:00:00Z'});await tick();await tick();}
  assert.equal(q.getState().records.length,0);results.push({calls,writes:[...writes],lastReceipt:q.getState().lastReceipt});assert(performance.now()-productStarted<700,'product confirms before analytics timeout');a.stop();await analyticFlight;
 }
 for(const result of results)assert.deepEqual(result,results[0]);
});
test('predefined synchronous/heap budgets at saturation (local Node only)',()=>{
 const a=adapter(),durations=[];global.gc?.();const before=process.memoryUsage().heapUsed;
 for(let n=0;n<1000;n++){const t=performance.now();a.emit('operation_finished',{duration_ms:12,operation:'request'});durations.push(performance.now()-t);}global.gc?.();const heap=process.memoryUsage().heapUsed-before,p95=durations.sort((a,b)=>a-b)[Math.ceil(durations.length*.95)-1];assert(p95<=1,'p95 <= 1 ms');if(global.gc)assert(heap<=2*1024*1024,'heap <= 2 MiB');assert(a.snapshot().bytes<=65536);
 const evidence={environment:'Node local; no device claim',samples:durations.length,sync_p95_ms:p95,heap_delta_bytes:global.gc?heap:null,snapshot:a.snapshot()};fs.mkdirSync(path.resolve(__dirname,'../../analytics-beta/evidence'),{recursive:true});fs.writeFileSync(path.resolve(__dirname,'../../analytics-beta/evidence/adapter-budget.json'),JSON.stringify(evidence,null,2));a.stop();
});
async function startService(command,db,extraEnv={}){
 const child=spawn('python',[path.resolve(__dirname,'../../analytics-beta/service.py'),command,'--db',db,'--port','0'],{windowsHide:true,env:{...process.env,...extraEnv},stdio:['ignore','pipe','pipe']});let error='';child.stderr.on('data',b=>error+=b.toString());const url=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{child.kill();reject(Error('startup timeout '+error));},10000);child.stdout.on('data',buffer=>{const match=buffer.toString().match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timeout);resolve(match[0]);}});child.on('error',reject);child.on('exit',code=>{clearTimeout(timeout);reject(Error('service exited '+code+' '+error));});});return{child,url};}
test('dedicated synthetic account: actual adapter → HTTP collector → SQLite → authenticated admin',async()=>{
 const tempRoot=path.resolve(__dirname,'../../analytics-beta/data');fs.mkdirSync(tempRoot,{recursive:true});const temp=fs.mkdtempSync(path.join(tempRoot,'gaas-analytics-')),db=path.join(temp,'test.sqlite3');let collector,admin;const password='TEST_ONLY_PASSWORD_123456';
 try{
  collector=await startService('collector',db,{GAAS_ANALYTICS_ENABLED:'true',GAAS_ANALYTICS_COHORT:'test'});admin=await startService('admin',db,{GAAS_ANALYTICS_ADMIN_PASSWORD:password});
  const batches=[],a=adapter(async(events,signal)=>{batches.push(events);const response=await fetch(collector.url+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({events}),signal});assert.equal(response.status,202);});
  a.setSearch('DEDICATED_SYNTHETIC_SEARCH','test-v1');a.emit('card_viewed');a.emit('action_confirmed',{decision_kind:'like'},'response_confirmed',requestId);a.emit('match_presented');a.emit('proposal_chosen',{},'response_confirmed','126e598b-620d-4db4-94fa-aa54b8dba60e');await a.flush();a.stop();
  const repeat=await fetch(collector.url+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({events:batches[0]})});assert.equal((await repeat.json()).duplicates,5);
  assert.equal((await fetch(admin.url+'/api/report')).status,401);const auth={Authorization:'Basic '+Buffer.from('admin:'+password).toString('base64')};const observed=await(await fetch(admin.url+'/api/report',{headers:auth})).json();assert.equal(observed.active_users,0);const report=await(await fetch(admin.url+'/api/report?cohort=test',{headers:auth})).json();assert.equal(report.active_users,1);assert.equal(report.counts.action_confirmed,1);assert.equal(report.counts.proposal_chosen,1);assert.equal(report.quality.counters_global.duplicates,5);assert.equal(report.choice_time_ms.n,0);assert(report.searches[0].censored_start);
  fs.mkdirSync(path.resolve(__dirname,'../../analytics-beta/evidence'),{recursive:true});fs.writeFileSync(path.resolve(__dirname,'../../analytics-beta/evidence/http-integration.json'),JSON.stringify({source:'synthetic dedicated account; not real app login',events:report.quality.observed_events,duplicates:report.quality.counters_global.duplicates,unauthenticated_status:401,observed_cohort_users:observed.active_users,test_cohort_users:report.active_users,confirmed_actions:report.counts.action_confirmed,confirmed_choices:report.counts.proposal_chosen},null,2));
 }finally{for(const server of [collector,admin])if(server){const exit=new Promise(r=>server.child.once('exit',r));server.child.kill();await exit;}assert.equal(path.dirname(path.resolve(temp)),tempRoot);assert(path.basename(temp).startsWith('gaas-analytics-'));fs.rmSync(temp,{recursive:true,force:true});}
});

test('runtime opt-in is account scoped, versioned to notice, restores scope and revokes immediately',async()=>{
 const old={...process.env};process.env.EXPO_PUBLIC_ANALYTICS_ENABLED='true';process.env.EXPO_PUBLIC_ANALYTICS_URL='http://127.0.0.1:8765';process.env.EXPO_PUBLIC_ANALYTICS_NOTICE_URL='https://example.invalid/notice-v1';
 const values=new Map(),storage={getItem:async k=>values.get(k)||null,setItem:async(k,v)=>values.set(k,v),removeItem:async k=>values.delete(k)};
 let observer;const runtime=load('beta-analytics-runtime',n=>n==='react-native'?{Platform:{OS:'web'}}:n==='@react-native-async-storage/async-storage'?{default:storage}:n==='./beta-analytics'?load('beta-analytics'):n==='./diagnostics'?{setBetaObserver:value=>observer=value}:undefined),prefs=runtime.analyticsPreferences,a=runtime.betaAnalytics;
 try{
  assert(runtime.analyticsAvailable);assert(observer);await prefs.setOwner('ACCOUNT_A');assert.equal(prefs.getSnapshot(),false);a.setSearch('EXISTING_SEARCH','policy-v1');await prefs.setConsent(true);assert.equal(prefs.getSnapshot(),true);assert.equal(a.snapshot().queued,1);observer('message_sent',{operation_id:requestId});assert.equal(a.snapshot().queued,2);
  await prefs.setOwner('ACCOUNT_B');assert.equal(prefs.getSnapshot(),false);assert.equal(a.snapshot().queued,0);await prefs.setOwner('ACCOUNT_A');assert.equal(prefs.getSnapshot(),true);await prefs.setConsent(false);assert.equal(prefs.getSnapshot(),false);assert.equal(a.snapshot().queued,0);await prefs.setOwner('ACCOUNT_B');await prefs.setOwner('ACCOUNT_A');assert.equal(prefs.getSnapshot(),false);
 }finally{a.stop();for(const k of ['EXPO_PUBLIC_ANALYTICS_ENABLED','EXPO_PUBLIC_ANALYTICS_URL','EXPO_PUBLIC_ANALYTICS_NOTICE_URL'])if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}
});
test('response hooks ignore taps and unconfirmed payloads; recovered receipts deduplicate',async()=>{
 const previous={...process.env};process.env.EXPO_PUBLIC_ANALYTICS_ENABLED='true';process.env.EXPO_PUBLIC_ANALYTICS_URL='http://127.0.0.1:8765';process.env.EXPO_PUBLIC_ANALYTICS_NOTICE_URL='https://example.invalid/notice-v1';const runtime=load('beta-analytics-runtime',n=>n==='react-native'?{Platform:{OS:'web'}}:n==='@react-native-async-storage/async-storage'?{default:{}}:n==='./beta-analytics'?load('beta-analytics'):n==='./diagnostics'?{setBetaObserver:()=>{}}:undefined);const a=runtime.betaAnalytics,events=[];a.transport=async rows=>events.push(...rows);
 try{
  a.setIdentity(pseudo);runtime.observeBetaResponse('/swipes','post',{interaction_saved:false,request_id:requestId});assert.equal(a.snapshot().queued,0);const receipt={interaction_saved:true,request_id:requestId,decision_kind:'watched_liked'};runtime.observeBetaResponse('/swipes','post',receipt);runtime.observeBetaResponse('/swipes/requests/'+requestId,'get',receipt);runtime.observeBetaError('/swipes','post',0);await a.flush();assert.equal(events.filter(e=>e.event_type==='action_confirmed').length,1);assert.equal(events.filter(e=>e.event_type==='rating_declared').length,1);assert.equal(events.filter(e=>e.event_type==='request_uncertain').length,1);
 }finally{a.stop();for(const k of ['EXPO_PUBLIC_ANALYTICS_ENABLED','EXPO_PUBLIC_ANALYTICS_URL','EXPO_PUBLIC_ANALYTICS_NOTICE_URL'])if(previous[k]===undefined)delete process.env[k];else process.env[k]=previous[k];}
});


test('merged queue drain waits for a product receipt independently of failed analytics and preserves uncertainty',async()=>{
 const a=adapter(async()=>{throw Error('TEST analytics unavailable');});a.emit('operation_finished');await a.flush();
 let finish,sends=0;const response=new Promise(resolve=>finish=resolve),memory=new Map();
 const input={request_id:requestId,content_id:'TEST_CARD',session_id:'TEST_SESSION',swipe_type:'right',expected_version:0,title:'TEST ONLY',created_at:'2026-12-01T00:00:00Z'};
 const storage={getItem:async k=>memory.get(k)||null,setItem:async(k,v)=>memory.set(k,v)};
 const q=new DecisionQueue(storage,{send:async()=>{sends++;return response;},receipt:async()=>undefined},()=> 'TEST_OWNER');
 await q.setAccount('TEST_OWNER');await q.enqueue(input);let drained=false;const drain=q.drain().then(value=>{drained=true;return value;});await tick();assert.equal(drained,false);
 finish({interaction_saved:true,request_id:requestId,guided_session:{id:'TEST_SESSION'}});assert.equal(await drain,true);assert.equal(sends,1);assert.equal(q.getState().records.length,0);
 const uncertain=new DecisionQueue({getItem:async()=>null,setItem:async()=>{}},{send:async()=>{throw Error('TEST timeout');},receipt:async()=>undefined},()=> 'TEST_OWNER');
 await uncertain.setAccount('TEST_OWNER');await uncertain.enqueue(input);assert.equal(await uncertain.drain(),false);assert.equal(uncertain.getState().records[0].request_id,requestId);assert.equal(uncertain.getState().records.length,1);a.stop();
});
