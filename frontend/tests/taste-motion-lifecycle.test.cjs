// Production taste grid interactions, no network or mutations of profile data.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function harness(){
 let cursor=0,cells=[],effects=[],pending=[];const settings={fontScale:1};
 const tastes=Array.from({length:8},(_,i)=>({id:['drama','comedy','horror','romance','action','music','family','crime'][i],label:'TEST '+i,explanation:'Confirmed source '+i}));
 const react={useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return[cells[i],v=>cells[i]=typeof v==='function'?v(cells[i]):v];},useMemo:fn=>fn(),useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]={deps};fn();});}};
 const name=path.resolve(__dirname,'../components/TasteIdentity.tsx'),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));
 m.require=n=>n==='react'?react:n==='react-native'?{View:'View',Pressable:'Pressable',StyleSheet:{create:x=>x},useWindowDimensions:()=>settings}:n==='@/components/Typography'?{Text:'Text'}:n==='lucide-react-native'?new Proxy({},{get:()=> 'Icon'}):n==='@/services/profile-universe'?{tasteBubbles:()=>tastes}:n==='@/config/visual'?{visual:{colors:{border:'#30343B',surface:'#101216'}}}:n==='./MobileUI'?{Section:'Section',Sheet:'Sheet',QuietAction:'QuietAction',uiStyles:{}}:n==='./Motion'?{MotionEntry:'MotionEntry'}:require(n);
 m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,name);
 const nodes=tree=>!tree||typeof tree!=='object'?[]:[tree,...[].concat(tree.props?.children??[],tree.props?.action??[]).flat().flatMap(nodes)];
 const render=(owner='TEST_OWNER')=>{cursor=0;const tree=m.exports.TasteIdentity({data:{},owner});const todo=pending;pending=[];todo.forEach(fn=>fn());return nodes(tree);};
 return {render,settings,tastes};
}

test('taste grid expands, exposes the actual source on tap and resets details for another owner',()=>{
 const h=harness();let nodes=h.render();assert.equal(nodes.filter(n=>n.type==='Pressable').length,6);
 nodes.find(n=>n.type==='QuietAction').props.onPress();nodes=h.render();assert.equal(nodes.filter(n=>n.type==='Pressable').length,8);
 nodes.find(n=>n.type==='Pressable').props.onPress();nodes=h.render();assert(nodes.some(n=>n.type==='Sheet'&&n.props.title==='TEST 0'));assert(nodes.some(n=>n.props?.children==='Confirmed source 0'));
 h.render('OTHER_OWNER');nodes=h.render('OTHER_OWNER');assert(!nodes.some(n=>n.type==='Sheet'));assert.equal(nodes.filter(n=>n.type==='Pressable').length,6);
});

test('large text uses flowing full-width taste rows with unclamped labels',()=>{
 const h=harness();h.settings.fontScale=2;const nodes=h.render(),buttons=nodes.filter(n=>n.type==='Pressable');
 assert(nodes.filter(n=>n.type==='MotionEntry').every(n=>n.props.style[1].flexBasis==='100%'));
 assert(buttons.every(n=>n.props.style({pressed:false})[0].minHeight>=44&&!n.props.style({pressed:false})[0].position));
 assert(nodes.filter(n=>n.type==='Text').every(n=>n.props.numberOfLines===undefined));
});
