const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function loader(overrides={}){
 const cache=new Map();
 function load(file){
  const filename=path.resolve(__dirname,'..',file);if(cache.has(filename))return cache.get(filename).exports;
  const m=new Module(filename);m.filename=filename;m.paths=Module._nodeModulePaths(path.dirname(filename));cache.set(filename,m);
  m.require=n=>{
   if(n in overrides)return overrides[n];
   if(n.startsWith('@/')||n.startsWith('./')||n.startsWith('../')){
    const stem=n.startsWith('@/')?path.resolve(__dirname,'..',n.slice(2)):path.resolve(path.dirname(filename),n);
    return load(path.relative(path.resolve(__dirname,'..'),stem)+(fs.existsSync(stem+'.ts')?'.ts':'.tsx'));
   }return require(n);
  };
  m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,filename);return m.exports;
 }return load;
}
const pure=loader(),geometry=pure('services/brand-motion.ts'),glyph=pure('components/brand/wordmarkPaths.ts').GLYPH;
const nodes=n=>!n||typeof n!=='object'?[]:[n,...[].concat(n.props?.children??[]).flat(Infinity).flatMap(nodes)];

test('morph has finite geometry, explicit holds and restores the exact approved final outline',()=>{
 assert.equal(geometry.wordmarkProgress(0),0);assert.equal(geometry.wordmarkProgress(240),0);
 assert.equal(geometry.wordmarkProgress(910),1);assert.equal(geometry.wordmarkProgress(1460),1);
 assert.equal(geometry.wordmarkProgress(2100),2);
 let prior=0;
 for(let ms=0;ms<=3200;ms+=10){const p=geometry.wordmarkProgress(ms);assert(p>=prior&&p<=2);prior=p;const d=geometry.wordmarkPath(p);assert(d.startsWith('M'));assert(!/NaN|Infinity|undefined/.test(d));}
 assert.equal(geometry.wordmarkPath(2),glyph.a);
 assert.notEqual(geometry.wordmarkPath(0),geometry.wordmarkPath(1));
});

test('vault shackle opens around its hinge and clamps invalid range without deforming the body',()=>{
 const shut=geometry.vaultShackle(0),open=geometry.vaultShackle(1);
 assert(shut.startsWith('M18.700 9.150'));assert(open.startsWith('M18.700 9.150'));assert.notEqual(open,shut);
 assert.equal(geometry.vaultShackle(-2),shut);assert.equal(geometry.vaultShackle(5),open);
});

function harness(file,exportName){
 let cursor=0,cells=[],effects=[],pending=[],moving=true;const events=[];
 const react={...require('react'),useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((v,j)=>v!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const animated={__esModule:true,default:{View:'animated-view',createAnimatedComponent:()=> 'animated-path'},
  Easing:{linear:x=>x,cubic:x=>x,out:x=>x,inOut:x=>x},
  useSharedValue:value=>{const i=cursor++;return cells[i]??(cells[i]={value});},
  useAnimatedProps:fn=>fn(),useAnimatedStyle:fn=>fn(),
  cancelAnimation:v=>events.push({kind:'cancel',v}),
  withTiming:(v,options)=>{events.push({kind:'timing',v,...options});return v;},
  withRepeat:(v,count)=>{events.push({kind:'repeat',count});return v;},
  withDelay:(ms,v)=>{events.push({kind:'delay',ms});return v;},withSequence:(...v)=>v.at(-1)};
 const load=loader({'react':react,'react-native':{View:'view'},'react-native-svg':{__esModule:true,default:'svg',G:'g',Path:'path'},'react-native-reanimated':animated,
  './useBrandMotion':{useBrandMotion:(requested=true)=>moving&&requested},'@/config/visual':{visual:{colors:{text:'#fff',accent:'#df3',muted:'#999',discard:'#f99'}}}});
 const Component=load(file)[exportName];
 return {events,render(props){cursor=0;const tree=Component(props),work=pending;pending=[];work.forEach(fn=>fn());return tree;},moving:v=>{moving=v;},unmount(){effects.forEach(e=>e?.cleanup?.());}};
}

test('relay loops only while pending and allowed, then cancels on completion, background/reduction and unmount',()=>{
 const h=harness('components/brand/PlayRelay.tsx','PlayRelay');
 assert.equal(h.render({pending:false}),null);assert.equal(h.events.filter(e=>e.kind==='repeat').length,0);
 const tree=h.render({pending:true});assert.equal(tree.props.accessibilityState.busy,true);assert.equal(h.events.filter(e=>e.kind==='repeat').length,1);
 const before=h.events.length;h.render({pending:true});assert.equal(h.events.length,before);
 h.moving(false);h.render({pending:true});assert(h.events.slice(before).some(e=>e.kind==='cancel'));assert.equal(h.events.filter(e=>e.kind==='repeat').length,1);
 assert.equal(h.render({pending:false}),null);const last=h.events.length;h.unmount();assert(h.events.slice(last).some(e=>e.kind==='cancel'));
});

test('Match uses the existing clock, never starts a second timeline and settles immediately on skip/reduction',()=>{
 const h=harness('components/brand/MatchWordmark.tsx','MatchWordmark'),clock={value:0};
 const pose=confirmed=>nodes(h.render({confirmed,clock,clockScale:3000/1800})).find(n=>n.type==='animated-path').props.animatedProps.d;
 assert.equal(pose(false),geometry.wordmarkPath(0));assert.equal(pose(true),geometry.wordmarkPath(0));
 clock.value=546;assert.equal(pose(true),geometry.wordmarkPath(1));
 clock.value=1800;assert.equal(pose(true),glyph.a);assert.equal(clock.value,1800);
 assert.equal(h.events.filter(e=>e.kind==='timing'||e.kind==='delay').length,0);
 clock.value=0;h.moving(false);assert.equal(pose(true),glyph.a);h.unmount();
});

test('Vault closes with the success animation only on saved; errors roll back without celebrating',()=>{
 const h=harness('components/brand/VaultSeal.tsx','VaultSeal');
 h.render({state:'idle'});assert.equal(h.events.filter(e=>e.kind==='timing').length,0);
 h.render({state:'pending'});assert(h.events.some(e=>e.kind==='timing'&&e.v===1&&e.duration===240));
 const before=h.events.length,failed=h.render({state:'error'});assert(!h.events.slice(before).some(e=>e.kind==='timing'));
 assert.equal(nodes(failed).find(n=>n.type==='path').props.stroke,'#f99');
 const failedPose=h.render({state:'error'});assert.equal(nodes(failedPose).find(n=>n.type==='animated-path').props.animatedProps.d,geometry.vaultShackle(1));
 h.render({state:'pending'});const success=h.render({state:'saved'});assert(h.events.some(e=>e.kind==='timing'&&e.v===0&&e.duration===300));
 assert.equal(nodes(success).find(n=>n.type==='path').props.stroke,'#df3');
 const count=h.events.filter(e=>e.kind==='timing').length;h.render({state:'saved'});assert.equal(h.events.filter(e=>e.kind==='timing').length,count);
 h.moving(false);h.render({state:'pending'});assert.equal(h.events.filter(e=>e.kind==='timing').length,count);h.unmount();
});

test('live focus, foreground, readiness and reduced-motion preferences all gate brand animation',()=>{
 let focused=true,reduced=false,ready=true;const state={currentState:'active',addEventListener:()=>({remove(){}})};
 const load=loader({'react':{useSyncExternalStore:(_,get)=>get()},'react-native':{AppState:state},'@react-navigation/native':{useIsFocused:()=>focused},'../Motion':{useReducedMotion:()=>reduced,useMotionPreferenceReady:()=>ready}});
 const allowed=load('components/brand/useBrandMotion.ts').useBrandMotion;
 assert(allowed());assert(!allowed(false));focused=false;assert(!allowed());focused=true;
 state.currentState='background';assert(!allowed());state.currentState='active';
 reduced=true;assert(!allowed());reduced=false;ready=false;assert(!allowed());ready=true;assert(allowed());
});
