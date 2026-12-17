// Static rendering of production Profile components. Motion execution is checked in the browser separately.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
let fontScale=1;
const primitive=kind=>({children,style,accessibilityLabel,accessibilityRole,disabled,...rest})=>React.createElement('div',{'data-kind':kind,'data-style':JSON.stringify(style),'data-label':accessibilityLabel,'data-role':accessibilityRole,'data-disabled':disabled?'true':undefined},children);
const rn={useWindowDimensions:()=>({width:390,height:844,fontScale}),Platform:{OS:'web',select:x=>x.web},StyleSheet:{create:x=>x,flatten:value=>Array.isArray(value)?Object.assign({},...value.filter(Boolean).map(rn.StyleSheet.flatten)):value??{}},...Object.fromEntries(['View','Text','Pressable','ScrollView','Modal','ActivityIndicator'].map(k=>[k,primitive(k)]))};
const memo=new Map();
function load(file){const filename=path.resolve(__dirname,'..',file);if(memo.has(filename))return memo.get(filename).exports;const m=new Module(filename);m.filename=filename;m.paths=Module._nodeModulePaths(path.dirname(filename));memo.set(filename,m);m.require=name=>{
 if(name==='react-native')return rn;
 if(name==='react-native-svg')return {__esModule:true,default:primitive('Svg'),...Object.fromEntries(['Defs','LinearGradient','Path','Circle','Stop'].map(k=>[k,primitive(k)]))};
  if(name==='@/components/AnimatedTypography')return {AnimatedText:primitive('AnimatedText')};
 if(name==='react-native-reanimated'){const api={View:primitive('AnimatedView'),Text:primitive('AnimatedText'),ScrollView:primitive('AnimatedScrollView')};return {__esModule:true,default:api,useSharedValue:value=>({value}),useAnimatedStyle:fn=>fn(),useAnimatedScrollHandler:()=>()=>{},interpolateColor:(value,_,colors)=>colors[value?1:0]};}
 if(name==='react-native-safe-area-context')return {SafeAreaView:primitive('SafeArea'),useSafeAreaInsets:()=>({top:0,left:0,right:0,bottom:0})};
 if(name==='expo-linear-gradient')return {LinearGradient:primitive('Gradient')};
 if(name==='lucide-react-native')return new Proxy({},{get:()=>()=>null});
 if(name==='@react-navigation/native')return {useIsFocused:()=>true};
 if(name==='@react-native-async-storage/async-storage')return {__esModule:true,default:{}};
 if(name==='./Motion')return {useReducedMotion:()=>true,useMotionPreferenceReady:()=>true,MotionPressable:primitive('Pressable'),MotionEntry:primitive('View')};
 if(name==='@/services/api')return {api:{put:()=>{throw Error('No writes allowed in static rendering');}}};
 if(name==='@/services/discovery')return {discoveryError:()=>''};
 if(name==='./MobileUI')return {Section:({title,children,action})=>React.createElement('section',{},React.createElement('h2',{},title),action,children),Sheet:primitive('Sheet'),QuietAction:primitive('Action'),Button:primitive('Button'),uiStyles:{}};
 if(name.startsWith('@/')||name.startsWith('./')){const stem=name.startsWith('@/')?path.resolve(__dirname,'..',name.slice(2)):path.resolve(path.dirname(filename),name);if(stem.endsWith('.json'))return require(stem);return load(path.relative(path.resolve(__dirname,'..'),stem)+(fs.existsSync(stem+'.ts')?'.ts':'.tsx'));}
 return require(name);
 };m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,filename);return m.exports;}
const html=(C,p)=>renderToStaticMarkup(React.createElement(C,p));
const {TasteIdentity}=load('components/TasteIdentity.tsx'),{CategoryPill,profileCategories}=load('components/ProfileCategories.tsx'),{ProfilePage}=load('components/ProfilePage.tsx'),{ProfileActivity}=load('components/ProfileActivity.tsx');
const data={effective_preferences:{favorite_genres:['Comedy'],avoid_genres:[],blocked_genres:[]},derived_taste:{positive_genres:{comedy:3}},taste_identities:[],activity:{watched_liked:1,watched_disliked:0,watched_unrated:0},vault:{saved:1},confirmed_choices:1};
test('reduced motion renders one scrolling flow with visible Profile content',()=>{
 const markup=html(ProfilePage,{name:'TEST ONLY',header:()=>React.createElement('span',{},'TEST ONLY HEADER'),children:React.createElement('span',{},'TEST ONLY BODY')});
 assert.equal((markup.match(/TEST ONLY HEADER/g)||[]).length,1);assert(markup.includes('TEST ONLY BODY'));assert(!markup.includes('"position":"absolute"'));
});
test('real evidence labels stay visible at large text and missing data has a meaningful empty state',()=>{
 fontScale=2;const markup=html(TasteIdentity,{data,owner:'TEST_ONLY'});assert(markup.includes('Commedia. Scopri il criterio'));assert(!markup.includes('"opacity":0'));
 const empty=html(TasteIdentity,{data:{...data,effective_preferences:{favorite_genres:[],avoid_genres:[]},derived_taste:{positive_genres:{}}}});assert(empty.includes('Scegli i tuoi gusti'));fontScale=1;
});
test('unsupported categories are visible but disabled, without fake selection or contextual editors',()=>{
 const disabled=profileCategories.filter(c=>!c.enabled);assert.equal(disabled.length,4);
 for(const category of disabled){const markup=html(CategoryPill,{category,selected:false,onPress:()=>{throw Error('No fake activation');}});assert(markup.includes('In arrivo'));assert(markup.includes('data-disabled="true"'));}
});
test('activity uses real singular counts and does not invent a streak or a celebration on initial render',()=>{
 const markup=html(ProfileActivity,{data,owner:'TEST_ONLY',onVault:()=>{}});
 for(const text of ['1 guardato','1 salvato','1 scelta'])assert(markup.includes(text));assert(!markup.includes('Nuovo traguardo'));assert(!markup.includes('streak'));
});
