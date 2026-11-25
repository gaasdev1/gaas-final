const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(stem){const file=path.resolve(__dirname,'../services',stem+'.ts'),m=new Module(file);m.require=name=>name==='./achievement-events'?load('achievement-events'):require(name);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,file);return m.exports;}
const {recordProfileAchievements}=load('profile-achievements');
function storage(initial={}){const data=new Map(Object.entries(initial));return {data,getItem:async key=>data.get(key)??null,setItem:async(key,value)=>{data.set(key,value);}};}
test('first Profile read records a baseline without celebrating historical activity',async()=>{
 const store=storage();assert.deepEqual(await recordProfileAchievements(store,'TEST_ONLY_A',['choice','collection'],()=>true),[]);
 assert.deepEqual(await recordProfileAchievements(store,'TEST_ONLY_A',['choice','collection'],()=>true),[]);
});
test('concurrent readers claim a genuine new milestone once and never replay a regained threshold',async()=>{
 const store=storage({'gaas_achievements_v1:TEST_ONLY_B':'[]'});
 const [a,b]=await Promise.all([recordProfileAchievements(store,'TEST_ONLY_B',['choice'],()=>true),recordProfileAchievements(store,'TEST_ONLY_B',['choice'],()=>true)]);
 assert.equal([...a,...b].filter(x=>x==='choice').length,1);
 assert.deepEqual(await recordProfileAchievements(store,'TEST_ONLY_B',[],()=>true),[]);
 assert.deepEqual(await recordProfileAchievements(store,'TEST_ONLY_B',['choice'],()=>true),[]);
});
test('accounts and cancelled Profile reads cannot consume each other events',async()=>{
 const store=storage({'gaas_achievements_v1:TEST_ONLY_C':'[]','gaas_achievements_v1:TEST_ONLY_D':'[]'});let active=true,release;
 const gated={...store,getItem:async key=>{await new Promise(resolve=>release=resolve);return store.getItem(key);}};
 const pending=recordProfileAchievements(gated,'TEST_ONLY_C',['choice'],()=>active);
 await new Promise(resolve=>setImmediate(resolve));active=false;release();assert.deepEqual(await pending,[]);
 assert.equal(store.data.get('gaas_achievements_v1:TEST_ONLY_C'),'[]');
 assert.deepEqual(await recordProfileAchievements(store,'TEST_ONLY_D',['collection'],()=>true),['collection']);
});
test('malformed local history is preserved instead of reset or rewarded',async()=>{
 const store=storage({'gaas_achievements_v1:TEST_ONLY_E':'{"not":"an array"}'});
 assert.deepEqual(await recordProfileAchievements(store,'TEST_ONLY_E',['choice'],()=>true),[]);assert.equal(store.data.get('gaas_achievements_v1:TEST_ONLY_E'),'{"not":"an array"}');
});
