import {Text} from '@/components/Typography';
import {useEffect,useRef,type ReactNode} from 'react';
import {Pressable} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,withSequence,interpolateColor,cancelAnimation,LinearTransition} from 'react-native-reanimated';
import {Check} from 'lucide-react-native';
import {useIsFocused} from '@react-navigation/native';
import {useReducedMotion} from './Motion';
import {visual as v} from '@/config/visual';
export function MotionChoice({label,selected,onPress,disabled=false,icon}:{label:string;selected:boolean;onPress:()=>void;disabled?:boolean;icon?:ReactNode}){
 const reduced=useReducedMotion(),focused=useIsFocused(),previous=useRef(selected),scale=useSharedValue(1),selection=useSharedValue(selected?1:0),pulse=useSharedValue(1);
 useEffect(()=>{selection.value=reduced||!focused?Number(selected):withTiming(Number(selected),{duration:150});if(previous.current!==selected&&selected&&!reduced&&focused){pulse.value=0;pulse.value=withTiming(1,{duration:300});}else pulse.value=1;previous.current=selected;return()=>{cancelAnimation(selection);cancelAnimation(pulse);};},[selected,reduced,focused]);
 useEffect(()=>{if(reduced||!focused){cancelAnimation(scale);scale.value=1;}return()=>cancelAnimation(scale);},[reduced,focused]);
 const surface=useAnimatedStyle(()=>({backgroundColor:interpolateColor(selection.value,[0,1],[v.colors.surface,'#293A20']),borderColor:interpolateColor(selection.value,[0,1],[v.colors.border,v.colors.accent]),transform:[{scale:scale.value}]}));
 const tick=useAnimatedStyle(()=>({opacity:selection.value,transform:[{scale:.4+.6*selection.value}]}));
 const symbol=useAnimatedStyle(()=>({transform:[{rotate:reduced?'0deg':`${-12*Math.sin(pulse.value*Math.PI)}deg`},{translateY:reduced?0:-2*Math.sin(pulse.value*Math.PI)}]}));
 return <Animated.View layout={reduced||!focused?undefined:LinearTransition.duration(280)} style={[{maxWidth:'100%',borderWidth:1,borderRadius:24,opacity:disabled?.5:1},surface]}><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected,disabled}} aria-pressed={selected} disabled={disabled} onPress={onPress} onPressIn={()=>{scale.value=reduced?1:withTiming(.965,{duration:75});}} onPressOut={()=>{scale.value=reduced?1:withSequence(withTiming(1.015,{duration:70}),withSpring(1,{stiffness:420,damping:22,mass:.5}));}} style={{minHeight:48,padding:12,flexDirection:'row',alignItems:'center',gap:8}}>{icon&&<Animated.View style={symbol}>{icon}</Animated.View>}<Text style={{fontFamily:v.font,color:selected?v.colors.accent:v.colors.text,fontSize:15,flexShrink:1}}>{label}</Text><Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{width:18},tick]}><Check size={18} color={v.colors.accent}/></Animated.View></Pressable></Animated.View>;
}
