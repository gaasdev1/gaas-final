import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {posterSource} from '@/services/poster-source';
import {coverSourceWidth} from '@/services/discovery-layout';
import {Text} from '@/components/Typography';
import {forYouCaption} from '@/services/for-you-reasons';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {ImageBackground,View,Pressable,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,cancelAnimation} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {Bookmark,Info,Lightbulb,Check} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
import {MotionPressable,useReducedMotion,useMotionPreferenceReady} from './Motion';
import {uiStyles as s} from './MobileUI';
export function ForYouPage({item,index,total,height,busy,saved,onOpen,onReason,onSave,active=true,presented,available=true,saveState='idle'}:{item:Content;saveState?:VaultVisualState;available?:boolean;index:number;total:number;height:number;busy:boolean;saved:boolean;onOpen:(origin?:RefObject<View>)=>void;onReason:()=>void;onSave:(origin?:RefObject<View>)=>void;active?:boolean;presented?:Set<string>}){
 const posterRoot=useRef<View>(null);const {fontScale,width}=useWindowDimensions(),expanded=fontScale>1.3,reduced=useReducedMotion(),ready=useMotionPreferenceReady(),localSeen=useRef(new Set<string>()),seen=presented??localSeen.current;
 const artworkWidth=Math.min(560,width)-24;const portrait=!!item.image_url;const imageUri=posterSource(item.image_url||item.banner_url,coverSourceWidth(artworkWidth,height,portrait?2/3:16/9),undefined,portrait?'poster':'backdrop');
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
 const metadata=useAnimatedStyle(()=>{const p=Math.max(0,Math.min(1,(progress.value-.28)/.72));return {opacity:p,transform:[{translateY:8*(1-p)},{translateX:-press.value*2}]};});
 const edge=useAnimatedStyle(()=>({opacity:press.value*.12}));
 const settle=()=>{cancelAnimation(progress);cancelAnimation(labelScale);labelScale.value=1;progress.value=1;};
 const compact=height<440;
 return <View testID={'for-you-page-'+item.id} accessibilityElementsHidden={!active} importantForAccessibility={active?'auto':'no-hide-descendants'} aria-hidden={!active} style={{minHeight:height,padding:12,paddingTop:0}}><Animated.View ref={posterRoot} collapsable={false} testID="for-you-spatial" style={[{flexGrow:1,borderRadius:v.radius.poster,overflow:'hidden',backgroundColor:v.colors.surface},spatial]}>
 <Animated.View testID="for-you-artwork" pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,bottom:0},artwork]}>{!failed&&(item.banner_url||item.image_url)?<ImageBackground accessibilityLabel={'Poster di '+item.title} source={{uri:imageUri!}} resizeMode="cover" onError={()=>setFailed(true)} style={{flex:1}}/>:<LinearGradient colors={[v.colors.raised,v.colors.surface,v.colors.background]} style={{flex:1,alignItems:'center',justifyContent:'center'}}><Text style={s.muted}>Locandina non disponibile</Text></LinearGradient>}</Animated.View>
 <Pressable accessible={false} focusable={false} tabIndex={-1} disabled={!active} onPressIn={()=>{settle();press.value=reduced?0:withTiming(1,{duration:80});}} onPressOut={()=>{press.value=reduced?0:withSpring(0,{stiffness:300,damping:26});}} onPress={()=>{settle();onOpen(posterRoot);}} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
 <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,bottom:0,borderWidth:2,borderRadius:v.radius.poster,borderColor:v.colors.accent},edge]}/>
 <LinearGradient pointerEvents="box-none" colors={['rgba(5,8,12,.25)','transparent','rgba(5,8,12,.8)','#080B0F']} locations={[0,.22,.58,1]} style={{flexGrow:1,justifyContent:'space-between',padding:height<500?16:20,gap:height<500?12:32}}>
 <Animated.View style={[{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},label]}><View accessible accessibilityRole="text" accessibilityLabel={`Proposta ${index+1} di ${total}`} style={{flexDirection:'row',gap:6,marginLeft:'auto',alignItems:'center',paddingHorizontal:8,paddingVertical:8,borderRadius:12,backgroundColor:'rgba(8,9,11,.82)'}}>{Array.from({length:total},(_,position)=><View key={position} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{width:position===index?18:5,height:5,borderRadius:3,backgroundColor:position===index?v.colors.text:v.colors.muted,opacity:position===index?1:.85}}/>)}</View></Animated.View>
 <View style={{gap:compact?12:16,paddingTop:expanded?160:compact?32:48}}><Animated.View style={metadata}><Text style={[s.title,v.type.hero,compact&&{fontSize:24,lineHeight:30},{fontWeight:'700'}]}>{item.title}</Text><Text style={[s.muted,{color:'#D4DBE3',marginTop:compact?6:10}]}>{[item.release_year,item.content_type==='tv'?'Serie TV':'Film',(item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes)?`${item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes} min${item.content_type==='tv'?'/ep.':''}`:null].filter(Boolean).join(' · ')}</Text><Text numberOfLines={expanded?undefined:2} style={[s.body,{marginTop:compact?8:12}]}>{available?forYouCaption(item):'Le tue preferenze sono cambiate'}</Text></Animated.View>
 {!available&&<Text accessibilityLiveRegion="polite" style={{fontFamily:v.font,color:v.colors.muted,fontSize:13}}>Non più nella selezione aggiornata</Text>}<View style={{flexDirection:'row',alignItems:'center',gap:12}}>{[{label:saved?'Salvato: '+item.title:'Salva '+item.title,Icon:saved?Check:Bookmark,action:()=>onSave(posterRoot),disabled:busy||saved||!available,primary:true},{label:'Dettagli di '+item.title,Icon:Info,action:()=>onOpen(posterRoot)},{label:'Perché per me: '+item.title,Icon:Lightbulb,action:onReason,disabled:!available}].map(({label,Icon,action,disabled,primary})=><MotionPressable key={primary?'save':label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:!!disabled||!active,busy:!!primary&&busy}} disabled={disabled||!active} onPress={()=>{settle();action();}} style={{width:52,height:52,justifyContent:'center',borderRadius:v.radius.poster,backgroundColor:primary?v.colors.accent:'rgba(255,255,255,.12)',opacity:busy&&primary?.5:1}}>{primary?<VaultSeal state={saved?'saved':saveState} color={v.colors.onAccent} confirmedColor={v.colors.onAccent}/>:<Icon size={22} color={v.colors.text}/>}
</MotionPressable>)}</View>
 </View></LinearGradient></Animated.View></View>;
}
