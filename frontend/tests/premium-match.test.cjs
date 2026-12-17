const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file,resolve){const filename=path.resolve(__dirname,'..',file),m=new Module(filename);m.paths=Module._nodeModulePaths(path.dirname(filename));m.require=n=>n==='@/components/Typography'?{Text:'text',TextInput:'input'}:n==='@/components/AnimatedTypography'?{AnimatedText:'text'}:resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,filename);return m.exports;}
const {premiumMatchFrame,alignmentCandidateFrame,alignmentLanding,cinematic,matchPlaybackFrame,advanceMatchPlayback,matchPlaybackEnd}=load('services/cinematic-motion.ts');
const guided=load('services/guided-state.ts'),presentation=load('services/match-presentation.ts',n=>n==='./guided-state'?guided:undefined);

test('continuing exploration dismisses only this account/session result across reload',async()=>{
 const data=new Map(),storage={getItem:async k=>data.get(k)??null,setItem:async(k,v)=>data.set(k,v)};
 const session={id:'TEST_SESSION',feed_revision:2};
 assert.equal(await presentation.matchWasDismissed(storage,'TEST_A',session),false);
 await presentation.dismissMatch(storage,'TEST_A',session);
 assert.equal(await presentation.matchWasDismissed(storage,'TEST_A',{...session}),true);
 assert.equal(await presentation.matchWasDismissed(storage,'TEST_B',session),false);
 assert.equal(await presentation.matchWasDismissed(storage,'TEST_A',{...session,id:'NEW_SEARCH'}),false);
 assert.equal(await presentation.matchWasDismissed(storage,'TEST_A',{...session,feed_revision:3}),false);
 assert.equal(data.size,1);
});

test('Perfect Alignment preserves the storyboard clock with a slower 3000ms playback',()=>{
 assert.equal(cinematic.reveal,1800);assert.equal(cinematic.revealDuration,3000);
 const first=premiumMatchFrame(0);assert.equal(first.announcement,0);assert.equal(first.poster,0);assert.equal(first.sheen,0);
 assert.equal(premiumMatchFrame(180).dark,1);assert.equal(premiumMatchFrame(180).convergence,0);assert.equal(premiumMatchFrame(450).convergence,1);
 assert.equal(premiumMatchFrame(450).others,1);assert.equal(premiumMatchFrame(700).others,0);assert.equal(premiumMatchFrame(700).obsidian,1);
 assert.equal(premiumMatchFrame(600).rotation,0);assert.equal(premiumMatchFrame(900).rotation,90);assert.equal(premiumMatchFrame(1200).rotation,180);assert(premiumMatchFrame(750).rotation<30);assert(premiumMatchFrame(1050).rotation>150);
 assert(premiumMatchFrame(1310).sheen>.3);assert.equal(premiumMatchFrame(1100).sheen,0);assert.equal(premiumMatchFrame(1420).sheen,0);
 assert.equal(premiumMatchFrame(1350).announcement,0);assert.equal(premiumMatchFrame(1600).announcement,1);assert.equal(premiumMatchFrame(1600).caption,0);
 const end=premiumMatchFrame(1800);assert.equal(end.rotation,180);assert.equal(end.morph,1);assert.equal(end.poster,1);assert.equal(end.glow,0);assert.equal(end.caption,1);
 for(let ms=0;ms<=2000;ms+=5){const f=premiumMatchFrame(ms);assert(Object.values(f).every(Number.isFinite));assert(f.rotation>=0&&f.rotation<=180);assert(f.glow>=0&&f.glow<=.28);assert(f.sheen>=0&&f.sheen<=.32);assert.equal(f.rotation-f.backRotation,180);}
});

test('only supplied secondary posters converge symmetrically and disappear before the flip',()=>{
 const left=alignmentCandidateFrame(0,-1,240),right=alignmentCandidateFrame(0,1,240);assert.equal(left.x,-right.x);assert.equal(left.rotationZ,-right.rotationZ);
 for(const side of [-1,1]){const aligned=alignmentCandidateFrame(450,side,240);assert.equal(Math.abs(aligned.x),0);assert.equal(aligned.scale,1);assert.equal(Math.abs(aligned.rotationY),0);assert.equal(alignmentCandidateFrame(700,side,240).opacity,0);assert.equal(alignmentCandidateFrame(0,side,240,true).opacity,0);}
});
test('a suspended frame cannot skip the flip, the actions or the completed poster hold',()=>{
 const suspendedAt=1100;
 const resumed=advanceMatchPlayback(suspendedAt,5200);
 const firstFrame=matchPlaybackFrame(resumed);
 assert.equal(resumed,1150);
 assert.equal(firstFrame.phase,0);
 assert.equal(firstFrame.fade,0);
 assert(premiumMatchFrame(firstFrame.elapsed).rotation<90);
 assert.equal(advanceMatchPlayback(resumed,1000/30),resumed+1000/30);
 const hold=cinematic.revealDuration+cinematic.revealHold;
 assert.deepEqual(matchPlaybackFrame(hold),{elapsed:cinematic.reveal,phase:5,fade:0});
 assert.equal(matchPlaybackFrame(matchPlaybackEnd).phase,6);
 assert.equal(matchPlaybackFrame(matchPlaybackEnd).fade,1);
});
test('reduced motion is a settled result without glow, rotation or reflective movement',()=>{
 assert.deepEqual(premiumMatchFrame(0,true),premiumMatchFrame(1750,true));assert.equal(premiumMatchFrame(0,true).backRotation,0);assert.equal(premiumMatchFrame(0,true).glow,0);assert.equal(premiumMatchFrame(0,true).sheen,0);
});

test('final landing ends at the measured result poster and ignores offscreen or unavailable geometry',()=>{
 const center={x:195,y:400},target={x:84,y:170,width:222,height:333},viewport={width:390,height:844};
 assert.deepEqual(alignmentLanding(0,246,center,target,viewport),{x:0,y:-0,scale:1});
 const end=alignmentLanding(1,246,center,target,viewport);assert.equal(center.x+end.x,target.x+target.width/2);assert.equal(center.y+end.y,target.y+target.height/2);assert.equal(246*end.scale,target.width);
 for(const bad of [undefined,{...target,y:-1},{...target,y:800},{...target,width:0}])assert.deepEqual(alignmentLanding(1,246,center,bad,viewport),{x:0,y:0,scale:1});
});
test('only the existing confirmed current READY result can trigger the presentation, never pending counts or CHOSEN',()=>{
 const session={id:'TEST_ONLY',status:'READY',presentable:true,feed_revision:8,result_kind:'adaptive',readiness:{ready:true},chosen_content_id:null,final_items:[{id:'REAL_CONTRACT_TEST_ONLY'}]},before=JSON.stringify(session);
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
test('opening Scopri offers restored READY and CHOSEN without automatically presenting either',()=>{
 const ready={id:'S',category:'movie',status:'READY',presentable:true,feed_revision:8,readiness:{ready:true},final_items:[{id:'A'}]};
 for(const result of [ready,{...ready,status:'CHOSEN',chosen_content_id:'A'}]){
  assert(guided.resultAvailable(result,8));
  assert.equal(presentation.canAnnounceMatch(result,8,undefined,undefined,1),false);
  assert.equal(presentation.canAnnounceMatch(result,8,{interaction_saved:true,guided_session:result},undefined,1),false);
 }
});
test('only a new selection confirmed for a swipe during this visit and search can auto-open',()=>{
 const ready={id:'S',category:'movie',status:'READY',presentable:true,feed_revision:8,readiness:{ready:true},final_items:[{id:'A'},{id:'B'}]};
 const receipt={interaction_saved:true,guided_session:ready},interaction={scope:1,previousTitles:'[]'};
 const can=(session=ready,r=receipt,i=interaction,scope=1,revision=8)=>presentation.canAnnounceMatch(session,revision,r,i,scope);
 assert(can());
 assert.equal(can(ready,{...receipt,interaction_saved:false}),false);
 assert.equal(can(ready,receipt,interaction,2),false);
 assert.equal(can(ready,receipt,interaction,1,9),false);
 assert.equal(can({...ready,id:'OTHER'}),false);
 assert.equal(can({...ready,category:'tv'}),false);
 assert.equal(can({...ready,final_items:[{id:'C'}]}),false);
 assert.equal(can(ready,receipt,{scope:1,previousTitles:presentation.matchTitles({...ready,final_items:[...ready.final_items].reverse()})}),false);
});
test('a deferred READY reference prevents replay of the same selection and permits a new one',()=>{
 const pending={id:'S',category:'movie',status:'VALIDATING',persisted_status:'READY',proposal_key:'A,B',feed_revision:8,final_items:[]};
 const ready={...pending,status:'READY',presentable:true,readiness:{ready:true},final_items:[{id:'B'},{id:'A'}]};
 const interaction={scope:1,previousTitles:presentation.matchBeforeSwipe(pending)};
 assert(!presentation.canAnnounceMatch(ready,8,{interaction_saved:true,guided_session:ready},interaction,1));
 const changed={...ready,final_items:[{id:'C'},{id:'A'}]};
 assert(presentation.canAnnounceMatch(changed,8,{interaction_saved:true,guided_session:changed},interaction,1));
});
test('only a completed scene records shown; an existing completion opens the static result rather than blocking it',async()=>{
 const values=new Map(),storage={getItem:async key=>values.get(key)??null,setItem:async(key,value)=>values.set(key,value)};
 assert.deepEqual(await presentation.prepareMatchPresentation(storage,'TEST_ONLY',()=>true),{reveal:true});assert.equal(values.size,0);
 assert.equal(await presentation.completeMatchPresentation(storage,'TEST_ONLY'),true);
 assert.deepEqual(await presentation.prepareMatchPresentation(storage,'TEST_ONLY',()=>true),{reveal:false});
 assert.equal(await presentation.completeMatchPresentation({...storage,setItem:async()=>{throw Error('TEST ONLY');}},'TEST_ONLY'),false);
});
