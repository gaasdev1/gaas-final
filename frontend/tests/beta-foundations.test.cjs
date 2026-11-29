const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m.require=n=>n==='react-native'?{Platform:{OS:'web'}}:n==='expo-secure-store'?{}:n==='@react-native-async-storage/async-storage'?{}:require(n);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,name);return m.exports;}
const {createSessionStorage}=load('services/session-storage.ts'),{SearchJourney}=load('services/search-journey.ts'),links=load('services/native-auth-link.ts');
function memory(){const data=new Map();return {data,getItem:async k=>data.get(k)??null,setItem:async(k,v)=>data.set(k,v),removeItem:async k=>data.delete(k)};}
test('native session migrates only after Keychain write; storage failure preserves the previous session',async()=>{
 const plain=memory(),secure=memory();await plain.setItem('gaas_session','TEST ONLY SESSION');const storage=createSessionStorage(plain,secure,true);assert.equal(await storage.getItem('gaas_session'),'TEST ONLY SESSION');assert(!plain.data.has('gaas_session'));assert(secure.data.has('gaas_session'));await storage.removeItem('gaas_session');assert(!secure.data.has('gaas_session'));
 await plain.setItem('gaas_session','TEST ONLY OLD');const failed=createSessionStorage(plain,{...secure,setItem:async()=>{throw Error('TEST Keychain unavailable');}},true);await assert.rejects(failed.getItem('gaas_session'));assert.equal(plain.data.get('gaas_session'),'TEST ONLY OLD');
});
test('web session remains in its existing adapter and no secure API is called',async()=>{
 const plain=memory(),secure={getItem:async()=>{throw Error('Unexpected native access');},setItem:async()=>{throw Error('Unexpected');},removeItem:async()=>{throw Error('Unexpected');}};const storage=createSessionStorage(plain,secure,false);await storage.setItem('gaas_session','TEST');assert.equal(await storage.getItem('gaas_session'),'TEST');
});
test('warm native link is single-use, bounded and cannot retain an unrelated URL',()=>{
 const url='gaas://auth/callback#type=recovery&access_token=TEST_ONLY';links.receiveNativeAuthLink('https://unrelated.example.test',0);assert.equal(links.takeNativeAuthLink(1),undefined);links.receiveNativeAuthLink(url,10);assert.equal(links.takeNativeAuthLink(11),url);assert.equal(links.takeNativeAuthLink(12),undefined);links.receiveNativeAuthLink(url,10);assert.equal(links.takeNativeAuthLink(130000),undefined);
});
test('search time and interactions survive reload, exclude background, and remain scoped to account/search',async()=>{
 const storage=memory();let now=1000;const time=()=>now;let clock=await SearchJourney.open(storage,'A','SEARCH',time);await clock.tick(true);now+=60000;await clock.tick(false);await clock.interaction();now+=20000;clock=await SearchJourney.open(storage,'A','SEARCH',time);assert.equal(clock.snapshot().activeMs,60000);assert.equal(clock.snapshot().totalMs,80000);assert.equal(clock.snapshot().interactions,1);
 await clock.tick(true);now+=10000;await clock.mark('received');now+=1500;await clock.mark('presented');assert.equal(clock.snapshot().activeAtPresentation,71500);const first=clock.snapshot().presentedAt;await clock.mark('presented');assert.equal(clock.snapshot().presentedAt,first);
 assert.equal((await SearchJourney.open(storage,'B','SEARCH',time)).snapshot().activeMs,0);assert.equal((await SearchJourney.open(storage,'A','NEW',time)).snapshot().interactions,0);
});
