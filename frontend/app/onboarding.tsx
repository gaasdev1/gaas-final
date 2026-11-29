import {CatalogFilterControls} from '@/components/CatalogFilterControls';
import {catalogFilterError,type CatalogFilters} from '@/services/catalog-filters';
import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import {View,ScrollView} from 'react-native';
import Animated from 'react-native-reanimated';
import {Film,Tv,Sparkles} from 'lucide-react-native';
import {router} from 'expo-router';
import {useQuery} from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {OnboardingIntro,OnboardingCompletion,QuestionTransition,QuestionStagger,useOnboardingQuestions} from '@/components/OnboardingMotion';
import {MotionChoice} from '@/components/MotionChoice';
import {PlatformSelector} from '@/components/PlatformSelector';
import {Button,QuietAction,uiStyles as s} from '@/components/MobileUI';
import {activeCategories,betaCategories} from '@/config/categories';
import {genreOptions,genreSelected,toggleGenre,type GenreOption} from '@/services/genres';
import type {PlatformChoice} from '@/config/platforms';
import type {Content} from '@/types/content';
import {api,authSession} from '@/services/api';
import {authMessage} from '@/services/session-manager';
import {confirmedOnboarding,onboardingPayload,claimOnboardingIntro,type OnboardingReceipt} from '@/services/onboarding-presentation';
import {visual as v} from '@/config/visual';

export default function Onboarding(){
 const auth=useAuthState(),[receipt,setReceipt]=useState<OnboardingReceipt>();
 // A local confirmed response plus the reloaded profile, scoped to this session.
 // Ordinary login/reload continues to use the existing AuthGate unchanged.
 if(confirmedOnboarding(receipt,auth))return <ScrollView style={s.screen} contentContainerStyle={{padding:16}}><OnboardingCompletion categories={receipt!.categories} genres={receipt!.genres} onContinue={()=>router.replace('/tabs/feed')}/></ScrollView>;
 return <AuthGate mode="onboarding"><OnboardingForm onReceipt={setReceipt}/></AuthGate>;
}
function OnboardingForm({onReceipt}:{onReceipt:(receipt:OnboardingReceipt)=>void}){
 const auth=useAuthState(),owner=auth.profile?.id,[intro,setIntro]=useState<boolean>(),introDismissed=useRef(false),questions=useOnboardingQuestions();
 const [categories,setCategories]=useState<string[]>(activeCategories.map(entry=>entry.key)),[genres,setGenres]=useState<GenreOption[]>([]),[favorites,setFavorites]=useState<string[]>([]),[platforms,setPlatforms]=useState<PlatformChoice[]>([]),[selectedPlatforms,setSelectedPlatforms]=useState<string[]>([]);
 const [catalogFilters,setCatalogFilters]=useState<CatalogFilters>({});
 const [saving,setSaving]=useState(false),[error,setError]=useState(''),busy=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;const revision=authSession.revision;void claimOnboardingIntro(AsyncStorage,owner,()=>active&&authSession.revision===revision).then(show=>{if(active)setIntro(introDismissed.current?false:show);});return()=>{active=false;};},[owner]);
 const dismissIntro=()=>{introDismissed.current=true;setIntro(false);};
 useEffect(()=>{let active=true;void api.get('/discovery/config').then(response=>{if(active){setGenres(genreOptions(response.data.vocabulary??{genres:[]}));setPlatforms(response.data.vocabulary?.platforms??[]);}}).catch(()=>{});return()=>{active=false;};},[]);
 // Reuse the existing finite, authenticated curation: at most five records.
 const artwork=useQuery({queryKey:['for-you',owner],enabled:!!owner&&intro===true,staleTime:300000,queryFn:async({signal})=>(await api.get<{items:Content[]}>('/discovery/for-you',{signal})).data});
 async function finish(){
  if(busy.current||questions.moving)return;const filterProblem=catalogFilterError(catalogFilters);if(filterProblem){setError(filterProblem);return;}if(!categories.length){setError('Scegli almeno Film o Serie TV.');return;}
  busy.current=true;setSaving(true);setError('');const revision=authSession.revision;
  try{const response=await api.post('/onboarding',{...onboardingPayload(categories,favorites,selectedPlatforms),...catalogFilters});
   if(response.data?.ok!==true)throw new Error('Missing onboarding confirmation');
   if(alive.current&&owner&&revision===authSession.revision)onReceipt({owner,revision,categories:[...categories],genres:[...favorites]});
   const profile=await authSession.reloadProfile();
   if(revision===authSession.revision&&!profile?.onboarding_completed)throw new Error('Onboarding not confirmed');
  }catch(failure){if(alive.current&&revision===authSession.revision)setError(authMessage(failure));}
  finally{busy.current=false;if(alive.current&&revision===authSession.revision)setSaving(false);}
 }
 const render=(step:number,outgoing:boolean)=>{const disabled=saving||questions.moving||outgoing;return <View style={{gap:20}}>
  <QuestionStagger progress={questions.progress} outgoing={outgoing} index={0}><View style={{gap:12}}>{step===0?<Film size={28} color={v.colors.muted}/>:step===1?<Sparkles size={28} color={v.colors.muted}/>:<Tv size={28} color={v.colors.muted}/>}<Text accessibilityRole="header" accessibilityLiveRegion={outgoing?'none':'polite'} style={s.title}>{['Da cosa vuoi iniziare?','Quali storie ti attirano?','Dove guardi di solito?'][step]}</Text></View></QuestionStagger><QuestionStagger progress={questions.progress} outgoing={outgoing} index={1}>
  {step===0?<View style={s.wrap}>{betaCategories.map(entry=><MotionChoice key={entry.key} label={entry.label+(entry.enabled?'':' Â· In arrivo')} disabled={disabled||!entry.enabled} selected={categories.includes(entry.key)} icon={entry.key==='movie'?<Film size={22} color={v.colors.accent}/>:entry.key==='tv'?<Tv size={22} color={v.colors.accent}/>:<Sparkles size={22} color={v.colors.muted}/>} onPress={()=>setCategories(values=>values.includes(entry.key)?values.filter(x=>x!==entry.key):[...values,entry.key])}/>)}</View>:step===1?<><Text style={s.muted}>Facoltativi · modificabili nel Profilo.</Text><View style={s.wrap}>{genres.filter(genre=>!genre.categories?.length||genre.categories.some(category=>categories.includes(category))||genreSelected(favorites,genre.key)).map(genre=><MotionChoice key={genre.key} label={genre.label} selected={genreSelected(favorites,genre.key)} disabled={disabled} onPress={()=>setFavorites(toggleGenre(favorites,genre.key))}/>)}</View></>:<View style={{gap:20}}><PlatformSelector animated platforms={platforms} selected={selectedPlatforms} disabled={disabled} onChange={setSelectedPlatforms}/><Text style={s.muted}>Anno e voto facoltativi · modificabili nel Profilo.</Text><CatalogFilterControls value={catalogFilters} onChange={setCatalogFilters} disabled={disabled}/></View>}</QuestionStagger></View>;};
 return <ScrollView testID="onboarding-route" style={s.screen} contentContainerStyle={{padding:18,paddingBottom:32}}><View style={{width:'100%',maxWidth:540,alignSelf:'center',gap:24}}>
  <QuietAction compact label="Esci" disabled={saving} onPress={()=>void authSession.logout()}/>
  {intro===undefined?<View style={{gap:24}}><Text style={s.title}>GAAS</Text><Button primary label="Continua" onPress={dismissIntro}/></View>:intro?<OnboardingIntro items={artwork.data?.items??[]} onContinue={dismissIntro}/>:<>
   <View accessibilityRole="progressbar" accessibilityLabel="Preferenze iniziali" accessibilityValue={{min:1,max:3,now:questions.step+1}} style={{height:4,borderRadius:2,backgroundColor:v.colors.surface,overflow:'hidden'}}><Animated.View style={[{height:4,backgroundColor:v.colors.accent},questions.bar]}/></View>
   <Text style={s.muted}>{questions.step+1} / 3</Text>
   <QuestionTransition {...questions} render={render}/>
   {error&&<Text accessibilityRole="alert" style={{color:v.colors.discard}}>{error}</Text>}
   <View style={{gap:12}}>{questions.step<2?<Button primary label="Continua" disabled={saving||questions.moving} onPress={()=>{if(questions.step===0&&!categories.length){setError('Scegli almeno Film o Serie TV.');return;}setError('');questions.move(questions.step+1);}}/>:<Button primary label={saving?'Salvo le preferenzeâ€¦':'Conferma preferenze'} disabled={saving||questions.moving} onPress={()=>void finish()}/>}{questions.step>0&&<QuietAction label="Indietro" disabled={saving||questions.moving} onPress={()=>questions.move(questions.step-1)}/>}</View>
  </>}
 </View></ScrollView>;
}
