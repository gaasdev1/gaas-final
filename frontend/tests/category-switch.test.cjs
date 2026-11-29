// Hook/layout simulation only. No browser, backend, authentication or application writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function harness(){
 let cells=[],effects=[],pending=[],cursor=0,springs=[],cancelled=0;
 const settings={reduced:false,width:390,fontScale:1};
 const react={useRef:v=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return[cells[i],next=>{cells[i]=typeof next==='function'?next(cells[i]):next;}];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((x,j)=>x!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const file=path.resolve(__dirname,'../components/CategorySwitch.tsx'),m=new Module(file);m.paths=Module._nodeModulePaths(path.dirname(file));
 m.require=n=>n==='@/components/Typography'?{Text:'text',TextInput:'input'}:n==='@/components/AnimatedTypography'?{AnimatedText:'text'}:n==='react'?react:n==='react-native'?{View:'view',Text:'text',Pressable:'button',useWindowDimensions:()=>settings}:n==='react-native-reanimated'?{__esModule:true,default:{View:'animated'},useSharedValue:v=>react.useRef({value:v}).current,useAnimatedStyle:fn=>fn(),withSpring:(value,config)=>{springs.push({value,config});return value;},cancelAnimation:()=>cancelled++}:n==='./Motion'?{useReducedMotion:()=>settings.reduced,MotionPressable:'button'}:n==='@/config/visual'?{visual:{colors:{accent:'lime',text:'white'},radius:{pill:28}}}:n==='@/config/motion'?{motion:{selectionSpring:{damping:22,stiffness:240,overshootClamping:true}}}:require(n);
 m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);
 return{settings,springs,render:props=>{cursor=0;const tree=m.exports.CategorySwitch(props);const work=pending;pending=[];work.forEach(fn=>fn());return tree;},cancelled:()=>cancelled,unmount:()=>effects.forEach(e=>e?.cleanup?.())};
}
const nodes=node=>!node||typeof node!=='object'?[]:[node,...[].concat(node.props?.children??[]).flat(Infinity).flatMap(nodes)];
const options=tree=>nodes(tree).filter(n=>n.type==='button');
const indicator=tree=>nodes(tree).find(n=>n.props?.testID==='category-indicator')?.props.style[1];
function measure(tree,key,rect){options(tree).find(n=>n.props.accessibilityLabel===key).props.onLayout({nativeEvent:{layout:rect}});}
const movie={x:0,y:0,width:61,height:44},tv={x:61,y:0,width:105,height:44};

test('initial Film/TV selection uses measured local geometry without an entrance from zero',()=>{
 for(const category of ['movie','tv']){
  const h=harness(),props={category,onCategory:()=>{}};let tree=h.render(props);
  measure(tree,'Film',movie);measure(tree,'Serie TV',tv);tree=h.render(props);tree=h.render(props);
  const target=category==='movie'?movie:tv,style=indicator(tree);
  assert.equal(style.width,target.width);assert.equal(style.height,target.height);assert.equal(style.transform[0].translateX,target.x);assert.equal(h.springs.length,0);h.unmount();
 }
});
test('category changes animate to actual option widths and rapid reversal cancels obsolete animation',()=>{
 const h=harness(),sent=[],props={category:'movie',onCategory:key=>sent.push(key)};let tree=h.render(props);measure(tree,'Film',movie);measure(tree,'Serie TV',tv);tree=h.render(props);
 options(tree)[1].props.onPress();assert.deepEqual(sent,['tv']);props.category='tv';h.render(props);tree=h.render(props);assert.equal(indicator(tree).width,105);assert(h.springs.some(x=>x.value===61));
 const before=h.cancelled();props.category='movie';h.render(props);tree=h.render(props);assert.equal(indicator(tree).transform[0].translateX,0);assert(h.cancelled()>before);assert(h.springs.every(x=>x.config.overshootClamping));h.unmount();
});
test('resize and font scaling remeasure without animating from stale viewport coordinates',()=>{
 const h=harness(),props={category:'tv',onCategory:()=>{}};let tree=h.render(props);measure(tree,'Film',movie);measure(tree,'Serie TV',tv);h.render(props);
 h.settings.width=320;h.settings.fontScale=2;tree=h.render(props);measure(tree,'Film',{x:0,y:0,width:84,height:60});measure(tree,'Serie TV',{x:84,y:0,width:154,height:60});h.render(props);tree=h.render(props);
 assert.equal(indicator(tree).width,154);assert.equal(indicator(tree).height,60);assert.equal(indicator(tree).transform[0].translateX,84);assert.equal(h.springs.length,0);
 const tabs=options(tree);assert.deepEqual(tabs.map(x=>x.props.accessibilityState.selected),[false,true]);assert(tabs.every(x=>x.props.style.minHeight>=44));h.unmount();
});
test('reduced motion settles a pending category selection and unmount cancels all shared animations',()=>{
 const h=harness(),props={category:'movie',onCategory:()=>{}};let tree=h.render(props);measure(tree,'Film',movie);measure(tree,'Serie TV',tv);h.render(props);
 props.category='tv';h.render(props);const count=h.springs.length;h.settings.reduced=true;h.render(props);tree=h.render(props);assert.equal(h.springs.length,count);assert.equal(indicator(tree).transform[0].translateX,61);
 props.category='movie';h.render(props);tree=h.render(props);assert.equal(h.springs.length,count);assert.equal(indicator(tree).width,61);const before=h.cancelled();h.unmount();assert(h.cancelled()>=before+4);
});
