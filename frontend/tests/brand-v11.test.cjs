// Static approved geometry and existing navigation behavior. No app data/network.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const memo=new Map();
function load(name){
 const file=path.resolve(__dirname,'../components/brand',name+'.ts'+(name==='wordmarkPaths'?'':'x'));
 if(memo.has(file))return memo.get(file).exports;
 const mod=new Module(file);mod.paths=Module._nodeModulePaths(path.dirname(file));memo.set(file,mod);
 mod.require=id=>id==='react-native-svg'?{__esModule:true,default:'svg',G:'g',Path:'path'}:id.startsWith('./')?load(id.slice(2)):require(id);
 mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,file);
 return mod.exports;
}
const {BrandIcon}=load('BrandIcon'),{Wordmark}=load('Wordmark');
const fixtures=path.join(__dirname,'fixtures/brand-v11');
const flatten=node=>!node||typeof node!=='object'?[]:[node,...[].concat(node.props.children??[]).flat(Infinity).flatMap(flatten)];

test('all four glyphs preserve exact V11 master paths, transforms and stroke',()=>{
 for(const [name,file] of Object.entries({discover:'01_g_Scopri',forYou:'02_a_Per_te',vault:'03_a_Vault',profile:'04_s_Profilo'})){
  const master=fs.readFileSync(path.join(fixtures,file+'_neutral.svg'),'utf8');
  const tree=BrandIcon({name,size:22,color:'#123456'}),nodes=flatten(tree);
  assert.equal(tree.props.viewBox,'0 0 24 24');assert.equal(tree.props.width,22);assert.equal(tree.props.height,22);
  assert.equal(tree.props.accessible,false);
  assert.equal(nodes.find(n=>n.type==='g').props.transform,master.match(/<g transform="([^"]+)"/)[1]);
  assert.deepEqual(nodes.filter(n=>n.type==='path').map(n=>n.props.d),[...master.matchAll(/<path[^>]* d="([^"]+)"/g)].map(m=>m[1]));
  for(const node of nodes.filter(n=>n.type==='path')){
   assert.equal(node.props.strokeWidth,1.75);
   assert(['none','#123456'].includes(node.props.stroke));assert(['none','#123456'].includes(node.props.fill));
  }
 }
});

test('static wordmark preserves master geometry, theme colors and its accessible name',()=>{
 const master=fs.readFileSync(path.join(fixtures,'GAAS_Play_dark.svg'),'utf8');
 const tree=Wordmark({width:78,ink:'#F4F3EF',accent:'#D5FF3F'}),nodes=flatten(tree);
 assert.equal(tree.props.accessibilityLabel,'GAAS');assert.equal(tree.props.viewBox,'0 0 660 224');
 assert.equal(tree.props.height,78*224/660);
 assert.deepEqual(nodes.filter(n=>n.type==='path').map(n=>n.props.d),[...master.matchAll(/<path[^>]* d="([^"]+)"/g)].map(m=>m[1]));
 assert.equal(nodes.filter(n=>n.type==='path')[2].props.fill,'#D5FF3F');
});

test('static components do not import motion, platform setup or network dependencies',()=>{
 for(const name of ['BrandIcon.tsx','Wordmark.tsx','wordmarkPaths.ts']){
  const source=fs.readFileSync(path.join(__dirname,'../components/brand',name),'utf8');
  assert(!/reanimated|useEffect|setInterval|fetch\(|MatchWordmark|VaultSeal|PlayRelay/.test(source));
 }
});
