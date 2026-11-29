import {Text} from '@/components/Typography';
import {VaultMotionTarget} from './CinematicMotion';
import {View,Pressable} from 'react-native';
import {Compass,Sparkles,Bookmark,User} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {useEffect} from 'react';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,cancelAnimation} from 'react-native-reanimated';
import {useReducedMotion,MotionPressable} from './Motion';
import {motion} from '@/config/motion';
function NavigationBubble({selected}:{selected:boolean}){
 const reduced=useReducedMotion(),progress=useSharedValue(selected?1:0);
 useEffect(()=>{cancelAnimation(progress);progress.value=reduced?Number(selected):withTiming(Number(selected),{duration:160});return()=>cancelAnimation(progress);},[selected,reduced]);
 const style=useAnimatedStyle(()=>({opacity:progress.value,transform:[{scale:reduced?1:.94+.06*progress.value}]}));
 return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',left:0,right:0,top:0,bottom:0,borderRadius:28,backgroundColor:'#28301C'},style]}/>;
}
export const navigationSections=[{key:'feed',label:'Scopri',icon:Compass},{key:'search',label:'Per te',icon:Sparkles},{key:'favorites',label:'Vault',icon:Bookmark},{key:'profile',label:'Profilo',icon:User}] as const;
export function NavigationBar({active,onSelect,bottomInset=0,onLongSelect}:{active:string;onSelect:(key:string)=>void;bottomInset?:number;onLongSelect?:(key:string)=>void}){
 return <View accessibilityRole="tablist" accessibilityLabel="Navigazione principale" style={{flexDirection:'row',width:'94%',maxWidth:560,alignSelf:'center',backgroundColor:v.colors.surface,padding:4,marginTop:6,marginBottom:Math.max(8,bottomInset),borderRadius:34,borderWidth:1,borderColor:v.colors.subtleBorder,minHeight:64,shadowColor:'#000',shadowOpacity:.18,shadowRadius:12,shadowOffset:{width:0,height:4}}}>
  {navigationSections.map(({key,label,icon:Icon})=><MotionPressable key={key} accessibilityRole="tab" accessibilityState={{selected:active===key}} accessibilityLabel={label} onPress={()=>onSelect(key)} onLongPress={()=>onLongSelect?.(key)} contentStyle={{width:'100%',minHeight:54,flexDirection:'column',gap:3,paddingVertical:4}} style={{flex:1,minHeight:54,minWidth:44,borderRadius:28,alignItems:'center',justifyContent:'center'}}>
   <NavigationBubble selected={active===key}/>
   <View style={{zIndex:1,minHeight:22}}>{key==='favorites'?<VaultMotionTarget><Icon size={v.icon.size} strokeWidth={v.icon.stroke} color={active===key?v.colors.accent:v.colors.muted}/></VaultMotionTarget>:<Icon size={v.icon.size} strokeWidth={v.icon.stroke} color={active===key?v.colors.accent:v.colors.muted}/>}</View>
   <Text style={{zIndex:1,fontFamily:v.font,fontSize:12,lineHeight:18,fontWeight:active===key?'700':'500',color:active===key?v.colors.text:v.colors.muted}}>{label}</Text>
  </MotionPressable>)}
 </View>;
}
