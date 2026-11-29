// Font loading/layout contracts in isolation. No browser, Auth or API writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const flatten=value=>Array.isArray(value)?Object.assign({},...value.filter(Boolean).map(flatten)):value??{};
function load(file,resolve){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,name);return m.exports;}
const {visual:v}=load('config/visual.ts',n=>n==='react-native'?{Platform:{select:x=>x.web}}:n==='@/services/genres'?{}:undefined);
const {textFace}=load('config/typography.ts',n=>n==='./visual'?{visual:v}:undefined);
const primitive=tag=>({style,children,allowFontScaling,...props})=>React.createElement(tag,{'data-style':JSON.stringify(flatten(style)),'data-scale':String(allowFontScaling),'aria-label':props.accessibilityLabel},children);
const typography=load('components/Typography.tsx',n=>n==='react-native'?{StyleSheet:{flatten},Text:primitive('span'),TextInput:primitive('input')}:n==='@/config/visual'?{visual:v}:n==='@/config/typography'?{textFace}:undefined);
test('shipped weights use real static faces and Space Grotesk is opt-in for Match',()=>{
 assert.equal(textFace('400').family,v.fonts.regular);assert.equal(textFace('500').family,v.fonts.medium);
 for(const weight of ['600','700','800','900','bold'])assert.equal(textFace(weight).family,v.fonts.bold);
 assert.equal(textFace('400',true).family,v.fonts.match);
});
test('text and input remain readable before loading; loaded faces avoid synthetic weights and preserve scaling',()=>{
 const h=React.createElement;
 for(const Component of [typography.Text,typography.TextInput]){
  const render=faces=>renderToStaticMarkup(h(typography.FontFaces.Provider,{value:new Set(faces)},h(Component,{accessibilityLabel:'TEST',allowFontScaling:true,style:[{fontWeight:'700',fontSize:28,lineHeight:38},{color:v.colors.text}]})));
  const fallback=render([]),loaded=render([v.fonts.bold]);
  assert(fallback.includes('system-ui'));assert(loaded.includes(v.fonts.bold));assert(loaded.includes('&quot;fontWeight&quot;:&quot;400&quot;'));
  for(const markup of [fallback,loaded]){assert(markup.includes('data-scale="true"'));assert(markup.includes('&quot;fontSize&quot;:28'));assert(markup.includes('&quot;lineHeight&quot;:38'));}
 }
});
function providerHarness(){
 let cursor=0,cells=[],effect,updates=0;const pending=new Map();
 const react={useState:initial=>{const i=cursor++;if(!(i in cells))cells[i]=initial;return[cells[i],next=>{updates++;cells[i]=typeof next==='function'?next(cells[i]):next;}];},useEffect:fn=>{effect??=fn;}};
 const {FontProvider}=load('components/FontProvider.tsx',n=>n==='react'?react:n==='expo-font'?{FontDisplay:{SWAP:'swap'},loadAsync:(name,source)=>new Promise((resolve,reject)=>pending.set(name,{resolve,reject,source}))}:n==='./Typography'?{FontFaces:{Provider:'provider'}}:n==='@/config/visual'?{visual:v}:n.endsWith('.ttf')?n:undefined);
 const render=()=>{cursor=0;return FontProvider({children:'APP'});};render();const cleanup=effect();return{render,pending,cleanup,updates:()=>updates};
}
test('font loading never gates the app; one failed font does not suppress successfully loaded faces',async()=>{
 const h=providerHarness();assert.equal(h.render().props.children,'APP');assert.equal(h.pending.size,4);
 h.pending.get(v.fonts.regular).resolve();h.pending.get(v.fonts.bold).reject(Error('simulated missing asset'));
 await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual([...h.render().props.value],[v.fonts.regular]);assert.equal(h.render().props.children,'APP');
 assert([...h.pending.values()].every(p=>p.source.display==='swap'));h.cleanup();
 const count=h.updates();h.pending.get(v.fonts.match).resolve();await new Promise(resolve=>setImmediate(resolve));assert.equal(h.updates(),count);
});
