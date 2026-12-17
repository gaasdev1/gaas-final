import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {recordProfileAchievements} from '@/services/profile-achievements';
import {StyleSheet,View,useWindowDimensions} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Circle,Path} from 'react-native-svg';
import {Bookmark,Eye,Clapperboard,ArrowUpRight} from 'lucide-react-native';
import {useIsFocused} from '@react-navigation/native';
import {profileProgress} from '@/services/profile-progress';
import type {ProfileSummary} from '@/services/profile-data';
import {visual as v} from '@/config/visual';
import {Section,Sheet,QuietAction,uiStyles as s} from './MobileUI';
import {MotionEntry,MotionPressable,useMotionPreferenceReady,useReducedMotion} from './Motion';
import {ProfileAchievement} from './ProfileAchievement';

const metrics=[
 {id:'watched',label:'guardati',singular:'guardato',accent:'#DBF563',top:'#29381A',Icon:Eye},
 {id:'saved',label:'salvati',singular:'salvato',accent:'#75C9FF',top:'#183548',Icon:Bookmark},
 {id:'choices',label:'scelte',singular:'scelta',accent:'#C4A5FC',top:'#2E2242',Icon:Clapperboard},
] as const;

function MetricArtwork({id,accent}:{id:typeof metrics[number]['id'];accent:string}){
 return <View style={activity.artwork} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  <Svg width={92} height={85} viewBox="0 0 94 87">
   {id==='watched'?<>
    <Circle cx="51" cy="48" r="36" fill={accent} fillOpacity=".15" stroke={accent} strokeOpacity=".47"/>
    {[[51,25],[72,42],[64,63],[38,66],[30,42]].map(([cx,cy])=><Circle key={cx} cx={cx} cy={cy} r="9" fill="#08090B" fillOpacity=".82"/>)}
    <Circle cx="51" cy="48" r="5" fill="#08090B"/>
   </>:id==='saved'?<>
    <Path d="M37 18Q38 14 43 15L77 22Q82 23 81 29L70 79 53 60 24 69Z" fill={accent} fillOpacity=".18" stroke={accent} strokeOpacity=".55"/>
    <Path d="M43 22L74 28 65 65" fill="none" stroke={accent} strokeOpacity=".64"/>
   </>:<>
    <Path d="M19 48H85V78H23Q19 78 19 74Z M19 45L17 32 80 13 84 26Z" fill={accent} fillOpacity=".17" stroke={accent} strokeOpacity=".51"/>
    <Path d="M27 29L39 39 M47 23L59 33 M67 17L78 27 M27 60H73" fill="none" stroke={accent} strokeOpacity=".5" strokeWidth="2"/>
   </>}
  </Svg>
 </View>;
}

function ProfileStats({progress,focused}:{progress:ReturnType<typeof profileProgress>;focused:boolean}){
 const {fontScale}=useWindowDimensions(),reduced=useReducedMotion(),motionReady=useMotionPreferenceReady();
 const [elapsed,setElapsed]=useState(700),played=useRef(false);
 const hasValues=metrics.some(metric=>progress[metric.id]!==undefined);
 useEffect(()=>{
  if(!focused||reduced){setElapsed(700);return;}
  if(!hasValues||!motionReady||played.current)return;
  played.current=true;
  let frame:number,start:number|undefined;
  const tick=(now:number)=>{
   start??=now;const elapsed=now-start;setElapsed(elapsed);
   if(elapsed<640)frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[focused,hasValues,motionReady,reduced]);
 if(!hasValues)return <Text style={s.muted}>Attività non disponibile.</Text>;
 return <View testID="profile-stats" style={activity.grid}>
  {metrics.map((metric,index)=>{
   const value=progress[metric.id];if(value===undefined)return null;
   const label=value===1?metric.singular:metric.label;
   const time=reduced?1:Math.max(0,Math.min(1,(elapsed-index*70)/500));
   const visible=Math.round(value*(1-(1-time)**3));
   return <MotionEntry key={metric.id} kind="poster" initialScale={.93} delay={index*70} duration={390}
    style={[activity.cell,fontScale>1.3&&activity.fullCell]}>
    <View accessible accessibilityRole="text" accessibilityLabel={`${value} ${label}`} style={[activity.stat,{borderColor:metric.accent+'66'}]}>
     <LinearGradient pointerEvents="none" colors={[metric.top,v.colors.surface,v.colors.background]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFillObject}/>
     <MetricArtwork id={metric.id} accent={metric.accent}/>
     <View style={activity.statIcon}><metric.Icon size={21} color={metric.accent} strokeWidth={1.7}/></View>
     <Text aria-hidden style={activity.number}>{visible}</Text>
     <Text aria-hidden style={activity.caption}>{label}</Text>
    </View>
   </MotionEntry>;
  })}
 </View>;
}

export function ProfileActivity({data,onVault,owner}:{data:ProfileSummary;onVault:()=>void;owner?:string}){
 const {fontScale}=useWindowDimensions();
 const focused=useIsFocused(),[details,setDetails]=useState<string>(),[fresh,setFresh]=useState<string[]>([]),p=profileProgress(data);
 const earnedIds=p.earned.map(g=>g.id).join(',');
 useEffect(()=>{let active=true;setFresh([]);if(!owner||!focused)return;
  void recordProfileAchievements(AsyncStorage,owner,earnedIds.split(',').filter(Boolean),()=>active).then(ids=>{if(active)setFresh(ids);}).catch(()=>{});
  return()=>{active=false;};
 },[owner,earnedIds,focused]);
 return <View style={activity.sections}>
 <Section title="Il tuo percorso" action={<QuietAction compact label="Dettagli" onPress={()=>setDetails('activity')}/>}>
  <ProfileStats key={owner} progress={p} focused={focused}/>
 </Section>
 <Section title="I tuoi traguardi">
  {fresh.length>0&&focused&&<Text accessibilityLiveRegion="polite" style={[s.label,{color:v.colors.accent}]}>Nuovo traguardo: {p.goals.filter(g=>fresh.includes(g.id)).map(g=>g.title).join(', ')}</Text>}
  <View style={activity.grid}>{p.goals.map((goal,index)=><View key={(owner??'')+goal.id} style={[activity.cell,fontScale>1.3&&activity.fullCell]}>
   <ProfileAchievement id={goal.id} title={goal.title} earned={p.earned.includes(goal)} fresh={focused&&fresh.includes(goal.id)} delay={index*74} onPress={()=>setDetails(goal.id)}/>
  </View>)}</View>
  {p.next&&<View style={{gap:8,paddingVertical:4}}><Text style={s.muted}>{p.next.title} · {p.next.value} su {p.next.target}</Text><View accessibilityRole="progressbar" accessibilityLabel={p.next.title} accessibilityValue={{min:0,max:p.next.target,now:p.next.value}} style={{height:4,borderRadius:2,backgroundColor:v.colors.raised,overflow:'hidden'}}><View style={{height:4,width:`${Math.min(100,(p.next.value??0)/p.next.target*100)}%`,backgroundColor:v.colors.accent}}/></View></View>}
  <MotionPressable accessibilityRole="button" accessibilityLabel="Apri la tua raccolta" onPress={onVault} style={{alignSelf:'flex-start',minHeight:44,justifyContent:'center'}}><Text style={[s.label,{color:v.colors.accent}]}>La tua raccolta</Text><ArrowUpRight size={18} color={v.colors.accent}/></MotionPressable>
  {details&&<Sheet title={details==='activity'?'La tua attività':p.goals.find(g=>g.id===details)?.title??'Traguardo'} onClose={()=>setDetails(undefined)}>{details==='activity'&&<><Text style={s.body}>Salvati: titoli attualmente nel Vault, inclusi quelli guardati. Guardati: contenuti segnati come visti o con giudizio corrente, contati una sola volta. Scelte: sessioni con una scelta confermata.</Text><Text style={s.muted}>Il numero di proposte sfogliate non conta come visione. I traguardi descrivono questi dati, senza punti o livelli.</Text></>}{p.goals.filter(goal=>details==='activity'||goal.id===details).map(goal=><View key={goal.id} style={{gap:4}}>{details==='activity'&&<Text style={s.heading}>{goal.title}</Text>}<Text style={s.muted}>{goal.definition}</Text>{goal.value!==undefined&&<Text style={s.muted}>{goal.value} su {goal.target}</Text>}</View>)}</Sheet>}
 </Section>
 </View>;
}
const activity=StyleSheet.create({
 sections:{gap:23},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:8},
 cell:{flexBasis:'28%',minWidth:79,flexGrow:1},
 fullCell:{flexBasis:'100%'},
 stat:{minHeight:108,padding:11,gap:3,borderRadius:18,borderWidth:1,overflow:'hidden',backgroundColor:v.colors.surface},
 artwork:{position:'absolute',right:-26,bottom:-19,transform:[{rotate:'-10deg'}]},
 statIcon:{alignSelf:'flex-start'},
 number:{fontFamily:v.font,color:v.colors.text,fontSize:27,lineHeight:33,fontWeight:'700'},
 caption:{fontFamily:v.font,color:v.colors.text,fontSize:12,lineHeight:17},
});
