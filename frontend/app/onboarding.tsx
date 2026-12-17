import {useEffect,useRef,useState} from 'react';
import {ScrollView,View} from 'react-native';
import {ChatCompanion} from '@/components/brand/ChatCompanion';
import {useCompanionGuidance} from '@/services/companion-guidance';
import {chatCompanionEnabled} from '@/services/companion-expression';
import {router} from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {Text,TextInput} from '@/components/Typography';
import {Button,QuietAction,StateNotice,uiStyles as s} from '@/components/MobileUI';
import {CatalogFilterControls} from '@/components/CatalogFilterControls';
import {PlatformSelector} from '@/components/PlatformSelector';
import {Wordmark} from '@/components/brand/Wordmark';
import {api,authSession} from '@/services/api';
import {catalogFilterError,type CatalogFilters} from '@/services/catalog-filters';
import {activeCategories,betaCategories} from '@/config/categories';
import {visual as v} from '@/config/visual';
import {genreOptions,genreSelected,toggleGenre} from '@/services/genres';
import {authMessage} from '@/services/session-manager';
import {confirmedOnboarding,onboardingPayload,firstChatDraftKey,type OnboardingReceipt} from '@/services/onboarding-presentation';
import type {DiscoveryConfig} from '@/services/discovery';

export default function Onboarding(){
 const auth=useAuthState(),[receipt,setReceipt]=useState<OnboardingReceipt>();
 const confirmed=confirmedOnboarding(receipt,auth);
 useEffect(()=>{
  if(!confirmed)return;
  router.replace({pathname:'/tabs/feed',params:{entry:'onboarding',...(receipt?.startSearch?{tonight:'1'}:{})}});
 },[confirmed,receipt]);
 if(confirmed)return <StateNotice loading message="Apro Scopri…"/>;
 return <AuthGate mode="onboarding"><OnboardingForm onReceipt={setReceipt}/></AuthGate>;
}

function OnboardingForm({onReceipt}:{onReceipt:(receipt:OnboardingReceipt)=>void}){
 const owner=useAuthState().profile?.id;
 const companion=useCompanionGuidance()&&chatCompanionEnabled;
 const [request,setRequest]=useState(''),[preferencesOpen,setPreferencesOpen]=useState(false),[savePreferences,setSavePreferences]=useState(false);
 const [categories,setCategories]=useState<string[]>(activeCategories.map(entry=>entry.key));
 const [favorites,setFavorites]=useState<string[]>([]),[platforms,setPlatforms]=useState<string[]>([]),[filters,setFilters]=useState<CatalogFilters>({});
 const [config,setConfig]=useState<DiscoveryConfig>(),[configError,setConfigError]=useState(false);
 const [saving,setSaving]=useState(false),[error,setError]=useState('');
 const lock=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  if(!preferencesOpen)return;
  let active=true;
  setConfigError(false);
  void api.get<DiscoveryConfig>('/discovery/config').then(({data})=>{
   if(active){setConfig(data);setConfigError(!data.ready);}
  }).catch(()=>{if(active)setConfigError(true);});
  return()=>{active=false;};
 },[preferencesOpen,owner]);
 async function finish(startSearch:boolean){
  if(!owner||lock.current)return;
  const message=request.trim();
  if(startSearch&&!message)return;
  const categorySelection=savePreferences?categories:activeCategories.map(entry=>entry.key);
  const genreSelection=savePreferences?favorites:[];
  const problem=savePreferences&&catalogFilterError(filters);
  if(problem||!categorySelection.length){setError(problem||'Scegli almeno Film o Serie TV.');return;}
  lock.current=true;setSaving(true);setError('');
  const revision=authSession.revision;
  const current=()=>alive.current&&authSession.revision===revision&&authSession.getState().profile?.id===owner;
  try{
   if(startSearch)await AsyncStorage.setItem(firstChatDraftKey(owner),message);
   if(!current())return;
   const response=await api.post('/onboarding',savePreferences
    ?{...onboardingPayload(categorySelection,genreSelection,platforms),...filters}
    :{skip_preferences:true});
   if(response.data?.ok!==true)throw new Error('Missing onboarding confirmation');
   if(current())onReceipt({owner,revision,categories:categorySelection,genres:genreSelection,startSearch});
   const profile=await authSession.reloadProfile();
   if(current()&&!profile?.onboarding_completed)throw new Error('Onboarding not confirmed');
  }catch(failure){if(current())setError(authMessage(failure));}
  finally{lock.current=false;if(current())setSaving(false);}
 }
 const genres=genreOptions(config?.vocabulary??{genres:[]});
 return <ScrollView testID="onboarding-route" style={s.screen} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:20,paddingBottom:32}}>
  <View style={{width:'100%',maxWidth:540,alignSelf:'center',gap:20}}>
   <View style={[s.row,{justifyContent:'space-between'}]}><Wordmark width={58}/><QuietAction compact label="Esci" disabled={saving} onPress={()=>void authSession.logout()}/></View>
   <View style={[s.panel,{gap:8,padding:16,alignItems:'flex-start'}]}>
    {companion&&<ChatCompanion expression={error?'error':saving?'waiting':request.trim()?'typing':'neutral'} size={118}/>}
    <Text accessibilityRole="header" style={s.title}>Che cosa ti va stasera?</Text>
    <Text style={s.muted}>{companion?'Scrivimi il genere o quanto tempo hai. Da lì iniziamo a cercare insieme.':'La richiesta vale per questa ricerca. Puoi cambiare idea in Chat.'}</Text>
   </View>
   <TextInput accessibilityLabel="Richiesta della serata" value={request} onChangeText={setRequest} editable={!saving} maxLength={2000}
    placeholder="Scrivi cosa ti va…" placeholderTextColor={v.colors.muted} multiline
    style={{minHeight:100,padding:15,borderRadius:18,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.border,color:v.colors.text,fontSize:16,lineHeight:24,textAlignVertical:'top'}}/>
   <View style={{gap:4}}>
    <Button primary label={saving?'Apro la ricerca…':'Cerca per stasera'} disabled={saving||!request.trim()} onPress={()=>void finish(true)}/>
    <QuietAction label="Esplora senza richiesta" disabled={saving} onPress={()=>void finish(false)}/>
   </View>
   {error&&<Text accessibilityRole="alert" style={{color:v.colors.discard}}>{error}</Text>}
   <View style={{gap:12}}>
    <Button label={preferencesOpen?'Chiudi preferenze facoltative':'Preferenze del profilo · facoltative'} disabled={saving} onPress={()=>setPreferencesOpen(value=>!value)}/>
    {preferencesOpen&&<View style={s.panel}>
     <View style={[s.row,{gap:9}]}>
      {companion&&<ChatCompanion expression="neutral" compact staticOnly size={34}/>}
      <Text style={[s.muted,{flex:1}]}>Puoi impostare queste preferenze più tardi dal Profilo. Le salvo solo se attivi l’opzione in fondo.</Text>
     </View>
     {configError&&<Text accessibilityRole="alert" style={s.muted}>Alcune opzioni non sono disponibili. Puoi continuare con la ricerca.</Text>}
     <View style={s.wrap}>{betaCategories.filter(entry=>entry.enabled).map(({key,label})=><Button key={key} label={label}
      selected={categories.includes(key)} disabled={saving} onPress={()=>setCategories(current=>current.includes(key)?current.filter(value=>value!==key):[...current,key])}/>)}</View>
     {!!genres.length&&<><Text style={s.label}>Generi preferiti</Text><View style={s.wrap}>{genres.map(genre=><Button key={genre.key} label={genre.label}
      selected={genreSelected(favorites,genre.key)} disabled={saving} onPress={()=>setFavorites(toggleGenre(favorites,genre.key))}/>)}</View></>}
     {!!config?.vocabulary.platforms.length&&<PlatformSelector animated platforms={config.vocabulary.platforms} region={config.region} selected={platforms} disabled={saving} onChange={setPlatforms}/>}
     <CatalogFilterControls value={filters} onChange={setFilters} disabled={saving}/>
     <Button label={savePreferences?'✓ Salva queste preferenze nel Profilo':'Salva queste preferenze nel Profilo'}
      selected={savePreferences} disabled={saving} onPress={()=>setSavePreferences(value=>!value)}/>
    </View>}
   </View>
  </View>
 </ScrollView>;
}
