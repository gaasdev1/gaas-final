import {ContentDetails as DiscoverDetails} from './ContentDetails';
export {DiscoverDetails};
import {posterSource} from '@/services/poster-source';
import {Text} from '@/components/Typography';
import {uniqueGenres} from '@/services/genres';
import {useRef,useEffect,useState} from 'react';
import {ImageBackground,View,Pressable,StyleSheet,useWindowDimensions} from 'react-native';
import {ChevronDown,Film} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v,genreLabel} from '@/config/visual';
import {recordUIEvent,entryImageReady} from '@/services/diagnostics';
import {featured,summarizeOffers,type PlatformChoice} from '@/config/platforms';
import Animated,{useAnimatedStyle} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {useReducedMotion} from './Motion';
import {useDeckMotion} from './DeckMotion';
import {swipePresentation} from '@/services/cinematic-motion';
export {posterWidthForHeight} from '@/services/discovery-layout';
import {posterWidthForHeight} from '@/services/discovery-layout';
export function DeckBackdrop(){return <><View pointerEvents="none" style={{position:'absolute',top:0,left:14,right:14,bottom:10,borderRadius:18,backgroundColor:v.colors.raised}}/><View pointerEvents="none" style={{position:'absolute',top:5,left:7,right:7,bottom:5,borderRadius:18,backgroundColor:v.colors.border,opacity:.35}}/></>;}
export function DiscoverCard({item,onHold,diagnosticContext,depth=true,availableHeight,onSave,saved,busy,platforms=[],platformIds=[],availabilityModes=[],region}:{item:Content;onSave?:()=>void;saved?:boolean;busy?:boolean;platforms?:PlatformChoice[];platformIds?:string[];availabilityModes?:string[];region?:string;availableHeight?:number;depth?:boolean;onHold?:()=>void;onPlatformOpen?:()=>void;diagnosticContext?:{revision:number;card_index:number}}){
 const origin=useRef<View>(null);const spatial=useDeckMotion();
 const artwork=useAnimatedStyle(()=>({transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax:0}]}));
 const typography=useAnimatedStyle(()=>({transform:[{translateX:spatial?-swipePresentation(spatial.x.value,0,spatial.reduced).parallax*.35:0}]}));
 const reflection=useAnimatedStyle(()=>({opacity:spatial&&!spatial.reduced?Math.min(.12,Math.abs(spatial.x.value)/160*.12):0,transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax*2:0}]}));
 const {fontScale,width:usefulWidth}=useWindowDimensions(),started=useRef(performance.now());const [details,setDetails]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[item.id]);
 useEffect(()=>{started.current=performance.now();const frame=requestAnimationFrame(()=>recordUIEvent('card_visible',{...diagnosticContext,render_ms:performance.now()-started.current}));return()=>cancelAnimationFrame(frame);},[item.id]);
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const offerSummary=summarizeOffers(item.availability??[],platforms,platformIds,availabilityModes,region);
 // A poster keeps its own proportions. The page scrolls when the viewport is short.
 // The measured copy has its own gradient; enlarged text moves into normal flow.
 const posterWidth=posterWidthForHeight(availableHeight);
 return <View style={{paddingTop:8,width:'100%',maxWidth:posterWidth,alignSelf:'center'}}>{depth&&<DeckBackdrop/>}<View ref={origin} collapsable={false} style={s.card}>
  <Animated.View style={artwork}><ImageBackground accessibilityLabel={'Poster di '+item.title} source={item.image_url?{uri:posterSource(item.image_url,Math.min(416,usefulWidth))}:undefined} resizeMode="contain" onError={()=>setFailed(true)} style={s.image} onLoad={()=>{entryImageReady(item.id);recordUIEvent('card_image_loaded',{...diagnosticContext,image_ms:performance.now()-started.current});}}>
   {(!item.image_url||failed)&&<View style={s.placeholder}><Film size={48} color={v.colors.muted}/><Text style={s.meta}>Poster non disponibile</Text></View>}
  </ImageBackground></Animated.View>
  <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFillObject,reflection]}><LinearGradient colors={['transparent','rgba(255,255,255,.7)','transparent']} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1}}/></Animated.View>
  <View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{borderRadius:v.radius.poster,borderWidth:1,borderColor:v.colors.subtleBorder}]}/>
    <Animated.View style={[s.copy,typography,fontScale<=1.3&&{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'transparent'}]}>
     {fontScale<=1.3&&<LinearGradient pointerEvents="none" colors={v.posterShade.colors} locations={v.posterShade.locations} style={{position:'absolute',top:-52,bottom:0,left:0,right:0}}/>}
     <Text numberOfLines={fontScale>1.3?undefined:2} style={s.title}>{item.title}</Text>
     <Text style={s.meta}>{[item.release_year,duration?`${duration} min${item.content_type==='tv'?'/ep.':''}`:null,...uniqueGenres(item.genres).slice(0,2).map(genreLabel)].filter(Boolean).join(' · ')}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel={`Trama e dettagli di ${item.title}`} onPress={()=>setDetails(true)} onLongPress={onHold} style={[s.bottom,{minHeight:48}]}><Text numberOfLines={fontScale>1.3?undefined:2} style={[s.meta,{flex:1,fontSize:12,lineHeight:18}]}>{offerSummary}</Text><ChevronDown size={22} strokeWidth={2} color={v.colors.text}/></Pressable>
    </Animated.View>
  {details&&<DiscoverDetails item={item} origin={origin} onSave={onSave} saved={saved} busy={busy} onClose={()=>setDetails(false)}/>}
 </View></View>;
}
const s=StyleSheet.create({card:{borderRadius:v.radius.poster,overflow:'hidden',backgroundColor:v.colors.surface},image:{width:'100%',aspectRatio:2/3},placeholder:{position:'absolute',top:30,alignSelf:'center',alignItems:'center',gap:8},shade:{position:'absolute',top:0,left:0,right:0,bottom:0},copy:{backgroundColor:v.colors.surface,paddingHorizontal:16,paddingTop:12,paddingBottom:4,gap:4},title:{fontFamily:v.font,...v.type.hero,fontWeight:'600',color:v.colors.text},heading:{fontFamily:v.font,fontSize:18,fontWeight:'600',color:v.colors.text},body:{fontFamily:v.font,fontSize:15,lineHeight:21,color:v.colors.text,fontWeight:'400'},meta:{fontFamily:v.font,fontSize:14,lineHeight:21,color:v.colors.muted,fontWeight:'400'},bottom:{flexDirection:'row',alignItems:'center',gap:8},icon:{width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24},backdrop:{flex:1,backgroundColor:'rgba(0,0,0,.72)',justifyContent:'center',padding:16},sheet:{maxHeight:'92%',maxWidth:640,width:'100%',alignSelf:'center',backgroundColor:v.colors.background,borderRadius:20,overflow:'hidden'},detailHeader:{padding:16,flexDirection:'row',alignItems:'center',gap:12},detailContent:{padding:20,paddingTop:0,gap:14},poster:{width:'100%',height:280},offer:{gap:4,paddingVertical:8,borderBottomWidth:1,borderBottomColor:v.colors.border},link:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10}});
