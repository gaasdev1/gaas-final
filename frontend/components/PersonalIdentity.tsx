import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import {Pressable,View} from 'react-native';
import {Settings,Check} from 'lucide-react-native';
import {api} from '@/services/api';
import {CharacterAvatar,avatars,avatarId,type AvatarId} from './CharacterAvatar';
import {MotionEntry} from './Motion';
import {Sheet,Button,uiStyles as s} from './MobileUI';
import {visual as v} from '@/config/visual';
import Animated,{useAnimatedStyle} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {collapseProgress} from '@/services/profile-motion';
import type {ProfileHeaderMotion} from './ProfilePage';
function IdentityHeader({name,avatar,onSettings,motion}:{name:string;avatar:React.ReactNode;onSettings:()=>void;motion?:ProfileHeaderMotion}){
 const avatarStyle=useAnimatedStyle(()=>{
  if(!motion)return {};
  const {geometry:g,offset}=motion,p=collapseProgress(offset.value,g.distance),inset=(g.avatar-g.avatar*.45)/2;
  return {transform:[{translateX:p*(16-g.avatarLeft-inset)},{translateY:p*((g.compact-g.avatar*.45)/2-24-inset)},{scale:1-p*.55}]};
 });
 const expandedStyle=useAnimatedStyle(()=>{const p=motion?collapseProgress(motion.offset.value,motion.geometry.distance):0;return {opacity:Math.max(0,1-p/.7),transform:[{translateY:-24*p}]};});
 const compactStyle=useAnimatedStyle(()=>{const p=motion?collapseProgress(motion.offset.value,motion.geometry.distance):0;return {opacity:Math.max(0,(p-.55)/.45),transform:[{translateY:8*(1-p)}]};});
 return <View style={motion?{height:motion.geometry.expanded}:{paddingTop:24,paddingBottom:20,gap:16,alignItems:'center'}}>
  <LinearGradient pointerEvents="none" colors={v.atmosphere.colors} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
  <Animated.View style={[motion?{position:'absolute',left:motion.geometry.avatarLeft,top:24}:undefined,avatarStyle]}>{avatar}</Animated.View>
  <Animated.View style={[motion?{position:'absolute',top:144,left:20,right:20}:{paddingHorizontal:20,width:'100%'},expandedStyle]}>
   <Text style={[s.title,{textAlign:'center',fontSize:26,lineHeight:32,overflow:'visible'}]}>{name}</Text>
   <Text style={{fontFamily:v.font,color:v.colors.muted,textAlign:'center',fontSize:11,lineHeight:18,letterSpacing:2,marginTop:8}}>IL TUO CINEMA</Text>
  </Animated.View>
  {motion&&<Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{position:'absolute',left:80,right:72,top:(motion.geometry.compact-26)/2},compactStyle]}><Text numberOfLines={1} style={[s.heading,{fontSize:18,lineHeight:26}]}>{name}</Text></Animated.View>}
  <Pressable accessibilityRole="button" accessibilityLabel="Impostazioni" onPress={onSettings} style={[s.icon,{position:'absolute',right:12,top:16}]}><Settings size={22} color={v.colors.text}/></Pressable>
 </View>;
}
export function PersonalIdentity({owner,name,onSettings,profileImage,onRefresh,motion}:{owner?:string;name:string;onSettings:()=>void;profileImage?:string|null;onRefresh:()=>Promise<unknown>;motion?:ProfileHeaderMotion}){
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<AvatarId>('astronaut'),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const lock=useRef(false),current=useRef(owner);current.current=owner;
 useEffect(()=>{setOpen(false);setMessage('');},[owner]);
 const id=avatarId(profileImage);
 async function save(){if(lock.current)return;let confirmed=false;lock.current=true;setBusy(true);setMessage('');try{const r=await api.put('/profile/avatar',{avatar_id:selected});if(current.current!==owner)return;if(r.data.ok!==true||r.data.avatar_id!==selected)throw Error();confirmed=true;const refreshed:any=await onRefresh();if(current.current!==owner)return;if(refreshed?.data?.avatar_image!=='gaas-avatar:'+selected){setMessage('Avatar salvato. Ricarica il Profilo per aggiornare la visualizzazione.');return;}setOpen(false);}catch{if(current.current===owner)setMessage(confirmed?'Avatar salvato. Ricarica il Profilo per aggiornare la visualizzazione.':'Conferma non ricevuta. Chiudi e ricarica il Profilo per verificare prima di riprovare.');}finally{lock.current=false;setBusy(false);}}
 const avatar=<Pressable accessibilityRole="button" accessibilityLabel="Scegli il tuo avatar" onPress={()=>{setSelected(id);setMessage('');setOpen(true);}}><CharacterAvatar id={id} size={104}/></Pressable>;
 return <><IdentityHeader name={name} avatar={avatar} onSettings={onSettings} motion={motion}/>
 {open&&<Sheet title="Il tuo personaggio" onClose={()=>{if(!busy)setOpen(false);}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:12,justifyContent:'center'}}>{avatars.map(a=><Pressable key={a.id} accessibilityRole="button" accessibilityLabel={a.name} accessibilityState={{selected:selected===a.id,disabled:busy}} disabled={busy} onPress={()=>setSelected(a.id)} style={{padding:6,borderRadius:24,borderWidth:2,borderColor:selected===a.id?v.colors.accent:'transparent',alignItems:'center',gap:4}}><MotionEntry key={a.id+String(selected===a.id)} kind="poster" enabled={selected===a.id}><CharacterAvatar id={a.id} size={76}/></MotionEntry><Text style={s.muted}>{a.name}</Text>{selected===a.id&&<Check size={16} color={v.colors.accent}/>}</Pressable>)}</View><Button primary label={busy?'Salvo…':'Usa questo avatar'} disabled={busy} onPress={()=>void save()}/>{message&&<Text accessibilityRole="alert" style={s.body}>{message}</Text>}</Sheet>}</>;
}
