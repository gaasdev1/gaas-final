import {useEffect,useRef} from 'react';
import {View,Text} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,withDelay,withSequence,cancelAnimation} from 'react-native-reanimated';
import {Bookmark,Clapperboard,Eye} from 'lucide-react-native';
import {useReducedMotion} from './Motion';
import {visual as v} from '@/config/visual';
import {uiStyles as s} from './MobileUI';

export function ProfileAchievement({id,title,earned,fresh,delay=0}:{id:string;title:string;earned:boolean;fresh:boolean;delay?:number}){
 const reduced=useReducedMotion(),played=useRef(false),wave=useSharedValue(1),scale=useSharedValue(1),color=useSharedValue(earned?1:0),copy=useSharedValue(1);
 useEffect(()=>{
  const stop=()=>{cancelAnimation(wave);cancelAnimation(scale);cancelAnimation(color);cancelAnimation(copy);};
  stop();
  const play=fresh&&!reduced&&!played.current;
  // A reduced-motion event is consumed too: enabling motion later must not replay it.
  if(fresh)played.current=true;
  if(!play){wave.value=1;scale.value=1;color.value=earned?1:0;copy.value=1;return;}
  wave.value=0;scale.value=.94;color.value=0;copy.value=0;
  wave.value=withDelay(delay,withTiming(1,{duration:550}));
  color.value=withDelay(delay+80,withTiming(1,{duration:280}));
  scale.value=withDelay(delay,withSequence(withTiming(1.13,{duration:280}),withSpring(1,{damping:18,stiffness:220})));
  copy.value=withDelay(delay+180,withTiming(1,{duration:280}));
  return stop;
 },[fresh,reduced,earned]);
 const iconStyle=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}));
 const ringStyle=useAnimatedStyle(()=>({opacity:wave.value>=1?0:(1-wave.value)*.65,transform:[{scale:.7+wave.value*.9}]}));
 const activeStyle=useAnimatedStyle(()=>({opacity:color.value}));
 const textStyle=useAnimatedStyle(()=>({opacity:copy.value,transform:[{translateY:8*(1-copy.value)}]}));
 const Icon=id==='choice'?Clapperboard:id==='collection'?Bookmark:Eye;
 return <View accessibilityLabel={title+(earned?': raggiunto':': da raggiungere')} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:10,minHeight:64}}>
  <Animated.View style={[{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:earned?'#27351E':v.colors.surface},iconStyle]}>
   <Animated.View pointerEvents="none" accessibilityElementsHidden style={[{position:'absolute',width:44,height:44,borderRadius:22,borderWidth:2,borderColor:v.colors.accent},ringStyle]}/>
   <Icon size={22} color={v.colors.muted}/><Animated.View pointerEvents="none" accessibilityElementsHidden style={[{position:'absolute'},activeStyle]}><Icon size={22} color={v.colors.accent}/></Animated.View>
  </Animated.View>
  <Animated.View style={[{flex:1,gap:2},textStyle]}><Text style={[s.label,{color:earned?v.colors.text:v.colors.muted}]}>{title}</Text><Text style={[s.muted,{fontSize:12}]}>{earned?'Raggiunto':'Prende forma con la tua attività'}</Text></Animated.View>
 </View>;
}
