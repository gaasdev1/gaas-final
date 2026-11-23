// Structural rendering only: no browser, authentication, network, or database.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
let fontScale=1;
let queueState={records:[],error:null,reconciledCount:0,receiptChecks:{}};
const flatten=value=>Array.isArray(value)?Object.assign({},...value.filter(Boolean).map(flatten)):value??{};
const primitive=kind=>({children,style,accessibilityLabel,numberOfLines,resizeMode,...rest})=>React.createElement('div',{
 'data-kind':kind,'data-style':JSON.stringify(flatten(style)),
 'data-label':accessibilityLabel,'data-lines':numberOfLines,'data-fit':resizeMode,
},children);
const rn={Platform:{OS:'web',select:values=>values.web},StyleSheet:{create:x=>x},
 useWindowDimensions:()=>({width:390,height:568,fontScale}),
 AccessibilityInfo:{isReduceMotionEnabled:async()=>true},
 ...Object.fromEntries(['View','Text','Pressable','ImageBackground','Image','Modal','ScrollView','TextInput','KeyboardAvoidingView','ActivityIndicator'].map(k=>[k,primitive(k)]))};
const compiled=new Map();
function load(file){
 const filename=path.resolve(__dirname,'..',file);
 if(compiled.has(filename))return compiled.get(filename).exports;
 const m=new Module(filename);m.paths=Module._nodeModulePaths(path.dirname(filename));compiled.set(filename,m);
 m.require=name=>{
  if(name==='react-native')return rn;
  if(name==='expo-linear-gradient')return {LinearGradient:primitive('Gradient')};
  if(name==='react-native-safe-area-context')return {SafeAreaView:primitive('SafeAreaView')};
  if(name==='lucide-react-native')return new Proxy({},{get:()=>()=>null});
  if(name==='@/services/diagnostics')return {recordUIEvent:()=>{throw Error('No diagnostics in rendering');}};
  if(name==='@/services/decision-sync')return {useDecisionQueue:()=>queueState,decisionQueue:{reconcile:()=>{throw Error('No requests in rendering');}}};
  if(name.startsWith('@/')){const stem=name.slice(2);return load(stem+(fs.existsSync(path.resolve(__dirname,'..',stem+'.ts'))?'.ts':'.tsx'));}
  return require(name);
 };
 m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,filename);
 return m.exports;
}
const {DiscoverCard}=load('components/DiscoverCard.tsx');
const {Chip,EditorialHero}=load('components/MobileUI.tsx');
const {DiscoveryChat}=load('components/DiscoveryChat.tsx');
const {DecisionActions}=load('components/DecisionActions.tsx');
const {DecisionQueueNotice}=load('components/DecisionQueueNotice.tsx');
const {ProposalsLink}=load('components/DiscoverChrome.tsx');
const item={id:'fixture-only',title:'Un titolo molto lungo per una verifica locale',genres:['Drama'],image_url:'fixture:light',release_year:2020,content_type:'movie'};
const html=(Component,props)=>renderToStaticMarkup(React.createElement(Component,props));
const styles=markup=>[...markup.matchAll(/data-style="([^"]*)"/g)].map(m=>JSON.parse(m[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&')));
test('short viewports cannot flatten or crop the discovery poster',()=>{
 for(const height of [120,204,568,844]){
  const markup=html(DiscoverCard,{item,availableHeight:height});const values=styles(markup);
  assert(values.some(s=>s.aspectRatio===2/3&&s.width==='100%'&&s.height===undefined));
  assert(values.some(s=>s.maxWidth>=260&&s.maxWidth<=360));assert(markup.includes('data-fit="contain"'));
  assert(!values.some(s=>s.height===204));
 }
});
test('large text can expand the title and stays on an opaque readable surface',()=>{
 fontScale=1.6;
 for(const image_url of ['fixture:light','fixture:dark']){
  const markup=html(DiscoverCard,{item:{...item,image_url}});
  assert(!markup.includes('data-lines="2"'));assert(styles(markup).some(s=>s.backgroundColor==='#15191F'&&s.paddingHorizontal===16));
 }
 fontScale=1;
});
test('informative preferences have no button state; editable preferences retain their handler',()=>{
 const readonly=Chip({label:'Dramma',tone:'positive'});assert.equal(readonly.type,rn.View);assert.equal(readonly.props.onPress,undefined);
 const onPress=()=>{};const editable=Chip({label:'Dramma',onPress,selected:true});assert.equal(editable.type,rn.Pressable);assert.equal(editable.props.onPress,onPress);assert.equal(editable.props.accessibilityRole,'button');
});
test('editorial fallback preserves a vertical poster instead of using landscape cover',()=>{
 const poster=html(EditorialHero,{item,onOpen:()=>{},onSave:()=>{}});
 assert(poster.includes('data-fit="contain"'));assert(styles(poster).some(s=>s.aspectRatio===2/3&&s.maxWidth===300));
 const banner=html(EditorialHero,{item:{...item,banner_url:'fixture:banner'},onOpen:()=>{},onSave:()=>{}});
 assert(banner.includes('data-fit="cover"'));
});
test('chat keeps asymmetric bubbles, bounded composer, and a secondary open-ended reference',()=>{
 const markup=html(DiscoveryChat,{open:true,onClose:()=>{},draft:'Bozza locale',onDraft:()=>{},onSend:()=>{},reference:item.title,referenceItem:item,discovery:{busy:false,config:{ai_ready:true},state:{conversation:[{role:'user',content:'Ciao'},{role:'assistant',content:'Ciao a te'}]}}});
 const values=styles(markup);assert(values.some(s=>s.maxWidth==='84%'&&s.paddingVertical===12&&s.alignSelf==='flex-end'));assert(values.some(s=>s.maxWidth==='84%'&&s.alignSelf==='flex-start'));assert(values.some(s=>s.minHeight===48&&s.maxHeight===112));assert(markup.includes('Puoi cambiare argomento'));
});
test('decision actions retain accessible identities without permanent text labels',()=>{
 const noop=()=>{};const markup=html(DecisionActions,{disabled:false,onDiscard:noop,onInterest:noop,onSave:noop,onWatched:noop});
 assert(markup.includes('data-label="Mi interessa guardarlo"'));assert(markup.includes('data-label="Salva nel Vault"'));
 assert(!markup.includes('>Scarta<'));assert(!markup.includes('>Interesse<'));assert(!markup.includes('>Già visto<'));
 assert(styles(markup).filter(s=>s.width>=48&&s.height>=48).length>=4);
});
test('ordinary queue operations are silent; uncertain decisions expose only the attention entry',()=>{
 queueState={records:[{phase:'queued',request_id:'fixture-only'}],error:null,reconciledCount:0,receiptChecks:{}};
 assert.equal(html(DecisionQueueNotice,{onRestore:()=>{}}),'');
 queueState={...queueState,records:[{phase:'uncertain',request_id:'fixture-only'}]};const before=JSON.stringify(queueState);
 const markup=html(DecisionQueueNotice,{onRestore:()=>{}});assert(markup.includes('Apri sincronizzazione'));assert(!markup.includes('Verifica salvataggi'));assert.equal(JSON.stringify(queueState),before);
});
test('the isolated ready link appears only when its caller confirms availability',()=>{
 assert.equal(html(ProposalsLink,{available:false,busy:false,onPress:()=>{}}),'');
 assert(html(ProposalsLink,{available:true,busy:false,onPress:()=>{}}).includes('Vedi le proposte'));
});
