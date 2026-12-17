const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),Module=require('module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/scoped-reads.ts'),m=new Module(file);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {ScopedReads}=m.exports,tick=()=>new Promise(r=>setImmediate(r));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};};
test('concurrent reads share one request; warm navigation is bounded and explicit reload is fresh',async()=>{
 let now=0,calls=0;const cache=new ScopedReads(()=>now),wait=deferred();
 const load=()=>{calls++;return wait.promise;};
 const a=cache.read('A:1','bootstrap',load,{ttl:10000}),b=cache.read('A:1','bootstrap',load,{ttl:10000});await tick();assert.equal(calls,1);wait.resolve('OK');await Promise.all([a,b]);
 assert.equal((await cache.read('A:1','bootstrap',load)).hit,true);
 assert.equal((await cache.read('A:1','bootstrap',async()=>{calls++;return'FRESH';},{fresh:true})).value,'FRESH');assert.equal(calls,2);
 now=10001;assert.equal((await cache.read('A:1','bootstrap',async()=>'NEW')).hit,false);
});
test('account, credential and mutation epochs cannot deliver old or shared data',async()=>{
 const cache=new ScopedReads(),old=deferred();const a=cache.read('A:1','profile',()=>old.promise,{ttl:10000});const observed=assert.rejects(a,{code:'ERR_CANCELED'});await tick();
 assert.equal((await cache.read('B:1','profile',async()=>'B',{ttl:10000})).value,'B');old.resolve('A');await observed;
 cache.clear();assert.equal((await cache.read('B:1','profile',async()=>'B-new')).hit,false);
 assert.equal((await cache.read('B:2','profile',async()=>'new-credentials')).value,'new-credentials');
});
test('cancelling one observer does not cancel the shared request of another',async()=>{
 const cache=new ScopedReads(),wait=deferred(),controller=new AbortController();let calls=0;
 const load=()=>{calls++;return wait.promise;};
 const a=cache.read('A','feed',load,{signal:controller.signal}),b=cache.read('A','feed',load);const rejected=assert.rejects(a,{code:'ERR_CANCELED'});controller.abort();await rejected;wait.resolve('OK');assert.equal((await b).value,'OK');assert.equal(calls,1);
});
test('failed reads are not retained; session reads coalesce but never become a READY cache',async()=>{
 const cache=new ScopedReads();await assert.rejects(cache.read('A','session',async()=>{throw Error('offline');}));
 assert.equal((await cache.read('A','session',async()=>'CURRENT')).hit,false);
 assert.equal((await cache.read('A','session',async()=>'REVALIDATED')).value,'REVALIDATED');
});
test('navigation projection strips Match from the stored bootstrap and leaves the network response intact',async()=>{
 const cache=new ScopedReads();const value={page:'CARD',guided_session:{status:'READY'}};
 const first=await cache.read('A','bootstrap',async()=>value,{ttl:10000,project:({guided_session,...rest})=>rest});
 assert.equal(first.value.guided_session.status,'READY');
 const warm=await cache.read('A','bootstrap',async()=>assert.fail());assert.equal(warm.value.guided_session,undefined);assert.equal(warm.value.page,'CARD');
});

test('a confirmed swipe invalidates session, while a warmed catalog config survives',async()=>{
 const dataFile=path.resolve(__dirname,'../services/user-data.ts'),dataModule=new Module(dataFile);
 dataModule._compile(ts.transpileModule(fs.readFileSync(dataFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,dataFile);
 const {subscribeUserData,noteUserMutation}=dataModule.exports;
 const cache=new ScopedReads(),old=deferred(),vault=deferred();let changes=0;
 subscribeUserData(resources=>{changes++;cache.invalidate(resource=>resources.has(resource));});
 await cache.read('A','config',async()=>'CONFIG',{ttl:10000});
 const favorites=assert.rejects(cache.read('A','favorites',()=>vault.promise,{ttl:10000}),{code:'ERR_CANCELED'});
 const read=cache.read('A','session',()=>old.promise,{ttl:10000});
 const rejected=assert.rejects(read,{code:'ERR_CANCELED'});
 await tick();noteUserMutation('/swipes','post',{interaction_saved:true},{swipe_type:'right'});
 await rejected;assert.equal(changes,1);
 old.resolve('OLD');vault.resolve('OLD VAULT');
 await favorites;
 assert.equal((await cache.read('A','config',async()=>assert.fail())).hit,true);
 assert.equal((await cache.read('A','session',async()=>'CURRENT')).value,'CURRENT');
 const unrelated=deferred(),currentVault=cache.read('A','favorites',()=>unrelated.promise,{ttl:10000});
 noteUserMutation('/discovery/chat','post',{operation:'inform',feed_updated:false});
 unrelated.resolve('CURRENT VAULT');assert.equal((await currentVault).value,'CURRENT VAULT');
 noteUserMutation('/swipes','post',{vault_updated:true},{swipe_type:'superlike'});
 assert.equal((await cache.read('A','config',async()=>'NEW CONFIG')).hit,false);
 assert.equal((await cache.read('A','favorites',async()=>'NEW VAULT')).hit,false);
});
