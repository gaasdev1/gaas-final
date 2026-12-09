import {Text} from '@/components/Typography';
import {useEffect,useRef} from 'react';
import {View,Pressable} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,withDelay,withSequence,cancelAnimation,Easing,interpolateColor,type SharedValue} from 'react-native-reanimated';
import {Bookmark,Clapperboard,Eye,Check,LockKeyhole} from 'lucide-react-native';
import {useReducedMotion} from './Motion';
import {visual as v} from '@/config/visual';
import {uiStyles as s} from './MobileUI';

// Fixed, precomputed directions: eight decorative flecks, one bounded clock.
// Technique studied in encore-ai-labs/confetti-explosion; no physics loop or Skia.
const flecks=Array.from({length:8},(_,i)=>({x:Math.cos(i*Math.PI/4)*(i%2?30:38),y:Math.sin(i*Math.PI/4)*30-10,turn:i%2?110:-80}));
function MilestoneFleck({index,progress}:{index:number;progress:SharedValue<number>}){
 const {x,y,turn}=flecks[index];
 const style=useAnimatedStyle(()=>{const p=progress.value;return {opacity:p<=0||p>=1?0:Math.min(1,p*8)*(1-p),transform:[{translateX:x*p},{translateY:y*p+12*p*p},{rotate:`${turn*p}deg`},{scale:1-p*.5}]};});
 return <Animated.View style={[{position:'absolute',left:20,top:20,width:4,height:index%2?6:4,borderRadius:index%2?1:2,backgroundColor:index%2?v.colors.accent:'#E1EBC9'},style]}/>;
}
export function ProfileAchievement({id,title,earned,fresh,delay=0,onPress}:{id:string;title:string;earned:boolean;fresh:boolean;delay?:number;onPress?:()=>void}){
 const reduced=useReducedMotion(),played=useRef(false),wave=useSharedValue(1),scale=useSharedValue(1),color=useSharedValue(earned?1:0),copy=useSharedValue(1),particles=useSharedValue(1);
 useEffect(()=>{
  const stop=()=>{cancelAnimation(wave);cancelAnimation(scale);cancelAnimation(color);cancelAnimation(copy);cancelAnimation(particles);};
  stop();
  const play=fresh&&!reduced&&!played.current;
  // A reduced-motion event is consumed too: enabling motion later must not replay it.
  if(fresh)played.current=true;
  if(!play){wave.value=1;scale.value=1;color.value=earned?1:0;copy.value=1;particles.value=1;return;}
  wave.value=0;scale.value=.94;color.value=0;copy.value=0;particles.value=0;
  wave.value=withDelay(delay,withTiming(1,{duration:550}));
  color.value=withDelay(delay+80,withTiming(1,{duration:280}));
  scale.value=withDelay(delay,withSequence(withTiming(1.13,{duration:280}),withSpring(1,{damping:18,stiffness:220})));
  copy.value=withDelay(delay+180,withTiming(1,{duration:280}));
  particles.value=withDelay(delay+220,withTiming(1,{duration:650,easing:Easing.out(Easing.quad)}));
  return stop;
 },[fresh,reduced,earned]);
 const iconStyle=useAnimatedStyle(()=>({backgroundColor:interpolateColor(color.value,[0,1],[v.colors.surface,v.colors.raised]),transform:[{scale:scale.value}]}));
 const ringStyle=useAnimatedStyle(()=>({opacity:wave.value>=1?0:(1-wave.value)*.65,transform:[{scale:.7+wave.value*.9}]}));
 const activeStyle=useAnimatedStyle(()=>({opacity:color.value}));
 const textStyle=useAnimatedStyle(()=>({opacity:copy.value,transform:[{translateY:8*(1-copy.value)}]}));
 const Icon=id==='choice'?Clapperboard:id==='collection'?Bookmark:Eye;
 return <Pressable accessibilityRole={onPress?'button':undefined} onPress={onPress} accessibilityLabel={title+(earned?': raggiunto':': da raggiungere')+'. Mostra il criterio'} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:6,minHeight:56}}>
  <Animated.View style={[{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},iconStyle]}>
   <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{position:'absolute',width:44,height:44}}>{flecks.map((_,index)=><MilestoneFleck key={index} index={index} progress={particles}/>)}</View>
   <Animated.View pointerEvents="none" accessibilityElementsHidden style={[{position:'absolute',width:44,height:44,borderRadius:22,borderWidth:2,borderColor:v.colors.accent},ringStyle]}/>
   <Icon size={22} color={v.colors.muted}/><Animated.View pointerEvents="none" accessibilityElementsHidden style={[{position:'absolute'},activeStyle]}><Icon size={22} color={v.colors.accent}/></Animated.View>
  </Animated.View>
  <Animated.View style={[{flex:1,gap:2},textStyle]}><Text style={[s.label,{color:earned?v.colors.text:v.colors.muted}]}>{title}</Text></Animated.View>{earned?<Check size={16} color={v.colors.accent}/>:<LockKeyhole size={14} color={v.colors.muted}/>}
 </Pressable>;
}
