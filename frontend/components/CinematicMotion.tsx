import {ThumbsUp,ThumbsDown,Eye} from 'lucide-react-native';
import {createContext,useContext,useRef,useEffect,useState,useCallback,type ReactNode} from 'react';
import {View,Image,type View as NativeView} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,withSequence,cancelAnimation,runOnJS} from 'react-native-reanimated';
import {useReducedMotion} from './Motion';
import {collectionPoint,cinematic,type MotionRect} from '@/services/cinematic-motion';
import {visual as v} from '@/config/visual';
type Target={current:NativeView|null};
export type CollectionKind='vault'|'watched_liked'|'watched_disliked'|'watched_unrated';
type Flight={uri:string;from:MotionRect;to:MotionRect;kind:CollectionKind};
type Context={drag:ReturnType<typeof useSharedValue<number>>;target:Target;consumptionTarget:Target;collect:(uri:string|undefined,from:MotionRect|undefined,kind?:CollectionKind)=>void;ratingArrival:ReturnType<typeof useSharedValue<number>>;ratingKind:CollectionKind;cancel:()=>void;arrival:ReturnType<typeof useSharedValue<number>>};
const MotionContext=createContext<Context|undefined>(undefined);
export const useCinematicMotion=()=>useContext(MotionContext);
export function measureMotionRect(ref:Target):Promise<MotionRect|undefined>{return new Promise<MotionRect|undefined>(resolve=>{if(!ref.current)return resolve(undefined);ref.current.measureInWindow((x,y,width,height)=>resolve(width>0&&height>0?{x,y,width,height}:undefined));}).catch(()=>undefined);}
export function CinematicMotionProvider({children}:{children:ReactNode}){
 const root=useRef<NativeView>(null),target=useRef<NativeView>(null),consumptionTarget=useRef<NativeView>(null),reduced=useReducedMotion();
 const drag=useSharedValue(0),arrival=useSharedValue(0),progress=useSharedValue(0),ratingArrival=useSharedValue(0),[ratingKind,setRatingKind]=useState<CollectionKind>('watched_liked'),[flight,setFlight]=useState<Flight>();
 const generation=useRef(0),alive=useRef(true),reducedNow=useRef(reduced);reducedNow.current=reduced;
 const clear=useCallback(()=>setFlight(undefined),[]);
 const cancel=useCallback(()=>{generation.current++;cancelAnimation(progress);cancelAnimation(arrival);cancelAnimation(ratingArrival);progress.value=0;arrival.value=0;ratingArrival.value=0;drag.value=0;setFlight(undefined);},[]);
 const collect=useCallback((uri:string|undefined,from:MotionRect|undefined,kind:CollectionKind='vault')=>{const token=++generation.current;
  // Confirmation already happened. Missing artwork/target uses the existing textual confirmation.
  if(reducedNow.current||!uri||!from)return;
  void Promise.all([measureMotionRect(kind==='vault'?target:consumptionTarget),measureMotionRect(root)]).then(([to,container])=>{
   if(token!==generation.current||!alive.current||reducedNow.current||!to||!container||to.y<container.y||to.y+to.height>container.y+container.height)return;
   cancelAnimation(progress);progress.value=0;arrival.value=0;
   const relative=(rect:MotionRect)=>({...rect,x:rect.x-container.x,y:rect.y-container.y});
   if(kind!=='vault')setRatingKind(kind);setFlight({uri,from:relative(from),to:relative(to),kind});
  });
 },[]);
 useEffect(()=>{if(!flight)return;progress.value=withTiming(1,{duration:cinematic.travel},finished=>{if(finished){(flight.kind==='vault'?arrival:ratingArrival).value=withSequence(withSpring(1,{stiffness:220,damping:23}),withTiming(0,{duration:300}));runOnJS(clear)();}});return()=>cancelAnimation(progress);},[flight]);
 useEffect(()=>{if(reduced)cancel();},[reduced]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;generation.current++;cancelAnimation(progress);cancelAnimation(arrival);};},[]);
 const style=useAnimatedStyle(()=>{if(!flight)return {};const p=collectionPoint(progress.value,flight.from,flight.to);return {opacity:p.opacity,transform:[{translateX:p.x-flight.from.width/2},{translateY:p.y-flight.from.height/2},{rotate:(flight.kind==='watched_disliked'?-p.rotation:p.rotation)+'deg'},{scale:p.scale+(flight.kind!=='vault'?Math.sin(Math.min(1,progress.value/.18)*Math.PI)*.1:0)}]};});
 return <MotionContext.Provider value={{drag,target,consumptionTarget,collect,cancel,arrival,ratingArrival,ratingKind}}><View ref={root} collapsable={false} style={{flex:1,minHeight:0}}>{children}{flight&&<Animated.View testID={flight.kind==='vault'?'vault-travelling-poster':'rating-travelling-poster'} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',left:0,top:0,width:flight.from.width,height:flight.from.height,zIndex:100,borderRadius:18,overflow:'hidden',backgroundColor:v.colors.surface,borderWidth:flight.kind==='vault'?0:2,borderColor:flight.kind==='watched_unrated'?v.colors.muted:flight.kind==='watched_disliked'?v.colors.discard:v.colors.accent},style]}><Image source={{uri:flight.uri}} resizeMode="contain" style={{width:'100%',height:'100%'}}/></Animated.View>}</View></MotionContext.Provider>;
}
export function VaultMotionTarget({children}:{children:ReactNode}){
 const motion=useCinematicMotion(),reduced=useReducedMotion();
 const style=useAnimatedStyle(()=>({transform:[{scale:reduced?1:1+(motion?.arrival.value??0)*.18}]}));
 const glow=useAnimatedStyle(()=>({opacity:reduced?0:(motion?.arrival.value??0)*.35}));
 return <Animated.View ref={motion?.target} collapsable={false} style={[{alignItems:'center',justifyContent:'center'},style]}><Animated.View pointerEvents="none" style={[{position:'absolute',width:42,height:30,borderRadius:15,backgroundColor:v.colors.accent},glow]}/>{children}</Animated.View>;
}

// Consumption is not equivalent to a Vault bookmark: use the watched action as destination.
export function ConsumptionMotionTarget({children}:{children:ReactNode}){
 const motion=useCinematicMotion(),reduced=useReducedMotion();
 const style=useAnimatedStyle(()=>({transform:[{scale:reduced?1:1+(motion?.ratingArrival.value??0)*.18}]}));
 const badge=useAnimatedStyle(()=>({opacity:reduced?0:motion?.ratingArrival.value??0}));
 return <Animated.View ref={motion?.consumptionTarget} collapsable={false} style={[{alignItems:'center',justifyContent:'center'},style]}>{children}<Animated.View testID="rating-arrival-badge" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',inset:-5,alignItems:'center',justifyContent:'center',borderRadius:18,backgroundColor:v.colors.background},badge]}>{motion?.ratingKind==='watched_unrated'?<Eye size={22} color={v.colors.text}/>:motion?.ratingKind==='watched_disliked'?<ThumbsDown size={22} color={v.colors.discard}/>:<ThumbsUp size={22} color={v.colors.accent}/>}</Animated.View></Animated.View>;
}
