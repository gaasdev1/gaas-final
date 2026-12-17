import type {VaultVisualState} from './brand/VaultSeal';
import {ContentDetails as DiscoverDetails} from './ContentDetails';
export {DiscoverDetails};
import {discoveryPosterSource,posterSource} from '@/services/poster-source';
import {Text} from '@/components/Typography';
import {uniqueGenres} from '@/services/genres';
import {useRef,useEffect,useState} from 'react';
import {Image,ImageBackground,Pressable,View,StyleSheet,useWindowDimensions} from 'react-native';
import {Film,Info} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v,genreLabel} from '@/config/visual';
import {recordUIEvent,entryImageReady} from '@/services/diagnostics';
import {availabilitySummary,type PlatformChoice} from '@/config/platforms';
import Animated,{cancelAnimation,useAnimatedStyle,useSharedValue,withTiming} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {MotionPressable,useReducedMotion} from './Motion';
import {useDeckMotion} from './DeckMotion';
import {posterLight,posterRadius} from './PosterLight';
import {swipePresentation} from '@/services/cinematic-motion';
import {posterWidthForHeight} from '@/services/discovery-layout';
export {posterWidthForHeight};
export function DiscoverCard({item,reason,onHold,diagnosticContext,depth=true,availableHeight,onSave,saved,busy,saveState,platforms=[],platformIds=[],availabilityModes=[],region,stage,onOpen,blocked=false}:{item:Content;reason?:string;onSave?:()=>void;saved?:boolean;busy?:boolean;saveState?:VaultVisualState;platforms?:PlatformChoice[];platformIds?:string[];availabilityModes?:string[];region?:string;availableHeight?:number;depth?:boolean;onHold?:()=>void;onPlatformOpen?:()=>void;diagnosticContext?:{revision:number;card_index:number};stage?:{width:number;height:number;dockHeight:number};onOpen?:()=>void;blocked?:boolean}){
 const origin=useRef<View>(null);const spatial=useDeckMotion();
 const artwork=useAnimatedStyle(()=>({transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax:0}]}));
 const typography=useAnimatedStyle(()=>({transform:[{translateX:spatial?-swipePresentation(spatial.x.value,0,spatial.reduced).parallax*.35:0}]}));
 const reflection=useAnimatedStyle(()=>({opacity:spatial&&!spatial.reduced?Math.min(.12,Math.abs(spatial.x.value)/160*.12):0,transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax*2:0}]}));
 const {fontScale,width:usefulWidth}=useWindowDimensions(),started=useRef(performance.now());
 const [details,setDetails]=useState(false),[failed,setFailed]=useState(false),[readyImage,setReadyImage]=useState<string>(),[unavailableSource,setUnavailableSource]=useState<string>();
 const [hovered,setHovered]=useState(false),[pressed,setPressed]=useState(false),[focused,setFocused]=useState(false);
 const reduced=useReducedMotion(),highlight=useSharedValue(0),lighting=useSharedValue(0);
 const preferredSource=stage?discoveryPosterSource(item.image_url,stage.width,stage.height):posterSource(item.image_url,Math.min(416,usefulWidth));
 const source=unavailableSource===preferredSource?item.image_url:preferredSource;
 const lightReady=depth&&!!source&&readyImage===source&&!failed;
 useEffect(()=>{
  const level=details ? -.65 : focused ? 1 : pressed ? .85 : hovered ? .55 : 0;
  highlight.value=reduced?level:withTiming(level,{duration:160});
  return()=>cancelAnimation(highlight);
 },[details,focused,hovered,pressed,reduced,highlight]);
 useEffect(()=>{
  lighting.value=0;
  if(lightReady)lighting.value=reduced?1:withTiming(1,{duration:450});
  return()=>cancelAnimation(lighting);
 },[source,lightReady,reduced,lighting]);
 const halo=useAnimatedStyle(()=>{
  const drag=spatial?Math.min(1,Math.abs(spatial.x.value)/100):0;
  return {opacity:highlight.value<0 ? .46+highlight.value*.42 : .46+Math.max(highlight.value,drag)*.4};
 });
 const ambient=useAnimatedStyle(()=>({opacity:lighting.value*.24}));
 useEffect(()=>{setFailed(false);setUnavailableSource(undefined);},[item.id,preferredSource]);
 useEffect(()=>{started.current=performance.now();const frame=requestAnimationFrame(()=>recordUIEvent('card_visible',{...diagnosticContext,render_ms:performance.now()-started.current}));return()=>cancelAnimationFrame(frame);},[item.id]);
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const facts=[item.release_year,duration?item.content_type==='tv'?`${duration} min/ep.`:`${duration} min`:null,...uniqueGenres(item.genres).slice(0,2).map(genreLabel)].filter(Boolean).join(' · ');
 const offerSummary=availabilitySummary(item,platforms,platformIds,availabilityModes,region);
 // A poster keeps its own proportions. The page scrolls when the viewport is short.
 // The measured copy has its own gradient; enlarged text moves into normal flow.
 const posterWidth=stage?.width??posterWidthForHeight(availableHeight);
 const layoutWidth=Math.min(posterWidth,usefulWidth-16);
 const overlayCopy=fontScale<=1.3;
 const compactCopy=overlayCopy&&layoutWidth<270;
 const openDetails=()=>{if(onOpen)onOpen();else setDetails(true);};
 const detailLabel=`Trama e dettagli di ${item.title}`;
 return <View style={{paddingTop:stage?0:8,width:'100%',maxWidth:posterWidth,alignSelf:'center'}}>
 {lightReady&&!stage&&<Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[s.ambient,ambient]}>
  <Image source={{uri:source}} resizeMode="cover" blurRadius={20} style={s.spillImage}/>
 </Animated.View>}
 <View onPointerEnter={()=>setHovered(true)} onPointerLeave={()=>setHovered(false)}>
 <Animated.View testID="discover-poster-glow" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[posterLight.halo,halo]}/>
 <View ref={origin} collapsable={false} style={[s.card,stage&&{minHeight:stage.height}]}>
  <Animated.View style={[stage&&StyleSheet.absoluteFillObject,artwork]} pointerEvents={stage?'none':undefined}><ImageBackground key={source} accessibilityLabel={'Poster di '+item.title} source={source?{uri:source}:undefined} resizeMode={stage?'cover':'contain'} onError={()=>{if(source===preferredSource&&item.image_url&&item.image_url!==source)setUnavailableSource(source);else setFailed(true);}} style={stage?s.fullImage:s.image} onLoad={()=>{setReadyImage(source);entryImageReady(item.id);recordUIEvent('card_image_loaded',{...diagnosticContext,image_ms:performance.now()-started.current});}}>
   {(!item.image_url||failed)&&<View style={s.placeholder}><Film size={48} color={v.colors.muted}/><Text style={s.meta}>Poster non disponibile</Text></View>}
  </ImageBackground></Animated.View>
  {stage&&<LinearGradient pointerEvents="none" colors={['rgba(8,9,11,.83)','rgba(8,9,11,.12)','transparent']} locations={[0,.68,1]} style={s.topShade}/>}
  <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFillObject,reflection]}><LinearGradient colors={['transparent','rgba(255,255,255,.7)','transparent']} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1}}/></Animated.View>
  {stage&&<Pressable testID="discover-poster-details" accessibilityRole="button" accessibilityLabel={detailLabel} accessibilityHint={offerSummary} disabled={blocked}
   onPress={openDetails} onPressIn={()=>setPressed(true)} onPressOut={()=>setPressed(false)}
   onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={StyleSheet.absoluteFillObject}/>}
  <Animated.View pointerEvents={stage?'box-none':undefined} style={[s.copy,typography,stage?[s.stageCopy,{paddingBottom:stage.dockHeight+12}]:overlayCopy&&{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'transparent'}]}>
   {(stage||overlayCopy)&&<LinearGradient pointerEvents="none" colors={stage?['transparent','rgba(8,9,11,.76)','rgba(8,9,11,.97)']:v.posterShade.colors} locations={stage?[0,.52,1]:v.posterShade.locations} style={{position:'absolute',top:stage?-96:-52,bottom:0,left:0,right:0}}/>}
   <View pointerEvents={stage?'none':undefined} style={stage&&s.stageHeading}>
    <Text numberOfLines={overlayCopy?3:undefined} style={[s.title,compactCopy&&s.compactTitle,stage&&s.stageTitle]}>{item.title}</Text>
    {!!facts&&<Text style={s.meta}>{facts}</Text>}
    {!!reason&&<Text numberOfLines={stage?2:undefined} style={s.meta}>{reason}</Text>}
    <Text numberOfLines={stage?2:undefined} style={s.meta}>{offerSummary}</Text>
    {stage&&<View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.info}><Info size={15} strokeWidth={v.icon.stroke} color={v.colors.text}/></View>}
   </View>
   {!stage&&<MotionPressable accessibilityRole="button" accessibilityLabel={detailLabel} accessibilityHint={offerSummary} disabled={blocked}
    onPress={openDetails} onLongPress={onHold} onPressIn={()=>setPressed(true)} onPressOut={()=>setPressed(false)}
    onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} style={s.details} contentStyle={s.detailsContent}>
    <Info size={15} strokeWidth={v.icon.stroke} color={v.colors.text}/>
    <Text style={s.detailsLabel}>Dettagli</Text>
   </MotionPressable>}
  </Animated.View>
  <Animated.View testID="discover-poster-rim" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[posterLight.rim,halo]}/>
 </View></View>
 {details&&<DiscoverDetails saveState={saveState} item={item} reasons={reason?[reason]:undefined} origin={origin} enterDuration={380} onSave={onSave} saved={saved} busy={busy} onClose={()=>setDetails(false)}/>}
 </View>;
}
const s=StyleSheet.create({
 card:{borderRadius:posterRadius,overflow:'hidden',backgroundColor:v.colors.surface},
 ambient:{position:'absolute',top:28,bottom:18,left:-9,right:-9,borderRadius:32,overflow:'hidden'},
 spillImage:{width:'100%',height:'100%'},
 image:{width:'100%',aspectRatio:2/3},
 fullImage:{width:'100%',height:'100%'},
 topShade:{position:'absolute',top:0,left:0,right:0,height:148},
 placeholder:{position:'absolute',top:'32%',alignSelf:'center',alignItems:'center',gap:8},
 copy:{backgroundColor:v.colors.surface,paddingHorizontal:16,paddingTop:12,paddingBottom:12,gap:4},
 stageCopy:{marginTop:'auto',backgroundColor:'transparent',paddingTop:14,paddingBottom:12,gap:12},
 stageHeading:{gap:3,paddingRight:38},
 stageTitle:{fontSize:32,lineHeight:37},
 info:{position:'absolute',right:0,bottom:3,width:28,height:28,borderRadius:14,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:v.colors.subtleBorder,backgroundColor:'rgba(12,14,17,.8)'},
 title:{fontFamily:v.font,...v.type.hero,fontWeight:'700',color:v.colors.text,marginBottom:2},
 compactTitle:{fontSize:24,lineHeight:29},
 meta:{fontFamily:v.font,fontSize:13,lineHeight:18,color:'#BFC4CD'},
 details:{alignSelf:'flex-start',minHeight:44,minWidth:44,marginTop:3,borderRadius:v.radius.pill,borderWidth:1,borderColor:'rgba(244,243,239,.19)',backgroundColor:'rgba(25,28,34,.74)',justifyContent:'center'},
 detailsContent:{paddingHorizontal:12,paddingVertical:5,gap:6},
 detailsLabel:{fontFamily:v.font,fontSize:13,lineHeight:18,fontWeight:'700',color:v.colors.text},
});
