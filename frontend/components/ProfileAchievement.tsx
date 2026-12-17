import {Text} from '@/components/Typography';
import {useEffect,useRef} from 'react';
import {View,Pressable,StyleSheet} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,withDelay,withSequence,cancelAnimation,Easing} from 'react-native-reanimated';
import Svg,{Defs,LinearGradient,Path,Stop} from 'react-native-svg';
import {Bookmark,Clapperboard,Eye,Check,LockKeyhole} from 'lucide-react-native';
import {useReducedMotion} from './Motion';
import {visual as v} from '@/config/visual';

const emblem='M27 5Q33 2 39 5L56 15Q61 18 61 24V43Q61 49 56 52L39 62Q33 66 27 62L10 52Q5 49 5 43V24Q5 18 10 15Z';

export function ProfileAchievement({id,title,earned,fresh,delay=0,onPress}:{id:string;title:string;earned:boolean;fresh:boolean;delay?:number;onPress?:()=>void}){
 const reduced=useReducedMotion(),played=useRef(false);
 const wave=useSharedValue(1),scale=useSharedValue(1),light=useSharedValue(earned?1:0),check=useSharedValue(earned?1:0);
 useEffect(()=>{
  const stop=()=>{cancelAnimation(wave);cancelAnimation(scale);cancelAnimation(light);cancelAnimation(check);};
  stop();
  const play=fresh&&earned&&!reduced&&!played.current;
  if(fresh)played.current=true;
  if(!play){wave.value=1;scale.value=1;light.value=earned?1:0;check.value=earned?1:0;return;}
  wave.value=1;scale.value=1;light.value=0;check.value=0;
  wave.value=withDelay(delay+140,withSequence(withTiming(0,{duration:0}),withTiming(1,{duration:380,easing:Easing.out(Easing.cubic)})));
  scale.value=withDelay(delay+70,withSequence(withTiming(1.15,{duration:165}),withSpring(1,{damping:18,stiffness:220})));
  light.value=withDelay(delay+90,withTiming(1,{duration:280}));
  check.value=withDelay(delay+290,withTiming(1,{duration:210}));
  return stop;
 },[fresh,reduced,earned,delay,wave,scale,light,check]);
 const iconStyle=useAnimatedStyle(()=>({transform:[{scale:scale.value}]}));
 const ringStyle=useAnimatedStyle(()=>({opacity:(1-wave.value)*.48,transform:[{scale:.68+wave.value*.8}]}));
 const lightStyle=useAnimatedStyle(()=>({opacity:light.value}));
 const checkStyle=useAnimatedStyle(()=>({opacity:check.value,transform:[{scale:.6+check.value*.4}]}));
 const Icon=id==='choice'?Clapperboard:id==='collection'?Bookmark:Eye;
 const gradient='profile-emblem-'+id;
 return <Pressable testID={'profile-goal-'+id} accessibilityRole={onPress?'button':undefined} onPress={onPress}
  accessibilityLabel={title+(earned?': raggiunto':': da raggiungere')+'. Mostra il criterio'}
  style={({pressed})=>[badge.card,earned&&badge.earned,pressed&&{opacity:.82,transform:[{scale:.97}]}]}>
  <View style={badge.slot}>
   <Animated.View pointerEvents="none" style={[badge.pulse,ringStyle]}/>
   <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[badge.emblem,iconStyle]}>
    <Svg width={65} height={66} viewBox="0 0 66 67">
     <Defs><LinearGradient id={gradient} x1="0%" y1="0%" x2="95%" y2="100%"><Stop offset="0" stopColor={earned?'#435326':'#293039'}/><Stop offset=".51" stopColor="#111716"/><Stop offset="1" stopColor="#08090B"/></LinearGradient></Defs>
     <Path d={emblem} fill={`url(#${gradient})`} stroke={earned?'#859F41':'#434954'} strokeWidth="1.25"/>
     <Path d="M12 19L28 9Q33 6 38 9L55 19" fill="none" stroke={earned?'#E9FF9B':'#6B7580'} strokeOpacity=".72" strokeWidth="1.1"/>
    </Svg>
    <View style={badge.icon}><Icon size={28} color={v.colors.muted} strokeWidth={1.7}/></View>
    <Animated.View style={[badge.icon,lightStyle]}><Icon size={28} color={v.colors.accent} strokeWidth={1.7}/></Animated.View>
   </Animated.View>
   {earned?<Animated.View style={[badge.check,checkStyle]}><Check size={14} color={v.colors.onAccent} strokeWidth={2.6}/></Animated.View>
    :<View style={badge.lock}><LockKeyhole size={12} color={v.colors.muted}/></View>}
  </View>
  <Text style={[badge.title,!earned&&{color:v.colors.muted}]}>{title}</Text>
 </Pressable>;
}
const badge=StyleSheet.create({
 card:{flex:1,minHeight:116,paddingHorizontal:6,paddingVertical:9,alignItems:'center',justifyContent:'center',gap:6,borderRadius:18,borderWidth:1,borderColor:v.colors.surface,backgroundColor:'#101316'},
 earned:{borderColor:'#343D24',backgroundColor:'#131810'},
 slot:{height:68,width:68,justifyContent:'center',alignItems:'center'},
 emblem:{width:65,height:66,alignItems:'center',justifyContent:'center'},
 icon:{position:'absolute',alignItems:'center',justifyContent:'center'},
 pulse:{position:'absolute',width:60,height:60,borderRadius:30,borderWidth:1,borderColor:v.colors.accent},
 check:{position:'absolute',right:1,bottom:3,width:21,height:21,borderRadius:11,backgroundColor:v.colors.accent,alignItems:'center',justifyContent:'center'},
 lock:{position:'absolute',right:0,bottom:4,width:20,height:20,borderRadius:10,backgroundColor:v.colors.raised,alignItems:'center',justifyContent:'center'},
 title:{fontFamily:v.font,color:v.colors.text,textAlign:'center',fontSize:12,lineHeight:17,fontWeight:'700'},
});
