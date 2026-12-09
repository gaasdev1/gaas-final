import {Text} from '@/components/Typography';
import {useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {recordProfileAchievements} from '@/services/profile-achievements';
import {View} from 'react-native';
import {Bookmark,Eye,Clapperboard,ArrowUpRight} from 'lucide-react-native';
import {useIsFocused} from '@react-navigation/native';
import {profileProgress} from '@/services/profile-progress';
import type {ProfileSummary} from '@/services/profile-data';
import {visual as v} from '@/config/visual';
import {Section,Sheet,QuietAction,uiStyles as s} from './MobileUI';
import {MotionPressable} from './Motion';
import {ProfileAchievement} from './ProfileAchievement';
export function ProfileActivity({data,onVault,owner}:{data:ProfileSummary;onVault:()=>void;owner?:string}){
 const focused=useIsFocused(),[details,setDetails]=useState<string>(),[fresh,setFresh]=useState<string[]>([]),p=profileProgress(data);
 const earnedIds=p.earned.map(g=>g.id).join(',');
 useEffect(()=>{let active=true;setFresh([]);if(!owner||!focused)return;
  void recordProfileAchievements(AsyncStorage,owner,earnedIds.split(',').filter(Boolean),()=>active).then(ids=>{if(active)setFresh(ids);}).catch(()=>{});
  return()=>{active=false;};
 },[owner,earnedIds,focused]);
 const stats=[{label:'guardati',singular:'guardato',value:p.watched,Icon:Eye},{label:'salvati',singular:'salvato',value:p.saved,Icon:Bookmark},{label:'scelte',singular:'scelta',value:p.choices,Icon:Clapperboard}].filter(x=>x.value!==undefined);
 return <Section title="Il tuo curriculum da divano" action={<QuietAction compact label="Dettagli" onPress={()=>setDetails('activity')}/>}>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:24,paddingVertical:8}}>{stats.map(({label,singular,value,Icon})=><View key={label} accessibilityRole="text" accessibilityLabel={value+' '+(value===1?singular:label)} style={{gap:5}}><Text style={[s.title,{fontSize:28,lineHeight:34}]}>{value}</Text><View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon size={15} color={v.colors.muted}/><Text style={s.muted}>{value===1?singular:label}</Text></View></View>)}</View>
  {fresh.length>0&&focused&&<Text accessibilityLiveRegion="polite" style={[s.label,{color:v.colors.accent}]}>Nuovo traguardo: {p.goals.filter(g=>fresh.includes(g.id)).map(g=>g.title).join(', ')}</Text>}
  <View>{p.goals.map((goal,index)=><ProfileAchievement key={(owner??'')+goal.id} id={goal.id} title={goal.title} earned={p.earned.includes(goal)} fresh={focused&&fresh.includes(goal.id)} delay={index*80} onPress={()=>setDetails(goal.id)}/>)}</View>
  {p.next&&<View style={{gap:8,paddingVertical:4}}><Text style={s.muted}>{p.next.title} · {p.next.value} su {p.next.target}</Text><View accessibilityRole="progressbar" accessibilityLabel={p.next.title} accessibilityValue={{min:0,max:p.next.target,now:p.next.value}} style={{height:4,borderRadius:2,backgroundColor:v.colors.raised,overflow:'hidden'}}><View style={{height:4,width:`${Math.min(100,(p.next.value??0)/p.next.target*100)}%`,backgroundColor:v.colors.accent}}/></View></View>}
  {!stats.length&&<Text style={s.muted}>Attività non disponibile.</Text>}
  <MotionPressable accessibilityRole="button" accessibilityLabel="Apri la tua raccolta" onPress={onVault} style={{alignSelf:'flex-start',minHeight:44,justifyContent:'center'}}><Text style={[s.label,{color:v.colors.accent}]}>La tua raccolta</Text><ArrowUpRight size={18} color={v.colors.accent}/></MotionPressable>
  {details&&<Sheet title={details==='activity'?'La tua attività':p.goals.find(g=>g.id===details)?.title??'Traguardo'} onClose={()=>setDetails(undefined)}>{details==='activity'&&<><Text style={s.body}>Salvati: titoli attualmente nel Vault, inclusi quelli guardati. Guardati: contenuti segnati come visti o con giudizio corrente, contati una sola volta. Scelte: sessioni con una scelta confermata.</Text><Text style={s.muted}>Il numero di proposte sfogliate non conta come visione. I traguardi descrivono questi dati, senza punti o livelli.</Text></>}{p.goals.filter(goal=>details==='activity'||goal.id===details).map(goal=><View key={goal.id} style={{gap:4}}>{details==='activity'&&<Text style={s.heading}>{goal.title}</Text>}<Text style={s.muted}>{goal.definition}</Text>{goal.value!==undefined&&<Text style={s.muted}>{goal.value} su {goal.target}</Text>}</View>)}</Sheet>}
 </Section>;
}
