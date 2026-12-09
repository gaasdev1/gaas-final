// Actual detail component lifecycle, controlled geometry and timers; no real UI/network.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const tick=()=>new Promise(r=>setImmediate(r));
function compile(file,resolve){const f=path.resolve(__dirname,'..',file),m=new Module(f);m.paths=Module._nodeModulePaths(path.dirname(f));m.require=n=>/^\.\/brand\/(PlayRelay|VaultSeal|MatchWordmark)$/.test(n)?require('./brand-motion-stub.cjs'):resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,f);return m.exports;}
function harness({autoShow=true}={}){let cursor=0,cells=[],effects=[],pending=[],clock=0,serial=0,closed=0;const timers=new Map(),measures=[],animations=[];
 const oldSet=global.setTimeout,oldClear=global.clearTimeout;
 global.setTimeout=(fn,ms)=>{const id=++serial;timers.set(id,{fn,due:clock+ms});return id;};global.clearTimeout=id=>timers.delete(id);
 const react={...require('react'),useRef:v=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return[cells[i],v=>{cells[i]=typeof v==='function'?v(cells[i]):v;}];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps?.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const rn={View:'View',Image:'Image',Pressable:'Pressable',Modal:'Modal',PanResponder:{create:()=>({panHandlers:{}})},useWindowDimensions:()=>({width:320,height:568,fontScale:1}),Linking:{},Platform:{OS:'ios'},StyleSheet:{create:styles=>styles}};
 const animated={__esModule:true,default:{View:'AnimatedView',ScrollView:'ScrollView'},useSharedValue:v=>react.useRef({value:v}).current,useAnimatedStyle:fn=>fn(),withTiming:(value,opts,done)=>{animations.push(value);if(done)global.setTimeout(()=>done(true),opts.duration);return value;},cancelAnimation:()=>{},runOnJS:fn=>fn};
 const {ContentDetails}=compile('components/ContentDetails.tsx',n=>n==='react'?react:n==='react-native'?rn:n==='react-native-reanimated'?animated:n==='react-native-safe-area-context'?{useSafeAreaInsets:()=>({top:0,bottom:0})}:n==='expo-linear-gradient'?{LinearGradient:'Gradient'}:n==='lucide-react-native'?new Proxy({},{get:()=> 'Icon'}):n==='./Typography'?{Text:'Text'}:n==='./PlatformLogo'?{PlatformLogo:'PlatformLogo'}:n==='@/config/platforms'?{platformOffers:()=>[],offerModeLabel:()=>undefined}:n==='./Motion'?{useReducedMotion:()=>false}:n==='./CinematicMotion'?{measureMotionRect:()=>new Promise(resolve=>measures.push(resolve))}:n==='@/services/poster-source'?{posterSource:x=>x}:n==='@/services/detail-motion'?compile('services/detail-motion.ts'):n==='@/services/genres'?{uniqueGenres:x=>x}:n==='@/config/visual'?{visual:{font:'sans',colors:{}},genreLabel:x=>x}:undefined);
 let modalShown=false;function render(){cursor=0;const tree=ContentDetails({item:{id:'TEST',title:'TEST',genres:[],description:''},onClose:()=>closed++,origin:{current:{}}});const work=pending;pending=[];work.forEach(fn=>fn());if(autoShow&&!modalShown){modalShown=true;tree.props.onShow?.();}return tree;}
 function find(tree,label){if(!tree||typeof tree!=='object')return;if(tree.props?.accessibilityLabel===label)return tree;for(const child of [].concat(tree.props?.children??[]).flat()){const result=find(child,label);if(result)return result;}}
 return{render,show:()=>render().props.onShow?.(),close:()=>find(render(),'Chiudi dettagli').props.onPress(),button:()=>find(render(),'Chiudi dettagli'),animations,measures,closed:()=>closed,advance:ms=>{clock+=ms;for(const [id,t] of [...timers])if(t.due<=clock){timers.delete(id);t.fn();}},dispose:()=>{effects.forEach(e=>e?.cleanup?.());global.setTimeout=oldSet;global.clearTimeout=oldClear;}};
}
test('close stays in the viewport and a late origin cannot reopen a closing detail',async()=>{
 const h=harness();try{h.render();assert.equal(h.button().props.style.position,'absolute');assert(h.button().props.style.top>=0);h.close();h.measures[1](undefined);await tick();h.measures[0]({x:20,y:-300,width:280,height:700});await tick();assert(!h.animations.includes(1));h.advance(321);assert.equal(h.closed(),1);}finally{h.dispose();}
});
test('missing measurement has a bounded fallback and repeated close completes once',async()=>{
 const h=harness();try{h.render();h.advance(121);await tick();h.advance(17);assert(h.animations.includes(1));h.close();h.close();h.advance(121);await tick();h.advance(321);assert.equal(h.closed(),1);assert.equal(h.animations.filter(x=>x===0).length,1);}finally{h.dispose();}
});


test('detail opening waits for the actual Modal show event and cannot replay it',async()=>{
 const h=harness({autoShow:false});try{h.render();h.measures[0]({x:20,y:80,width:280,height:420});await tick();h.advance(200);assert(!h.animations.includes(1));h.show();h.advance(17);assert.equal(h.animations.filter(x=>x===1).length,1);h.show();h.advance(500);assert.equal(h.animations.filter(x=>x===1).length,1);}finally{h.dispose();}
});
