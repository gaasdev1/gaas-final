const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file,resolve){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));const normal=m.require.bind(m);m.require=n=>/^\.\/brand\/(PlayRelay|VaultSeal|MatchWordmark)$/.test(n)?require('./brand-motion-stub.cjs'):n==='@/services/discovery-layout'?load('services/discovery-layout.ts'):n==='@/services/poster-source'?require('./poster-support.cjs'):n==='@/services/for-you-reasons'?require('./poster-support.cjs'):n==='@/components/Typography'?{Text:'text',TextInput:'input'}:n==='@/components/AnimatedTypography'?{AnimatedText:'text'}:resolve?.(n)??normal(n);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,name);return m.exports;}
const geometry=load('services/cinematic-motion.ts');
test('optional departure measurement never blocks opening, ignores stale scopes and tolerates missing geometry',async()=>{
 let resolve,applied=0,current=true;const pending=new Promise(r=>{resolve=r;});
 assert.equal(geometry.observeDeparture(pending,()=>current,()=>applied++),undefined);assert.equal(applied,0);
 current=false;resolve({x:0,y:0,width:200,height:300});await pending;await Promise.resolve();assert.equal(applied,0);
 geometry.observeDeparture(Promise.resolve(undefined),()=>true,()=>applied++);geometry.observeDeparture(Promise.reject(Error('TEST ONLY')),()=>true,()=>applied++);await Promise.resolve();await Promise.resolve();assert.equal(applied,0);
 geometry.observeDeparture(Promise.resolve({x:0,y:0,width:200,height:300}),()=>true,()=>applied++);await Promise.resolve();assert.equal(applied,1);
});
test('Match is measured against its bounded container, preserves poster proportions and settles the Y overshoot',()=>{
 for(const width of [288,358,404,520]){const start=geometry.matchSurface(0,width),end=geometry.matchSurface(1750,width);assert.equal(start.width,width*.88);assert(end.width<=Math.min(360,width*.9)&&end.width>=width*.65);assert.equal(end.height,end.hero*1.5);assert.equal(start.rotation,25);assert.equal(end.rotation,0);assert.equal(end.y,0);assert.equal(end.radius,14);const phases=Array.from({length:101},(_,i)=>geometry.matchSurface(i*17.5,width));assert(phases.some(x=>x.rotation<-7));assert(phases.every(x=>x.width<=width&&x.rotation>=-8&&x.rotation<=25));assert.deepEqual(geometry.matchSurface(0,width,true),end);}
});
const presentation=load('services/presentation-events.ts');
const onboarding=load('services/onboarding-presentation.ts',n=>n==='./presentation-events'?presentation:n==='@/config/categories'?{onboardingWeights:values=>({movie:values.includes('movie')?1:0,tv:values.includes('tv')?1:0})}:undefined);
test('onboarding completion needs a confirmed local receipt and reloaded profile of the same owner/session',()=>{
 const receipt={owner:'TEST_A',revision:4,categories:['movie'],genres:['adventure']},state={status:'ready',revision:4,profile:{id:'TEST_A',onboarding_completed:true}};
 assert(onboarding.confirmedOnboarding(receipt,state));
 for(const invalid of [{...state,status:'loading'},{...state,status:'error'},{...state,revision:5},{...state,profile:{id:'TEST_B',onboarding_completed:true}},{...state,profile:{id:'TEST_A',onboarding_completed:false}}])assert.equal(onboarding.confirmedOnboarding(receipt,invalid),false);
 assert.equal(onboarding.confirmedOnboarding(undefined,state),false);
});
test('intro is claimed once per owner using the existing presentation guard, with safe fallback on storage failure',async()=>{
 const values=new Map(),storage={getItem:async key=>values.get(key)??null,setItem:async(key,value)=>{values.set(key,value);}};
 assert.equal(await onboarding.claimOnboardingIntro(storage,'TEST_INTRO_A',()=>true),true);
 assert.equal(await onboarding.claimOnboardingIntro(storage,'TEST_INTRO_A',()=>true),false);
 assert.equal(await onboarding.claimOnboardingIntro(storage,'TEST_INTRO_B',()=>true),true);
 assert.equal(await onboarding.claimOnboardingIntro(storage,'TEST_INTRO_CANCELLED',()=>false),false);
 assert.equal(values.size,2);
 assert.equal(await onboarding.claimOnboardingIntro({getItem:async()=>{throw Error('TEST ONLY');},setItem:async()=>{}},'TEST_INTRO_ERROR',()=>true),false);
});
test('onboarding payload keeps the existing fields and has no unsupported year, duration or learned identities',()=>{
 const categories=['movie','tv'],genres=['adventure','Genere storico'],platforms=['HISTORICAL_TEST'];const before=JSON.stringify({categories,genres,platforms}),p=onboarding.onboardingPayload(categories,genres,platforms);
 assert.deepEqual(Object.keys(p).sort(),['category_weights','disliked_genres','favorite_genres','favorite_titles','platform_ids','preferred_moods']);assert.deepEqual(p.favorite_genres,genres);assert.deepEqual(p.platform_ids,platforms);assert.deepEqual(p.category_weights,{movie:1,tv:1});assert.equal(JSON.stringify({categories,genres,platforms}),before);
});
function hookHarness(file){
 let cells=[],effects=[],pending=[],cursor=0,time=0,serial=0,timers=new Map(),animations=[];
 const settings={ready:true,reduced:false,focused:true,fontScale:1};
 const react={useRef:v=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return [cells[i],v=>{cells[i]=typeof v==='function'?v(cells[i]):v;}];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((x,j)=>x!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const shared=initial=>{let value=initial,timer;return {get value(){return value;},set value(next){timers.delete(timer);if(next?.timing){value=next.target;timer=++serial;timers.set(timer,{at:time+next.duration,fn:()=>next.done?.(true)});}else value=next;},cancel(){timers.delete(timer);}};};
 const animated={__esModule:true,default:{View:'animated-view',Text:'animated-text'},useSharedValue:v=>react.useRef(shared(v)).current,useAnimatedStyle:()=>({}),withTiming:(target,opts,done)=>{animations.push(opts.duration);return {timing:true,target,duration:opts.duration,done};},withSpring:v=>v,cancelAnimation:v=>v.cancel(),runOnJS:fn=>fn,Easing:{linear:x=>x}};
 const module=load(file,n=>n==='react'?react:n==='react-native'?{View:'view',Text:'text',Image:'image',ImageBackground:'image',Pressable:'button',StyleSheet:{create:x=>x,absoluteFillObject:{}},useWindowDimensions:()=>({width:390,height:844,fontScale:settings.fontScale})}:n==='react-native-reanimated'?animated:n==='expo-linear-gradient'?{LinearGradient:'gradient'}:n==='@react-navigation/native'?{useIsFocused:()=>settings.focused}:n==='./Motion'?{useReducedMotion:()=>settings.reduced,useMotionPreferenceReady:()=>settings.ready,MotionPressable:'button'}:n==='./MobileUI'?{uiStyles:{},Button:'button'}:n==='./PosterLight'?{posterRadius:24,posterLight:{halo:{},rim:{}}}:n==='@/config/visual'?{genreLabel:x=>x,visual:{font:'System',colors:{},icon:{stroke:2},radius:{poster:22},type:{hero:{fontSize:30,lineHeight:35}},atmosphere:{colors:['#08090B','#101216']},posterShade:{colors:['transparent','#08090B']}}}:n==='@/services/genres'?{genreLabel:x=>x,uniqueGenres:x=>[...new Set(x)]}:n==='lucide-react-native'?{Bookmark:'icon',Info:'icon',Lightbulb:'icon',Check:'icon'}:undefined);
 return {settings,animations,module,render:fn=>{cursor=0;const result=fn(module);const todo=pending;pending=[];todo.forEach(fn=>fn());return result;},advance:ms=>{time+=ms;for(const [key,timer] of [...timers])if(timer.at<=time){timers.delete(key);timer.fn();}},unmount:()=>effects.forEach(e=>e?.cleanup?.()),pending:()=>timers.size};
}
test('question transitions ignore rapid repeats and keep backward navigation within the existing three steps',()=>{
 const h=hookHarness('components/OnboardingMotion.tsx'),render=()=>h.render(m=>m.useOnboardingQuestions());let q=render();q.move(1);q.move(2);q=render();assert.equal(q.step,1);assert.equal(q.previous,0);assert(q.moving);h.advance(340);q=render();assert.equal(q.previous,undefined);q.move(0);q=render();assert.equal(q.step,0);assert.equal(q.direction,-1);h.advance(340);q=render();q.move(-1);q.move(3);assert.equal(render().step,0);h.unmount();assert.equal(h.pending(),0);
});
test('navigation and reduced motion settle a question transition and cancel obsolete callbacks',()=>{
 const h=hookHarness('components/OnboardingMotion.tsx'),render=()=>h.render(m=>m.useOnboardingQuestions());render().move(1);h.settings.focused=false;render();h.advance(1000);assert.equal(render().previous,undefined);assert.equal(render().step,1);h.settings.focused=true;h.settings.reduced=true;render().move(2);assert.equal(render().moving,false);assert.equal(render().step,2);h.unmount();assert.equal(h.pending(),0);
});
test('Per te animates the change of focus and keeps unchanged or unseen cards idle',()=>{
 const h=hookHarness('components/ForYouPage.tsx'),props={item:{id:'TEST',title:'Test',content_type:'movie'},index:0,height:600,busy:false,saved:false,onOpen:()=>{},onReason:()=>{},onSave:()=>{},active:false};
 const render=()=>h.render(m=>m.ForYouPage(props));render();assert.deepEqual(h.animations,[]);
 props.active=true;render();render();assert.deepEqual(h.animations,[450,350]);
 props.active=false;render();assert.deepEqual(h.animations,[450,350,450,350]);h.unmount();assert.equal(h.pending(),0);
});
test('Per te changes active cards and progress without timing animations under reduced motion',()=>{
 const h=hookHarness('components/ForYouPage.tsx'),props={item:{id:'TEST_QUIET',title:'Test',content_type:'tv'},index:0,height:600,busy:false,saved:false,onOpen:()=>{},onReason:()=>{},onSave:()=>{},active:true};
 h.settings.reduced=true;h.render(m=>m.ForYouPage(props));props.active=false;h.render(m=>m.ForYouPage(props));assert.deepEqual(h.animations,[]);h.unmount();
 const progress=hookHarness('components/ForYouPage.tsx');progress.settings.reduced=true;
 progress.render(m=>m.ForYouProgress({index:14,total:15}));assert.deepEqual(progress.animations,[]);progress.unmount();
});
test('Per te keeps the full title and can grow on short screens and with large text',()=>{
 const titleText='Un titolo molto lungo di prova che deve rimanere interamente leggibile';
 const walk=node=>!node||typeof node!=='object'?[]:[node,...[].concat(node.props?.children??[]).flatMap(walk)];
 for(const fontScale of [1,2]){
  const h=hookHarness('components/ForYouPage.tsx');h.settings.fontScale=fontScale;
  const tree=h.render(m=>m.ForYouPage({item:{id:'TEST_LARGE',title:titleText,content_type:'tv',episode_runtime_minutes:22},index:0,total:1,height:300,busy:false,saved:false,onOpen:()=>{},onReason:()=>{},onSave:()=>{},active:true}));
  assert.equal(tree.props.style.height,undefined);assert.equal(tree.props.style.minHeight,300);
  const nodes=walk(tree),title=nodes.find(n=>n.type==='text'&&n.props.children===titleText);assert(title);assert.equal(title.props.numberOfLines,undefined);
  assert(nodes.some(n=>n.type==='text'&&String(n.props.children).includes('22 min/ep.')));h.unmount();
 }
});
test('completion uses flowing capsules for large text or long declared labels',()=>{
 const h=hookHarness('components/OnboardingMotion.tsx');h.settings.fontScale=2;
 const tree=h.render(m=>m.OnboardingCompletion({genres:['Una preferenza storica molto lunga'],categories:['movie'],onContinue:()=>{}}));
 const scene=tree.props.children[0];assert.equal(scene.props.style.height,undefined);
 const shapes=[].concat(scene.props.children);assert.equal(shapes.length,2);assert(shapes.every(n=>n.props.large===true));h.unmount();
});


test('Per te prefers the portrait rather than enlarging a landscape image into a portrait',()=>{
 const h=hookHarness('components/ForYouPage.tsx');const item={id:'TEST_ARTWORK',title:'TEST',genres:[],image_url:'https://portrait.example/poster.jpg',banner_url:'https://landscape.example/backdrop.jpg'};
 const tree=h.render(m=>m.ForYouPage({item,index:0,total:15,height:620,busy:false,saved:false,onOpen:()=>{},onReason:()=>{},onSave:()=>{}}));
 const nodes=n=>!n||typeof n!=='object'?[]:[n,...[].concat(n.props?.children??[]).flat().flatMap(nodes)];
 assert.equal(nodes(tree).find(n=>n.type==='image').props.source.uri,item.image_url);h.unmount();
});
