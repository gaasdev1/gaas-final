import type {Content} from '@/types/content';
import type {MotionRect} from '@/services/cinematic-motion';
import {setFixtureTextScale} from './motion-fixtures/native';
import Onboarding from '@/app/onboarding';
import {setOnboardingOutcome} from './motion-fixtures/api';
import {resetFixtureOnboarding} from './motion-fixtures/auth';
import {CinematicMotionProvider,useCinematicMotion,measureMotionRect} from '@/components/CinematicMotion';
// Interactive test entry. Not imported by any application route or production build.
import {useEffect,useRef,useState} from 'react';
import {AppRegistry,View,Text,ScrollView,AccessibilityInfo,Platform} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {visual as v} from '@/config/visual';
import {Page,Button,uiStyles as s} from '@/components/MobileUI';
import {MatchSelection} from '@/components/MatchSelection';
import {ReadySignal} from '@/components/ReadySignal';
import {ForYouPage} from '@/components/ForYouPage';
import {DiscoveryChat} from '@/components/DiscoveryChat';
import {NavigationBar} from '@/components/NavigationBar';
import {SwipeDeck,type SwipeDeckHandle} from '@/components/SwipeDeck';
import {DiscoverCard} from '@/components/DiscoverCard';
import {DecisionActions} from '@/components/DecisionActions';
import Profile from '@/app/tabs/profile';
import Vault from '@/app/tabs/favorites';
import ForYou from '@/app/tabs/search';
import {items} from './motion-fixtures/data';
import {setFixtureScenario} from './motion-fixtures/query';

let reduced=false;const listeners=new Set<(value:boolean)=>void>();
AccessibilityInfo.isReduceMotionEnabled=async()=>reduced;
AccessibilityInfo.addEventListener=((_:string,fn:(value:boolean)=>void)=>{listeners.add(fn);return {remove:()=>{listeners.delete(fn);}};}) as unknown as typeof AccessibilityInfo.addEventListener;
function Harness(){
 const cinema=useCinematicMotion(),origin=useRef<View>(null),[departure,setDeparture]=useState<{item:Content;from:MotionRect}>(),[noArtwork,setNoArtwork]=useState(false);
 const [saveOutcome,setSaveOutcome]=useState('success'),[savedIds,setSavedIds]=useState<string[]>([]),[decisionCalls,setDecisionCalls]=useState(0),[saveCalls,setSaveCalls]=useState(0),[reveal,setReveal]=useState(true);
 const [largeText,setLargeText]=useState(false),[scenario,setScenario]=useState('normal');const deck=useRef<SwipeDeckHandle>(null),saveLock=useRef(false);const [cardIndex,setCardIndex]=useState(0),[chosen,setChosen]=useState<string>();
 const [screen,setScreen]=useState('match'),[epoch,setEpoch]=useState(0),[saved,setSaved]=useState(false),[saving,setSaving]=useState(false),[quiet,setQuiet]=useState(false),[draft,setDraft]=useState(''),[messages,setMessages]=useState([{role:'assistant',content:'Che cosa ti va stasera?'}]),[busy,setBusy]=useState(false),[metrics,setMetrics]=useState('');
 useEffect(()=>{cinema?.cancel();},[screen]);
 function measure(){const times:number[]=[];let previous=performance.now(),start=previous;function frame(now:number){times.push(now-previous);previous=now;if(now-start<1800)requestAnimationFrame(frame);else{const sorted=times.slice(1).sort((a,b)=>a-b);setMetrics(JSON.stringify({raf_intervals:sorted.length,p50_ms:sorted[Math.floor(sorted.length*.5)],p95_ms:sorted[Math.floor(sorted.length*.95)],max_ms:sorted.at(-1)}));}}requestAnimationFrame(frame);setEpoch(e=>e+1);}
 const save=()=>{if(saveLock.current)return;saveLock.current=true;setSaved(false);setSaving(true);setSaveCalls(n=>n+1);const card=items[cardIndex],already=savedIds.includes(card.id);void measureMotionRect(origin).then(rect=>setTimeout(()=>{setSaving(false);saveLock.current=false;if(saveOutcome!=='success'){setMetrics(saveOutcome==='error'?'Errore simulato: nessun salvataggio confermato.':'Esito simulato incerto: verifica prima di riprovare.');return;}setSaved(true);setSavedIds(ids=>[...new Set([...ids,card.id])]);if(!already)cinema?.collect(card.image_url,rect);},750));};
 const accept=(direction:'left'|'right')=>{setDecisionCalls(n=>n+1);deck.current?.confirm(items[cardIndex],direction);setCardIndex(i=>(i+1)%items.length);};
 const send=()=>{if(!draft.trim()||busy)return;setMessages(m=>[...m,{role:'user',content:draft}]);setDraft('');setBusy(true);setTimeout(()=>{setMessages(m=>[...m,{role:'assistant',content:'Risposta simulata completa: nessuno streaming e nessuna chiamata AI.'}]);setBusy(false);},900);};
 return <SafeAreaProvider><View style={{height:'100%',backgroundColor:v.colors.background}}><View style={{padding:8,gap:6,backgroundColor:v.colors.surface}}><Text style={{color:v.colors.accent,fontSize:11}}>COLLAUDO ISOLATO · DATI SINTETICI · NESSUNA API · {scenario}</Text><ScrollView horizontal contentContainerStyle={{gap:6}}>{['scopri','match','ready','perte','vault','profilo','chat','onboarding'].map(x=><Button key={x} label={x} onPress={()=>setScreen(x)}/>)}<Button label="Onboarding riuscito" onPress={()=>setOnboardingOutcome('success')}/><Button label="Onboarding errore" onPress={()=>setOnboardingOutcome('error')}/><Button label="Nuovo onboarding" onPress={()=>{resetFixtureOnboarding();setEpoch(e=>e+1);}}/><Button label={largeText?'Testo normale':'Testo grande'} onPress={()=>{setLargeText(x=>!x);setFixtureTextScale(largeText?1:2);}}/><Button label="Apri proposte dalla card" disabled={screen!=='scopri'} onPress={()=>{void measureMotionRect(origin).then(from=>{if(from){setDeparture({item:items[cardIndex],from});setReveal(true);setEpoch(e=>e+1);setScreen('match');}});}}/><Button label={noArtwork?'Locandina presente':'Locandina assente'} onPress={()=>{setNoArtwork(x=>!x);setDeparture(undefined);setEpoch(e=>e+1);}}/><Button label="Riproduci" onPress={()=>{setChosen(undefined);setReveal(true);setEpoch(e=>e+1);}}/><Button label={quiet?'Movimento normale':'Movimento ridotto'} onPress={()=>{reduced=!reduced;setQuiet(reduced);listeners.forEach(fn=>fn(reduced));}}/><Button label="Riapri risultato" onPress={()=>{setReveal(false);setEpoch(e=>e+1);setScreen('match');}}/>{['success','error','uncertain'].map(outcome=><Button key={outcome} label={'save '+outcome} onPress={()=>setSaveOutcome(outcome)}/>)}<Button label="Misura frame" onPress={measure}/>{["normal","long","loading","error","empty","reorder","earned"].map(value=><Button key={value} label={value} onPress={()=>{setFixtureScenario(value);setScenario(value);}}/>)}</ScrollView>{!!metrics&&<Text testID="frame-metrics" style={{color:v.colors.muted,fontSize:11}}>{metrics}</Text>}</View>
 <Text testID="motion-counts" style={{color:v.colors.muted,fontSize:11}}>Decisioni simulate: {decisionCalls} · Invii save simulati: {saveCalls}</Text><View style={{flex:1,minHeight:0}}>{screen==='scopri'?<View style={{flex:1,minHeight:0}}><ScrollView contentContainerStyle={{padding:16}}><SwipeDeck ref={deck} scope="MOTION_FIXTURE_ONLY" availableHeight={420} cardId={items[cardIndex].id} nextItem={items[(cardIndex+1)%items.length]} enabled disabled={false} onSwipe={accept}><View ref={origin} collapsable={false}><DiscoverCard item={items[cardIndex]} availableHeight={420}/></View></SwipeDeck></ScrollView><DecisionActions disabled={saving} saved={saved} onInterest={()=>accept('right')} onDiscard={()=>accept('left')} onSave={save} onWatched={()=>{}}/></View>:screen==='match'?<Page><MatchSelection key={epoch} departure={departure} reveal={reveal} chosenId={chosen} items={items.slice(0,3).map(item=>({item:{...item,image_url:noArtwork?undefined:item.image_url},reason:item.affinity!.reasons[0]}))} busy={false} canChoose={!chosen} onChoose={item=>setChosen(item.id)} onOpen={()=>{}} onSave={save} onReason={()=>{}}/></Page>:screen==='ready'?<Page><ReadySignal key={epoch} owner="MOTION_FIXTURE_ONLY" session={'TEST_'+epoch} revision={1}><Text style={s.body}>READY confermato � solo fixture</Text></ReadySignal></Page>:screen==='perte'?<ForYou/>:screen==='vault'?<Vault/>:screen==='onboarding'?<Onboarding/>:screen==='profilo'?<Profile key={epoch}/>:<DiscoveryChat open onClose={()=>setScreen('match')} draft={draft} onDraft={setDraft} onSend={send} discovery={{busy,config:{ai_ready:true},state:{conversation:messages}} as any}/>}
 </View>{saving&&<Text accessibilityLiveRegion="polite" style={s.muted}>Salvataggio simulato in attesa…</Text>}{saved&&<Text accessibilityLiveRegion="polite" style={s.body}>Conferma simulata ricevuta.</Text>}<NavigationBar active={screen==='profilo'?'profile':screen==='vault'?'favorites':screen==='perte'?'search':'feed'} onSelect={x=>setScreen(x==='profile'?'profilo':x==='favorites'?'vault':x==='search'?'perte':'ready')}/></View></SafeAreaProvider>;
}
const Fixture=()=> <CinematicMotionProvider><Harness/></CinematicMotionProvider>;
AppRegistry.registerComponent('MotionHarness',()=>Fixture);
AppRegistry.runApplication('MotionHarness',{rootTag:document.getElementById('root')});
