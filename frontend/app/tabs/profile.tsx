import {BetaAnalyticsPreference} from '@/components/BetaAnalyticsPreference';
import {Text} from '@/components/Typography';
import {uniqueGenres} from '@/services/genres';
import {resultAvailable} from '@/services/guided-state';
import type {GuidedSession} from '@/services/guided';
import {PersonalIdentity} from '@/components/PersonalIdentity';
import {ProfilePage} from '@/components/ProfilePage';
import {ProfileCategories} from '@/components/ProfileCategories';
import {TasteIdentity} from '@/components/TasteIdentity';
import {ProfileActivity} from '@/components/ProfileActivity';
import {platformName} from '@/config/platforms';
import {useIsFocused} from '@react-navigation/native';
import {useState} from 'react';
import {Pressable,View,useWindowDimensions} from 'react-native';
import {router} from 'expo-router';
import {useQuery} from '@tanstack/react-query';
import {Settings,User,MonitorPlay,ShieldCheck,Eye,LogOut,Info,Pencil} from 'lucide-react-native';
import {api,authSession} from '@/services/api';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {DiscoveryPreferences} from '@/components/DiscoveryPreferences';
import {type ProfileSummary,signedGenres} from '@/services/profile-data';
import {visual as v,genreLabel} from '@/config/visual';
import {Page,Section,Button,Chip,QuietAction,SettingsRow,Sheet,StateNotice,uiStyles as s} from '@/components/MobileUI';
export default function Profile(){return <AuthGate mode="authenticated"><ProfileContent/></AuthGate>;}
type Panel='platforms'|'tastes'|'exclusions'|'watched'|'settings'|'conflicts'|'credits';
const titles:Record<Panel,string>={platforms:'Le tue piattaforme',tastes:'I tuoi gusti',exclusions:'Esclusioni',watched:'Guardati e giudizi',settings:'Impostazioni',conflicts:'Una preferenza da rivedere',credits:'Informazioni'};
function Genres({values,empty,tone='neutral'}:{values:string[];empty:string;tone?:'neutral'|'positive'|'avoid'|'excluded'}){const [all,setAll]=useState(false);values=uniqueGenres(values);return <>{values.length?<><View style={s.wrap}>{(all?values:values.slice(0,5)).map(g=><Chip key={g} label={genreLabel(g)} tone={tone}/>)}</View>{values.length>5&&<QuietAction compact label={all?'Mostra meno':`Mostra tutti (${values.length})`} onPress={()=>setAll(x=>!x)}/>}</>:<Text style={s.muted}>{empty}</Text>}</>;}
function ProfileContent(){
 const focused=useIsFocused(),auth=useAuthState(),owner=auth.profile?.id;const [panel,setPanel]=useState<Panel>();
 const query=useQuery({queryKey:['profile-summary',owner],queryFn:async({signal})=>(await api.get<ProfileSummary>('/profile/taste',{signal})).data,enabled:!!owner&&focused});
 const data=query.data,prefs=data?.declared_preferences;
 const result=useQuery({queryKey:['profile-proposals',owner,data?.search?.feed_revision],enabled:!!owner&&focused&&!!data?.search,staleTime:15000,queryFn:async({signal})=>(await api.get<GuidedSession>('/sessions/active',{params:{category:data?.search?.intent.category},signal})).data});
 const name=auth.profile?.username??'Il tuo account';
 return <ProfilePage name={name} header={motion=><PersonalIdentity key={owner} owner={owner} profileImage={data?.avatar_image??(auth.profile as {profile_image?:string|null}|undefined)?.profile_image} onRefresh={()=>query.refetch()} name={name} onSettings={()=>setPanel('settings')} motion={motion}/> }>

 {query.isLoading&&<StateNotice loading message="Carico il profilo…"/>}{query.isError&&<StateNotice message="Non riesco a rileggere il profilo. Le modifiche potrebbero essere salvate." onRetry={()=>void query.refetch()}/>}
 {data&&!data.ready&&<StateNotice message="Il riepilogo non è ancora disponibile." onRetry={()=>void query.refetch()}/>}
 {data?.ready&&prefs&&<>
 {result.data?.status==='READY'&&resultAvailable(result.data,data?.search?.feed_revision)&&<QuietAction label="Nuove proposte disponibili. Vai a Scopri" onPress={()=>router.push('/tabs/feed')}/>}
 <TasteIdentity owner={owner} data={data}/>
 <ProfileCategories key={owner} owner={owner} data={data} onRefresh={()=>query.refetch()}/>
 <Section title="A modo tuo"><SettingsRow label="Piattaforme" onPress={()=>setPanel('platforms')} icon={<MonitorPlay size={21} color={v.colors.text}/>}/><SettingsRow label="Gusti" onPress={()=>setPanel('tastes')} icon={<Pencil size={21} color={v.colors.text}/>}/><SettingsRow label="Da evitare" onPress={()=>setPanel('exclusions')} icon={<ShieldCheck size={21} color={v.colors.text}/>}/>{data.declared_conflicts.length>0&&<View style={[s.row,{flexWrap:'wrap'}]}><Info size={18} color={v.colors.accent}/><Text style={[s.muted,{flex:1}]}>Una preferenza da rivedere</Text><QuietAction compact label="Risolvi" onPress={()=>setPanel('conflicts')}/></View>}</Section>
 <SettingsRow label="Rivedi i giudizi" onPress={()=>setPanel('watched')} icon={<Eye size={21} color={v.colors.text}/>}/>
 <ProfileActivity owner={owner} data={data} onVault={()=>router.push('/tabs/favorites')}/>

 </>}
 {panel&&<Sheet title={titles[panel]} onClose={()=>setPanel(undefined)}>
 {panel==='settings'&&<><BetaAnalyticsPreference/><SettingsRow label="Informazioni" icon={<Info size={22} color={v.colors.muted}/>} onPress={()=>setPanel('credits')}/><SettingsRow label="Esci dall’account" icon={<LogOut size={22} color={v.colors.muted}/>} onPress={()=>void authSession.logout()}/></>}
 {panel==='credits'&&<><Text style={s.heading}>GAAS</Text><Text style={s.muted}>Film e serie da scoprire insieme.</Text><Text style={s.muted}>Locandine, trame e disponibilità provengono dai servizi di catalogo. Offerte e condizioni possono cambiare: verifica sulla piattaforma prima di guardare.</Text></>}
 {panel==='conflicts'&&data&&<><Text style={s.body}>Questi generi sono sia graditi sia da evitare o esclusi:</Text><View style={s.wrap}>{data.declared_conflicts.map(g=><Chip key={g} label={genreLabel(g)} tone="excluded"/>)}</View><Text style={s.muted}>Finché non li modifichi, vengono evitati. Per tornare a proporli, rimuovili dai generi da evitare e dalle esclusioni. Per continuare a evitarli, rimuovili dai graditi. Il cambiamento si applica soltanto con “Salva preferenze”.</Text><Button label="Rivedi i gusti" onPress={()=>setPanel('tastes')}/><Button label="Rivedi le esclusioni" onPress={()=>setPanel('exclusions')}/></>}
 {data&&['platforms','tastes','exclusions','watched'].includes(panel)&&<DiscoveryPreferences key={panel} summary={data} section={panel as 'platforms'|'tastes'|'exclusions'|'watched'} onRefresh={()=>query.refetch()}/>}
 </Sheet>}
 </ProfilePage>;
}
