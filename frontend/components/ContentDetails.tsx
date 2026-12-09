import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {Text} from './Typography';
import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {View,Image,Pressable,Modal,PanResponder,Linking,Platform,StyleSheet,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,cancelAnimation,runOnJS,type SharedValue} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import {ArrowUpRight,X,Youtube,Film} from 'lucide-react-native';
import {visual as v,genreLabel} from '@/config/visual';
import {uniqueGenres} from '@/services/genres';
import {posterSource} from '@/services/poster-source';
import {detailFrame,usableDetailOrigin} from '@/services/detail-motion';
import {measureMotionRect} from './CinematicMotion';
import type {MotionRect} from '@/services/cinematic-motion';
import type {Content} from '@/types/content';
import {useReducedMotion} from './Motion';
import {PlatformLogo} from './PlatformLogo';
import {platformOffers} from '@/config/platforms';
export function ContentDetails({item,onClose,children,presentation,introProgress,origin,onSave,saved=false,busy=false,saveState='idle'}:{item:Content;saveState?:VaultVisualState;onClose:()=>void;children?:ReactNode;presentation?:'embedded';introProgress?:SharedValue<number>;origin?:RefObject<View>;onSave?:()=>void;saved?:boolean;busy?:boolean}){
 const {width,height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets(),reduced=useReducedMotion(),progress=useSharedValue(presentation==='embedded'?1:0),scroll=useSharedValue(0),bannerOpacity=useSharedValue(0);
 const [from,setFrom]=useState<MotionRect>(),[expanded,setExpanded]=useState(false),[failed,setFailed]=useState(false),[posterFailed,setPosterFailed]=useState(false);
 const [linkError,setLinkError]=useState('');
 const reducedNow=useRef(reduced);reducedNow.current=reduced;
 const shown=useRef(false),prepared=useRef(false),entered=useRef(false),enterTimer=useRef<ReturnType<typeof setTimeout>>();
 const closing=useRef(false),alive=useRef(true),callback=useRef(onClose);callback.current=onClose;
 const target={x:(width-Math.min(width-16,640))/2,y:Math.max(8,insets.top),width:Math.min(width-16,640),height:height-Math.max(8,insets.top)-Math.max(8,insets.bottom)};
 const enter=()=>{if(!shown.current||!prepared.current||entered.current||closing.current||!alive.current)return;entered.current=true;enterTimer.current=setTimeout(()=>{if(!closing.current&&alive.current){progress.value=0;progress.value=reducedNow.current?1:withTiming(1,{duration:420});}},16);};
 useEffect(()=>{alive.current=true;if(presentation==='embedded')return;
  let timer:ReturnType<typeof setTimeout>;const bounded=new Promise<undefined>(resolve=>{timer=setTimeout(()=>resolve(undefined),120);});
  void Promise.race([origin?measureMotionRect(origin):Promise.resolve(undefined),bounded]).then(rect=>{clearTimeout(timer);if(!alive.current||closing.current)return;setFrom(usableDetailOrigin(rect,width,height)?rect:undefined);prepared.current=true;enter();});
  return()=>{alive.current=false;clearTimeout(timer);clearTimeout(enterTimer.current);cancelAnimation(progress);};
 },[]);
 const finish=()=>{if(alive.current)callback.current();};
 const close=()=>{if(closing.current)return;closing.current=true;
  if(presentation==='embedded'||reduced){finish();return;}
  // Return only to a still-visible, unchanged origin; otherwise use the stable fallback.
  let closeTimer:ReturnType<typeof setTimeout>;const limit=new Promise<undefined>(resolve=>{closeTimer=setTimeout(()=>resolve(undefined),120);});void Promise.race([origin?measureMotionRect(origin):Promise.resolve(undefined),limit]).then(rect=>{clearTimeout(closeTimer);if(!alive.current)return;if(!usableDetailOrigin(rect,width,height)||!from||Math.abs(rect!.y-from.y)>8||Math.abs(rect!.width-from.width)>8)setFrom(undefined);progress.value=withTiming(0,{duration:320},done=>{if(done)runOnJS(finish)();});});
 };
 useEffect(()=>{if(reduced){cancelAnimation(progress);progress.value=1;if(closing.current)finish();}},[reduced]);
 const gesture=PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>g.dy>12&&g.dy>Math.abs(g.dx)*1.4,onPanResponderRelease:(_,g)=>{if(g.dy>50||g.vy>.7)close();}});
 const frame=useAnimatedStyle(()=>{const f=detailFrame(progress.value,reduced?undefined:from,target);return {left:f.x,top:f.y,width:f.width,height:f.height,opacity:reduced?1:f.opacity,borderRadius:f.radius,transform:[{scale:reduced?1:f.scale}]};});
 const shade=useAnimatedStyle(()=>({opacity:progress.value*.78}));
 const heroMotion=useAnimatedStyle(()=>({transform:[{translateY:reduced?0:Math.min(36,Math.max(0,scroll.value)*.12)}]}));
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const providerOffers=platformOffers(item.availability??[]);
 const trailerUrl=`https://www.youtube.com/results?search_query=${encodeURIComponent([item.title,item.release_year,'trailer'].filter(Boolean).join(' '))}`;
 const outbound=(url:string)=>Platform.OS==='web'
  ? {href:url,hrefAttrs:{target:'_blank',rel:'noopener noreferrer'}}
  : {onPress:()=>{setLinkError('');void Linking.openURL(url).catch(()=>{if(alive.current)setLinkError('Non riesco ad aprire il link. Riprova tra poco.');});}};
 const heroWidth=presentation==='embedded'?Math.min(width,600):target.width,heroHeight=item.banner_url?Math.min(360,heroWidth*.64):Math.min(520,(heroWidth-32)*1.5);
 const image=posterSource(item.banner_url||item.image_url,item.banner_url?heroWidth:Math.min(heroWidth-32,347),undefined,item.banner_url?'backdrop':'poster');
 const bannerStyle=useAnimatedStyle(()=>({opacity:bannerOpacity.value}));
 const heading=<View style={fontScale>1.3?{paddingHorizontal:20,gap:8}:{position:'absolute',bottom:0,left:20,right:20,gap:8}}><Text accessibilityRole="header" style={{fontFamily:v.font,color:v.colors.text,fontSize:30,lineHeight:35,fontWeight:'700'}}>{item.title}</Text><Text style={{fontFamily:v.font,color:v.colors.text,fontSize:14,lineHeight:21}}>{[item.release_year,duration?`${duration} min${item.content_type==='tv'?'/ep.':''}`:null,...uniqueGenres(item.genres).slice(0,3).map(genreLabel)].filter(Boolean).join(' · ')}</Text></View>;
 const body=<Animated.ScrollView testID="content-detail-scroll" showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScroll={event=>{scroll.value=event.nativeEvent.contentOffset.y;}} contentContainerStyle={{paddingBottom:24,gap:20}}>
  <View testID="content-detail-hero" style={{height:heroHeight,overflow:'hidden',backgroundColor:v.colors.surface}}><Animated.View style={[{position:'absolute',inset:0},heroMotion]}>{item.image_url&&!posterFailed?<Image accessibilityLabel={'Poster di '+item.title} source={{uri:posterSource(item.image_url,Math.min(heroWidth-32,347))}} resizeMode="contain" onError={()=>setPosterFailed(true)} style={{width:'100%',height:'100%'}}/>:<View style={{flex:1,justifyContent:'center',alignItems:'center'}}><Film color={v.colors.muted} size={40}/><Text style={{color:v.colors.muted}}>Poster non disponibile</Text></View>}{item.banner_url&&!failed&&<Animated.View pointerEvents="none" style={[{position:'absolute',inset:0},bannerStyle]}><Image accessibilityLabel={'Artwork di '+item.title} source={{uri:image}} resizeMode="cover" onLoad={()=>{bannerOpacity.value=reduced?1:withTiming(1,{duration:160});}} onError={()=>setFailed(true)} style={{width:'100%',height:'100%'}}/></Animated.View>}</Animated.View><LinearGradient pointerEvents="none" colors={['transparent','rgba(8,9,11,.6)',v.colors.background]} locations={[0,.65,1]} style={{position:'absolute',inset:0}}/>{fontScale<=1.3&&heading}</View>{fontScale>1.3&&heading}
  <View style={{paddingHorizontal:20,gap:20}}>{item.audience_rating!=null&&<Text style={{fontFamily:v.font,fontSize:14,color:v.colors.muted}}>Voto del pubblico: {item.audience_rating.toFixed(1)}/10</Text>}<View style={{gap:8}}><Text numberOfLines={expanded?undefined:5} style={{fontFamily:v.font,color:v.colors.text,fontSize:16,lineHeight:24}}>{item.description||'Trama non disponibile.'}</Text>{item.description?.length>240&&<Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(x=>!x)} style={{minHeight:44,justifyContent:'center',alignSelf:'flex-start'}}><Text style={{color:v.colors.text,fontFamily:v.font}}>{expanded?'Mostra meno':'Leggi la trama'}</Text></Pressable>}</View>
  <View style={{gap:8}}><Text accessibilityRole="header" style={{fontFamily:v.font,color:v.colors.text,fontSize:18,fontWeight:'700'}}>Dove guardarlo</Text>
   {!providerOffers.length&&<Text style={links.muted}>La piattaforma fa la misteriosa. Per ora non sappiamo dove guardarlo.</Text>}
   {providerOffers.map(provider=>{
    const detail=<><PlatformLogo name={provider.name} url={provider.logo}/>
     <View style={links.copy}>
      <Text style={links.title}>{provider.name}</Text>
      <View style={links.modes}>{provider.modes.map(mode=><Text key={mode} style={links.mode}>{mode}</Text>)}</View>
     </View></>;
    return provider.home
     ? <Pressable key={provider.id} testID="provider-offer" accessibilityRole="link" accessibilityLabel={`Apri ${provider.name}, ${provider.modes.join(', ')}`} {...outbound(provider.home)} style={({pressed})=>[links.row,pressed&&links.pressed]}>
       {detail}<ArrowUpRight size={18} color={v.colors.text} aria-hidden/>
      </Pressable>
     : <View key={provider.id} testID="provider-offer" style={links.row}>{detail}</View>;
   })}
  </View>
  <View style={links.actions}>
   {onSave&&<Pressable accessibilityRole="button" accessibilityLabel={saved?'Salvato nel Vault':'Salva nel Vault'} disabled={busy||saved} onPress={onSave} style={links.save}><VaultSeal size={20} state={saved?'saved':saveState}/><Text style={links.title}>{saved?'Salvato':'Salva'}</Text></Pressable>}
   <Pressable accessibilityRole="link" accessibilityLabel="Cerca un trailer su YouTube" {...outbound(trailerUrl)} style={({pressed})=>[links.row,links.trailer,pressed&&links.pressed]}>
    <View testID="youtube-trailer-icon" style={links.youtube}><Youtube size={22} strokeWidth={2} color="#FF516D"/></View>
    <Text style={[links.title,links.copy]}>Cerca trailer su YouTube</Text><ArrowUpRight size={18} color={v.colors.text} aria-hidden/>
   </Pressable>
  </View>
  {!!linkError&&<Text accessibilityRole="alert" style={links.muted}>{linkError}</Text>}
  {children}</View>
 </Animated.ScrollView>;
 if(presentation==='embedded')return <View style={{flexShrink:1,minHeight:0}}>{body}</View>;
 return <Modal onShow={()=>{shown.current=true;enter();}} visible transparent animationType="none" onRequestClose={close}><View style={{flex:1}}><Animated.View pointerEvents="none" style={[{position:'absolute',inset:0,backgroundColor:'#000'},shade]}/><Pressable accessibilityRole="button" accessibilityLabel="Chiudi dettagli" onPress={close} style={{position:'absolute',zIndex:2,left:target.x+target.width-60,top:target.y+2,width:48,height:48,justifyContent:'center',alignItems:'center',borderRadius:24,backgroundColor:'rgba(8,9,11,.82)'}}><X size={22} color={v.colors.text}/></Pressable><Animated.View testID="content-detail-sheet" accessibilityViewIsModal style={[{position:'absolute',overflow:'hidden',backgroundColor:v.colors.background},frame]}><View {...gesture.panHandlers} style={{paddingHorizontal:12,minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><View style={{width:32,height:4,backgroundColor:v.colors.border,borderRadius:2,marginLeft:8}}/></View>{body}</Animated.View></View></Modal>;
}
const links=StyleSheet.create({
 row:{minHeight:48,padding:10,borderRadius:14,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder,flexDirection:'row',alignItems:'center',gap:12},
 pressed:{backgroundColor:v.colors.raised},
 copy:{flex:1,minWidth:0,gap:5},
 title:{fontFamily:v.font,color:v.colors.text,fontSize:15,lineHeight:22,fontWeight:'700'},
 modes:{flexDirection:'row',flexWrap:'wrap',gap:5},
 mode:{fontFamily:v.font,color:v.colors.text,fontSize:12,lineHeight:17,paddingHorizontal:8,paddingVertical:2,borderRadius:10,backgroundColor:v.colors.raised},
 muted:{fontFamily:v.font,color:v.colors.muted},
 actions:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 save:{minHeight:48,paddingHorizontal:16,borderRadius:24,backgroundColor:v.colors.raised,flexDirection:'row',alignItems:'center',gap:8},
 trailer:{paddingVertical:6,alignSelf:'flex-start',flexShrink:1},
 youtube:{width:32,height:32,borderRadius:10,alignItems:'center',justifyContent:'center'},
});
