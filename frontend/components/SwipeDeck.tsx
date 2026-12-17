import {discoveryPosterSource,posterSource} from '@/services/poster-source';
import {AnimatedText} from '@/components/AnimatedTypography';
import {Text} from '@/components/Typography';
import {forwardRef,useEffect,useImperativeHandle,useMemo,useRef,useState,type ReactNode} from 'react';
import {Image,PanResponder,Platform,StyleSheet,View,type ViewStyle} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import Animated,{useSharedValue,useAnimatedStyle,withSpring,withTiming,cancelAnimation,runOnJS} from 'react-native-reanimated';
import {useIsFocused} from '@react-navigation/native';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import {useReducedMotion} from './Motion';
import {posterWidthForHeight} from './DiscoverCard';
import {decisionForDrag,discoveryGestureDirection,type DiscoveryGesture} from '@/services/discovery-gesture';
import {cinematic,swipePresentation} from '@/services/cinematic-motion';
import {DeckMotionProvider} from './DeckMotion';
import {useCinematicMotion} from './CinematicMotion';
export type SwipeDeckHandle={confirm:(card:Content,direction:'left'|'right'|'superlike')=>void};
export const SwipeDeck=forwardRef<SwipeDeckHandle,{children:ReactNode;scope:string;cardId:string;nextItem?:Content;disabled:boolean;enabled:boolean;availableHeight?:number;stage?:{width:number;height:number};onSave?:()=>void;onWatched?:()=>void;onSwipe:(direction:'left'|'right')=>void|Promise<void>}>(function SwipeDeck({children,scope,cardId,nextItem,disabled,enabled,availableHeight,stage,onSave,onWatched,onSwipe},ref){
 const reduced=useReducedMotion(),focused=useIsFocused(),visual=useCinematicMotion(),x=useSharedValue(0),y=useSharedValue(0),exitX=useSharedValue(0),exitOpacity=useSharedValue(1),entryScale=useSharedValue(1);
 const [outgoing,setOutgoing]=useState<Content>(),drag=useRef(0),epoch=useRef(0),start=useRef(''),current=useRef(cardId),callback=useRef(onSwipe);current.current=cardId;callback.current=onSwipe;
 const scopeNow=useRef(scope),mounted=useRef(true),lockedDirection=useRef<DiscoveryGesture>();
 const controls=useRef({enabled,disabled,onSave,onWatched});controls.current={enabled,disabled,onSave,onWatched};scopeNow.current=scope;
 const canPerform=(direction:DiscoveryGesture|undefined)=>{
  const {enabled,disabled,onSave,onWatched}=controls.current;
  return enabled&&!!direction&&(direction==='up'?!!onSave:direction==='down'?!!onWatched:!disabled);
 };
 const reset=()=>{drag.current=0;cancelAnimation(x);cancelAnimation(y);x.value=reduced?0:withSpring(0,cinematic.returnSpring);y.value=reduced?0:withSpring(0,cinematic.returnSpring);if(visual)visual.drag.value=reduced?0:withSpring(0,cinematic.returnSpring);};
 const vertical=!!stage;
 const gesture=useMemo(()=>{
  const capture=(dx:number,dy:number)=>{
   const direction=discoveryGestureDirection(dx,dy,vertical);
   if(!canPerform(direction))return false;
   lockedDirection.current=direction;
   return true;
  };
  return PanResponder.create({
  onMoveShouldSetPanResponderCapture:(_,g)=>capture(g.dx,g.dy),
  onMoveShouldSetPanResponder:(_,g)=>capture(g.dx,g.dy),
  onPanResponderTerminationRequest:()=>false,
  onPanResponderGrant:()=>{start.current=scopeNow.current+':'+current.current;drag.current=0;},
  onPanResponderMove:(_,g)=>{const verticalDrag=lockedDirection.current==='up'||lockedDirection.current==='down';drag.current=verticalDrag?0:g.dx;x.value=drag.current;y.value=verticalDrag?g.dy:0;if(visual)visual.drag.value=drag.current;},
  onPanResponderRelease:(_,g)=>{
   const direction=decisionForDrag(g.dx,g.dy,lockedDirection.current,start.current,scopeNow.current+':'+current.current,vertical);
   lockedDirection.current=undefined;
   if(!direction||!canPerform(direction)){reset();return;}
   if(direction==='up'||direction==='down'){
    reset();
    if(direction==='up')controls.current.onSave?.();else controls.current.onWatched?.();
    return;
   }
   const origin=scopeNow.current;
   const finish=()=>{if(mounted.current&&scopeNow.current===origin)reset();};
   try{void Promise.resolve(callback.current(direction)).then(finish,finish);}catch{finish();}
  },
  onPanResponderTerminate:reset,
  });
 },[vertical,reduced]);
 const clearOutgoing=(token:number)=>{if(mounted.current&&token===epoch.current)setOutgoing(undefined);};
 useImperativeHandle(ref,()=>({confirm(card,direction){
  const token=++epoch.current;cancelAnimation(exitX);cancelAnimation(exitOpacity);
  if(reduced){setOutgoing(undefined);return;}
  exitX.value=drag.current;exitOpacity.value=1;setOutgoing(card);
  exitX.value=withTiming(direction==='left'?-480:480,{duration:cinematic.exit});exitOpacity.value=withTiming(0,{duration:cinematic.exit},finished=>{if(finished)runOnJS(clearOutgoing)(token);});
 }}),[reduced]);
 useEffect(()=>{epoch.current++;cancelAnimation(x);cancelAnimation(y);cancelAnimation(exitX);cancelAnimation(exitOpacity);x.value=0;y.value=0;if(visual)visual.drag.value=0;setOutgoing(undefined);return()=>{epoch.current++;cancelAnimation(x);cancelAnimation(y);cancelAnimation(exitX);cancelAnimation(exitOpacity);if(visual)visual.drag.value=0;};},[scope,focused,reduced]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 useEffect(()=>{cancelAnimation(x);cancelAnimation(y);x.value=0;y.value=0;if(visual)visual.drag.value=0;},[cardId]);
 useEffect(()=>{
  entryScale.value=reduced||!focused?1:.96;
  if(!reduced&&focused)entryScale.value=withTiming(1,{duration:250});
  return()=>cancelAnimation(entryScale);
 },[cardId,focused,reduced,entryScale]);
 const activeStyle=useAnimatedStyle(()=>{const p=swipePresentation(x.value,y.value,reduced);return {transform:[{perspective:1200},{translateX:x.value},{translateY:reduced?0:Math.min(48,Math.max(-48,y.value*.32))},{rotateZ:p.rotation+'deg'},{rotateY:p.tiltY+'deg'},{rotateX:p.tiltX+'deg'},{scale:entryScale.value}]};});
 const nextStyle=useAnimatedStyle(()=>({transform:[{translateX:14},{rotateZ:'5deg'},{scale:swipePresentation(x.value,0,reduced).nextScale}],opacity:.64+Math.min(1,Math.abs(x.value)/160)*.22}));
 const leftLabel=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,-x.value/80))})),rightLabel=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,x.value/80))}));
 const upLabel=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,-y.value/90))})),downLabel=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,y.value/90))}));
 const outgoingStyle=useAnimatedStyle(()=>({opacity:exitOpacity.value,transform:[{translateX:exitX.value},{rotateZ:Math.max(-12,Math.min(12,exitX.value/40))+'deg'}]}));
 const outgoingUrl=stage?discoveryPosterSource(outgoing?.image_url,stage.width,stage.height):posterSource(outgoing?.image_url,416);
 return <View testID="swipe-deck" style={{position:'relative',width:'100%',maxWidth:stage?.width??posterWidthForHeight(availableHeight),alignSelf:'center'}}>
 {nextItem&&!stage&&<View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={s.layers}>
  <View style={[s.plate,s.backPlate]}><LinearGradient colors={['#39333D','#111317',v.colors.background]} style={StyleSheet.absoluteFillObject}/></View>
  <Animated.View testID="swipe-next-poster" style={[s.plate,nextStyle]}>
   {nextItem.image_url&&<Image source={{uri:posterSource(nextItem.image_url,416)}} resizeMode="contain" style={{width:'100%',height:'100%'}}/>}
   <LinearGradient colors={['rgba(8,9,11,.48)','rgba(8,9,11,.85)']} style={StyleSheet.absoluteFillObject}/>
  </Animated.View>
 </View>}
 <Animated.View testID="swipe-active" {...(enabled?gesture.panHandlers:{})} style={[stage&&enabled&&Platform.OS==='web'&&s.touch,activeStyle]}>
 <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[s.swipeLabels,stage&&{top:'37%'}]}>
  <AnimatedText style={[s.swipeLabel,{color:v.colors.discard},leftLabel]}>NON ADESSO</AnimatedText>
  <AnimatedText style={[s.swipeLabel,rightLabel]}>MI INTERESSA</AnimatedText>
  {vertical&&<><AnimatedText style={[s.swipeLabel,s.verticalLabel,upLabel]}>NEL VAULT</AnimatedText><AnimatedText style={[s.swipeLabel,s.verticalLabel,downLabel]}>GIÀ VISTO</AnimatedText></>}
 </View>
 <DeckMotionProvider value={{x,y,reduced}}>{children}</DeckMotionProvider></Animated.View>
 {outgoing&&<Animated.View testID="swipe-outgoing" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',top:stage?0:8,left:0,right:0,alignItems:'center'},outgoingStyle]}><View style={{width:'100%',maxWidth:stage?.width??posterWidthForHeight(availableHeight),height:stage?.height,aspectRatio:stage?undefined:2/3,borderRadius:18,overflow:'hidden',backgroundColor:v.colors.surface}}>{outgoingUrl&&<Image source={{uri:outgoingUrl}} style={{width:'100%',height:'100%'}} resizeMode={stage?'cover':'contain'}/>}<View style={{position:'absolute',left:0,right:0,bottom:0,padding:18,backgroundColor:'rgba(5,8,12,.95)'}}><Text style={{fontFamily:v.font,color:v.colors.text,fontSize:24,lineHeight:29,fontWeight:'600'}}>{outgoing.title}</Text></View></View></Animated.View>}</View>;
});
const s=StyleSheet.create({
 layers:{position:'absolute',top:34,left:4,right:4,bottom:22},
 plate:{...StyleSheet.absoluteFillObject,borderRadius:21,overflow:'hidden',borderWidth:1,borderColor:'#394147',backgroundColor:v.colors.raised},
 backPlate:{transform:[{translateX:-14},{rotateZ:'-5deg'}],borderColor:'#3F393F'},
 touch:{touchAction:'none'} as ViewStyle,
 swipeLabels:{position:'absolute',top:22,left:16,right:16,zIndex:2,flexDirection:'row',justifyContent:'space-between'},
 swipeLabel:{color:v.colors.accent,backgroundColor:v.colors.surface,padding:10,borderRadius:12,fontWeight:'700'},
 verticalLabel:{position:'absolute',alignSelf:'center',left:'30%'},
});
