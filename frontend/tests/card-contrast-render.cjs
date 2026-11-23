// Test-only component renderer. No real auth, API, storage or model calls.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),React=require('react'),server=require('react-dom/server');
const base=path.resolve(__dirname,'..'),original=Module._load;
const rn=require('react-native-web');let size={width:390,height:844,scale:1,fontScale:1};
const safe={...rn,useWindowDimensions:()=>size,Modal:({visible,children})=>visible?React.createElement(rn.View,{style:{flex:1}},children):null};
const compile=(mod,file)=>mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText,file);
require.extensions['.tsx']=compile;require.extensions['.ts']=compile;
const platformSample={id:'test-service',name:'Piattaforma test'};
const items=JSON.parse(fs.readFileSync(path.resolve(base,'../../gaas-design-previews-20261119/catalog-preview-local.json'),'utf8')).map((item,i)=>({...item,watched:i>2,decision_kind:i>2?'watched_liked':undefined,affinity:{version:'preview-public-metadata',reasons:[item.genres.length?'Generi: '+item.genres.join(' · '):'Metadati del catalogo']}}));
const summary={ready:true,declared_preferences:{favorite_genres:['Drama','Animation','Adventure'],avoid_genres:['Horror'],blocked_genres:['War'],platform_ids:['test-service'],categories:['movie','tv']},effective_preferences:{favorite_genres:['Drama','Animation','Adventure']},declared_conflicts:[],activity:{watched_liked:12,watched_disliked:2,watched_unrated:3},vault:{saved:8,watched:5},derived_taste:{genre_weights:{Drama:2},genre_labels:{Drama:'Drama'}},vocabulary:{genres:['Drama','Animation','Adventure','Horror','War'],platforms:[platformSample]},decisions:[],decisions_limit:50};
let state='normal';
Module._load=function(name,parent,isMain){
 if(name==='react-native')return safe;
 if(name.includes('@react-native/assets-registry'))return {getAssetByID:()=>undefined,registerAsset:()=>0};
 if(name.includes('react-native/Libraries/Utilities/codegenNativeComponent'))return {__esModule:true,default:()=>rn.View};
 if(name.includes('react-native/Libraries/Utilities/codegenNativeCommands'))return {__esModule:true,default:()=>({})};
 if(name==='./elements'&&parent?.filename.includes('react-native-svg'))return original.call(this,path.join(base,'node_modules/react-native-svg/lib/commonjs/elements.web.js'),parent,isMain);
 if(name==='react-native-svg')return original.call(this,path.join(base,'node_modules/react-native-svg/lib/commonjs/ReactNativeSVG.web.js'),parent,isMain);
 if(name==='react-native-safe-area-context')return {SafeAreaView:rn.View};
 if(name==='@react-navigation/native')return {useIsFocused:()=>true};
 if(name==='expo-router')return {useFocusEffect:()=>{},router:{push:()=>{},replace:()=>{}}};
 if(name==='@/components/AuthGate')return {AuthGate:({children})=>children,useAuthState:()=>({profile:{id:'fixture',username:'Profilo di anteprima'}})};
 if(name==='@/services/api')return {api:new Proxy({},{get:()=>()=>{throw Error('Network forbidden in visual fixtures');}}),authSession:{logout:()=>{throw Error('No auth in fixtures');}}};
 if(name==='@/services/discovery')return {newRequestId:()=>{throw Error('No writes in fixtures');},discoveryError:()=>''};
 if(name==='@/services/diagnostics')return {recordUIEvent:()=>{}};
 if(name==='@tanstack/react-query')return {useQuery:({queryKey})=>({data:state==='empty'?(queryKey[0]==='for-you'?{items:[]}:queryKey[0]==='favorites'?[]:summary):state==='loading'?undefined:queryKey[0]==='profile-summary'?summary:queryKey[0]==='favorites'?items:{items},isLoading:state==='loading',isError:state==='error',refetch:()=>Promise.resolve()})};
 if(name==='expo-linear-gradient')return original.call(this,path.join(base,'node_modules/expo-linear-gradient/build/LinearGradient.js'),parent,isMain);
 if(name==='./NativeLinearGradient'&&parent?.filename.includes('expo-linear-gradient'))return original.call(this,path.join(base,'node_modules/expo-linear-gradient/build/NativeLinearGradient.web.js'),parent,isMain);
 if(name.startsWith('@/'))return original.call(this,path.join(base,name.slice(2)),parent,isMain);
 return original.call(this,name,parent,isMain);
};
const oldJs=require.extensions['.js'];require.extensions['.js']=(mod,file)=>file.includes('expo-linear-gradient')?compile(mod,file):oldJs(mod,file);
const {NavigationBar}=require('../components/NavigationBar.tsx');
const {DiscoverHeader,ChatInvitation}=require('../components/DiscoverChrome.tsx');
const {DecisionActions}=require('../components/DecisionActions.tsx');
const {Page,Header,Button,uiStyles:u}=require('../components/MobileUI.tsx'),{DiscoverCard}=require('../components/DiscoverCard.tsx'),{DiscoveryChat}=require('../components/DiscoveryChat.tsx'),{MatchSelection}=require('../components/MatchSelection.tsx');
const {genreLabel}=require('../config/visual.ts');for(const item of items)item.affinity.reasons=[item.genres.length?[...new Set(item.genres.map(genreLabel))].slice(0,3).join(' · '):'Trama e dettagli nel catalogo'];
const Profile=require('../app/tabs/profile.tsx').default,Vault=require('../app/tabs/favorites.tsx').default,ForYou=require('../app/tabs/search.tsx').default;
const h=React.createElement,no=()=>{};

const out=path.resolve(base,'../../gaas-design-previews-20261119');
for(const [label,index] of [['light',1],['dark',2]]){size={width:390,height:844,scale:1,fontScale:1};rn.AppRegistry.registerComponent('Contrast',()=>()=>h(rn.View,{style:{width:390,padding:16,backgroundColor:'#0B0D10',gap:12}},h(rn.Text,{style:u.muted},'Test contrasto · poster reale · nessuna sessione'),h(DiscoverCard,{item:items[index],availableHeight:430,depth:false})));const app=rn.AppRegistry.getApplication('Contrast',{});const markup=server.renderToStaticMarkup(app.element),css=server.renderToStaticMarkup(app.getStyleElement());fs.writeFileSync(path.join(out,'card-contrast-'+label+'.html'),'<!doctype html><html><head><meta charset="utf-8">'+css+'<style>html,body{margin:0;background:#0B0D10}</style></head><body>'+markup+'</body></html>');}
console.log('Due prove isolate della card con poster chiaro e scuro, senza Auth o scritture.');
