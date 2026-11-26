import {uniqueGenres} from '@/services/genres';
import {useRef,useEffect,useState,type ReactNode} from 'react';
import {ImageBackground,Image,View,Text,Pressable,StyleSheet,Modal,ScrollView,Linking,useWindowDimensions} from 'react-native';
import {ChevronDown,X,Play,Film} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v,genreLabel} from '@/config/visual';
import {recordUIEvent,entryImageReady} from '@/services/diagnostics';
import {featured,summarizeOffers,type PlatformChoice} from '@/config/platforms';
import Animated,{useAnimatedStyle,type SharedValue} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {useReducedMotion} from './Motion';
import {useDeckMotion} from './DeckMotion';
import {swipePresentation} from '@/services/cinematic-motion';
const modes:Record<string,string>={flatrate:'abbonamento',free:'gratis',ads:'con pubblicità',rent:'noleggio',buy:'acquisto'};
export const posterWidthForHeight=(height?:number)=>height===undefined?360:Math.max(260,Math.min(360,(height-8)*2/3));
export function DeckBackdrop(){return <><View pointerEvents="none" style={{position:'absolute',top:0,left:14,right:14,bottom:10,borderRadius:18,backgroundColor:v.colors.raised}}/><View pointerEvents="none" style={{position:'absolute',top:5,left:7,right:7,bottom:5,borderRadius:18,backgroundColor:v.colors.border,opacity:.35}}/></>;}
export function DiscoverCard({item,onHold,diagnosticContext,depth=true,availableHeight,platforms=[],platformIds=[],availabilityModes=[],region}:{item:Content;platforms?:PlatformChoice[];platformIds?:string[];availabilityModes?:string[];region?:string;availableHeight?:number;depth?:boolean;onHold?:()=>void;onPlatformOpen?:()=>void;diagnosticContext?:{revision:number;card_index:number}}){
 const spatial=useDeckMotion();
 const artwork=useAnimatedStyle(()=>({transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax:0}]}));
 const typography=useAnimatedStyle(()=>({transform:[{translateX:spatial?-swipePresentation(spatial.x.value,0,spatial.reduced).parallax*.35:0}]}));
 const reflection=useAnimatedStyle(()=>({opacity:spatial&&!spatial.reduced?Math.min(.12,Math.abs(spatial.x.value)/160*.12):0,transform:[{translateX:spatial?swipePresentation(spatial.x.value,0,spatial.reduced).parallax*2:0}]}));
 const {fontScale}=useWindowDimensions(),started=useRef(performance.now());const [details,setDetails]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[item.id]);
 useEffect(()=>{started.current=performance.now();const frame=requestAnimationFrame(()=>recordUIEvent('card_visible',{...diagnosticContext,render_ms:performance.now()-started.current}));return()=>cancelAnimationFrame(frame);},[item.id]);
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const offerSummary=summarizeOffers(item.availability??[],platforms,platformIds,availabilityModes,region);
 // A poster keeps its own proportions. The page scrolls when the viewport is short.
 // The measured copy has its own gradient; enlarged text moves into normal flow.
 const posterWidth=posterWidthForHeight(availableHeight);
 return <View style={{paddingTop:8,width:'100%',maxWidth:posterWidth,alignSelf:'center'}}>{depth&&<DeckBackdrop/>}<View style={s.card}>
  <Animated.View style={artwork}><ImageBackground accessibilityLabel={'Poster di '+item.title} source={item.image_url?{uri:item.image_url}:undefined} resizeMode="contain" onError={()=>setFailed(true)} style={s.image} onLoad={()=>{entryImageReady(item.id);recordUIEvent('card_image_loaded',{...diagnosticContext,image_ms:performance.now()-started.current});}}>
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
  {details&&<DiscoverDetails item={item} onClose={()=>setDetails(false)}/>}
 </View></View>;
}
function DetailIntro({progress,step,children}:{progress:SharedValue<number>;step:number;children:ReactNode}){
 const reduced=useReducedMotion(),style=useAnimatedStyle(()=>{const p=reduced?1:Math.max(0,Math.min(1,(progress.value-step*.14)/.65));return {opacity:p,transform:[{translateY:(1-p)*10}]};});
 return <Animated.View style={[{gap:14},style]}>{children}</Animated.View>;
}
export function DiscoverDetails({item,onClose,children,presentation,introProgress}:{item:Content;onClose:()=>void;children?:ReactNode;presentation?:'embedded';introProgress?:SharedValue<number>}){
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const [more,setMore]=useState(false);
 const primary=(item.availability??[]).filter(o=>featured.some(p=>p.catalog_ids.includes(o.catalog_id??-1)));
 const secondary=(item.availability??[]).filter(o=>!primary.includes(o));
 const offer=(o:NonNullable<Content['availability']>[number],i:number)=><View key={o.provider_id+o.mode+i} style={s.offer}><Text style={s.body}>{featured.find(p=>p.catalog_ids.includes(o.catalog_id??-1))?.label??o.name} · {modes[o.mode]??o.mode}</Text><Text style={s.meta}>{o.region} · aggiornato il {o.checked_at.slice(0,10)} · Fonte: {o.source.includes('justwatch')?'JustWatch':'catalogo'}</Text></View>;
 const decorate=(content:ReactNode,step:number)=>introProgress?<DetailIntro progress={introProgress} step={step}>{content}</DetailIntro>:content;
 const panel=<View style={presentation==='embedded'?{flexShrink:1,minHeight:0}:s.sheet}>
  {presentation!=='embedded'&&<View style={s.detailHeader}><Text style={[s.title,{flex:1}]}>{item.title}</Text><Pressable accessibilityRole="button" accessibilityLabel="Chiudi dettagli" style={s.icon} onPress={onClose}><X size={22} color={v.colors.text}/></Pressable></View>}
  <ScrollView contentContainerStyle={s.detailContent}>{decorate(<Image accessibilityLabel={'Poster di '+item.title} source={item.image_url?{uri:item.image_url}:undefined} resizeMode="contain" style={s.poster}/>,0)}{decorate(<><Text style={s.meta}>{item.content_type==='tv'?'Serie TV':'Film'} · {item.release_year??'Anno non disponibile'}{duration?` · ${duration} min${item.content_type==='tv'?'/episodio':''}`:''}</Text><Text style={s.body}>{item.description||'Trama non disponibile.'}</Text><Text style={s.meta}>{uniqueGenres(item.genres).map(genreLabel).join(' · ')}</Text></>,1)}
  <Text style={s.heading}>Dove guardarlo</Text>{!(item.availability??[]).length?<Text style={s.meta}>Disponibilità non verificata.</Text>:primary.map(offer)}{secondary.length>0&&<><Pressable accessibilityRole="button" accessibilityState={{expanded:more}} onPress={()=>setMore(x=>!x)} style={s.link}><Text style={s.body}>{more?'Mostra meno':`Altre opzioni (${secondary.length})`}</Text></Pressable>{more&&secondary.map(offer)}</>}<Text style={s.meta}>Offerte memorizzate nel catalogo; verifica disponibilità e condizioni prima di guardare.</Text>
  {children}
  <Pressable accessibilityRole="link" accessibilityLabel="Cerca un trailer su YouTube" style={s.link} onPress={()=>void Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(item.title+' trailer')}`)}><Play size={20} color={v.colors.text}/><Text style={s.body}>Cerca trailer su YouTube</Text></Pressable>
  </ScrollView></View>;
 return presentation==='embedded'?panel:<Modal visible transparent animationType="none" onRequestClose={onClose}><View style={s.backdrop}>{panel}</View></Modal>;
}
const s=StyleSheet.create({card:{borderRadius:v.radius.poster,overflow:'hidden',backgroundColor:v.colors.surface},image:{width:'100%',aspectRatio:2/3},placeholder:{position:'absolute',top:30,alignSelf:'center',alignItems:'center',gap:8},shade:{position:'absolute',top:0,left:0,right:0,bottom:0},copy:{backgroundColor:v.colors.surface,paddingHorizontal:16,paddingTop:12,paddingBottom:4,gap:4},title:{fontFamily:v.font,...v.type.hero,fontWeight:'600',color:v.colors.text},heading:{fontFamily:v.font,fontSize:18,fontWeight:'600',color:v.colors.text},body:{fontFamily:v.font,fontSize:15,lineHeight:21,color:v.colors.text,fontWeight:'400'},meta:{fontFamily:v.font,fontSize:14,lineHeight:21,color:v.colors.muted,fontWeight:'400'},bottom:{flexDirection:'row',alignItems:'center',gap:8},icon:{width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:24},backdrop:{flex:1,backgroundColor:'rgba(0,0,0,.72)',justifyContent:'center',padding:16},sheet:{maxHeight:'92%',maxWidth:640,width:'100%',alignSelf:'center',backgroundColor:v.colors.background,borderRadius:20,overflow:'hidden'},detailHeader:{padding:16,flexDirection:'row',alignItems:'center',gap:12},detailContent:{padding:20,paddingTop:0,gap:14},poster:{width:'100%',height:280},offer:{gap:4,paddingVertical:8,borderBottomWidth:1,borderBottomColor:v.colors.border},link:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10}});
