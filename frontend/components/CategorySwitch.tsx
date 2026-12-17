import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import {View,Pressable,useWindowDimensions,type LayoutRectangle} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withSpring,cancelAnimation} from 'react-native-reanimated';
import {visual as v} from '@/config/visual';
import {motion} from '@/config/motion';
import {useReducedMotion,MotionPressable} from './Motion';

const options=[{key:'movie',label:'Film'},{key:'tv',label:'Serie TV'}] as const;
const selectorSpring={...motion.selectionSpring,stiffness:300,damping:26};
type Category=typeof options[number]['key'];
export function CategorySwitch({category,onCategory}:{category:string;onCategory:(key:Category)=>void}){
 const reduced=useReducedMotion(),{width,fontScale}=useWindowDimensions();
 const [layouts,setLayouts]=useState<Partial<Record<Category,LayoutRectangle>>>({}),[focus,setFocus]=useState<Category>();
 const initialized=useRef(false),previous=useRef(category),x=useSharedValue(0),w=useSharedValue(0),y=useSharedValue(0),h=useSharedValue(0);
 // Remeasure in a new coordinate system; don't fly across a resize/font-scale change.
 const geometryKey=`${width}:${fontScale}`,geometry=useRef(geometryKey);
 const selected=layouts[category as Category],valid=selected&&selected.width>0&&selected.height>0;
 useEffect(()=>{
  if(!valid)return;
  const snap=!initialized.current||geometry.current!==geometryKey||previous.current===category||reduced;
  for(const value of [x,w,y,h])cancelAnimation(value);
  x.value=snap?selected.x:withSpring(selected.x,selectorSpring);
  w.value=snap?selected.width:withSpring(selected.width,selectorSpring);
  y.value=selected.y;h.value=selected.height;
  initialized.current=true;previous.current=category;geometry.current=geometryKey;
  return()=>{for(const value of [x,w,y,h])cancelAnimation(value);};
 },[category,selected,geometryKey,reduced]);
 const indicator=useAnimatedStyle(()=>({width:w.value,height:h.value,transform:[{translateX:x.value},{translateY:y.value}]}));
 return <View accessibilityRole="tablist" accessibilityLabel="Tipo di contenuto" style={{padding:3,maxWidth:'100%',borderRadius:v.radius.pill,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder,alignSelf:'center'}}>
  <View style={{flexDirection:'row',flexWrap:'wrap',position:'relative'}}>
   {valid&&<Animated.View testID="category-indicator" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',left:0,top:0,borderRadius:v.radius.pill,backgroundColor:v.colors.accent},indicator]}/>}
   {options.map(option=><MotionPressable key={option.key} accessibilityRole="tab" accessibilityLabel={option.label} accessibilityState={{selected:category===option.key}} onFocus={()=>setFocus(option.key)} onBlur={()=>setFocus(undefined)} onPress={()=>onCategory(option.key)} onLayout={event=>{const next=event.nativeEvent.layout;if(option.key===category&&!initialized.current){x.value=next.x;w.value=next.width;y.value=next.y;h.value=next.height;}setLayouts(old=>{const before=old[option.key];return before&&before.x===next.x&&before.y===next.y&&before.width===next.width&&before.height===next.height?old:{...old,[option.key]:next};});}} style={{minHeight:44,minWidth:48,paddingHorizontal:12,paddingVertical:8,alignItems:'center',justifyContent:'center',borderRadius:v.radius.pill,borderWidth:1,borderColor:focus===option.key?v.colors.text:'transparent',backgroundColor:!valid&&category===option.key?v.colors.accent:'transparent'}}>
    <Text style={{fontFamily:v.font,fontSize:14,lineHeight:20,fontWeight:'600',color:category===option.key?v.colors.onAccent:v.colors.text}}>{option.label}</Text>
   </MotionPressable>)}
  </View>
 </View>;
}
