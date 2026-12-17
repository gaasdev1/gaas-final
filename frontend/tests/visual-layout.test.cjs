// Structural rendering only: no browser, authentication, network, or database.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
let fontScale=1;
let queueState={account:'A',records:[],history:[],error:null,reconciledCount:0,receiptChecks:{}};
const flatten=value=>Array.isArray(value)?Object.assign({},...value.filter(Boolean).map(flatten)):value??{};
const primitive=kind=>({children,style,accessibilityLabel,accessibilityHint,pointerEvents,numberOfLines,resizeMode,testID,source,...rest})=>React.createElement('div',{
 'data-kind':kind,'data-style':JSON.stringify(flatten(typeof style==='function'?style({pressed:false}):style)),
 'data-label':accessibilityLabel,'data-hint':accessibilityHint,'data-pointer-events':pointerEvents,'data-lines':numberOfLines,'data-fit':resizeMode,'data-test':testID,'data-src':source?.uri,'data-href':rest.href,
},children);
const rn={PanResponder:{create:handlers=>({panHandlers:handlers})},Platform:{OS:'web',select:values=>values.web},StyleSheet:{create:x=>x,flatten:value=>Array.isArray(value)?Object.assign({},...value.filter(Boolean).map(rn.StyleSheet.flatten)):value??{}},Easing:{out:x=>x,cubic:x=>x},Animated:{Value:class {constructor(value){this.value=value;}interpolate(){return this.value;}},View:primitive('View')},
 useWindowDimensions:()=>({width:390,height:568,fontScale}),
 AccessibilityInfo:{isReduceMotionEnabled:async()=>true},
 ...Object.fromEntries(['View','Text','Pressable','ImageBackground','Image','Modal','ScrollView','TextInput','KeyboardAvoidingView','ActivityIndicator'].map(k=>[k,primitive(k)]))};
const compiled=new Map();
function load(file){
 const filename=path.resolve(__dirname,'..',file);
 if(compiled.has(filename))return compiled.get(filename).exports;
 const m=new Module(filename);m.paths=Module._nodeModulePaths(path.dirname(filename));compiled.set(filename,m);
 m.require=name=>{
  if(/^\.\/brand\/(PlayRelay|VaultSeal|MatchWordmark)$/.test(name))return require('./brand-motion-stub.cjs');
  if(name==='./brand/ChatCompanion')return {ChatCompanion:primitive('ChatCompanion')};
  if(name==='@/services/companion-guidance')return {useCompanionGuidance:()=>true};
  if(name==='react-native')return rn;
  if(name==='@/components/AnimatedTypography')return {AnimatedText:primitive('AnimatedText')};
  if(name==='@react-navigation/native')return {useIsFocused:()=>true};
  if(name==='react-native-reanimated')return {__esModule:true,default:{View:primitive('View'),ScrollView:primitive('ScrollView'),createAnimatedComponent:component=>component},useSharedValue:value=>({value}),useAnimatedStyle:fn=>fn(),useAnimatedScrollHandler:()=>undefined,useAnimatedProps:fn=>fn(),useAnimatedReaction:()=>{},useFrameCallback:()=>({setActive(){}}),interpolateColor:(_,__,colors)=>colors[0]};
  if(name==='react-native-svg')return {__esModule:true,default:primitive('Svg'),Rect:primitive('Rect'),G:primitive('G'),Path:primitive('Path')};
  if(name==='expo-haptics')return {impactAsync:()=>{throw Error('No real haptics in tests');}};
  if(name==='expo-linear-gradient')return {LinearGradient:primitive('Gradient')};
  if(name==='react-native-safe-area-context')return {SafeAreaView:primitive('SafeAreaView'),useSafeAreaInsets:()=>({top:0,bottom:0})};
  if(name==='lucide-react-native')return new Proxy({},{get:()=>()=>null});
  if(name==='@/services/diagnostics')return {recordUIEvent:()=>{throw Error('No diagnostics in rendering');}};
  if(name==='@/services/decision-sync')return {useDecisionQueue:()=>queueState,decisionQueue:{reconcile:()=>{throw Error('No requests in rendering');}}};
  if(name.startsWith('@/')){const stem=name.slice(2);return load(stem+(fs.existsSync(path.resolve(__dirname,'..',stem+'.ts'))?'.ts':'.tsx'));}
  if(name.startsWith('./')){const stem=path.relative(path.resolve(__dirname,'..'),path.resolve(path.dirname(filename),name));return load(stem+(fs.existsSync(path.resolve(__dirname,'..',stem+'.ts'))?'.ts':'.tsx'));}
  return require(name);
 };
 m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,filename);
 return m.exports;
}
const {DiscoverCard}=load('components/DiscoverCard.tsx');
const {DiscoverHeader}=load('components/DiscoverChrome.tsx');
const {Chip,EditorialHero}=load('components/MobileUI.tsx');
const {DiscoveryChat}=load('components/DiscoveryChat.tsx');
const {DecisionActions}=load('components/DecisionActions.tsx');
const {DecisionQueueActivity}=load('components/DecisionQueueNotice.tsx');
const item={id:'fixture-only',title:'Un titolo molto lungo per una verifica locale',genres:['Drama'],image_url:'fixture:light',release_year:2020,content_type:'movie'};
const html=(Component,props)=>renderToStaticMarkup(React.createElement(Component,props));
const styles=markup=>[...markup.matchAll(/data-style="([^"]*)"/g)].map(m=>JSON.parse(m[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&')));
test('Scopri keeps compact icon-only categories and a separate filter button with full touch targets',()=>{
 const noop=()=>{};
 const markup=html(DiscoverHeader,{category:'movie',overlay:true,onConfigure:noop,onCategory:noop,onHelp:noop});
 const labels=[...markup.matchAll(/data-label="([^"]+)"/g)].map(match=>match[1]);
 assert.deepEqual(labels,['GAAS','Tipo di contenuto','Film','Serie TV','Modifica i criteri della ricerca']);
 assert.equal(styles(markup).filter(style=>style.width===44&&style.height===44).length,3);
 assert(!html(DiscoverCard,{item,stage:{width:378,height:540}}).includes('>FILM<'));
});
test('short viewports cannot flatten or crop the discovery poster',()=>{
 for(const height of [120,204,568,844]){
  const markup=html(DiscoverCard,{item,availableHeight:height});const values=styles(markup);
  assert(values.some(s=>s.aspectRatio===2/3&&s.width==='100%'&&s.height===undefined));
  const expected=Math.max(160,Math.min(416,(height-8)*2/3));assert(values.some(s=>s.maxWidth===expected));if(height>=248)assert(expected*1.5+8<=height);assert(markup.includes('data-fit="contain"'));
  assert(!values.some(s=>s.height===204));
 }
});
test('large text can expand the title and stays on an opaque readable surface',()=>{
 fontScale=1.6;
 for(const image_url of ['fixture:light','fixture:dark']){
  const markup=html(DiscoverCard,{item:{...item,image_url}});
  assert(!markup.includes('data-lines="3"'));assert(styles(markup).some(s=>s.backgroundColor==='#101216'&&s.paddingHorizontal===16));
 }
 fontScale=1;
});
test('a compact poster keeps the title in view and details readable at default text size',()=>{
 const markup=html(DiscoverCard,{item,availableHeight:314});
 const values=styles(markup);
 assert(values.some(s=>s.backgroundColor==='transparent'&&s.position==='absolute'&&s.paddingHorizontal===16));
 assert(values.some(s=>s.fontSize===24&&s.lineHeight===29));
 assert(markup.includes('data-lines="3"'));
});
test('the cinematic rim is thin and decorative and matches the clipped artwork',()=>{
 const markup=html(DiscoverCard,{item});
 const values=styles(markup);
 assert(values.some(s=>s.borderRadius===24&&s.overflow==='hidden'));
 assert(values.some(s=>s.borderRadius===24&&s.borderWidth===1.25&&s.borderColor==='#D5FF3F'));
 assert(values.some(s=>s.borderRadius===24&&s.shadowColor==='#D5FF3F'));
 for(const layer of ['glow','rim'])assert.match(markup,new RegExp(`data-pointer-events="none"[^>]+data-test="discover-poster-${layer}"`));
});
test('informative preferences have no button state; editable preferences retain their handler',()=>{
 const readonly=Chip({label:'Dramma',tone:'positive'});assert.equal(readonly.type,rn.View);assert.equal(readonly.props.onPress,undefined);
 const onPress=()=>{};const editable=Chip({label:'Dramma',onPress,selected:true});assert.equal(editable.props.onPress,onPress);assert.equal(editable.props.accessibilityRole,'button');
});
test('editorial fallback preserves a vertical poster instead of using landscape cover',()=>{
 const poster=html(EditorialHero,{item,onOpen:()=>{},onSave:()=>{}});
 assert(poster.includes('data-fit="contain"'));assert(styles(poster).some(s=>s.aspectRatio===2/3&&s.maxWidth===300));
 const banner=html(EditorialHero,{item:{...item,banner_url:'fixture:banner'},onOpen:()=>{},onSave:()=>{}});
 assert(banner.includes('data-fit="cover"'));
});
test('chat keeps asymmetric bubbles, bounded composer, and a secondary open-ended reference',()=>{
 const markup=html(DiscoveryChat,{open:true,onClose:()=>{},draft:'Bozza locale',onDraft:()=>{},onSend:()=>{},reference:item.title,referenceItem:item,discovery:{busy:false,config:{ai_ready:true},state:{conversation:[{role:'user',content:'Ciao'},{role:'assistant',content:'Ciao a te'}]}}});
 const values=styles(markup);assert(values.some(s=>s.maxWidth==='84%'&&s.paddingVertical===12&&s.alignSelf==='flex-end'));assert(values.some(s=>s.maxWidth==='84%'&&s.alignSelf==='flex-start'));assert(values.some(s=>s.minHeight===48&&s.maxHeight===112));assert(markup.includes('Su questo titolo'));
});
test('current chat hides older threads and keeps failed attempts recoverable outside the transcript',()=>{
 const noop=()=>{};
 const failed={request_id:'failed-op',version:2,proposed_content_ids:[],message:'OLD FAILED REQUEST',_local_status:'failed',_local_error:'OLD FAILURE DETAIL'};
 const discovery={busy:false,config:{ai_ready:true},localChats:[failed],state:{conversation:[
  {role:'assistant',content:'OLD CONFIRMED REPLY'},
  {role:'assistant',content:'Nuova ricerca per stasera.',search_start:true},
  {role:'user',content:'CURRENT REQUEST'},
 ]}};
 const markup=html(DiscoveryChat,{open:true,onClose:noop,onDraft:noop,onSend:noop,draft:'',discovery});
 for(const text of ['CURRENT REQUEST','Conversazioni precedenti','Invii da recuperare'])assert(markup.includes(text));
 for(const text of ['OLD CONFIRMED REPLY','OLD FAILED REQUEST','OLD FAILURE DETAIL','Qualcosa di leggero','Sotto 90 minuti','>GAAS<'])assert(!markup.includes(text));
 const pending={...failed,_local_status:'uncertain',message:'CURRENT UNCERTAIN ATTEMPT'};
 const waiting=html(DiscoveryChat,{open:true,onClose:noop,onDraft:noop,onSend:noop,draft:'',discovery:{...discovery,pendingChat:pending,localChats:[failed,pending]}});
 assert(waiting.includes('CURRENT UNCERTAIN ATTEMPT'));
 assert(waiting.includes('Verifica risposta'));
 assert(!waiting.includes('Invii da recuperare'));
});
test('icon-only decision actions keep their accessible names and touch targets',()=>{
 const noop=()=>{};const markup=html(DecisionActions,{disabled:false,onDiscard:noop,onInterest:noop,onSave:noop,onWatched:noop});
 assert(markup.includes('data-label="Mi interessa guardarlo"'));assert(markup.includes('data-label="Salva nel Vault"'));
 for(const caption of ['Scarta','Mi interessa','Salva','Già visto'])assert(!markup.includes('>'+caption+'<'));
 const buttons=styles(markup).filter(s=>s.width>=44&&s.height>=44);
 assert.deepEqual(buttons.map(s=>[s.width,s.height]),[[48,48],[60,60],[48,48],[48,48]]);
});
test('a blocked decision queue leaves browsing and Vault actions usable without a dock warning',()=>{
 const noop=()=>{},markup=html(DecisionActions,{disabled:false,gestureDisabled:true,onDiscard:noop,onInterest:noop,onSave:noop,onWatched:noop});
 const visible=styles(markup).filter(s=>s.width>=44&&s.height>=44);
 assert.deepEqual(visible.map(style=>style.opacity??1),[.5,.5,1,.5]);
 const feed=fs.readFileSync(path.resolve(__dirname,'../app/tabs/feed.tsx'),'utf8');
 assert(!feed.includes('syncNotice'));assert(!feed.includes('Controlla le scelte in corso'));
 assert(fs.readFileSync(path.resolve(__dirname,'../app/tabs/profile.tsx'),'utf8').includes('DecisionQueueActivity'));
});
test('choice activity separates uncertain and archived entries and scopes them to the account',()=>{
 queueState={...queueState,records:[{phase:'uncertain',request_id:'unknown',title:'Fixture in corso'}],history:[{phase:'rejected',request_id:'old',title:'Fixture archivio'}]};
 const before=JSON.stringify(queueState),markup=html(DecisionQueueActivity,{owner:'A'});
 assert(markup.includes('In corso o da verificare'));assert(markup.includes('Scelte archiviate'));
 assert(markup.includes('Controlla ricevuta'));assert(markup.includes('Esito originale non documentato'));
 assert(!html(DecisionQueueActivity,{owner:'B'}).includes('Fixture archivio'));assert.equal(JSON.stringify(queueState),before);
});


test('the actual card renderer shows translated genre aliases once',()=>{
 const markup=html(DiscoverCard,{item:{...item,genres:['Animation','Animazione','Comedy','Commedia']}});
 assert.equal((markup.match(/Animazione/g)||[]).length,1);
 assert.equal((markup.match(/Commedia/g)||[]).length,1);
 assert(!markup.includes('Animation'));
});

const {MatchSelection}=load('components/MatchSelection.tsx');
test('cinematic results preserve ranked order, all existing actions, and do not preselect a choice',()=>{
 const noop=()=>{},a={...item,id:'A',title:'PRIMARY'},b={...item,id:'B',title:'SECOND'},c={...item,id:'C',title:'THIRD'};
 const markup=html(MatchSelection,{reveal:false,items:[a,b,c].map(item=>({item,reason:'EXISTING REASON'})),busy:false,canChoose:true,onChoose:noop,onOpen:noop,onSave:noop,onReason:noop});
 assert(markup.indexOf('PRIMARY')<markup.indexOf('SECOND'));assert(markup.indexOf('SECOND')<markup.indexOf('THIRD'));
 assert(!markup.includes('Scelta confermata'));assert.equal((markup.match(/>Scelgo questo titolo</g)||[]).length,1);assert(markup.includes('Salva nel Vault'));assert.equal((markup.match(/>Scegli</g)||[]).length,2);assert(!markup.includes('Alternativa 1'));assert(!markup.includes('Alternativa 2'));
});
test('missing discovery artwork and absent metadata have truthful final fallbacks',()=>{
 const markup=html(DiscoverCard,{item:{...item,image_url:undefined,release_year:undefined,genres:[]}});
 assert(markup.includes('Poster non disponibile'));assert(markup.includes('data-hint="Disponibilità non verificata"'));assert(!markup.includes('undefined min'));
});
test('historical confirmed choice remains distinct from an available primary recommendation',()=>{
 const noop=()=>{},markup=html(MatchSelection,{reveal:false,chosenId:'chosen',items:[{item:{...item,id:'chosen'},reason:'Existing reason'}],busy:false,canChoose:false,onChoose:noop,onOpen:noop,onSave:noop,onReason:noop});
 assert(markup.includes('Scelta confermata'));assert(!markup.includes('>Scelgo questo titolo<'));assert(!markup.includes('Mostra subito'));
});

test('the four discovery controls dispatch four distinct existing actions',()=>{
 const called=[],props={disabled:false,onDiscard:()=>called.push('discard-search'),onInterest:()=>called.push('interest'),onSave:()=>called.push('vault-only'),onWatched:()=>called.push('consumption-editor')};
 const tree=DecisionActions(props),actions=tree.props.children.props.children;
 assert.equal(actions.length,4);for(const action of actions)action.props.onPress();
 assert.deepEqual(called,['discard-search','interest','vault-only','consumption-editor']);
});

const {DiscoverDetails}=load('components/DiscoverCard.tsx');
const {PremiumMatchReveal}=load('components/PremiumMatchReveal.tsx');
test('premium result is a modal scene with the actual winner, visible 3D rotation and a separate sweep layer',()=>{
 const markup=html(PremiumMatchReveal,{item,cinema:{playing:true,reduced:false,elapsed:{value:1000},settle:()=>{}}}),values=styles(markup);
 assert(markup.includes('data-kind="Modal"'));assert(markup.includes("IT&#x27;S A MATCH"));assert(markup.includes('data-label="Poster di '+item.title+'"'));
 assert(values.some(s=>s.transform?.some(t=>typeof t.rotateY==='string'&&parseFloat(t.rotateY)>20&&parseFloat(t.rotateY)<170)));assert(markup.includes('Salta animazione e mostra le proposte'));
 assert(markup.includes('data-fit="cover"'));assert(values.some(s=>s.width>150&&s.height===s.width*1.5));
});
test('premium missing artwork keeps the actual winner title and no synthetic poster',()=>{
 const markup=html(PremiumMatchReveal,{item:{...item,image_url:undefined},cinema:{playing:true,reduced:false,elapsed:{value:1500},settle:()=>{}}});
 assert(markup.includes(item.title));assert(!markup.includes('data-fit="contain"'));assert(!markup.includes('Scelta confermata'));
});
test('the original discovery detail keeps its modal and close action',()=>{
 const markup=html(DiscoverDetails,{item,onClose:()=>{}});
 assert(markup.includes('data-kind="Modal"'));assert(markup.includes('data-label="Chiudi dettagli"'));assert(markup.includes('Cerca un trailer su YouTube'));
 assert(markup.includes('Disponibilità non verificata'));
});
test('the embedded Vault detail reuses the body and actions without nesting another modal',()=>{
 const markup=html(DiscoverDetails,{item,presentation:'embedded',onClose:()=>{}});
 assert(!markup.includes('data-kind="Modal"'));assert(!markup.includes('data-label="Chiudi dettagli"'));assert(markup.includes('Dove guardarlo'));assert(markup.includes('Cerca un trailer su YouTube'));
});
test('availability displays the stored logo, separates store and subscription, and retains every recorded mode',()=>{
 const offers=['rent','buy','rent'].map(mode=>({provider_id:'TEST_STORE',name:'Apple TV Store',mode,region:'IT',checked_at:'2026-12-06T00:00:00Z',logo_url:'https://example.com/store.png',url:'https://example.com/title/123',source:'fixture'}));
 offers.push({...offers[0],provider_id:'TEST_SUBSCRIPTION',name:'Apple TV+',mode:'flatrate',logo_url:'https://example.com/subscription.png'});
 const before=JSON.stringify(offers),markup=html(DiscoverDetails,{item:{...item,availability:offers},presentation:'embedded',onClose:()=>{}});
 assert.equal((markup.match(/data-test="provider-offer"/g)||[]).length,2);
 assert.equal((markup.match(/>Noleggio</g)||[]).length,1);
 for(const text of ['Apple TV Store','Apple TV+','Noleggio','Acquisto','Abbonamento','https://example.com/store.png','https://example.com/subscription.png','data-test="youtube-trailer-icon"'])assert(markup.includes(text));
 assert(!markup.includes('Dettagli disponibilità'));
 assert.equal((markup.match(/data-href="https:\/\/tv.apple.com\/it"/g)||[]).length,2);
 assert(markup.includes('data-href="https://www.youtube.com/results?search_query='));
 assert(!markup.includes('example.com/title/123'));
 assert(!markup.includes('€'));assert.equal(JSON.stringify(offers),before);assert.doesNotMatch(markup,/justwatch/i);
});

test('a missing-dimension question is visible in the existing chat without submitting or creating an answer',()=>{
 let sent=0,drafted=0;
 const markup=html(DiscoveryChat,{open:true,onClose:()=>{},draft:'',onDraft:()=>drafted++,onSend:()=>sent++,question:'Che genere ti va per questa ricerca?',discovery:{busy:false,config:{ai_ready:true},state:{conversation:[]}}});
 assert(markup.includes('Che genere ti va per questa ricerca?'));assert.equal(sent,0);assert.equal(drafted,0);
});


test('the chat question and separate Match action stay visible without submitting or opening anything',()=>{
 const {ChatInvitation}=load('components/DiscoverChrome.tsx');let opened=0;
 const markup=html(ChatInvitation,{question:'Quale genere ti va per questa ricerca?',onPress:()=>opened++,match:{onPress:()=>opened++,chosen:false,disabled:false}});
 assert(markup.includes('Quale genere ti va per questa ricerca?'));assert(markup.includes('data-label="Che ci guardiamo? Apri la chat con GAAS"'));assert(markup.includes('>Che ci guardiamo?<'));assert(markup.includes('data-label="Apri il Match disponibile"'));assert(!markup.includes('>Match<'));
 assert(styles(markup).some(s=>s.flex===1&&s.minHeight>=54));assert.equal(opened,0);
});
