import {createContext,useContext,useRef,useEffect,useState,useCallback,type ReactNode} from 'react';
import {View,Image,type View as NativeView} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,withSequence,cancelAnimation,runOnJS} from 'react-native-reanimated';
import {useReducedMotion} from './Motion';
import {collectionPoint,cinematic,type MotionRect} from '@/services/cinematic-motion';
import {visual as v} from '@/config/visual';
type Target={current:NativeView|null};
type Flight={uri:string;from:MotionRect;to:MotionRect};
type Context={drag:ReturnType<typeof useSharedValue<number>>;target:Target;collect:(uri:string|undefined,from:MotionRect|undefined)=>void;cancel:()=>void;arrival:ReturnType<typeof useSharedValue<number>>};
const MotionContext=createContext<Context|undefined>(undefined);
export const useCinematicMotion=()=>useContext(MotionContext);
export function measureMotionRect(ref:Target):Promise<MotionRect|undefined>{return new Promise<MotionRect|undefined>(resolve=>{if(!ref.current)return resolve(undefined);ref.current.measureInWindow((x,y,width,height)=>resolve(width>0&&height>0?{x,y,width,height}:undefined));}).catch(()=>undefined);}
export function CinematicMotionProvider({children}:{children:ReactNode}){
 const root=useRef<NativeView>(null),target=useRef<NativeView>(null),reduced=useReducedMotion();
 const drag=useSharedValue(0),arrival=useSharedValue(0),progress=useSharedValue(0),[flight,setFlight]=useState<Flight>();
 const generation=useRef(0),alive=useRef(true),reducedNow=useRef(reduced);reducedNow.current=reduced;
 const clear=useCallback(()=>setFlight(undefined),[]);
 const cancel=useCallback(()=>{generation.current++;cancelAnimation(progress);cancelAnimation(arrival);progress.value=0;arrival.value=0;drag.value=0;setFlight(undefined);},[]);
 const collect=useCallback((uri:string|undefined,from:MotionRect|undefined)=>{const token=++generation.current;
  // Confirmation already happened. Missing artwork/target uses the existing textual confirmation.
  if(reducedNow.current||!uri||!from)return;
  void Promise.all([measureMotionRect(target),measureMotionRect(root)]).then(([to,container])=>{
   if(token!==generation.current||!alive.current||reducedNow.current||!to||!container||to.y<container.y||to.y+to.height>container.y+container.height)return;
   cancelAnimation(progress);progress.value=0;arrival.value=0;
   const relative=(rect:MotionRect)=>({...rect,x:rect.x-container.x,y:rect.y-container.y});
   setFlight({uri,from:relative(from),to:relative(to)});
  });
 },[]);
 useEffect(()=>{if(!flight)return;progress.value=withTiming(1,{duration:cinematic.travel},finished=>{if(finished){arrival.value=withSequence(withSpring(1,{stiffness:220,damping:23}),withTiming(0,{duration:300}));runOnJS(clear)();}});return()=>cancelAnimation(progress);},[flight]);
 useEffect(()=>{if(reduced)cancel();},[reduced]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;cancelAnimation(progress);cancelAnimation(arrival);};},[]);
 const style=useAnimatedStyle(()=>{if(!flight)return {};const p=collectionPoint(progress.value,flight.from,flight.to);return {opacity:p.opacity,transform:[{translateX:p.x-flight.from.width/2},{translateY:p.y-flight.from.height/2},{rotate:p.rotation+'deg'},{scale:p.scale}]};});
 return <MotionContext.Provider value={{drag,target,collect,cancel,arrival}}><View ref={root} collapsable={false} style={{flex:1,minHeight:0}}>{children}{flight&&<Animated.View testID="vault-travelling-poster" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',left:0,top:0,width:flight.from.width,height:flight.from.height,zIndex:100,borderRadius:18,overflow:'hidden',backgroundColor:v.colors.surface},style]}><Image source={{uri:flight.uri}} resizeMode="contain" style={{width:'100%',height:'100%'}}/></Animated.View>}</View></MotionContext.Provider>;
}
export function VaultMotionTarget({children}:{children:ReactNode}){
 const motion=useCinematicMotion(),reduced=useReducedMotion();
 const style=useAnimatedStyle(()=>({transform:[{scale:reduced?1:1+(motion?.arrival.value??0)*.18}]}));
 const glow=useAnimatedStyle(()=>({opacity:reduced?0:(motion?.arrival.value??0)*.35}));
 return <Animated.View ref={motion?.target} collapsable={false} style={[{alignItems:'center',justifyContent:'center'},style]}><Animated.View pointerEvents="none" style={[{position:'absolute',width:42,height:30,borderRadius:15,backgroundColor:v.colors.accent},glow]}/>{children}</Animated.View>;
}
