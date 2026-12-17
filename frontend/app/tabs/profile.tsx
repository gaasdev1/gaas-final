import {setCompanionGuidance,useCompanionGuidance} from '@/services/companion-guidance';
import {BetaAnalyticsPreference} from '@/components/BetaAnalyticsPreference';
import {Text} from '@/components/Typography';
import {uniqueGenres} from '@/services/genres';
import {PersonalIdentity} from '@/components/PersonalIdentity';
import {ProfilePage} from '@/components/ProfilePage';
import {ProfileCategories} from '@/components/ProfileCategories';
import {TasteIdentity} from '@/components/TasteIdentity';
import {ProfileActivity} from '@/components/ProfileActivity';
import {useIsFocused} from '@react-navigation/native';
import {useState} from 'react';
import {StyleSheet,View} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {router} from 'expo-router';
import {useQuery} from '@tanstack/react-query';
import {SlidersHorizontal,ChevronRight,MonitorPlay,ShieldCheck,Eye,LogOut,Info,Pencil,ListChecks} from 'lucide-react-native';
import {api,authSession} from '@/services/api';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {DiscoveryPreferences} from '@/components/DiscoveryPreferences';
import {DecisionQueueActivity} from '@/components/DecisionQueueNotice';
import type {ProfileSummary} from '@/services/profile-data';
import {visual as v,genreLabel} from '@/config/visual';
import {Button,Chip,QuietAction,SettingsRow,Sheet,StateNotice,uiStyles as s} from '@/components/MobileUI';
import {MotionPressable,MotionTransition} from '@/components/Motion';
import {ProfileEdge} from '@/components/ProfileEdge';
export default function Profile(){return <AuthGate mode="authenticated"><ProfileContent/></AuthGate>;}
type Panel='preferences'|'platforms'|'tastes'|'exclusions'|'watched'|'settings'|'conflicts'|'credits'|'choices';
const titles:Record<Panel,string>={preferences:'La regia è tua',platforms:'Le tue piattaforme',tastes:'I tuoi gusti',exclusions:'Esclusioni',watched:'Guardati e giudizi',settings:'Impostazioni',conflicts:'Una preferenza da rivedere',credits:'Informazioni',choices:'Attività delle scelte'};
function ProfileContent(){
 const focused=useIsFocused(),auth=useAuthState(),owner=auth.profile?.id;const [panel,setPanel]=useState<Panel>();
 const [preferencePressed,setPreferencePressed]=useState(false);
 const guidance=useCompanionGuidance();
 const query=useQuery({queryKey:['profile-summary',owner],queryFn:async({signal})=>(await api.get<ProfileSummary>('/profile/taste',{signal})).data,enabled:!!owner&&focused});
 const data=query.data,prefs=data?.declared_preferences;
 const name=auth.profile?.username??'Il tuo account';
 const resume=data?.ready&&prefs&&data.search?()=>router.push('/tabs/feed'):undefined;
 const conflicts=uniqueGenres(data?.declared_conflicts??[]);
 return <ProfilePage name={name} resume={!!resume} header={motion=><PersonalIdentity key={owner} owner={owner} profileImage={data?.avatar_image??(auth.profile as {profile_image?:string|null}|undefined)?.profile_image} onRefresh={()=>query.refetch()} name={name} onSettings={()=>setPanel('settings')} onResume={resume} motion={motion}/> }>

 {query.isLoading&&<StateNotice loading message="Carico il profilo…"/>}{query.isError&&<StateNotice message="Non riesco a rileggere il profilo. Le modifiche potrebbero essere salvate." onRetry={()=>void query.refetch()}/>}
 {data&&!data.ready&&<StateNotice message="Il riepilogo non è ancora disponibile." onRetry={()=>void query.refetch()}/>}
 {data?.ready&&prefs&&<>
 <TasteIdentity owner={owner} data={data}/>
 <ProfileCategories key={owner} owner={owner} data={data} onRefresh={()=>query.refetch()}/>
 <View style={profile.preferenceGroup}>
  <View style={profile.preference}>
   <LinearGradient pointerEvents="none" colors={['#263214','#131913','#101216']} locations={[0,.42,1]} start={{x:0,y:0}} end={{x:1,y:1}} style={profile.preferenceFill}/>
   <ProfileEdge radius={22} pressed={preferencePressed}/>
   <MotionPressable testID="profile-preferences-card" accessibilityRole="button" accessibilityLabel="La regia è tua" onPress={()=>setPanel('preferences')}
    onPressIn={()=>setPreferencePressed(true)} onPressOut={()=>setPreferencePressed(false)} pressScale={.97} pressDuration={170}
    style={profile.preferenceButton} contentStyle={profile.preferenceContent}>
    <SlidersHorizontal size={27} strokeWidth={1.7} color={v.colors.accent}/>
    <View style={profile.copy}>
     <Text style={profile.preferenceTitle}>La regia è tua</Text>
     <Text style={profile.subtitle}>Piattaforme, gusti, esclusioni e giudizi.</Text>
    </View>
    <ChevronRight size={20} color={v.colors.text}/>
   </MotionPressable>
  </View>
  {conflicts.length>0&&<View style={profile.conflict}>
   <Info size={17} color={v.colors.accent}/>
   <Text style={[profile.subtitle,profile.copy]}>{'Da rivedere · '+conflicts.map(genreLabel).join(', ')}</Text>
   <QuietAction compact label="Risolvi" onPress={()=>setPanel('conflicts')}/>
  </View>}
 </View>
 <ProfileActivity owner={owner} data={data} onVault={()=>router.push('/tabs/favorites')}/>

 </>}
 <MotionPressable accessibilityRole="button" accessibilityLabel={titles.choices} onPress={()=>setPanel('choices')} pressScale={.97} pressDuration={170} style={profile.history} contentStyle={profile.historyContent}>
  <ListChecks size={22} color={v.colors.text}/><Text style={[s.label,profile.copy]}>{titles.choices}</Text><ChevronRight size={19} color={v.colors.muted}/>
 </MotionPressable>
 {panel&&<Sheet title={titles[panel]} onClose={()=>setPanel(undefined)}>
 <MotionTransition changeKey={panel} enabled={focused} style={{gap:16}}>
 {panel==='preferences'&&data&&prefs&&<>
  <SettingsRow label="Piattaforme" value={prefs.platform_ids.length?prefs.platform_ids.map(id=>data.vocabulary.platforms.find(p=>p.id===id)?.name??'Piattaforma').join(' · '):'Nessuna selezione'} onPress={()=>setPanel('platforms')} icon={<MonitorPlay size={21} color={v.colors.text}/>}/>
  <SettingsRow label="Gusti" value={prefs.favorite_genres.length?prefs.favorite_genres.slice(0,3).map(genreLabel).join(' · '):'Scegli i tuoi generi'} onPress={()=>setPanel('tastes')} icon={<Pencil size={21} color={v.colors.text}/>}/>
  <SettingsRow label="Da evitare" value={[prefs.avoid_genres.length?'Preferisco evitare: '+prefs.avoid_genres.map(genreLabel).join(', '):null,prefs.blocked_genres?.length?'Escludo sempre: '+prefs.blocked_genres.map(genreLabel).join(', '):null].filter(Boolean).join(' · ')||'Nessuna esclusione'} onPress={()=>setPanel('exclusions')} icon={<ShieldCheck size={21} color={v.colors.text}/>}/>
  <SettingsRow label="Rivedi i giudizi" onPress={()=>setPanel('watched')} icon={<Eye size={21} color={v.colors.text}/>}/>
 </>}
 {panel==='choices'&&<DecisionQueueActivity key={owner} owner={owner}/>}
 {panel==='settings'&&<><MotionPressable accessibilityRole="switch" accessibilityLabel="Suggerimenti e mascotte"
  accessibilityState={{checked:guidance}} onPress={()=>setCompanionGuidance(!guidance)}
  style={{minHeight:50,paddingHorizontal:12,borderRadius:16,backgroundColor:v.colors.surface,justifyContent:'center'}}
  contentStyle={{justifyContent:'space-between',gap:12}}>
  <Text style={[s.body,{flexShrink:1}]}>Suggerimenti e mascotte</Text>
  <Text style={[s.label,{color:guidance?v.colors.accent:v.colors.muted}]}>{guidance?'Attivi':'Disattivati'}</Text>
 </MotionPressable><BetaAnalyticsPreference/><SettingsRow label="Informazioni" icon={<Info size={22} color={v.colors.muted}/>} onPress={()=>setPanel('credits')}/><SettingsRow label="Esci dall’account" icon={<LogOut size={22} color={v.colors.muted}/>} onPress={()=>void authSession.logout()}/></>}
 {panel==='credits'&&<><Text style={s.heading}>GAAS</Text><Text style={s.muted}>Film e serie da scoprire insieme.</Text><Text style={s.muted}>Locandine, trame e disponibilità provengono dai servizi di catalogo. Offerte e condizioni possono cambiare: verifica sulla piattaforma prima di guardare.</Text></>}
 {panel==='conflicts'&&data&&<><Text style={s.body}>Questi generi sono sia graditi sia da evitare o esclusi:</Text><View style={s.wrap}>{data.declared_conflicts.map(g=><Chip key={g} label={genreLabel(g)} tone="excluded"/>)}</View><Text style={s.muted}>Finché non li modifichi, vengono evitati. Per tornare a proporli, rimuovili dai generi da evitare e dalle esclusioni. Per continuare a evitarli, rimuovili dai graditi. Il cambiamento si applica soltanto con “Salva preferenze”.</Text><Button label="Rivedi i gusti" onPress={()=>setPanel('tastes')}/><Button label="Rivedi le esclusioni" onPress={()=>setPanel('exclusions')}/></>}
 {data&&['platforms','tastes','exclusions','watched'].includes(panel)&&<DiscoveryPreferences key={panel} summary={data} section={panel as 'platforms'|'tastes'|'exclusions'|'watched'} onRefresh={()=>query.refetch()}/>}
 </MotionTransition>
 </Sheet>}
 </ProfilePage>;
}
const profile=StyleSheet.create({
 preferenceGroup:{gap:6},
 preference:{minHeight:70,justifyContent:'center',borderRadius:22,backgroundColor:v.colors.surface},
 preferenceButton:{minHeight:70,justifyContent:'center',borderRadius:22},
 preferenceFill:{...StyleSheet.absoluteFillObject,borderRadius:22},
 preferenceContent:{padding:14,gap:12,justifyContent:'flex-start'},
 copy:{flex:1,minWidth:0,gap:3},
 preferenceTitle:{fontFamily:v.font,color:v.colors.text,fontSize:18,lineHeight:24,fontWeight:'700'},
 subtitle:{fontFamily:v.font,color:v.colors.muted,fontSize:13,lineHeight:19},
 conflict:{flexDirection:'row',alignItems:'center',gap:8,paddingLeft:12,borderLeftWidth:1,borderLeftColor:'#747A35'},
 history:{minHeight:48,justifyContent:'center',borderRadius:24,borderWidth:1,borderColor:v.colors.subtleBorder,backgroundColor:v.colors.surface},
 historyContent:{paddingHorizontal:15,paddingVertical:8,gap:11},
});
