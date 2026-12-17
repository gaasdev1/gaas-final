const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function compile(file,resolve){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));const fallback=m.require.bind(m);m.require=n=>n==='@/services/poster-source'?require('./poster-support.cjs'):n==='@/components/Typography'?{Text:'text',TextInput:'input'}:n==='@/components/AnimatedTypography'?{AnimatedText:'text'}:resolve?.(n)??fallback(n);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,name);return m.exports;}
const geometry=compile('services/cinematic-motion.ts');
test('continuous feedback remains bounded, directional and independent of acceptance',()=>{for(const x of [-10000,-160,-79,0,79,160,10000]){const f=geometry.swipePresentation(x,400);assert(Math.abs(f.rotation)<=10);assert(Math.abs(f.tiltY)<=5);assert(Math.abs(f.tiltX)<=2);assert(f.glow<=.25);assert(f.buttonScale<=1.12);assert(f.nextScale>=.95&&f.nextScale<=1);}assert(geometry.swipePresentation(40).glow>0);assert(geometry.swipePresentation(-40).progress<0);});
test('reduced motion keeps directional status without spatial motion',()=>{const f=geometry.swipePresentation(140,50,true);assert.equal(f.rotation,0);assert.equal(f.parallax,0);assert.equal(f.tiltX,0);assert.equal(f.tiltY,0);assert.equal(f.buttonScale,1);assert.equal(f.nextScale,1);assert(f.glow>0);});
test('collection trajectory starts and ends at measured centers, not screen constants',()=>{for(const to of [{x:30,y:700,width:22,height:22},{x:900,y:450,width:44,height:30}]){const from={x:20,y:90,width:260,height:390},start=geometry.collectionPoint(0,from,to),end=geometry.collectionPoint(1,from,to);assert.equal(start.x,150);assert.equal(start.y,285);assert.equal(end.x,to.x+to.width/2);assert.equal(end.y,to.y+to.height/2);assert.equal(end.opacity,0);assert(Math.abs(end.scale-.16)<.001);assert(geometry.collectionPoint(.4,from,to).rotation>0);}});
test('a collection celebration requires explicit confirmation and known absence before saving',()=>{const can=geometry.mayCelebrateSave;assert(can([{id:'other'}],'target',true));for(const before of [undefined,null,{},[{id:'target'}],[{}],Array.from({length:1000},(_,i)=>({id:String(i)}))])assert.equal(can(before,'target',true),false);for(const confirm of [undefined,false,{},'true'])assert.equal(can([],'target',confirm),false);});
test('match stages overlap and resolve within the composition, reduced motion is final immediately',()=>{const mid=geometry.matchFrame(600);assert(mid.morph>0&&mid.morph<1);assert(mid.poster>0);assert.equal(mid.heading,0);const end=geometry.matchFrame(1750);assert(Object.values(end).every(v=>v===1));assert(Object.values(geometry.matchFrame(0,true)).every(v=>v===1));});
function hookHarness(){
 let cells=[],effects=[],cursor=0,pending=[],animations=0,active=false,onFrame,reaction;
 const settings={reduced:false,ready:true,focused:true};
 const changed=(previous,next)=>!previous||previous.length!==next.length||next.some((value,i)=>value!==previous[i]);
 const react={
  useRef:value=>{const i=cursor++;return cells[i]??(cells[i]={current:value});},
  useState:value=>{const i=cursor++;if(!(i in cells))cells[i]=value;return [cells[i],value=>{cells[i]=typeof value==='function'?value(cells[i]):value;}];},
  useCallback:(callback,deps)=>{const i=cursor++;if(changed(cells[i]?.deps,deps))cells[i]={callback,deps};return cells[i].callback;},
  useEffect:(effect,deps)=>{const i=cursor++;if(changed(effects[i]?.deps,deps))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:effect()};});},
 };
 function tick(delta){
  const before=reaction?.prepare();
  if(active)onFrame({timeSincePreviousFrame:delta});
  const after=reaction?.prepare();
  if(after!==before)reaction?.publish(after,before);
 }
 const playback={setActive(value){if(value&&!active){animations++;active=true;tick(null);}else active=value;}};
 const animated={
  __esModule:true,default:{View:'div'},useSharedValue:value=>react.useRef({value}).current,useAnimatedStyle:fn=>fn(),
  useFrameCallback:callback=>{onFrame=callback;return playback;},
  useAnimatedReaction:(prepare,publish)=>{reaction={prepare,publish};},
  runOnJS:fn=>fn,
 };
 const module=compile('components/MatchCinema.tsx',n=>n==='react'?react:n==='react-native'?{}:n==='react-native-reanimated'?animated:n==='expo-linear-gradient'?{}:n==='@react-navigation/native'?{useIsFocused:()=>settings.focused}:n==='lucide-react-native'?{}:n==='./Motion'?{useReducedMotion:()=>settings.reduced,useMotionPreferenceReady:()=>settings.ready}:n==='@/services/cinematic-motion'?geometry:n==='@/config/visual'?{visual:{colors:{}}}:undefined);
 const render=(enabled=true,prepared=true)=>{
  cursor=0;const result=module.useMatchCinema(enabled,prepared);const todo=pending;pending=[];todo.forEach(fn=>fn());return result;
 };
 return {settings,render,animations:()=>animations,
  advance:ms=>{for(let elapsed=0;active&&elapsed<ms;){const delta=Math.min(16,ms-elapsed);tick(delta);elapsed+=delta;}},
  unmount:()=>effects.forEach(e=>e?.cleanup?.()),
 };
}
test('opening a new result starts one reveal, rerender and return do not replay it',()=>{const h=hookHarness();h.render();assert.equal(h.render().playing,true);assert.equal(h.animations(),1);h.advance(geometry.cinematic.revealDuration+geometry.cinematic.revealHold+geometry.cinematic.revealExit+50);assert.equal(h.render().playing,false);assert.equal(h.render().stage,6);h.settings.focused=false;h.render();h.settings.focused=true;h.render();assert.equal(h.animations(),1);h.unmount();});
test('skip settles once and later frames never hide the result again',()=>{const h=hookHarness();h.render();h.render().settle();assert.equal(h.render().stage,5);h.advance(800);assert.equal(h.render().stage,5);h.advance(1000);assert.equal(h.render().playing,false);h.unmount();});
test('a suppressed reveal is consumed rather than replayed when motion is enabled',()=>{const h=hookHarness();h.settings.reduced=true;h.render();assert.equal(h.render().stage,5);h.settings.reduced=false;h.render();assert.equal(h.animations(),0);h.unmount();});
test('historical result never animates and navigation away cancels stage callbacks',()=>{const historical=hookHarness();historical.render(false);assert.equal(historical.render(false).playing,false);assert.equal(historical.animations(),0);historical.unmount();const h=hookHarness();h.render();h.settings.focused=false;h.render();h.advance(2000);assert.equal(h.render().stage,5);h.unmount();});
test('completion is reported after the actual end or skip, never by opening or abandoning the screen',()=>{
 const full=hookHarness();full.render();assert.equal(full.render().completed,false);full.advance(geometry.cinematic.revealDuration+geometry.cinematic.revealHold-200);assert.equal(full.render().completed,false);assert.equal(full.render().playing,true);full.advance(200);assert.equal(full.render().completed,false);full.advance(geometry.cinematic.revealExit);assert.equal(full.render().completed,true);full.unmount();
 const interrupted=hookHarness();interrupted.render();interrupted.settings.focused=false;interrupted.render();interrupted.advance(geometry.cinematic.revealDuration+geometry.cinematic.revealHold+geometry.cinematic.revealExit+50);assert.equal(interrupted.render().completed,false);interrupted.unmount();
 const skipped=hookHarness();skipped.render();skipped.render().settle();assert.equal(skipped.render().completed,true);skipped.unmount();
});
test('poster preparation does not consume the reveal and late readiness cannot resurrect a skipped or abandoned scene',()=>{
 const h=hookHarness();h.render(true,false);assert.equal(h.render(true,false).preparing,true);assert.equal(h.animations(),0);
 h.render(true,true);assert.equal(h.render(true,true).playing,true);assert.equal(h.animations(),1);h.unmount();
 const skip=hookHarness();skip.render(true,false).settle();skip.render(true,true);assert.equal(skip.animations(),0);assert.equal(skip.render().completed,true);skip.unmount();
 const away=hookHarness();away.render(true,false);away.settings.focused=false;away.render(true,true);away.settings.focused=true;away.render(true,true);assert.equal(away.animations(),0);assert.equal(away.render().preparing,false);away.unmount();
});


test('fully revealed winner stays visible for the final hold, with actions and skip still available',()=>{
 const h=hookHarness();h.render();h.render();h.advance(geometry.cinematic.revealDuration);
 assert.equal(h.render().playing,true);assert.equal(h.render().completed,false);assert(h.render().stage>=4);
 h.advance(geometry.cinematic.revealHold-1);assert.equal(h.render().playing,true);
 h.advance(1);assert.equal(h.render().playing,true);h.advance(geometry.cinematic.revealExit-1);assert.equal(h.render().completed,false);h.advance(1);assert.equal(h.render().playing,false);assert.equal(h.render().completed,true);h.unmount();
 const skip=hookHarness();skip.render();skip.advance(geometry.cinematic.revealDuration);skip.render().settle();
 assert.equal(skip.render().playing,false);skip.advance(geometry.cinematic.revealHold+100);assert.equal(skip.render().completed,true);skip.unmount();
});
