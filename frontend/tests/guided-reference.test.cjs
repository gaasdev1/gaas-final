const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
function load(name,resolve){const file=path.resolve(__dirname,'../services/'+name+'.ts'),m=new Module(file);m.paths=Module._nodeModulePaths(path.dirname(file));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);return m.exports;}
const stateView=load('guided-state'),tick=()=>new Promise(r=>setImmediate(r));
function harness(){
 let dataEpoch=0,cursor=0,cells=[],effects=[],pending=[],resolve;const requests=[];const queue={records:[],lastReceipt:undefined};
 const react={useRef:v=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return[cells[i],next=>cells[i]=typeof next==='function'?next(cells[i]):next];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const api={get:async route=>{requests.push(route);return new Promise(r=>resolve=r);},post:async()=>assert.fail('Reference does not create or choose a session')};
 const authSession={revision:1,getState:()=>({profile:{id:'TEST_A'}})};
 const hook=load('guided',n=>n==='react'?react:n==='./api'?{api,authSession,navigationReadEpoch:()=>dataEpoch}:n==='./decision-sync'?{useDecisionQueue:()=>queue}:n==='./diagnostics'?{clarificationTiming:{session(){}}}:n==='./guided-state'?stateView:undefined).useGuided;
 const reference={id:'S',category:'movie',feed_revision:1,decision_count:0,status:'VALIDATING',final_items:[],presentable:false,result_kind:null,chosen_content_id:null};
 const render=(enabled=true)=>{cursor=0;const r=hook({feed_revision:1,intent:{category:'movie'}},enabled,reference),work=pending;pending=[];work.forEach(fn=>fn());return r;};
 return{render,queue,requests,changeData:()=>dataEpoch++,answer:data=>resolve({data}),reference};
}
test('owned reference permits pending gestures but can never present a Match before fresh verification',async()=>{
 const h=harness();h.render();const pending=h.render();assert.equal(pending.busy,false);assert.equal(pending.session.status,'VALIDATING');assert.equal(stateView.resultAvailable(pending.session,1),false);
 assert.deepEqual(h.requests,['/sessions/S']);
 h.answer({...h.reference,status:'READY',presentable:true,final_items:[{id:'FILM'}],readiness:{ready:true},updated_at:'2026-12-05T10:00:02Z'});await tick();assert.equal(stateView.resultAvailable(h.render().session,1),true);
});
test('late background validation cannot overwrite newer confirmed decisions or revive an exited scope',async()=>{
 const h=harness();h.render();h.render();h.queue.lastReceipt={guided_session:{...h.reference,status:'ACTIVE',decision_count:3,updated_at:'2026-12-05T10:00:03Z'}};h.render();h.render();
 h.answer({...h.reference,status:'ACTIVE',decision_count:0,updated_at:'2026-12-05T10:00:01Z'});await tick();assert.equal(h.render().session.decision_count,3);
 const exited=harness();exited.render();exited.render();exited.render(false);exited.answer({...exited.reference,status:'READY',presentable:true,final_items:[{id:'FILM'}],readiness:{ready:true}});await tick();assert.equal(exited.render(false).session,undefined);
});
test('a historical READY receipt cannot promote an unverified navigation reference',()=>{
 const h=harness();h.queue.lastReceipt={guided_session:{...h.reference,status:'READY',presentable:true,final_items:[{id:'OLD'}],readiness:{ready:true},updated_at:'2026-12-05T09:00:00Z'}};
 h.render();const view=h.render();assert.equal(view.session.status,'VALIDATING');assert.equal(stateView.resultAvailable(view.session,1),false);
});

test('presentation consumes the freshly verified response once; changed data or an older response forces another authenticated read',async()=>{
 for(const invalidation of ['consumed','mutation','age']){
  const h=harness();h.render();h.render();const ready={...h.reference,status:'READY',presentable:true,final_items:[{id:'FILM'}],readiness:{ready:true},updated_at:'2026-12-05T10:00:02Z'};
  h.answer(ready);await tick();const view=h.render();
  const oldNow=Date.now;
  try{
   if(invalidation==='consumed'){assert.equal(await view.verifyPresentation(()=>true),ready);assert.equal(h.requests.length,1);}
   if(invalidation==='mutation')h.changeData();
   if(invalidation==='age')Date.now=()=>oldNow()+1500;
   const verified=view.verifyPresentation(()=>true);assert.equal(h.requests.length,2);h.answer(ready);await verified;
  }finally{Date.now=oldNow;}
 }
});

test('returning to the same search validates in background without making gestures busy or retaining old READY',async()=>{
 const h=harness();h.reference.validation_scope=1;h.render();h.render();
 h.answer({...h.reference,status:'READY',presentable:true,final_items:[{id:'FILM'}],readiness:{ready:true},updated_at:'2026-12-05T10:00:02Z'});await tick();assert(stateView.resultAvailable(h.render().session,1));
 h.reference.validation_scope=2;h.render();const returning=h.render();assert.equal(h.requests.length,2);assert.equal(returning.busy,false);assert.equal(returning.session.status,'VALIDATING');assert.equal(stateView.resultAvailable(returning.session,1),false);
 h.answer({...h.reference,status:'ACTIVE',presentable:false});await tick();assert.equal(h.render().session.status,'ACTIVE');
});

test('persisted READY and CHOSEN references skip the background read and verify only when opened',async()=>{
 for(const status of ['READY','CHOSEN']){
  const h=harness();h.reference.persisted_status=status;h.reference.validation_scope=1;
  h.render();let view=h.render();assert.equal(h.requests.length,0);
  assert(stateView.hasDeferredResult(view.session));assert(!stateView.resultAvailable(view.session,1));
  const loaded=view.reload();assert.equal(h.requests.length,1);
  h.answer({...h.reference,status,presentable:true,final_items:[{id:'FILM'}],readiness:{ready:true}});
  await loaded;view=h.render();assert(stateView.resultAvailable(view.session,1));
  h.reference.validation_scope=2;h.render();view=h.render();
  assert.equal(h.requests.length,1);assert(!stateView.resultAvailable(view.session,1));
 }
});

test('a deferred result accepts only a new confirmed receipt from the matching search',()=>{
 const h=harness();h.reference.persisted_status='READY';
 h.queue.lastReceipt={interaction_saved:true,guided_session:{...h.reference,status:'READY',presentable:true,final_items:[{id:'OLD'}],readiness:{ready:true}}};
 h.render();assert.equal(h.render().session.status,'VALIDATING');
 h.queue.lastReceipt={interaction_saved:true,guided_session:{...h.reference,status:'ACTIVE',feed_revision:2}};
 h.render();assert.equal(h.render().session.status,'VALIDATING');
 h.queue.lastReceipt={interaction_saved:true,guided_session:{...h.reference,status:'ACTIVE',decision_count:9}};
 h.render();assert.equal(h.render().session.status,'ACTIVE');assert.equal(h.render().session.decision_count,9);
 assert.equal(h.requests.length,0);
});
