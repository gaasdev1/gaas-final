// Actual guided hook, controlled transport and React lifecycle; no real accounts.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function load(name,resolve){const file=path.resolve(__dirname,'..',name),m=new Module(file);m.paths=Module._nodeModulePaths(path.dirname(file));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);return m.exports;}
const helpers=load('services/guided-state.ts');
const ready={id:'TEST_S',category:'movie',feed_revision:1,status:'READY',persisted_status:'READY',presentable:true,readiness:{ready:true},updated_at:'2026-11-27T10:00:00Z',validated_at:'2026-11-27T10:00:01Z',decision_count:8,final_items:[{id:'TEST_C'}]};
function harness(){
 let cursor=0,cells=[],effects=[],pending=[],revision=1,reply,fail;const calls=[];
 const react={useRef:v=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return[cells[i],next=>{cells[i]=typeof next==='function'?next(cells[i]):next;}];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const stale={...ready,status:'ACTIVE',presentable:false,readiness:{ready:false},final_items:[],validated_at:'2026-11-27T10:00:03Z',result_notice:'TEST obsolete'};
 const api={post:(url)=>{calls.push(['POST',url]);return new Promise((a,b)=>{reply=a;fail=b;});},get:async url=>{calls.push(['GET',url]);return {data:stale};}};
 const authSession={revision:1,getState:()=>({profile:{id:'TEST_A'}})};
 const {useGuided}=load('services/guided.ts',n=>n==='./diagnostics'?{clarificationTiming:{session:()=>{}}}:n==='react'?react:n==='./api'?{api,authSession}:n==='./decision-sync'?{useDecisionQueue:()=>({records:[]})}:n==='./guided-state'?helpers:undefined);
 const render=()=>{cursor=0;const result=useGuided({feed_revision:revision,intent:{category:'movie'}},true,{...ready,feed_revision:revision,id:revision===1?'TEST_S':'TEST_NEW'});const work=pending;pending=[];work.forEach(fn=>fn());return result;};
 return{render,calls,ready:()=>{render();return render();},reject:code=>fail({response:{status:409,data:{detail:{code}}}}),disconnect:()=>fail(new Error('TEST network')),answer:()=>reply({data:{...ready,status:'CHOSEN',chosen_content_id:'TEST_C',updated_at:'2026-11-27T10:00:04Z'}}),switch:()=>{revision=2;render();return render();}};
}
test('a definitively obsolete choice rereads authenticated state and never resends the decision',async()=>{
 const h=harness(),d=h.ready(),flight=d.finish('TEST_C');h.reject('result_obsolete');await flight;const result=h.render();
 assert.deepEqual(h.calls,[['POST','/sessions/TEST_S/choose'],['GET','/sessions/TEST_S']]);assert.equal(result.session.status,'ACTIVE');assert.equal(helpers.resultAvailable(result.session,1),false);assert.match(result.choiceError,/proposte sono cambiate/);assert.equal(result.choiceUncertain,false);
});
test('an uncertain choice is preserved without an automatic resend or an assertion of failed persistence',async()=>{
 const h=harness(),flight=h.ready().finish('TEST_C');h.disconnect();await flight;const result=h.render();
 assert.equal(result.choiceUncertain,true);assert.equal(result.choiceError,'La scelta è da verificare.');assert.equal(result.session.status,'READY');
 await result.finish('TEST_C');assert.deepEqual(h.calls,[['POST','/sessions/TEST_S/choose']]);
});
test('a late choice response cannot replace the new search',async()=>{
 const h=harness(),flight=h.ready().finish('TEST_C');h.switch();h.answer();await flight;const result=h.render();
 assert.equal(result.session.id,'TEST_NEW');assert.equal(result.session.feed_revision,2);assert.equal(result.session.status,'READY');assert.equal(h.calls.length,1);
});
