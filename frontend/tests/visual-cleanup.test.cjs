// Rendering and real action callbacks, synthetic inputs only. No APIs/storage.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const noticeFile=path.resolve(__dirname,'../services/action-notice.ts'),noticeModule=new Module(noticeFile);noticeModule._compile(ts.transpileModule(fs.readFileSync(noticeFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,noticeFile);
let records=[];const primitive=kind=>props=>{records.push({kind,...props});return React.createElement('div',{'data-kind':kind,'data-label':props.accessibilityLabel},props.children);};
const cache=new Map();function load(file){const name=path.resolve(__dirname,'..',file);if(cache.has(name))return cache.get(name).exports;const m=new Module(name);cache.set(name,m);m.paths=Module._nodeModulePaths(path.dirname(name));m.require=n=>{
  if(/^\.\/brand\/(PlayRelay|VaultSeal|MatchWordmark)$/.test(n))return require('./brand-motion-stub.cjs');
 if(n==='react-native')return {Platform:{OS:'web',select:x=>x.web},StyleSheet:{create:x=>x},useWindowDimensions:()=>({width:390,height:844,fontScale:1}),...Object.fromEntries(['View','Text','Pressable','ScrollView','Modal','Image','ImageBackground','ActivityIndicator'].map(k=>[k,primitive(k)]))};
 if(n==='react-native-svg')return {__esModule:true,default:primitive('Svg'),...Object.fromEntries(['Defs','LinearGradient','Path','Stop'].map(k=>[k,primitive(k)]))};
 if(n==='react-native-reanimated')return {__esModule:true,default:{View:primitive('Animated')},useSharedValue:value=>({value}),useAnimatedStyle:fn=>fn(),interpolateColor:(_,__,colors)=>colors[0]};
 if(n==='lucide-react-native')return new Proxy({},{get:(_,name)=>primitive('Icon:'+String(name))});
 if(n==='expo-linear-gradient')return {LinearGradient:primitive('Gradient')};
 if(n==='react-native-safe-area-context')return {SafeAreaView:primitive('SafeArea')};
 if(n==='@/components/Typography'||n==='./Typography')return {Text:primitive('Text')};
 if(n==='./Motion')return {MotionEntry:primitive('Entry'),MotionPressable:primitive('Pressable'),useReducedMotion:()=>true,useMotionPreferenceReady:()=>true};
 if(n==='@/services/diagnostics')return {entryImageReady:()=>{}};
 if(n.startsWith('@/')||n.startsWith('./')){const stem=n.startsWith('@/')?path.resolve(__dirname,'..',n.slice(2)):path.resolve(path.dirname(name),n);return load(path.relative(path.resolve(__dirname,'..'),stem)+(fs.existsSync(stem+'.ts')?'.ts':'.tsx'));}return require(n);
 };m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,name);return m.exports;}
const render=(C,props)=>{records=[];return renderToStaticMarkup(React.createElement(C,props));};
const item={id:'TEST_ONLY',title:'Titolo di prova',content_type:'movie',genres:[],watched:true,release_year:2024,runtime_minutes:95};
test('Vault judgment badges have distinct shapes, accessible names and no rating mutation on touch',()=>{
 const {LibraryPoster}=load('components/MobileUI.tsx');
 for(const [kind,label,icon] of [['watched_liked','Apprezzato','ThumbsUp'],['watched_disliked','Non apprezzato','ThumbsDown'],['watched_unrated','Guardato senza giudizio','Eye']]){
  let opened=0,stopped=0;const html=render(LibraryPoster,{item:{...item,decision_kind:kind},status:label,onOpen:()=>opened++});
  assert(!html.includes('>'+label+'<'));assert(records.some(r=>r.kind==='Icon:'+icon));const badge=records.find(r=>r.kind==='Pressable'&&r.accessibilityRole==='text');assert.equal(badge.accessibilityLabel,label);badge.onPress({stopPropagation:()=>stopped++});assert.equal(stopped,1);assert.equal(opened,0);
  const card=records.find(r=>r.kind==='Pressable'&&r.accessibilityRole==='button');card.onPress();assert.equal(opened,1);
 }
});
test('milestone keeps an accessible unlocked state and opens its criterion without repeated status text',()=>{
 const {ProfileAchievement}=load('components/ProfileAchievement.tsx');let opened=0;const html=render(ProfileAchievement,{id:'choice',title:'Prima scelta',earned:true,fresh:false,onPress:()=>opened++});
 assert(!html.includes('>Raggiunto<'));assert(records.some(r=>r.kind==='Icon:Check'));const button=records.find(r=>r.kind==='Pressable');assert(button.accessibilityLabel.includes('raggiunto'));button.onPress();assert.equal(opened,1);
});
test('Per te position is announced and technical fallback labels do not imply personal evidence',()=>{
 const {ForYouPage,ForYouProgress}=load('components/ForYouPage.tsx'),{forYouReasons}=load('services/for-you-reasons.ts');const sample={...item,selection_label:'Popolare nel catalogo',affinity:{reasons:['Un genere che segui.']}};
 const progress=render(ForYouProgress,{index:14,total:15});
 assert(records.some(r=>r.accessibilityLabel==='Proposta 15 di 15'&&r.accessibilityValue.max===15));assert(!progress.includes('15 / 15'));
 const calls=[];
 const html=render(ForYouPage,{item:sample,index:3,height:600,busy:false,saved:false,onOpen:()=>calls.push('open'),onReason:()=>calls.push('reason'),onSave:()=>calls.push('save')});
 assert(!html.includes('Popolare nel catalogo'));
 for(const label of ['Salva ','Dettagli di ','Perché per me: '])records.find(r=>r.accessibilityLabel===label+sample.title).onPress();
 assert.deepEqual(calls,['save','open','reason']);
 assert(records.some(r=>r.testID==='for-you-poster-rim'&&r.pointerEvents==='none'));
 assert(forYouReasons(sample)[0].includes('scoperta'));assert(!forYouReasons(sample).includes('Un genere che segui.'));
});
test('alternative details, independent saving and choosing invoke only their own callbacks',()=>{
 const {MatchAlternative}=load('components/MatchAlternative.tsx');const calls=[];render(MatchAlternative,{item,reason:'Una ragione specifica.',disabled:false,canChoose:true,onOpen:()=>calls.push('open'),onSave:()=>calls.push('save'),onChoose:()=>calls.push('choose'),onReason:()=>calls.push('reason')});
 for(const [label,expected] of [['Dettagli di '+item.title,'open'],['Salva nel Vault: '+item.title,'save'],['Scegli '+item.title,'choose']]){const action=records.find(r=>r.accessibilityLabel===label&&r.onPress);assert(action);action.onPress();assert.equal(calls.at(-1),expected);}
 assert.deepEqual(calls,['open','save','choose']);assert(!records.some(r=>String(r.children).includes('Alternativa 1')));
});
test('alternative save remains visibly labelled, locks pending/saved and never celebrates an error',()=>{
 const {MatchAlternative}=load('components/MatchAlternative.tsx');
 for(const [saveState,disabled,label] of [['pending',true,'Salvataggio…'],['saved',true,'Nel Vault'],['error',false,'Controlla'],['idle',false,'Salva']]){
  const markup=render(MatchAlternative,{saveState,item,reason:'Motivo verificato.',disabled:false,canChoose:true,onOpen:()=>{},onSave:()=>{},onChoose:()=>{},onReason:()=>{}});
  const saveLabel=(saveState==='error'?'Controlla nel Vault: ':'Salva nel Vault: ')+item.title;
  const save=records.find(r=>r.accessibilityLabel===saveLabel&&r.onPress);assert.equal(save.disabled,disabled);assert(markup.includes('>'+label+'<'));if(saveState==='error')assert(!markup.includes('Nel Vault'));
 }
});
test('only explicit successes are transient; uncertain outcomes and errors are never classified as toasts',()=>{
 const {isTransientFeedNotice,FeedConfirmation}=load('components/FeedConfirmation.tsx');assert(isTransientFeedNotice('Ricerca aggiornata'));assert(isTransientFeedNotice('Salvato nel Vault'));for(const success of ['Giudizio aggiornato.','Apprezzato · Giudizio confermato','Non apprezzato · Giudizio confermato'])assert(isTransientFeedNotice(success));
 for(const error of ['Conferma non ricevuta: controlla il Vault prima di riprovare.','Esito da verificare','Consenso richiesto',''])assert.equal(isTransientFeedNotice(error),false);
 render(FeedConfirmation,{message:'Ricerca aggiornata'});assert(records.some(r=>r.pointerEvents==='none'&&r.style?.position==='absolute'));
});
test('actual notice expiry hook schedules only success and cannot erase a newer error',()=>{
 let effect,callback,delay,cancelled=false;const filename=path.resolve(__dirname,'../components/FeedConfirmation.tsx'),m=new Module(filename);m.require=name=>name==='@/services/action-notice'?noticeModule.exports:name==='react'?{useEffect:fn=>effect=fn}:name==='react-native'?{}:name==='./Typography'?{}:name==='@/config/visual'?{}:require(name);m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText,filename);
 const originalSet=global.setTimeout,originalClear=global.clearTimeout;global.setTimeout=(fn,ms)=>{callback=fn;delay=ms;return 7;};global.clearTimeout=id=>{if(id===7)cancelled=true;};
 try{let message='Ricerca aggiornata';const setter=fn=>message=fn(message);m.exports.useTransientFeedNotice(message,setter);const cleanup=effect();assert.equal(delay,3000);message='Esito incerto: verifica prima di riprovare';callback();assert.equal(message,'Esito incerto: verifica prima di riprovare');cleanup();assert(cancelled);callback=undefined;m.exports.useTransientFeedNotice(message,setter);assert.equal(effect(),undefined);assert.equal(callback,undefined);
  message='Ricerca aggiornata';m.exports.useTransientFeedNotice(message,setter);effect();callback();assert.equal(message,'');
 }finally{global.setTimeout=originalSet;global.clearTimeout=originalClear;}
});

test('Match shows a verbal band and keeps the exact backend index only in details',()=>{
 const {CompatibilityBadge}=load('components/CompatibilityBadge.tsx');
 const sample={...item,affinity:{version:'compatibility-v2',reasons:[],compatibility:{version:'compatibility-v2',value:73.4,scale:100,calibrated_probability:false,coverage:.5,sufficiency:'supported',reasons:['Una ragione verificata']}}};
 const html=render(CompatibilityBadge,{item:sample});assert(html.includes('Ottima affinità'));assert(!html.includes('73.4'));assert(!html.includes('%'));assert(records.some(r=>r.accessibilityLabel==='Ottima affinità'));
 const {compatibilityPresentation,compatibilityDetails}=load('services/compatibility-label.ts');
 for(const [value,label] of [[59.9,'Da esplorare'],[60,'Buona affinità'],[69.9,'Buona affinità'],[70,'Ottima affinità'],[79.9,'Ottima affinità'],[80,'Affinità eccellente'],[100,'Affinità eccellente']])assert.equal(compatibilityPresentation({...sample,affinity:{...sample.affinity,compatibility:{...sample.affinity.compatibility,value}}}).label,label);
 assert(compatibilityDetails(sample,'Una ragione verificata').includes('73,4/100'));assert(compatibilityDetails(sample,'Una ragione verificata').includes('Una ragione verificata'));
 assert.equal(render(CompatibilityBadge,{item}), '');assert.equal(render(CompatibilityBadge,{item:{...sample,affinity:{...sample.affinity,compatibility:{...sample.affinity.compatibility,value:NaN}}}}),'');
});
