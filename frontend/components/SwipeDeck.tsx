import {posterSource} from '@/services/poster-source';
import {AnimatedText} from '@/components/AnimatedTypography';
import {Text} from '@/components/Typography';
import {forwardRef,useEffect,useImperativeHandle,useMemo,useRef,useState,type ReactNode} from 'react';
import {Image,PanResponder,View} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withSpring,withTiming,cancelAnimation,runOnJS} from 'react-native-reanimated';
import {useIsFocused} from '@react-navigation/native';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import {useReducedMotion} from './Motion';
import {posterWidthForHeight} from './DiscoverCard';
import {capturesDiscoveryGesture,decisionForDrag} from '@/services/discovery-gesture';
import {cinematic,swipePresentation} from '@/services/cinematic-motion';
import {DeckMotionProvider} from './DeckMotion';
import {useCinematicMotion} from './CinematicMotion';
export type SwipeDeckHandle={confirm:(card:Content,direction:'left'|'right'|'superlike')=>void};
export const SwipeDeck=forwardRef<SwipeDeckHandle,{children:ReactNode;scope:string;cardId:string;nextItem?:Content;disabled:boolean;enabled:boolean;availableHeight?:number;onSwipe:(direction:'left'|'right')=>void|Promise<void>}>(function SwipeDeck({children,scope,cardId,nextItem,disabled,enabled,availableHeight,onSwipe},ref){
 const reduced=useReducedMotion(),focused=useIsFocused(),visual=useCinematicMotion(),x=useSharedValue(0),y=useSharedValue(0),exitX=useSharedValue(0),exitOpacity=useSharedValue(1);
 const [outgoing,setOutgoing]=useState<Content>(),drag=useRef(0),epoch=useRef(0),start=useRef(''),current=useRef(cardId),callback=useRef(onSwipe);current.current=cardId;callback.current=onSwipe;
 const scopeNow=useRef(scope),mounted=useRef(true),disabledNow=useRef(disabled);scopeNow.current=scope;disabledNow.current=disabled;
 const reset=()=>{drag.current=0;cancelAnimation(x);cancelAnimation(y);x.value=reduced?0:withSpring(0,cinematic.returnSpring);y.value=reduced?0:withSpring(0,cinematic.returnSpring);if(visual)visual.drag.value=reduced?0:withSpring(0,cinematic.returnSpring);};
 const gesture=useMemo(()=>PanResponder.create({
  onMoveShouldSetPanResponderCapture:(_,g)=>capturesDiscoveryGesture(g.dx,g.dy,disabled),
  onMoveShouldSetPanResponder:(_,g)=>capturesDiscoveryGesture(g.dx,g.dy,disabled),
  onPanResponderTerminationRequest:()=>false,
  onPanResponderGrant:()=>{start.current=scopeNow.current+':'+current.current;drag.current=0;},
  onPanResponderMove:(_,g)=>{drag.current=g.dx;x.value=g.dx;y.value=g.dy;if(visual)visual.drag.value=g.dx;},
  onPanResponderRelease:(_,g)=>{const direction=decisionForDrag(g.dx,start.current,scopeNow.current+':'+current.current,disabledNow.current);if(direction){const origin=scopeNow.current;const finish=()=>{if(mounted.current&&scopeNow.current===origin)reset();};try{void Promise.resolve(callback.current(direction)).then(finish,finish);}catch{finish();}}else reset();},
  onPanResponderTerminate:reset,
 }),[disabled,reduced]);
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
 const activeStyle=useAnimatedStyle(()=>{const p=swipePresentation(x.value,y.value,reduced);return {transform:[{perspective:1000},{translateX:x.value},{rotateZ:p.rotation+'deg'},{rotateY:p.tiltY+'deg'},{rotateX:p.tiltX+'deg'}]};});
 const nextStyle=useAnimatedStyle(()=>({transform:[{scale:swipePresentation(x.value,0,reduced).nextScale}],opacity:.45+Math.min(1,Math.abs(x.value)/160)*.55}));
 const leftGlow=useAnimatedStyle(()=>({opacity:swipePresentation(Math.min(0,x.value),0,reduced).glow}));
 const rightGlow=useAnimatedStyle(()=>({opacity:swipePresentation(Math.max(0,x.value),0,reduced).glow}));
 const leftLabel=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,-x.value/80))})),rightLabel=useAnimatedStyle(()=>({opacity:Math.min(1,Math.max(0,x.value/80))}));
 const outgoingStyle=useAnimatedStyle(()=>({opacity:exitOpacity.value,transform:[{translateX:exitX.value},{rotateZ:Math.max(-12,Math.min(12,exitX.value/40))+'deg'}]}));
 return <View testID="swipe-deck" style={{position:'relative',width:'100%',maxWidth:posterWidthForHeight(availableHeight),alignSelf:'center'}}>
 <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{position:'absolute',top:-12,left:-12,right:-12,bottom:-12}}><Animated.View style={[{position:'absolute',inset:0,borderRadius:32,backgroundColor:'#954650'},leftGlow]}/><Animated.View style={[{position:'absolute',inset:0,borderRadius:32,backgroundColor:v.colors.accent},rightGlow]}/></View>
 {nextItem&&<Animated.View testID="swipe-next-poster" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',top:8,left:0,right:0,borderRadius:18,overflow:'hidden',aspectRatio:2/3,backgroundColor:v.colors.raised},nextStyle]}>{nextItem.image_url&&<Image source={{uri:posterSource(nextItem.image_url,416)}} resizeMode="contain" style={{width:'100%',height:'100%'}}/>}</Animated.View>}
 <Animated.View testID="swipe-active" {...(enabled?gesture.panHandlers:{})} style={activeStyle}>
 <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{position:'absolute',top:22,left:16,right:16,zIndex:2,flexDirection:'row',justifyContent:'space-between'}}><AnimatedText style={[{color:v.colors.discard,backgroundColor:v.colors.surface,padding:10,borderRadius:12,fontWeight:'700'},leftLabel]}>NON ADESSO</AnimatedText><AnimatedText style={[{color:v.colors.accent,backgroundColor:v.colors.surface,padding:10,borderRadius:12,fontWeight:'700'},rightLabel]}>MI INTERESSA</AnimatedText></View><DeckMotionProvider value={{x,y,reduced}}>{children}</DeckMotionProvider></Animated.View>
 {outgoing&&<Animated.View testID="swipe-outgoing" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',top:8,left:0,right:0,alignItems:'center'},outgoingStyle]}><View style={{width:'100%',maxWidth:posterWidthForHeight(availableHeight),aspectRatio:2/3,borderRadius:18,overflow:'hidden',backgroundColor:v.colors.surface}}>{outgoing.image_url&&<Image source={{uri:posterSource(outgoing.image_url,416)}} style={{width:'100%',height:'100%'}} resizeMode="contain"/>}<View style={{position:'absolute',left:0,right:0,bottom:0,padding:18,backgroundColor:'rgba(5,8,12,.95)'}}><Text style={{fontFamily:v.font,color:v.colors.text,fontSize:24,lineHeight:29,fontWeight:'600'}}>{outgoing.title}</Text></View></View></Animated.View>}</View>;
});
