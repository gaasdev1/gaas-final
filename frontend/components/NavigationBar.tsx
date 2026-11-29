import {Text} from '@/components/Typography';
import {VaultMotionTarget} from './CinematicMotion';
import {View,Pressable} from 'react-native';
import {Compass,Sparkles,Bookmark,User} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {useEffect} from 'react';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,cancelAnimation} from 'react-native-reanimated';
import {useReducedMotion} from './Motion';
import {motion} from '@/config/motion';
function NavigationIcon({selected,children}:{selected:boolean;children:React.ReactNode}){
 const reduced=useReducedMotion(),progress=useSharedValue(selected?1:0);
 useEffect(()=>{cancelAnimation(progress);progress.value=reduced?Number(selected):withTiming(Number(selected),{duration:motion.tab});return()=>cancelAnimation(progress);},[selected,reduced]);
 const style=useAnimatedStyle(()=>({transform:[{translateY:reduced?0:-progress.value},{scale:reduced?1:1+.05*progress.value}]}));
 return <Animated.View style={[{width:42,minHeight:30,alignItems:'center',justifyContent:'center'},style]}>{children}</Animated.View>;
}
export const navigationSections=[{key:'feed',label:'Scopri',icon:Compass},{key:'search',label:'Per te',icon:Sparkles},{key:'favorites',label:'Vault',icon:Bookmark},{key:'profile',label:'Profilo',icon:User}] as const;
export function NavigationBar({active,onSelect,bottomInset=0,onLongSelect}:{active:string;onSelect:(key:string)=>void;bottomInset?:number;onLongSelect?:(key:string)=>void}){return <View accessibilityRole="tablist" style={{flexDirection:'row',width:'100%',maxWidth:700,alignSelf:'center',backgroundColor:v.colors.background,paddingBottom:Math.max(4,bottomInset),borderTopWidth:1,borderTopColor:v.colors.subtleBorder,paddingTop:6,minHeight:72+bottomInset}}>{navigationSections.map(({key,label,icon:Icon})=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:active===key}} accessibilityLabel={label} onPress={()=>onSelect(key)} onLongPress={()=>onLongSelect?.(key)} style={{flex:1,minHeight:58,minWidth:44,paddingBottom:8,alignItems:'center',justifyContent:'center',gap:4}}><NavigationIcon selected={active===key}>{key==='favorites'?<VaultMotionTarget><Icon size={v.icon.size} strokeWidth={v.icon.stroke} color={active===key?v.colors.accent:v.colors.muted}/></VaultMotionTarget>:<Icon size={v.icon.size} strokeWidth={v.icon.stroke} color={active===key?v.colors.accent:v.colors.muted}/>}</NavigationIcon><Text style={{fontFamily:v.font,fontSize:12,lineHeight:18,fontWeight:active===key?'600':'400',color:active===key?v.colors.text:v.colors.muted}}>{label}</Text>{active===key&&<View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{position:'absolute',bottom:0,width:24,height:2,borderRadius:1,backgroundColor:v.colors.accent}}/>}</Pressable>)}</View>;}
