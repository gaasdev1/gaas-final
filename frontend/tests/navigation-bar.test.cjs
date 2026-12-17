const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const {Children}=require('react');

function harness(){
 const file=path.resolve(__dirname,'../components/NavigationBar.tsx'),mod=new Module(file);
 mod.paths=Module._nodeModulePaths(path.dirname(file));const normalRequire=mod.require.bind(mod);
 const cells=[],effects=[],scheduled=[];let cursor=0;
 const react={
  useRef:value=>{const i=cursor++;return cells[i]??(cells[i]={current:value});},
  useState:value=>{const i=cursor++;if(!(i in cells))cells[i]=value;return [cells[i],next=>{cells[i]=typeof next==='function'?next(cells[i]):next;}];},
  useEffect:(effect,deps)=>{const i=cursor++;if(!effects[i]||deps.some((value,j)=>value!==effects[i].deps[j]))scheduled.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:effect()};});},
 };
 const reanimated={
  __esModule:true,default:{View:'animated-view'},Easing:{out:fn=>fn,cubic:x=>x},
  useSharedValue:value=>react.useRef({value}).current,useAnimatedStyle:style=>style(),withTiming:value=>value,cancelAnimation:()=>{},
 };
 const stubs={
  react,'react-native':{View:'view',StyleSheet:{create:styles=>styles}},'react-native-reanimated':reanimated,
  './brand/BrandIcon':{BrandIcon:'brand-icon'},'@/components/Typography':{Text:'text'},
  './Motion':{useReducedMotion:()=>true,MotionPressable:'button'},'./CinematicMotion':{VaultMotionTarget:({children})=>children},
  '@/config/visual':{visual:{font:'sans-serif',icon:{size:22},colors:{accent:'#D5FF3F',text:'#F4F3EF',muted:'#9298A3'}}},
 };
 mod.require=name=>stubs[name]??normalRequire(name);
 mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,file);
 return {
  render(props){
   cursor=0;const tree=mod.exports.NavigationBar(props);scheduled.splice(0).forEach(run=>run());
   return {tree,tabs:Children.toArray(tree.props.children).filter(element=>element.props.accessibilityRole==='tab'),
    indicator:Children.toArray(tree.props.children).find(element=>element.props.testID==='gaas-nav-indicator')};
  },
 };
}

test('the navigation marks one current section and does not navigate during rendering or layout',()=>{
 const selected=[],h=harness(),props={active:'favorites',onSelect:key=>selected.push(key),bottomInset:20};
 const initial=h.render(props);
 assert.equal(initial.tree.props.accessibilityRole,'tablist');
 assert.equal(initial.tabs.length,4);
 assert.deepEqual(initial.tabs.map(tab=>tab.props.accessibilityLabel),['Scopri','Per te','Vault','Profilo']);
 assert.deepEqual(initial.tabs.map(tab=>tab.props.accessibilityState.selected),[false,false,true,false]);
 assert.equal(initial.tree.props.style.at(-1).marginBottom,20);
 initial.tabs[2].props.onLayout({nativeEvent:{layout:{x:140,width:70,height:50,y:4}}});
 h.render(props);const measured=h.render(props);
 assert.equal(measured.indicator.props.pointerEvents,'none');
 assert.equal(measured.indicator.props.style.at(-1).width,70);
 assert.deepEqual(measured.indicator.props.style.at(-1).transform,[{translateX:140}]);
 assert.deepEqual(selected,[]);
 measured.tabs[1].props.onPress();assert.deepEqual(selected,['search']);
});
test('long press remains distinct from navigation',()=>{
 const selected=[],long=[],{tabs}=harness().render({active:'feed',onSelect:key=>selected.push(key),onLongSelect:key=>long.push(key)});
 tabs[3].props.onLongPress();assert.deepEqual(long,['profile']);assert.deepEqual(selected,[]);
});
