import {StyleSheet} from 'react-native';
import Animated,{cancelAnimation,useAnimatedStyle,useSharedValue,withTiming} from 'react-native-reanimated';
import {useEffect} from 'react';
import {visual as v} from '@/config/visual';
import {useReducedMotion} from './Motion';
import {posterLight} from './PosterLight';

export function ProfileEdge({radius,accent=v.colors.accent,pressed=false}:{radius:number;accent?:string;pressed?:boolean}){
 const reduced=useReducedMotion(),intensity=useSharedValue(0);
 useEffect(()=>{
  intensity.value=reduced?Number(pressed):withTiming(Number(pressed),{duration:230});
  return()=>cancelAnimation(intensity);
 },[pressed,reduced,intensity]);
 const halo=useAnimatedStyle(()=>({opacity:.34+intensity.value*.24}));
 const rim=useAnimatedStyle(()=>({opacity:.72+intensity.value*.28}));
 return <Animated.View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFillObject}>
  <Animated.View style={[posterLight.halo,{borderRadius:radius,shadowColor:accent,backgroundColor:'transparent',borderWidth:1,borderColor:accent},halo]}/>
  <Animated.View style={[posterLight.rim,{borderRadius:radius,borderColor:accent,borderTopColor:'#DCE4C7',borderLeftColor:accent,borderRightColor:accent},rim]}/>
 </Animated.View>;
}
