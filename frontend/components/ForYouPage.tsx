import {Image,ImageBackground,Pressable,StyleSheet,View,useWindowDimensions} from 'react-native';
import Animated,{cancelAnimation,interpolateColor,useAnimatedStyle,useSharedValue,withTiming,type SharedValue} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {ChevronRight,Info,Lightbulb,Sparkles} from 'lucide-react-native';
import {useEffect,useRef,useState,type RefObject} from 'react';
import type {Content} from '@/types/content';
import {visual as v,genreLabel} from '@/config/visual';
import {uniqueGenres} from '@/services/genres';
import {posterSource} from '@/services/poster-source';
import {Text} from '@/components/Typography';
import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {MotionPressable,useReducedMotion} from './Motion';
import {posterLight,posterRadius} from './PosterLight';

type Props={
 item:Content;index:number;height:number;pageWidth?:number;offset?:SharedValue<number>;previous?:Content;next?:Content;
 active?:boolean;available?:boolean;busy:boolean;saved:boolean;saveState?:VaultVisualState;
 update?:{onPress:()=>void};
 onOpen:(origin?:RefObject<View>)=>void;onReason:()=>void;onSave:(origin?:RefObject<View>)=>void;
};

function artworkSource(item:Content,width:number,height:number){
 return item.image_url
  ?posterSource(item.image_url,width)
  :posterSource(item.banner_url,Math.max(width,height*16/9),undefined,'backdrop');
}

function Neighbor({item,side,width,height,offset,index,pageWidth,reduced}:{item:Content;side:-1|1;width:number;height:number;offset?:SharedValue<number>;index:number;pageWidth:number;reduced:boolean}){
 const source=artworkSource(item,width,height);
 const position=useAnimatedStyle(()=>{
  const delta=reduced||!offset?0:Math.min(1,Math.max(-1,offset.value/pageWidth-index));
  return {transform:[{perspective:1200},{translateX:side*(24+width*.045)+delta*10},{rotateY:`${side*8}deg`},{rotateZ:`${side*5}deg`},{scale:.9}]};
 });
 return <Animated.View testID={side<0?'for-you-previous-poster':'for-you-next-poster'} pointerEvents="none"
  accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
  style={[s.neighbor,{width,height},position]}>
  {source&&<Image source={{uri:source}} resizeMode="cover" style={StyleSheet.absoluteFillObject}/>}
  <LinearGradient colors={['rgba(8,9,11,.22)','rgba(8,9,11,.46)','rgba(8,9,11,.88)']} style={StyleSheet.absoluteFillObject}/>
 </Animated.View>;
}

export function ForYouPage({item,index,height,pageWidth,offset,previous,next,busy,saved,onOpen,onReason,onSave,active=true,available=true,saveState='idle',update}:Props){
 const posterRoot=useRef<View>(null);
 const {fontScale,width}=useWindowDimensions(),reduced=useReducedMotion();
 const cellWidth=pageWidth??width;
 const statusHeight=update?(fontScale>1.3?92:56):0;
 const stageHeight=height-statusHeight;
 const flowing=fontScale>1.3||stageHeight<270;
 const posterWidth=flowing
  ?Math.min(width-40,350)
  :Math.min(Math.max(180,Math.floor((stageHeight-24)*.73)),Math.min(500,width)-68,350);
 const posterHeight=flowing
  ?Math.max(144,Math.min(320,Math.round(stageHeight*.62)))
  :Math.min(Math.round(posterWidth*1.5),Math.max(240,stageHeight-24));
 const compact=posterWidth<262;
 const uri=artworkSource(item,posterWidth,posterHeight);
 const [loadedSource,setLoadedSource]=useState<string>(),[failedSource,setFailedSource]=useState<string>();
 const lit=useSharedValue(active?1:0),artLight=useSharedValue(0),settled=useSharedValue(active?1:0);
 const wasActive=useRef(false);
 const ready=!!uri&&loadedSource===uri&&failedSource!==uri;

 useEffect(()=>{
  const target=Number(active);
  if(reduced||!active&&!wasActive.current){lit.value=target;settled.value=reduced?1:target;}
  else{lit.value=withTiming(target,{duration:450});settled.value=withTiming(target,{duration:350});}
  wasActive.current=active;
  return()=>{cancelAnimation(lit);cancelAnimation(settled);};
 },[active,reduced,lit,settled]);
 useEffect(()=>{
  const target=active&&ready?1:0;
  artLight.value=reduced||target===0&&artLight.value===0?target:withTiming(target,{duration:450});
  return()=>cancelAnimation(artLight);
 },[active,ready,reduced,artLight,uri]);

 const spatial=useAnimatedStyle(()=>{
  const delta=reduced||flowing||!offset?0:Math.min(1,Math.max(-1,offset.value/cellWidth-index));
  const distance=Math.abs(delta);
  return {transform:[{perspective:1200},{translateX:-delta*18},{rotateY:`${-delta*8}deg`},{scale:1-distance*.1-(reduced?0:(1-settled.value)*.012)}]};
 });
 const rim=useAnimatedStyle(()=>({
  opacity:.22+lit.value*.42,
  borderTopColor:interpolateColor(lit.value,[0,1],['#89949D','#F4F3DF']),
  borderBottomColor:interpolateColor(lit.value,[0,1],['#829067',v.colors.accent]),
 }));
 const glow=useAnimatedStyle(()=>({opacity:.1+lit.value*.39}));
 const ambient=useAnimatedStyle(()=>({opacity:artLight.value*.26}));
 const minutes=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const genres=uniqueGenres(item.genres??[]).slice(0,2).map(genreLabel);
 const facts=[item.release_year,minutes?`${minutes} min${item.content_type==='tv'?'/ep.':''}`:null,...(genres.length?genres:[item.content_type==='tv'?'Serie TV':'Film'])].filter(Boolean).join(' · ');
 const actions=[
  {label:saved?`Salvato: ${item.title}`:`Salva ${item.title}`,onPress:()=>onSave(posterRoot),disabled:busy||saved||!available,primary:true,icon:<VaultSeal state={saved?'saved':saveState} color={v.colors.onAccent} confirmedColor={v.colors.onAccent}/>},
  {label:`Dettagli di ${item.title}`,onPress:()=>onOpen(posterRoot),icon:<Info size={21} color={v.colors.text} strokeWidth={v.icon.stroke}/>},
  {label:`Perché per me: ${item.title}`,onPress:onReason,disabled:!available,icon:<Lightbulb size={21} color={v.colors.text} strokeWidth={v.icon.stroke}/>},
 ];

 return <View testID={`for-you-page-${item.id}`} accessibilityElementsHidden={!active}
  importantForAccessibility={active?'auto':'no-hide-descendants'} aria-hidden={!active}
  style={{minHeight:height}}>
 <View style={[s.stage,{minHeight:stageHeight}]}>
  {previous&&!flowing&&<Neighbor item={previous} side={-1} width={posterWidth} height={posterHeight} offset={offset} index={index} pageWidth={cellWidth} reduced={reduced}/>}
  {next&&!flowing&&<Neighbor item={next} side={1} width={posterWidth} height={posterHeight} offset={offset} index={index} pageWidth={cellWidth} reduced={reduced}/>}
  <Animated.View testID="for-you-spatial" style={[{width:posterWidth},spatial]}>
   {ready&&<Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[s.ambient,ambient]}>
    <Image source={{uri}} resizeMode="cover" blurRadius={20} style={StyleSheet.absoluteFillObject}/>
   </Animated.View>}
   <Animated.View testID="for-you-poster-glow" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[posterLight.halo,glow]}/>
   <View ref={posterRoot} collapsable={false} style={[s.card,!flowing&&{minHeight:posterHeight}]}>
    <View testID="for-you-artwork" pointerEvents="none" style={flowing?{height:posterHeight}:StyleSheet.absoluteFillObject}>
     {uri&&failedSource!==uri
      ?<ImageBackground accessibilityLabel={`Poster di ${item.title}`} source={{uri}} resizeMode={item.image_url?'contain':'cover'} onLoad={()=>setLoadedSource(uri)} onError={()=>setFailedSource(uri)} style={s.image}/>
      :<LinearGradient colors={v.atmosphere.colors} style={s.placeholder}><Text style={s.meta}>Locandina non disponibile</Text></LinearGradient>}
    </View>
    <Pressable accessible={false} focusable={false} tabIndex={-1} disabled={!active} onPress={()=>onOpen(posterRoot)}
     style={flowing?{position:'absolute',top:0,left:0,right:0,height:posterHeight}:StyleSheet.absoluteFillObject}/>
    <View pointerEvents="box-none" style={[s.copy,compact&&s.compactCopy,flowing&&s.flowCopy]}>
     {!flowing&&<LinearGradient pointerEvents="none" colors={v.posterShade.colors} locations={v.posterShade.locations} style={s.shade}/>}
     <Text accessibilityRole="header" style={[s.title,compact&&s.compactTitle,flowing&&s.flowTitle]}>{item.title}</Text>
     <Text style={s.meta}>{facts}</Text>
     <View style={s.actions}>
      {actions.map(action=><MotionPressable key={action.label} accessibilityRole="button" accessibilityLabel={action.label}
       accessibilityState={{disabled:!!action.disabled||!active,busy:!!action.primary&&busy}} disabled={action.disabled||!active}
       onPress={action.onPress} pressScale={.94} pressDuration={180}
       style={[s.action,action.primary&&s.primary,action.disabled&&s.disabled]}>{action.icon}</MotionPressable>)}
     </View>
    </View>
   </View>
   <Animated.View testID="for-you-poster-rim" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[posterLight.rim,rim]}/>
  </Animated.View>
 </View>
 {update&&<View accessibilityLiveRegion="polite" style={[s.statusWrap,{minHeight:statusHeight}]}>
  {active&&<MotionPressable testID="for-you-refresh-notice" accessibilityRole="button"
   accessibilityLabel={available?'Nuove proposte disponibili. Mostra aggiornate':'Titolo fuori dalla nuova selezione. Mostra aggiornate'}
   onPress={update.onPress} style={s.status} contentStyle={s.statusContent}>
   <Sparkles size={20} color={v.colors.accent} strokeWidth={1.7}/>
   <Text style={s.statusLabel}>{available?'Nuove proposte disponibili':'Fuori dalla nuova selezione'}</Text>
   <ChevronRight size={17} color={v.colors.text} strokeWidth={v.icon.stroke}/>
  </MotionPressable>}
 </View>}
 </View>;
}

export function ForYouProgress({index,total}:{index:number;total:number}){
 const reduced=useReducedMotion(),progress=useSharedValue(index/Math.max(1,total-1));
 useEffect(()=>{
  const ratio=index/Math.max(1,total-1);
  progress.value=reduced?ratio:withTiming(ratio,{duration:250});
  return()=>cancelAnimation(progress);
 },[index,total,reduced,progress]);
 const slide=useAnimatedStyle(()=>({transform:[{translateX:progress.value*50}]}));
 return <View testID="for-you-progress" accessible accessibilityRole="progressbar"
  accessibilityLabel={`Proposta ${index+1} di ${total}`} accessibilityValue={{min:1,max:total,now:index+1}}
  style={s.progressArea}>
  <View style={s.track}><Animated.View pointerEvents="none" style={[s.thumb,slide]}/></View>
 </View>;
}

const s=StyleSheet.create({
 stage:{paddingVertical:12,alignItems:'center',justifyContent:'center'},
 card:{borderRadius:posterRadius,overflow:'hidden',backgroundColor:v.colors.surface,justifyContent:'flex-end'},
 image:{flex:1},
 placeholder:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:16},
 ambient:{position:'absolute',top:12,bottom:10,left:-14,right:-14,borderRadius:32,overflow:'hidden'},
 neighbor:{position:'absolute',alignSelf:'center',overflow:'hidden',borderRadius:posterRadius,borderWidth:1,borderColor:'#394047',backgroundColor:v.colors.raised},
 copy:{padding:17,gap:5},
 compactCopy:{padding:12},
 flowCopy:{backgroundColor:v.colors.surface},
 shade:{position:'absolute',top:-70,left:0,right:0,bottom:0},
 title:{fontFamily:v.font,fontSize:30,lineHeight:34,fontWeight:'700',color:v.colors.text},
 compactTitle:{fontSize:24,lineHeight:28},
 flowTitle:{fontSize:21,lineHeight:25},
 meta:{fontFamily:v.font,fontSize:13,lineHeight:18,color:'#D4D7DC'},
 actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,marginTop:5},
 action:{width:48,height:48,borderRadius:24,borderWidth:1,borderColor:'#45484C',backgroundColor:'#23262A',justifyContent:'center'},
 primary:{backgroundColor:v.colors.accent,borderColor:v.colors.accent},
 disabled:{opacity:.55},
 progressArea:{height:25,alignItems:'center',justifyContent:'center'},
 track:{width:70,height:4,borderRadius:2,backgroundColor:'#30343B'},
 thumb:{width:20,height:4,borderRadius:2,backgroundColor:v.colors.accent},
 statusWrap:{paddingHorizontal:16,paddingTop:2,paddingBottom:8,justifyContent:'center'},
 status:{minHeight:46,justifyContent:'center',borderRadius:23,borderWidth:1,borderColor:'#414937',backgroundColor:v.colors.surface},
 statusContent:{justifyContent:'flex-start',paddingHorizontal:13,paddingVertical:8,gap:9},
 statusLabel:{fontFamily:v.font,fontSize:13,lineHeight:19,fontWeight:'700',color:v.colors.text,flex:1},
});
