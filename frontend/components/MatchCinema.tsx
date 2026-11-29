import {matchPosterSource} from '@/services/poster-source';
import {Text} from '@/components/Typography';
import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {View,Pressable,Image,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,cancelAnimation,Easing,runOnJS} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {useIsFocused} from '@react-navigation/native';
import {Film} from 'lucide-react-native';
import {useReducedMotion,useMotionPreferenceReady} from './Motion';
import {matchFrame,matchSurface,cinematic} from '@/services/cinematic-motion';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import type {MotionRect} from '@/services/cinematic-motion';
export function MatchDeparture({item,from,origin,cinema}:{item:Content;from:MotionRect;origin:{x:number;y:number};cinema:MatchCinema}){
 const style=useAnimatedStyle(()=>{const p=cinema.reduced?1:Math.min(1,cinema.elapsed.value/220);return {opacity:1-p,transform:[{translateX:-40*p},{translateY:-12*p},{scale:1-.04*p}]};});
 return cinema.playing?<Animated.View testID="match-departure" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',left:from.x-origin.x,top:from.y-origin.y,width:from.width,height:from.height,borderRadius:18,overflow:'hidden',zIndex:2,backgroundColor:v.colors.background},style]}>{item.image_url&&<Image source={{uri:matchPosterSource(item.image_url)}} resizeMode="contain" style={{width:'100%',height:'100%'}}/>}<View style={{position:'absolute',bottom:0,left:0,right:0,padding:16,backgroundColor:'rgba(5,8,12,.95)'}}><Text style={{color:v.colors.text,fontSize:24,fontFamily:v.font}}>{item.title}</Text></View></Animated.View>:null;
}
export function useMatchCinema(enabled:boolean,prepared=true){
 const reduced=useReducedMotion(),ready=useMotionPreferenceReady(),focused=useIsFocused(),elapsed=useSharedValue(cinematic.reveal),exit=useSharedValue(0),started=useRef(false),settled=useRef(false),[playing,setPlaying]=useState(false),[stage,setStage]=useState(5),[completed,setCompleted]=useState(false);
 const finish=()=>{if(settled.current)return;settled.current=true;setPlaying(false);setCompleted(true);};
 const stop=()=>{settled.current=true;cancelAnimation(elapsed);cancelAnimation(exit);exit.value=1;elapsed.value=cinematic.reveal;setPlaying(false);setStage(5);};
 const [skipped,setSkipped]=useState(false);
 const settle=()=>{started.current=true;setSkipped(true);stop();setCompleted(true);};
 const preparationReady=prepared||started.current;
 useEffect(()=>{if(!enabled||!focused||reduced){if(ready)started.current=true;stop();if(enabled&&focused&&ready&&reduced)setCompleted(true);return;}if(!preparationReady)return;if(!ready||started.current)return;started.current=true;settled.current=false;elapsed.value=0;exit.value=0;setStage(0);setPlaying(true);elapsed.value=withTiming(cinematic.reveal,{duration:cinematic.revealDuration,easing:Easing.linear});
  const timers=[1350,1600,1600,1600,1740,cinematic.reveal].map((ms,index)=>setTimeout(()=>{if(settled.current)return;setStage(index+1);if(index===5)exit.value=withTiming(1,{duration:cinematic.revealExit},done=>{if(done)runOnJS(finish)();});},ms*cinematic.revealDuration/cinematic.reveal+(index===5?cinematic.revealHold:0)));
  return()=>{settled.current=true;timers.forEach(clearTimeout);cancelAnimation(elapsed);cancelAnimation(exit);};
 },[enabled,preparationReady,ready,reduced,focused]);
 return {elapsed,exit,reduced,skipped,playing,preparing:enabled&&focused&&ready&&!reduced&&!started.current,stage,settle,completed};
}
export type MatchCinema=ReturnType<typeof useMatchCinema>;
export function CinemaGroup({cinema,kind,visible,children,style}:{cinema:MatchCinema;kind:'heading'|'metadata'|'reason'|'actions'|'alternatives';visible:boolean;children:ReactNode;style?:any}){
 const animated=useAnimatedStyle(()=>{const p=matchFrame(cinema.elapsed.value,cinema.reduced)[kind];return {opacity:p,transform:[{translateY:cinema.reduced?0:(1-p)*10}]};});
 // No invisible controls in keyboard or screen-reader traversal.
 return <Animated.View style={[style,animated]} pointerEvents={visible?'auto':'none'} accessibilityElementsHidden={!visible} importantForAccessibility={visible?'auto':'no-hide-descendants'} aria-hidden={!visible}>{visible?children:null}</Animated.View>;
}
export function CinematicPoster({item,cinema,onTarget}:{item:Content;cinema:MatchCinema;onTarget?:(rect:MotionRect)=>void}){
 const {width}=useWindowDimensions(),[available,setAvailable]=useState(Math.min(400,width-64)),[failed,setFailed]=useState(false);
 const {hero,surface}=matchSurface(cinematic.reveal,available);
 const container=useRef<View>(null);
 useLayoutEffect(()=>{let active=true;container.current?.measureInWindow((x,y,width,height)=>{if(active&&width>0&&height>0)onTarget?.({x:x+(width-hero)/2,y:y+(height-hero*1.5)/2,width:hero,height:hero*1.5});});return()=>{active=false;};},[available,hero,onTarget]);
 useEffect(()=>setFailed(false),[item.id]);
 const morph=useAnimatedStyle(()=>{const f=matchFrame(cinema.elapsed.value,cinema.reduced),g=matchSurface(cinema.elapsed.value,available,cinema.reduced);return {width:g.width,height:g.height,borderRadius:g.radius,opacity:f.surface,transform:[{perspective:1000},{translateY:g.y},{rotateY:g.rotation+'deg'}]};});
 const poster=useAnimatedStyle(()=>({opacity:matchFrame(cinema.elapsed.value,cinema.reduced).poster}));
 const glow=useAnimatedStyle(()=>({opacity:matchFrame(cinema.elapsed.value,cinema.reduced).surface*.12}));
 const reflection=useAnimatedStyle(()=>{const p=Math.max(0,Math.min(1,(cinema.elapsed.value-950)/300));return {opacity:cinema.reduced?0:Math.sin(p*Math.PI)*.12,transform:[{translateX:(p*2-1)*hero}]};});
 return <View ref={container} collapsable={false} testID="match-cinematic-hero" onLayout={e=>{const next=Math.round(e.nativeEvent.layout.width);if(next>0&&next!==available)setAvailable(next);}} style={{height:Math.max(250,hero*1.5+24),width:'100%',alignItems:'center',justifyContent:'center'}}>
  {item.image_url&&!failed&&<Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',width:surface,height:Math.max(230,hero*1.5),borderRadius:60,overflow:'hidden'},glow]}><Image source={{uri:matchPosterSource(item.image_url)}} blurRadius={24} style={{width:'100%',height:'100%'}}/><LinearGradient colors={[v.colors.background,'transparent',v.colors.background]} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/><LinearGradient colors={[v.colors.background,'transparent',v.colors.background]} start={{x:0,y:0}} end={{x:1,y:0}} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/></Animated.View>}
  <Animated.View testID="match-morph-surface" style={[{overflow:'hidden',backgroundColor:v.colors.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:v.colors.subtleBorder},morph]}>
   <LinearGradient colors={[v.colors.raised,'#18292D',v.colors.surface]} start={{x:0,y:0}} end={{x:1,y:1}} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <Animated.View style={[{width:hero,height:hero*1.5,position:'absolute',alignItems:'center',justifyContent:'center'},poster]}>{item.image_url&&!failed?<Image accessibilityLabel={'Poster di '+item.title} source={{uri:matchPosterSource(item.image_url)}} resizeMode="contain" onError={()=>setFailed(true)} style={{width:hero,height:hero*1.5}}/>:<View style={{alignItems:'center',padding:16,gap:8}}><Film size={36} color={v.colors.muted}/><Text style={{fontFamily:v.font,color:v.colors.muted,textAlign:'center'}}>Poster non disponibile</Text></View>}</Animated.View>
   <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',width:hero*.55,height:hero*2},reflection]}><LinearGradient colors={['transparent','rgba(255,255,255,.8)','transparent']} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1}}/></Animated.View>
  </Animated.View>
 </View>;
}
export function SkipMatchReveal({cinema}:{cinema:MatchCinema}){return cinema.playing?<Pressable accessibilityRole="button" accessibilityLabel="Mostra subito tutte le proposte" onPress={cinema.settle} style={{position:'absolute',right:0,top:0,zIndex:3,minHeight:44,justifyContent:'center',paddingHorizontal:16,backgroundColor:v.colors.surface,borderRadius:22}}><Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:13}}>Mostra subito</Text></Pressable>:null;}
