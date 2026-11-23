import {platformName} from '@/config/platforms';
import {useIsFocused} from '@react-navigation/native';
import {useCallback,useState} from 'react';
import {Pressable,Text,View,useWindowDimensions} from 'react-native';
import {useFocusEffect,router} from 'expo-router';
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
function Genres({values,empty,tone='neutral'}:{values:string[];empty:string;tone?:'neutral'|'positive'|'avoid'|'excluded'}){const [all,setAll]=useState(false);return <>{values.length?<><View style={s.wrap}>{(all?values:values.slice(0,5)).map(g=><Chip key={g} label={genreLabel(g)} tone={tone}/>)}</View>{values.length>5&&<QuietAction compact label={all?'Mostra meno':`Mostra tutti (${values.length})`} onPress={()=>setAll(x=>!x)}/>}</>:<Text style={s.muted}>{empty}</Text>}</>;}
function Identity({name,onSettings}:{name:string;onSettings:()=>void}){const {fontScale}=useWindowDimensions();const avatar=<View style={{width:56,height:56,borderRadius:28,backgroundColor:v.colors.accent,alignItems:'center',justifyContent:'center'}}><User size={27} color={v.colors.onAccent}/></View>;const settings=<Pressable accessibilityRole="button" accessibilityLabel="Impostazioni" onPress={onSettings} style={s.icon}><Settings size={22} color={v.colors.text}/></Pressable>;const label=<Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:12,letterSpacing:2}}>IL TUO SPAZIO</Text>;return fontScale>1.3?<View style={{gap:12}}><View style={s.row}>{avatar}<View style={{flex:1}}>{label}</View>{settings}</View><Text style={s.title}>{name}</Text></View>:<View style={s.row}>{avatar}<View style={{flex:1,minWidth:0,gap:2}}>{label}<Text style={s.title}>{name}</Text></View>{settings}</View>;}
function ProfileContent(){
 const focused=useIsFocused(),auth=useAuthState(),owner=auth.profile?.id;const [panel,setPanel]=useState<Panel>();
 const query=useQuery({queryKey:['profile-summary',owner],queryFn:async({signal})=>(await api.get<ProfileSummary>('/profile/taste',{signal})).data,enabled:!!owner&&focused});
 useFocusEffect(useCallback(()=>{void query.refetch();},[owner]));
 const data=query.data,prefs=data?.declared_preferences;
 return <Page testID="profile-live-fix" maxWidth={620} gap={24}><Identity name={auth.profile?.username??'Il tuo account'} onSettings={()=>setPanel('settings')}/>

 {query.isLoading&&<StateNotice loading message="Carico il profilo…"/>}{query.isError&&<StateNotice message="Non riesco a rileggere il profilo. Le modifiche potrebbero essere salvate." onRetry={()=>void query.refetch()}/>}
 {data&&!data.ready&&<StateNotice message="Il riepilogo non è ancora disponibile." onRetry={()=>void query.refetch()}/>}
 {data?.ready&&prefs&&<>
 <Section title="Le tue piattaforme" action={<QuietAction label="Modifica piattaforme" onPress={()=>setPanel('platforms')} icon={<Pencil size={18} color={v.colors.muted}/>}/>}>{prefs.platform_ids.length>0&&<View style={[s.wrap,{backgroundColor:v.colors.surface,borderRadius:18,padding:12}]}>{prefs.platform_ids.map(id=><View key={id} style={[s.row,{padding:8,borderRadius:12,backgroundColor:v.colors.raised}]}><MonitorPlay size={18} color={v.colors.muted}/><Text style={s.muted}>{((p)=>p?platformName(p):'Servizio salvato')(data.vocabulary.platforms.find(p=>p.id===id))}</Text></View>)}</View>}{!prefs.platform_ids.length&&<Text style={s.muted}>Aggiungi i servizi che usi per guardare film e serie.</Text>}</Section>
 <Section title="I tuoi gusti" action={<QuietAction label="Modifica gusti" onPress={()=>setPanel('tastes')} icon={<Pencil size={18} color={v.colors.muted}/>}/>}><Text style={s.label}>Mi piacciono</Text><Genres tone="positive" values={data.effective_preferences.favorite_genres} empty="Scegli i generi che ti piacciono."/><Text style={s.label}>Preferisco evitare</Text><Genres tone="avoid" values={prefs.avoid_genres} empty="Nessuna preferenza da evitare."/>{data.declared_conflicts.length>0&&<View style={[s.row,{flexWrap:'wrap',gap:6}]}><Info size={18} color={v.colors.accent}/><Text style={[s.muted,{flexShrink:1}]}>Una preferenza da rivedere</Text><QuietAction compact label="Risolvi" onPress={()=>setPanel('conflicts')}/></View>}</Section>
 <Section title="Esclusioni" action={<QuietAction label="Modifica esclusioni" onPress={()=>setPanel('exclusions')} icon={<Pencil size={18} color={v.colors.muted}/>}/>}><Text style={s.muted}>Esclusi dalle proposte, salvo una tua eccezione.</Text><Genres tone="excluded" values={prefs.blocked_genres??[]} empty="Puoi scegliere cosa non vuoi trovare."/></Section>
 <Section title="Guardati e giudizi"><Text style={s.body}>{data.activity.watched_liked??0} {(data.activity.watched_liked??0)===1?'apprezzato':'apprezzati'} · {data.activity.watched_disliked??0} {(data.activity.watched_disliked??0)===1?'non apprezzato':'non apprezzati'} · {data.activity.watched_unrated??0} senza giudizio</Text><SettingsRow label="Rivedi i giudizi" onPress={()=>setPanel('watched')} icon={<Eye size={20} color={v.colors.text}/>}/><QuietAction label="Apri il Vault" onPress={()=>router.push('/tabs/favorites')}/>{signedGenres(data.derived_taste.genre_weights,true).length>0&&<><Text style={s.muted}>Dai tuoi giudizi emergono</Text><Genres values={signedGenres(data.derived_taste.genre_weights,true).slice(0,5).map(g=>data.derived_taste.genre_labels?.[g]??g)} empty=""/></>}</Section>
 </>}
 {panel&&<Sheet title={titles[panel]} onClose={()=>setPanel(undefined)}>
 {panel==='settings'&&<><SettingsRow label="Informazioni" icon={<Info size={22} color={v.colors.muted}/>} onPress={()=>setPanel('credits')}/><SettingsRow label="Esci dall’account" icon={<LogOut size={22} color={v.colors.muted}/>} onPress={()=>void authSession.logout()}/></>}
 {panel==='credits'&&<><Text style={s.heading}>GAAS</Text><Text style={s.muted}>Film e serie da scoprire insieme.</Text><Text style={s.muted}>Locandine, trame e disponibilità provengono dai servizi di catalogo. Offerte e condizioni possono cambiare: verifica sulla piattaforma prima di guardare.</Text></>}
 {panel==='conflicts'&&data&&<><Text style={s.body}>Questi generi sono sia graditi sia da evitare o esclusi:</Text><View style={s.wrap}>{data.declared_conflicts.map(g=><Chip key={g} label={genreLabel(g)} tone="excluded"/>)}</View><Text style={s.muted}>Finché non li modifichi, vengono evitati. Per tornare a proporli, rimuovili dai generi da evitare e dalle esclusioni. Per continuare a evitarli, rimuovili dai graditi. Il cambiamento si applica soltanto con “Salva preferenze”.</Text><Button label="Rivedi i gusti" onPress={()=>setPanel('tastes')}/><Button label="Rivedi le esclusioni" onPress={()=>setPanel('exclusions')}/></>}
 {data&&['platforms','tastes','exclusions','watched'].includes(panel)&&<DiscoveryPreferences key={panel} summary={data} section={panel as 'platforms'|'tastes'|'exclusions'|'watched'} onRefresh={()=>query.refetch()}/>}
 </Sheet>}
 </Page>;
}
