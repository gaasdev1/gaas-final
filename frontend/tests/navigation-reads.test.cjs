// Actual Axios adapter/interceptors/session manager; all HTTP is test transport.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript'),axios=require('axios');
function load(name,resolve){const file=path.resolve(__dirname,'../services/'+name+'.ts'),m=new Module(file);m.paths=Module._nodeModulePaths(path.dirname(file));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,file);return m.exports;}
const {SessionManager}=load('session-manager'),interceptors=load('session-api'),{ScopedReads}=load('scoped-reads');
const tick=()=>new Promise(r=>setImmediate(r));
async function fixture(){
 const calls=[],storage=new Map();let pending;
 const adapter=async config=>{
  calls.push(config.url);if(pending&&config.url==='/profile/taste')await pending;
  const owner=String(config.headers.Authorization).endsWith('B')?'B':'A';
  const data=config.url==='/profile'?{id:owner,onboarding_completed:true}:config.url==='/discovery/bootstrap'?{config:{ready:true},state:{feed_revision:1},page:{items:[]},guided_session:{status:'READY'}}:config.url.startsWith('/sessions/')?{id:'TEST_SESSION',status:'READY'}:{owner};
  return{data:JSON.stringify(data),status:200,statusText:'OK',headers:{},config};
 };
 const old=axios.defaults.adapter;axios.defaults.adapter=adapter;
 const users=load('user-data');
 let mod;
 try{mod=load('api',n=>n==='./beta-analytics-runtime'?{observeBetaResponse(){},observeBetaError(){}}:n==='react-native'?{Platform:{OS:'web'}}:n==='./diagnostics'?{recordUIEvent(){}}:n==='./server-timing'?{serverTiming:()=>({}),operationIdFromPayload:()=>undefined}:n==='./user-data'?users:n==='./session-storage'?{sessionStorage:{getItem:async k=>storage.get(k),setItem:async(k,v)=>storage.set(k,v),removeItem:async k=>storage.delete(k)}}:n==='./session-manager'?{SessionManager}:n==='./session-api'?interceptors:n==='./scoped-reads'?{ScopedReads}:undefined);}finally{axios.defaults.adapter=old;}
 await mod.authSession.initialize();await mod.authSession.accept({access_token:'TEST_ONLY_A',user_id:'A',expires_at:Math.floor(Date.now()/1000)+3600});
 return{...mod,calls,hold:()=>{let resolve;pending=new Promise(r=>resolve=r);return()=>{resolve();pending=undefined;};}};
}
test('real adapter reuses navigation reads but strips READY; session reads remain fresh',async()=>{
 const h=await fixture();
 const first=await h.api.get('/discovery/bootstrap');assert.equal(first.data.guided_session.status,'READY');
 const second=await h.api.get('/discovery/bootstrap');assert.equal(second.data.guided_session,undefined);
 assert.equal(h.calls.filter(x=>x==='/discovery/bootstrap').length,1);
 await h.api.get('/sessions/TEST');await h.api.get('/sessions/TEST');assert.equal(h.calls.filter(x=>x==='/sessions/TEST').length,2);
 await h.api.get('/discovery/bootstrap',{gaasFresh:true});assert.equal(h.calls.filter(x=>x==='/discovery/bootstrap').length,2);
});
test('concurrent observers share a request, mutations invalidate and logout hides cached data',async()=>{
 const h=await fixture(),release=h.hold();const a=h.api.get('/profile/taste'),b=h.api.get('/profile/taste');await tick();release();await Promise.all([a,b]);assert.equal(h.calls.filter(x=>x==='/profile/taste').length,1);
 await h.api.post('/discovery/preferences',{});await h.api.get('/profile/taste');assert.equal(h.calls.filter(x=>x==='/profile/taste').length,2);
 await h.authSession.expire();await assert.rejects(h.api.get('/profile/taste'));
});
test('late account A request never reaches B and navigation data is not shared across identities',async()=>{
 const h=await fixture(),release=h.hold();const a=h.api.get('/profile/taste');const rejected=assert.rejects(a);await tick();
 await h.authSession.accept({access_token:'TEST_ONLY_B',user_id:'B',expires_at:Math.floor(Date.now()/1000)+3600});release();await rejected;
 const b=await h.api.get('/profile/taste');assert.equal(b.data.owner,'B');assert.equal(h.calls.filter(x=>x==='/profile/taste').length,2);
});
