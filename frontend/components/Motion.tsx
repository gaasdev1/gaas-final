import {useEffect,useRef,useSyncExternalStore,type ReactNode} from 'react';
import {AccessibilityInfo,Animated,Pressable,type PressableProps,type StyleProp,type ViewStyle,type ViewProps} from 'react-native';
import {motion} from '@/config/motion';

let reducedValue=true,initialized=false,preferenceVersion=0,preferenceReady=false;
const motionListeners=new Set<()=>void>();
const publish=(value:boolean)=>{reducedValue=value;preferenceReady=true;motionListeners.forEach(fn=>fn());};
function subscribeMotion(fn:()=>void){motionListeners.add(fn);if(!initialized){initialized=true;const version=preferenceVersion;
 void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(version===preferenceVersion)publish(value);}).catch(()=>{if(version===preferenceVersion)publish(true);});
 AccessibilityInfo.addEventListener('reduceMotionChanged',value=>{preferenceVersion++;publish(value);});
 }return()=>{motionListeners.delete(fn);};}
// A single platform subscription is shared by the whole visual system.
export function useReducedMotion(){return useSyncExternalStore(subscribeMotion,()=>reducedValue,()=>true);}
export function useMotionPreferenceReady(){return useSyncExternalStore(subscribeMotion,()=>preferenceReady,()=>false);}
export function MotionEntry({children,delay=0,duration,initialScale=.96,style,kind='content',enabled=true,...props}:ViewProps&{children:ReactNode;delay?:number;duration?:number;initialScale?:number;style?:StyleProp<ViewStyle>;kind?:'content'|'panel'|'poster';enabled?:boolean}){
 const reduced=useReducedMotion(),progress=useRef(new Animated.Value(reduced||!enabled?1:0)).current;
 useEffect(()=>{progress.stopAnimation();if(reduced||!enabled){progress.setValue(1);return;}
  progress.setValue(0);const animation=Animated.timing(progress,{toValue:1,delay,duration:duration??(kind==='panel'?motion.panel:kind==='poster'?motion.matchDuration:motion.enter),easing:motion.ease,useNativeDriver:true});animation.start();return()=>animation.stop();
 },[progress,reduced,enabled,delay,kind,duration]);
 return <Animated.View {...props} style={[style,{opacity:progress,transform:kind==='poster'?[{scale:progress.interpolate({inputRange:[0,1],outputRange:[initialScale,1]})}]:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[kind==='panel'?18:8,0]})}]}]}>{children}</Animated.View>;
}
export function MotionPressable({children,contentStyle,onPressIn,onPressOut,style,...props}:Omit<PressableProps,'children'>&{children:ReactNode;contentStyle?:StyleProp<ViewStyle>}){
 const reduced=useReducedMotion(),scale=useRef(new Animated.Value(1)).current;
 const animate=(toValue:number)=>{scale.stopAnimation();if(reduced)scale.setValue(1);else if(toValue===1)Animated.spring(scale,{toValue:1,stiffness:520,damping:32,mass:.45,useNativeDriver:true}).start();else Animated.timing(scale,{toValue,duration:75,easing:motion.ease,useNativeDriver:true}).start();};
 useEffect(()=>()=>scale.stopAnimation(),[scale]);
 useEffect(()=>{if(reduced){scale.stopAnimation();scale.setValue(1);}},[reduced,scale]);
 return <Pressable {...props} {...({dataSet:{gaasMotion:'true'}} as any)} style={state=>[typeof style==='function'?style(state):style,state.pressed&&!props.disabled?{opacity:.84}:null]} onPressIn={event=>{if(!props.disabled)animate(.965);onPressIn?.(event);}} onPressOut={event=>{animate(1);onPressOut?.(event);}}><Animated.View style={[{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},contentStyle,{transform:[{scale}]}]}>{children}</Animated.View></Pressable>;
}
