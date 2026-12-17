import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,View} from 'react-native';
import {Settings,Check,ChevronRight,Sparkles} from 'lucide-react-native';
import Svg,{Defs,Ellipse,LinearGradient as SvgGradient,Stop} from 'react-native-svg';
import {api} from '@/services/api';
import {CharacterAvatar,avatars,avatarId,type AvatarId} from './CharacterAvatar';
import {MotionEntry,MotionPressable} from './Motion';
import {Sheet,Button,uiStyles as s} from './MobileUI';
import {visual as v} from '@/config/visual';
import Animated,{runOnJS,useAnimatedReaction,useAnimatedStyle} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {collapseProgress,profileAvatarScale,profileAvatarSize,profileAvatarTop} from '@/services/profile-motion';
import type {ProfileHeaderMotion} from './ProfilePage';
import {ProfileEdge} from './ProfileEdge';
import {Wordmark} from './brand/Wordmark';

function IdentityHeader({name,avatar,onSettings,onResume,motion}:{name:string;avatar:React.ReactNode;onSettings:()=>void;onResume?:()=>void;motion?:ProfileHeaderMotion}){
 const [compact,setCompact]=useState(false),isCompact=!!motion&&compact;
 useAnimatedReaction(
  ()=>!!motion&&collapseProgress(motion.offset.value,motion.geometry.distance)>=.68,
  (next,previous)=>{if(next!==previous)runOnJS(setCompact)(next);}
 );
 const avatarStyle=useAnimatedStyle(()=>{
  if(!motion)return {};
  const {geometry:g,offset}=motion,p=collapseProgress(offset.value,g.distance);
  const inset=(g.avatar-g.avatar*profileAvatarScale)/2;
  return {transform:[
   {translateX:p*(18-g.avatarLeft-inset)},
   {translateY:p*((g.compact-g.avatar*profileAvatarScale)/2-profileAvatarTop-inset)},
   {scale:1-p*(1-profileAvatarScale)},
  ]};
 });
 const expandedStyle=useAnimatedStyle(()=>{const p=motion?collapseProgress(motion.offset.value,motion.geometry.distance):0;return {opacity:Math.max(0,1-p/.68),transform:[{translateY:-32*p}]};});
 const compactStyle=useAnimatedStyle(()=>{const p=motion?collapseProgress(motion.offset.value,motion.geometry.distance):0;return {opacity:Math.max(0,(p-.58)/.42)};});
 const lightStyle=useAnimatedStyle(()=>({opacity:motion?1-collapseProgress(motion.offset.value,motion.geometry.distance)*.86:1}));
 const settingsStyle=useAnimatedStyle(()=>{
  const p=motion?collapseProgress(motion.offset.value,motion.geometry.distance):0;
  return {transform:[{translateY:motion?p*((motion.geometry.compact-44)/2-6):0}]};
 });
 return <View pointerEvents="box-none" style={motion?{height:motion.geometry.expanded}:identity.flow}>
  <LinearGradient pointerEvents="none" colors={['#11160E',v.colors.background,v.colors.background]} locations={[0,.72,1]} style={StyleSheet.absoluteFillObject}/>
  <Animated.View pointerEvents="none" aria-hidden style={[identity.atmosphere,lightStyle]}>
   <Svg width="100%" height="100%" viewBox="0 0 400 180" preserveAspectRatio="xMidYMin slice">
    <Defs><SvgGradient id="profile-orbit" x1="0%" y1="0%" x2="100%" y2="0%"><Stop offset="0" stopColor={v.colors.accent} stopOpacity="0"/><Stop offset=".54" stopColor={v.colors.accent} stopOpacity=".73"/><Stop offset="1" stopColor={v.colors.accent} stopOpacity="0"/></SvgGradient></Defs>
    <Ellipse cx="202" cy="170" rx="211" ry="106" transform="rotate(-17 202 170)" fill="none" stroke="url(#profile-orbit)" strokeWidth="10" opacity=".14"/>
    <Ellipse cx="202" cy="170" rx="211" ry="106" transform="rotate(-17 202 170)" fill="none" stroke="url(#profile-orbit)" strokeWidth="1.25"/>
   </Svg>
  </Animated.View>
  <Animated.View pointerEvents="none" aria-hidden={isCompact} style={[identity.logo,expandedStyle]}>
   <Wordmark width={73} ink={v.colors.text} accent={v.colors.accent}/>
  </Animated.View>
  <Animated.View testID="profile-avatar-frame" style={[motion?{position:'absolute',left:motion.geometry.avatarLeft,top:profileAvatarTop}:undefined,avatarStyle]}>{avatar}</Animated.View>
  <Animated.View pointerEvents={isCompact?'none':'box-none'} accessibilityElementsHidden={isCompact} importantForAccessibility={isCompact?'no-hide-descendants':'auto'} aria-hidden={isCompact}
   style={[identity.identityCopy,motion&&{position:'absolute',top:motion.geometry.copyTop},expandedStyle]}>
   <Text accessibilityRole="header" style={identity.name}>{name}</Text>
   <Text style={identity.tagline}>IL TUO CINEMA</Text>
   {onResume&&<MotionPressable accessibilityRole="button" accessibilityLabel="Riprendi la ricerca" tabIndex={isCompact?-1:0} onPress={onResume} style={identity.resume}>
    <Sparkles size={18} color={v.colors.accent}/><Text style={identity.resumeText}>Riprendi la ricerca</Text><ChevronRight size={16} color={v.colors.text}/>
   </MotionPressable>}
  </Animated.View>
  {motion&&isCompact&&<Animated.View pointerEvents="box-none" style={[{position:'absolute',left:84,right:72,top:(motion.geometry.compact-(onResume?55:26))/2},compactStyle]}>
   <Text numberOfLines={1} style={identity.compactName}>{name}</Text>
   {onResume&&<MotionPressable accessibilityRole="button" accessibilityLabel="Riprendi la ricerca" onPress={onResume} style={identity.compactResume} contentStyle={{justifyContent:'flex-start'}}>
    <Text numberOfLines={1} style={identity.resumeText}>Riprendi la ricerca</Text><ChevronRight size={14} color={v.colors.accent}/>
   </MotionPressable>}
  </Animated.View>}
  <Animated.View style={[identity.settings,settingsStyle]}>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Impostazioni" onPress={onSettings} style={identity.settingsButton}><Settings size={21} color={v.colors.text}/></MotionPressable>
  </Animated.View>
 </View>;
}
export function PersonalIdentity({owner,name,onSettings,onResume,profileImage,onRefresh,motion}:{owner?:string;name:string;onSettings:()=>void;onResume?:()=>void;profileImage?:string|null;onRefresh:()=>Promise<unknown>;motion?:ProfileHeaderMotion}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<AvatarId>('astronaut'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [pressed,setPressed]=useState(false);
 const lock=useRef(false),current=useRef(owner);current.current=owner;
 useEffect(()=>{setOpen(false);setMessage('');},[owner]);
 const id=avatarId(profileImage);
 async function save(){if(lock.current)return;let confirmed=false;lock.current=true;setBusy(true);setMessage('');try{const r=await api.put('/profile/avatar',{avatar_id:selected});if(current.current!==owner)return;if(r.data.ok!==true||r.data.avatar_id!==selected)throw Error();confirmed=true;const refreshed:any=await onRefresh();if(current.current!==owner)return;if(refreshed?.data?.avatar_image!=='gaas-avatar:'+selected){setMessage('Avatar salvato. Ricarica il Profilo per aggiornare la visualizzazione.');return;}setOpen(false);}catch{if(current.current===owner)setMessage(confirmed?'Avatar salvato. Ricarica il Profilo per aggiornare la visualizzazione.':'Conferma non ricevuta. Chiudi e ricarica il Profilo per verificare prima di riprovare.');}finally{lock.current=false;setBusy(false);}}
 const avatar=<View style={identity.avatar}>
  <ProfileEdge radius={27} pressed={pressed}/>
  <MotionPressable accessibilityRole="button" accessibilityLabel="Scegli il tuo avatar" onPressIn={()=>setPressed(true)} onPressOut={()=>setPressed(false)}
   onPress={()=>{setSelected(id);setMessage('');setOpen(true);}} style={identity.avatarButton}>
   <CharacterAvatar id={id} size={profileAvatarSize-8}/>
  </MotionPressable>
 </View>;
 return <><IdentityHeader name={name} avatar={avatar} onSettings={onSettings} onResume={onResume} motion={motion}/>
 {open&&<Sheet title="Il tuo personaggio" onClose={()=>{if(!busy)setOpen(false);}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:12,justifyContent:'center'}}>{avatars.map(a=><Pressable key={a.id} accessibilityRole="button" accessibilityLabel={a.name} accessibilityState={{selected:selected===a.id,disabled:busy}} disabled={busy} onPress={()=>setSelected(a.id)} style={{padding:6,borderRadius:24,borderWidth:2,borderColor:selected===a.id?v.colors.accent:'transparent',alignItems:'center',gap:4}}><MotionEntry key={a.id+String(selected===a.id)} kind="poster" enabled={selected===a.id}><CharacterAvatar id={a.id} size={76}/></MotionEntry><Text style={s.muted}>{a.name}</Text>{selected===a.id&&<Check size={16} color={v.colors.accent}/>}</Pressable>)}</View><Button primary label={busy?'Salvo…':'Usa questo avatar'} disabled={busy} onPress={()=>void save()}/>{message&&<Text accessibilityRole="alert" style={s.body}>{message}</Text>}</Sheet>}</>;
}
const identity=StyleSheet.create({
 flow:{paddingTop:profileAvatarTop,paddingBottom:12,gap:10,alignItems:'center'},
 atmosphere:{position:'absolute',top:0,left:0,right:0,height:180,overflow:'hidden'},
 logo:{position:'absolute',left:20,top:14},
 avatar:{width:profileAvatarSize,height:profileAvatarSize,alignItems:'center',justifyContent:'center',borderRadius:27,borderWidth:1,borderColor:'#637529',backgroundColor:'#141A12',
  shadowColor:v.colors.accent,shadowOpacity:.29,shadowRadius:14,shadowOffset:{width:0,height:1}},
 avatarButton:{width:'100%',height:'100%',alignItems:'center',justifyContent:'center',borderRadius:27},
 identityCopy:{width:'100%',paddingHorizontal:20,alignItems:'center',gap:2},
 name:{fontFamily:v.font,color:v.colors.text,textAlign:'center',fontSize:24,lineHeight:32,fontWeight:'700',maxWidth:'100%'},
 tagline:{fontFamily:v.font,color:v.colors.muted,fontSize:11,lineHeight:16,letterSpacing:2.6},
 resume:{minHeight:44,maxWidth:'100%',paddingHorizontal:13,justifyContent:'center',marginTop:4,borderRadius:24,borderWidth:1,borderColor:'#7D982C',backgroundColor:'#182014'},
 resumeText:{fontFamily:v.font,color:v.colors.text,fontSize:13,lineHeight:18,fontWeight:'700',flexShrink:1},
 compactName:{fontFamily:v.font,color:v.colors.text,fontSize:17,lineHeight:25,fontWeight:'700'},
 compactResume:{minHeight:44,justifyContent:'center',alignSelf:'flex-start'},
 settings:{position:'absolute',right:17,top:6},
 settingsButton:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:v.colors.border,backgroundColor:v.colors.surface,justifyContent:'center'},
});
