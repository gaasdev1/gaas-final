import {Text} from '@/components/Typography';
import {VaultMotionTarget} from './CinematicMotion';
import {StyleSheet,View,type LayoutRectangle} from 'react-native';
import {BrandIcon} from './brand/BrandIcon';
import {visual as v} from '@/config/visual';
import {useEffect,useRef,useState} from 'react';
import Animated,{Easing,useSharedValue,useAnimatedStyle,withTiming,cancelAnimation} from 'react-native-reanimated';
import {useReducedMotion,MotionPressable} from './Motion';
export const navigationSections=[{key:'feed',label:'Scopri',icon:'discover'},{key:'search',label:'Per te',icon:'forYou'},{key:'favorites',label:'Vault',icon:'vault'},{key:'profile',label:'Profilo',icon:'profile'}] as const;
export function NavigationBar({active,onSelect,bottomInset=0,onLongSelect}:{active:string;onSelect:(key:string)=>void;bottomInset?:number;onLongSelect?:(key:string)=>void}){
 const reduced=useReducedMotion(),[layouts,setLayouts]=useState<Record<string,LayoutRectangle>>({});
 const previous=useRef<string>(),x=useSharedValue(0),width=useSharedValue(0);
 const selected=layouts[active];
 useEffect(()=>{
  if(!selected)return;
  const slide=previous.current!==undefined&&previous.current!==active&&!reduced;
  const timing={duration:270,easing:Easing.out(Easing.cubic)};
  x.value=slide?withTiming(selected.x,timing):selected.x;
  width.value=slide?withTiming(selected.width,timing):selected.width;
  previous.current=active;
  return()=>{cancelAnimation(x);cancelAnimation(width);};
 },[active,selected,reduced,x,width]);
 const indicator=useAnimatedStyle(()=>({width:width.value,transform:[{translateX:x.value}]}));
 return <View accessibilityRole="tablist" accessibilityLabel="Navigazione principale" style={[s.dock,{marginBottom:Math.max(8,bottomInset)}]}>
  {selected&&<Animated.View testID="gaas-nav-indicator" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[s.bubble,indicator]}/>}
  {navigationSections.map(({key,label,icon})=><MotionPressable key={key} accessibilityRole="tab" accessibilityState={{selected:active===key}} accessibilityLabel={label} onPress={()=>onSelect(key)} onLongPress={()=>onLongSelect?.(key)}
   onLayout={event=>{const next=event.nativeEvent.layout;setLayouts(old=>old[key]?.x===next.x&&old[key]?.width===next.width?old:{...old,[key]:next});}}
   contentStyle={s.tabContent} style={[s.tab,!selected&&active===key&&s.activeFallback]}>
   <View style={{zIndex:1,minHeight:22}}>{key==='favorites'?<VaultMotionTarget><BrandIcon name={icon} size={v.icon.size} color={active===key?v.colors.accent:v.colors.muted}/></VaultMotionTarget>:<BrandIcon name={icon} size={v.icon.size} color={active===key?v.colors.accent:v.colors.muted}/>}</View>
   <Text style={{zIndex:1,fontFamily:v.font,fontSize:12,lineHeight:18,fontWeight:active===key?'700':'500',color:active===key?v.colors.text:v.colors.muted}}>{label}</Text>
  </MotionPressable>)}
 </View>;
}
const s=StyleSheet.create({
 dock:{flexDirection:'row',width:'94%',maxWidth:440,alignSelf:'center',backgroundColor:'#0F1114',padding:4,marginTop:6,borderRadius:32,borderWidth:1,borderColor:'#272B30',minHeight:60,shadowColor:'#000',shadowOpacity:.23,shadowRadius:12,shadowOffset:{width:0,height:4}},
 bubble:{position:'absolute',top:4,bottom:4,left:0,borderRadius:26,backgroundColor:'#232A18',borderWidth:1,borderColor:'#3D4926'},
 tab:{flex:1,minHeight:50,minWidth:44,borderRadius:26,alignItems:'center',justifyContent:'center'},
 tabContent:{width:'100%',minHeight:50,flexDirection:'column',gap:2,paddingVertical:4},
 activeFallback:{backgroundColor:'#232A18'},
});
