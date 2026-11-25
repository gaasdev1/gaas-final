import {useEffect,useRef,useState,type ReactNode} from 'react';
import {Text,View,Pressable,Image,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,cancelAnimation,Easing} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {useIsFocused} from '@react-navigation/native';
import {Film} from 'lucide-react-native';
import {useReducedMotion,useMotionPreferenceReady} from './Motion';
import {matchFrame,cinematic} from '@/services/cinematic-motion';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
export function useMatchCinema(enabled:boolean){
 const reduced=useReducedMotion(),ready=useMotionPreferenceReady(),focused=useIsFocused(),elapsed=useSharedValue(cinematic.reveal),started=useRef(false),settled=useRef(false),[playing,setPlaying]=useState(false),[stage,setStage]=useState(5);
 const settle=()=>{settled.current=true;cancelAnimation(elapsed);elapsed.value=cinematic.reveal;setPlaying(false);setStage(5);};
 useEffect(()=>{if(!enabled||!focused||reduced){if(ready)started.current=true;settle();return;}if(!ready||started.current)return;started.current=true;settled.current=false;elapsed.value=0;setStage(0);setPlaying(true);elapsed.value=withTiming(cinematic.reveal,{duration:cinematic.reveal,easing:Easing.linear});
  const timers=[700,790,860,930,1040,cinematic.reveal].map((ms,index)=>setTimeout(()=>{if(settled.current)return;setStage(index+1);if(index===5)setPlaying(false);},ms));
  return()=>{timers.forEach(clearTimeout);cancelAnimation(elapsed);};
 },[enabled,ready,reduced,focused]);
 return {elapsed,reduced,playing,stage,settle};
}
export type MatchCinema=ReturnType<typeof useMatchCinema>;
export function CinemaGroup({cinema,kind,visible,children,style}:{cinema:MatchCinema;kind:'heading'|'metadata'|'reason'|'actions'|'alternatives';visible:boolean;children:ReactNode;style?:any}){
 const animated=useAnimatedStyle(()=>{const p=matchFrame(cinema.elapsed.value,cinema.reduced)[kind];return {opacity:p,transform:[{translateY:cinema.reduced?0:(1-p)*10}]};});
 // No invisible controls in keyboard or screen-reader traversal.
 return <Animated.View style={[style,animated]} pointerEvents={visible?'auto':'none'} accessibilityElementsHidden={!visible} importantForAccessibility={visible?'auto':'no-hide-descendants'} aria-hidden={!visible}>{visible?children:null}</Animated.View>;
}
export function CinematicPoster({item,cinema}:{item:Content;cinema:MatchCinema}){
 const {width}=useWindowDimensions(),hero=Math.min(230,width*.54),surface=Math.min(400,width-64),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[item.id]);
 const morph=useAnimatedStyle(()=>{const f=matchFrame(cinema.elapsed.value,cinema.reduced),p=1-Math.pow(1-f.morph,3);return {width:surface+(hero-surface)*p,height:205+(hero*1.5-205)*p,borderRadius:40+(18-40)*p,opacity:f.surface,transform:[{perspective:1000},{rotateY:(cinema.reduced?0:14*(1-p))+'deg'},{rotateZ:(cinema.reduced?0:-2*(1-p))+'deg'}]};});
 const poster=useAnimatedStyle(()=>({opacity:matchFrame(cinema.elapsed.value,cinema.reduced).poster}));
 const glow=useAnimatedStyle(()=>({opacity:matchFrame(cinema.elapsed.value,cinema.reduced).surface*.18}));
 return <View testID="match-cinematic-hero" style={{height:Math.max(230,hero*1.5),width:surface,alignItems:'center',justifyContent:'center'}}>
  <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',width:surface,height:Math.max(230,hero*1.5),borderRadius:60,backgroundColor:'#60713F'},glow]}/>
  <Animated.View testID="match-morph-surface" style={[{overflow:'hidden',backgroundColor:v.colors.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#3B4432'},morph]}>
   <LinearGradient colors={['#394936','#253846','#11171D']} start={{x:0,y:0}} end={{x:1,y:1}} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <Animated.View style={[{width:hero,height:hero*1.5,position:'absolute',alignItems:'center',justifyContent:'center'},poster]}>{item.image_url&&!failed?<Image accessibilityLabel={'Poster di '+item.title} source={{uri:item.image_url}} resizeMode="contain" onError={()=>setFailed(true)} style={{width:hero,height:hero*1.5}}/>:<View style={{alignItems:'center',padding:16,gap:8}}><Film size={36} color={v.colors.muted}/><Text style={{fontFamily:v.font,color:v.colors.muted,textAlign:'center'}}>Poster non disponibile</Text></View>}</Animated.View>
  </Animated.View>
 </View>;
}
export function SkipMatchReveal({cinema}:{cinema:MatchCinema}){return cinema.playing?<Pressable accessibilityRole="button" accessibilityLabel="Mostra subito tutte le proposte" onPress={cinema.settle} style={{position:'absolute',right:0,top:0,zIndex:3,minHeight:44,justifyContent:'center',paddingHorizontal:16,backgroundColor:v.colors.surface,borderRadius:22}}><Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:13}}>Mostra subito</Text></Pressable>:null;}
