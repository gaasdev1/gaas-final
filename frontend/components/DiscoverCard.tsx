import type {VaultVisualState} from './brand/VaultSeal';
import {ContentDetails as DiscoverDetails} from './ContentDetails';
export {DiscoverDetails};
import {posterSource} from '@/services/poster-source';
import {Text} from '@/components/Typography';
import {uniqueGenres} from '@/services/genres';
import {useRef,useEffect,useState} from 'react';
import {ImageBackground,View,StyleSheet,useWindowDimensions} from 'react-native';
import {ChevronRight,Film} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v,genreLabel} from '@/config/visual';
import {recordUIEvent,entryImageReady} from '@/services/diagnostics';
import {summarizeOffers,type PlatformChoice} from '@/config/platforms';
import Animated,{useAnimatedStyle} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {MotionPressable} from './Motion';
import {useDeckMotion} from './DeckMotion';
import {swipePresentation} from '@/services/cinematic-motion';
import {posterWidthForHeight} from '@/services/discovery-layout';
export {posterWidthForHeight};
export function DeckBackdrop(){return <><View pointerEvents="none" style={{position:'absolute',top:0,left:14,right:14,bottom:10,borderRadius:18,backgroundColor:v.colors.raised}}/><View pointerEvents="none" style={{position:'absolute',top:5,left:7,right:7,bottom:5,borderRadius:18,backgroundColor:v.colors.border,opacity:.35}}/></>;}
export function DiscoverCard({item,onHold,diagnosticContext,depth=true,availableHeight,onSave,saved,busy,saveState,platforms=[],platformIds=[],availabilityModes=[],region}:{item:Content;onSave?:()=>void;saved?:boolean;busy?:boolean;saveState?:VaultVisualState;platforms?:PlatformChoice[];platformIds?:string[];availabilityModes?:string[];region?:string;availableHeight?:number;depth?:boolean;onHold?:()=>void;onPlatformOpen?:()=>void;diagnosticContext?:{revision:number;card_index:number}}){
 const origin=useRef<View>(null);const spatial=useDeckMotion();
 const artwork=useAnimatedStyle(()=>({transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax:0}]}));
 const typography=useAnimatedStyle(()=>({transform:[{translateX:spatial?-swipePresentation(spatial.x.value,0,spatial.reduced).parallax*.35:0}]}));
 const reflection=useAnimatedStyle(()=>({opacity:spatial&&!spatial.reduced?Math.min(.12,Math.abs(spatial.x.value)/160*.12):0,transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax*2:0}]}));
 const {fontScale,width:usefulWidth}=useWindowDimensions(),started=useRef(performance.now());const [details,setDetails]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[item.id]);
 useEffect(()=>{started.current=performance.now();const frame=requestAnimationFrame(()=>recordUIEvent('card_visible',{...diagnosticContext,render_ms:performance.now()-started.current}));return()=>cancelAnimationFrame(frame);},[item.id]);
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const facts=[item.release_year,duration?item.content_type==='tv'?`${duration} min a episodio`:`${duration} min`:null].filter(Boolean).join(' · ');
 const genres=uniqueGenres(item.genres).slice(0,2).map(genreLabel).join(' · ');
 const offerSummary=summarizeOffers(item.availability??[],platforms,platformIds,availabilityModes,region);
 // A poster keeps its own proportions. The page scrolls when the viewport is short.
 // The measured copy has its own gradient; enlarged text moves into normal flow.
 const posterWidth=posterWidthForHeight(availableHeight);
 const layoutWidth=Math.min(posterWidth,usefulWidth-16);
 const overlayCopy=fontScale<=1.3&&layoutWidth>=184;
 const compactCopy=overlayCopy&&layoutWidth<230;
 return <View style={{paddingTop:8,width:'100%',maxWidth:posterWidth,alignSelf:'center'}}>{depth&&<DeckBackdrop/>}<View ref={origin} collapsable={false} style={s.card}>
  <Animated.View style={artwork}><ImageBackground accessibilityLabel={'Poster di '+item.title} source={item.image_url?{uri:posterSource(item.image_url,Math.min(416,usefulWidth))}:undefined} resizeMode="contain" onError={()=>setFailed(true)} style={s.image} onLoad={()=>{entryImageReady(item.id);recordUIEvent('card_image_loaded',{...diagnosticContext,image_ms:performance.now()-started.current});}}>
   {(!item.image_url||failed)&&<View style={s.placeholder}><Film size={48} color={v.colors.muted}/><Text style={s.meta}>Poster non disponibile</Text></View>}
  </ImageBackground></Animated.View>
  <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[StyleSheet.absoluteFillObject,reflection]}><LinearGradient colors={['transparent','rgba(255,255,255,.7)','transparent']} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1}}/></Animated.View>
  <View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{borderRadius:v.radius.poster,borderWidth:1,borderColor:v.colors.subtleBorder}]}/>
    <Animated.View style={[s.copy,typography,overlayCopy&&{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'transparent'}]}>
     {overlayCopy&&<LinearGradient pointerEvents="none" colors={v.posterShade.colors} locations={v.posterShade.locations} style={{position:'absolute',top:-52,bottom:0,left:0,right:0}}/>}
     <Text numberOfLines={overlayCopy?2:undefined} style={[s.title,compactCopy&&s.compactTitle]}>{item.title}</Text>
     {!!facts&&<Text style={s.meta}>{facts}</Text>}
     {!!genres&&<Text style={s.meta}>{genres}</Text>}
     <MotionPressable accessibilityRole="button" accessibilityLabel={`Trama e dettagli di ${item.title}`} accessibilityHint={offerSummary} onPress={()=>setDetails(true)} onLongPress={onHold} style={s.details} contentStyle={s.detailsContent}>
      <View style={s.detailsCopy}>
       <Text style={s.detailsLabel}>Trama e dettagli</Text>
       <Text numberOfLines={fontScale>1.3?undefined:2} style={s.availability}>{offerSummary}</Text>
      </View>
      <ChevronRight size={18} strokeWidth={v.icon.stroke} color={v.colors.text}/>
     </MotionPressable>
    </Animated.View>
  {details&&<DiscoverDetails saveState={saveState} item={item} origin={origin} onSave={onSave} saved={saved} busy={busy} onClose={()=>setDetails(false)}/>}
 </View></View>;
}
const s=StyleSheet.create({
 card:{borderRadius:v.radius.poster,overflow:'hidden',backgroundColor:v.colors.surface},
 image:{width:'100%',aspectRatio:2/3},
 placeholder:{position:'absolute',top:30,alignSelf:'center',alignItems:'center',gap:8},
 copy:{backgroundColor:v.colors.surface,paddingHorizontal:16,paddingTop:12,paddingBottom:7,gap:2},
 title:{fontFamily:v.font,...v.type.hero,fontWeight:'700',color:v.colors.text,marginBottom:2},
 compactTitle:{fontSize:24,lineHeight:29},
 meta:{fontFamily:v.font,fontSize:13,lineHeight:18,color:'#BFC4CD'},
 details:{minHeight:44,marginTop:5,borderTopWidth:1,borderTopColor:'rgba(244,243,239,.16)',justifyContent:'center'},
 detailsContent:{paddingVertical:5,justifyContent:'space-between'},
 detailsCopy:{flex:1,minWidth:0},
 detailsLabel:{fontFamily:v.font,fontSize:13,lineHeight:18,fontWeight:'700',color:v.colors.text},
 availability:{fontFamily:v.font,fontSize:11,lineHeight:15,color:v.colors.muted},
});
