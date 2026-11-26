// Lifecycle of the production orb, with isolated animation clocks; no API/storage.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function harness(){
 let cursor=0,cells=[],effects=[],pending=[],events=[];
 const settings={ready:false,reduced:true,focused:true};
 const react={useRef:value=>{const i=cursor++;return cells[i]??(cells[i]={current:value});},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const animated={__esModule:true,default:{View:'animated-view'},useSharedValue:value=>react.useRef({value}).current,useAnimatedStyle:()=>({}),withTiming:value=>value,withSpring:value=>value,withSequence:(...xs)=>xs.at(-1),withRepeat:(value,count)=>{events.push({kind:'repeat',count});return value;},withDelay:(delay,value)=>{events.push({kind:'delay',delay});return value;},cancelAnimation:()=>events.push({kind:'cancel'})};
 const name=path.resolve(__dirname,'../components/TasteIdentity.tsx'),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));
 m.require=n=>n==='react'?react:n==='react-native'?{Text:'text',View:'view',Pressable:'button'}:n==='react-native-reanimated'?animated:n==='expo-linear-gradient'?{LinearGradient:'gradient'}:n==='lucide-react-native'?{Sparkles:'icon',Compass:'icon',Clapperboard:'icon',Search:'icon',Music:'icon'}:n==='@react-navigation/native'?{useIsFocused:()=>settings.focused}:n==='./Motion'?{useReducedMotion:()=>settings.reduced,useMotionPreferenceReady:()=>settings.ready}:n==='@/config/visual'?{visual:{colors:{accent:'lime'}}}:n==='./MobileUI'?{uiStyles:{}}:n.startsWith('@/services/')?{}:require(n);
 // Test-only export in the in-memory compiled module; production API stays private.
 m._compile(ts.transpileModule(fs.readFileSync(name,'utf8')+'\nexport {TasteOrb};',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,name);
 const item={id:'TEST',label:'Test',support:1,explanation:'',x:0,y:4,width:112,height:112,capsule:false,order:1};
 const render=()=>{cursor=0;m.exports.TasteOrb({item,onOpen:()=>{}});const todo=pending;pending=[];todo.forEach(f=>f());};
 return {settings,render,events,unmount:()=>effects.forEach(e=>e?.cleanup?.())};
}
test('orb waits for the actual motion preference, enters once and floats for only two initial cycles',()=>{
 const h=harness();h.render();assert(!h.events.some(e=>e.kind==='delay'));
 h.settings.ready=true;h.settings.reduced=false;h.render();
 assert.equal(h.events.filter(e=>e.kind==='delay'&&e.delay===70).length,1);
 assert.deepEqual(h.events.filter(e=>e.kind==='repeat').map(e=>e.count),[2]);
 h.settings.focused=false;h.render();h.settings.focused=true;h.render();
 h.settings.reduced=true;h.render();h.settings.reduced=false;h.render();
 assert.equal(h.events.filter(e=>e.kind==='delay'&&e.delay===70).length,1);
 assert.equal(h.events.filter(e=>e.kind==='repeat').length,1);h.unmount();
});
test('a reduced-motion entry is consumed and does not replay when motion is enabled',()=>{
 const h=harness();h.settings.ready=true;h.render();h.settings.reduced=false;h.render();
 assert(!h.events.some(e=>e.kind==='delay'||e.kind==='repeat'));h.unmount();
});
