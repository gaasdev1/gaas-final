const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file,resolve){const filename=path.resolve(__dirname,'..',file),m=new Module(filename);m.paths=Module._nodeModulePaths(path.dirname(filename));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,filename);return m.exports;}
const {premiumMatchFrame,cinematic}=load('services/cinematic-motion.ts');
const guided=load('services/guided-state.ts'),presentation=load('services/match-presentation.ts',n=>n==='./guided-state'?guided:undefined);

test('premium reveal orders darkness, announcement, visible 3D turn and a single diagonal sweep on the shared timeline with a 3000ms playback',()=>{
 assert.equal(cinematic.reveal,1750);assert.equal(cinematic.revealDuration,3000);
 const first=premiumMatchFrame(0);assert.equal(first.announcement,0);assert.equal(first.poster,0);assert.equal(first.sheen,0);
 assert.equal(premiumMatchFrame(150).dark,1);assert(premiumMatchFrame(380).announcement===1);assert(premiumMatchFrame(300).glow>.1);
 assert(premiumMatchFrame(680).rotation>=67);assert(premiumMatchFrame(900).poster>0);assert(premiumMatchFrame(1000).morph>.9);
 assert(premiumMatchFrame(1320).sheen>.6);assert.equal(premiumMatchFrame(1100).sheen,0);assert.equal(premiumMatchFrame(1510).sheen,0);
 const end=premiumMatchFrame(1750);assert.equal(end.rotation,0);assert.equal(end.morph,1);assert.equal(end.poster,1);assert.equal(end.glow,0);
 for(let ms=0;ms<=1800;ms+=5){const f=premiumMatchFrame(ms);assert(Object.values(f).every(Number.isFinite));assert(f.rotation>=-8&&f.rotation<=68);assert(f.glow>=0&&f.glow<=.32);assert(f.sheen>=0&&f.sheen<=.62);}
});
test('reduced motion is a settled result without glow, rotation or reflective movement',()=>{
 assert.deepEqual(premiumMatchFrame(0,true),premiumMatchFrame(1750,true));assert.equal(premiumMatchFrame(0,true).rotation,0);assert.equal(premiumMatchFrame(0,true).glow,0);assert.equal(premiumMatchFrame(0,true).sheen,0);
});
test('only the existing confirmed current READY result can trigger the presentation, never pending counts or CHOSEN',()=>{
 const session={id:'TEST_ONLY',status:'READY',feed_revision:8,result_kind:'adaptive',readiness:{ready:true},chosen_content_id:null,final_items:[{id:'REAL_CONTRACT_TEST_ONLY'}]},before=JSON.stringify(session);
 assert(presentation.canPresentMatch(session,8));
 for(const change of [{status:'ACTIVE'},{status:'CHOSEN'},{status:'SUPERSEDED'},{result_kind:'exploratory'},{chosen_content_id:'EXISTING'},{readiness:{ready:false}},{final_items:[]}])assert.equal(presentation.canPresentMatch({...session,...change},8),false);
 assert.equal(presentation.canPresentMatch(session,9),false);assert.equal(presentation.canPresentMatch(undefined,8),false);assert.equal(JSON.stringify(session),before);
 assert.notEqual(presentation.matchRevealKey('TEST_A',session),presentation.matchRevealKey('TEST_B',session));assert.notEqual(presentation.matchRevealKey('TEST_A',session),presentation.matchRevealKey('TEST_A',{...session,feed_revision:9}));
});
test('preparing the automatic result never writes a seen marker or blocks access on storage failure',async()=>{
 let writes=0;const storage={getItem:async()=>null,setItem:async()=>{writes++;}};
 assert.deepEqual(await presentation.prepareMatchPresentation(storage,'TEST_ONLY',()=>true),{reveal:true});assert.equal(writes,0);
 assert.deepEqual(await presentation.prepareMatchPresentation({...storage,getItem:async()=>{throw Error('TEST ONLY');}},'TEST_ONLY',()=>true),{reveal:true});assert.equal(writes,0);
 assert.equal(await presentation.prepareMatchPresentation(storage,'TEST_ONLY',()=>false),undefined);assert.equal(writes,0);
});
test('only a completed scene records shown; an existing completion opens the static result rather than blocking it',async()=>{
 const values=new Map(),storage={getItem:async key=>values.get(key)??null,setItem:async(key,value)=>values.set(key,value)};
 assert.deepEqual(await presentation.prepareMatchPresentation(storage,'TEST_ONLY',()=>true),{reveal:true});assert.equal(values.size,0);
 assert.equal(await presentation.completeMatchPresentation(storage,'TEST_ONLY'),true);
 assert.deepEqual(await presentation.prepareMatchPresentation(storage,'TEST_ONLY',()=>true),{reveal:false});
 assert.equal(await presentation.completeMatchPresentation({...storage,setItem:async()=>{throw Error('TEST ONLY');}},'TEST_ONLY'),false);
});
