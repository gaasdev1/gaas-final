import {useEffect,useRef,useState} from 'react';
import {ImageBackground,View,Text,Pressable,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,cancelAnimation} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {Bookmark,Info,Lightbulb,Check} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
import {MotionPressable,useReducedMotion,useMotionPreferenceReady} from './Motion';
import {uiStyles as s} from './MobileUI';
export function ForYouPage({item,index,total,height,busy,saved,onOpen,onReason,onSave,active=true,presented}:{item:Content;index:number;total:number;height:number;busy:boolean;saved:boolean;onOpen:()=>void;onReason:()=>void;onSave:()=>void;active?:boolean;presented?:Set<string>}){
 const {fontScale}=useWindowDimensions(),expanded=fontScale>1.3,reduced=useReducedMotion(),ready=useMotionPreferenceReady(),localSeen=useRef(new Set<string>()),seen=presented??localSeen.current;
 const progress=useSharedValue(1),press=useSharedValue(0),labelScale=useSharedValue(1),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[item.id]);
 useEffect(()=>{cancelAnimation(progress);cancelAnimation(press);cancelAnimation(labelScale);labelScale.value=1;press.value=0;if(!ready)return;
  if(!active){progress.value=1;return;}if(seen.has(item.id)){progress.value=1;return;}
  seen.add(item.id);progress.value=reduced?1:0;labelScale.value=reduced?1:.94;if(!reduced){progress.value=withTiming(1,{duration:460});labelScale.value=withSpring(1,{stiffness:220,damping:18});}
  return()=>{cancelAnimation(progress);cancelAnimation(press);cancelAnimation(labelScale);};
 },[item.id,active,reduced,ready,seen]);
 const artwork=useAnimatedStyle(()=>({transform:[{scale:.88+.12*progress.value},{translateY:(1-progress.value)*32},{translateX:press.value*4}]}));
 const spatial=useAnimatedStyle(()=>({transform:[{perspective:1000},{rotateY:reduced?'0deg':`${press.value*3.5}deg`},{rotateX:reduced?'0deg':`${press.value*-1.5}deg`},{scale:reduced?1:1-press.value*.012}]}));
 const label=useAnimatedStyle(()=>{const p=Math.max(0,Math.min(1,(progress.value-.12)/.75));return {opacity:p,transform:[{translateY:18*(1-p)},{scale:labelScale.value}]};});
 const metadata=useAnimatedStyle(()=>{const p=Math.max(0,Math.min(1,(progress.value-.28)/.72));return {opacity:p,transform:[{translateY:26*(1-p)},{translateX:-press.value*2}]};});
 const edge=useAnimatedStyle(()=>({opacity:press.value*.12}));
 const settle=()=>{cancelAnimation(progress);cancelAnimation(labelScale);labelScale.value=1;progress.value=1;};
 return <View testID={'for-you-page-'+item.id} accessibilityElementsHidden={!active} importantForAccessibility={active?'auto':'no-hide-descendants'} aria-hidden={!active} style={{height:expanded?undefined:height,minHeight:height,padding:12,paddingTop:0}}><Animated.View testID="for-you-spatial" style={[{flex:1,minHeight:expanded?height:0,borderRadius:v.radius.poster,overflow:'hidden',backgroundColor:v.colors.surface},spatial]}>
 <Animated.View testID="for-you-artwork" pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,bottom:0},artwork]}>{!failed&&(item.banner_url||item.image_url)?<ImageBackground accessibilityLabel={'Poster di '+item.title} source={{uri:item.banner_url||item.image_url!}} resizeMode="cover" onError={()=>setFailed(true)} style={{flex:1}}/>:<LinearGradient colors={[v.colors.raised,v.colors.surface,v.colors.background]} style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={s.muted}>Locandina non disponibile</Text></LinearGradient>}</Animated.View>
 <Pressable accessible={false} focusable={false} tabIndex={-1} disabled={!active} onPressIn={()=>{settle();press.value=reduced?0:withTiming(1,{duration:80});}} onPressOut={()=>{press.value=reduced?0:withSpring(0,{stiffness:300,damping:26});}} onPress={()=>{settle();onOpen();}} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
 <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,bottom:0,borderWidth:2,borderRadius:v.radius.poster,borderColor:v.colors.accent},edge]}/>
 <LinearGradient pointerEvents="box-none" colors={['rgba(5,8,12,.25)','transparent','rgba(5,8,12,.8)','#080B0F']} locations={[0,.22,.58,1]} style={{flex:1,justifyContent:'space-between',padding:height<500?16:20,gap:height<500?12:32}}>
 <Animated.View style={[{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},label]}><Text style={{fontFamily:v.font,color:v.colors.text,fontSize:12,letterSpacing:2,flexShrink:1}}>{item.selection_label??'LA TUA SELEZIONE'}</Text><Text style={[s.label,{color:v.colors.text}]}>{index+1} / {total}</Text></Animated.View>
 <View style={{gap:16,paddingTop:expanded?160:0}}><Animated.View style={metadata}><Text numberOfLines={expanded?undefined:3} style={[s.title,{...v.type.hero,fontWeight:'700'}]}>{item.title}</Text><Text style={[s.muted,{color:'#D4DBE3',marginTop:10}]}>{[item.release_year,item.content_type==='tv'?'Serie TV':'Film',(item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes)?`${item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes} min${item.content_type==='tv'?'/ep.':''}`:null].filter(Boolean).join(' · ')}</Text><Text numberOfLines={expanded?undefined:2} style={[s.body,{marginTop:12}]}>{item.affinity?.reasons[0]||'Trama e dettagli nel catalogo.'}</Text></Animated.View>
 <View style={{flexDirection:'row',alignItems:'center',gap:12}}>{[{label:saved?'Salvato: '+item.title:'Salva '+item.title,Icon:saved?Check:Bookmark,action:onSave,disabled:busy||saved,primary:true},{label:'Dettagli di '+item.title,Icon:Info,action:onOpen},{label:'Perché per me: '+item.title,Icon:Lightbulb,action:onReason}].map(({label,Icon,action,disabled,primary})=><MotionPressable key={primary?'save':label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:!!disabled||!active}} disabled={disabled||!active} onPress={()=>{settle();action();}} style={{width:52,height:52,justifyContent:'center',borderRadius:v.radius.poster,backgroundColor:primary?v.colors.accent:'rgba(255,255,255,.12)',opacity:busy&&primary?.5:1}}><Icon size={22} color={primary?v.colors.onAccent:v.colors.text}/></MotionPressable>)}</View>
 </View></LinearGradient></Animated.View></View>;
}
