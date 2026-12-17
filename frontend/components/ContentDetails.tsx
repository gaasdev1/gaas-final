import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {Text} from './Typography';
import {useEffect,useRef,useState,type ReactNode,type RefObject} from 'react';
import {View,Image,Pressable,Modal,PanResponder,Linking,Platform,StyleSheet,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,useAnimatedScrollHandler,withTiming,cancelAnimation,runOnJS,type SharedValue} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import {ArrowUpRight,BookOpen,CalendarDays,ChevronDown,ChevronUp,Clock,Film,MonitorPlay,Sparkles,Star,X,Youtube} from 'lucide-react-native';
import {visual as v,genreLabel} from '@/config/visual';
import {uniqueGenres} from '@/services/genres';
import {discoveryPosterSource,posterSource} from '@/services/poster-source';
import {coverSourceWidth} from '@/services/discovery-layout';
import {detailFrame,usableDetailOrigin} from '@/services/detail-motion';
import {measureMotionRect} from './CinematicMotion';
import type {MotionRect} from '@/services/cinematic-motion';
import type {Content} from '@/types/content';
import {useReducedMotion} from './Motion';
import {motion} from '@/config/motion';
import {PlatformLogo} from './PlatformLogo';
import {availabilityDate,availabilityNote,availableOffers,platformOffers} from '@/config/platforms';
export function ContentDetails({item,reasons=[],onClose,children,presentation,introProgress,origin,onSave,saved=false,busy=false,saveState='idle',enterDuration=420}:{item:Content;reasons?:string[];saveState?:VaultVisualState;onClose:()=>void;children?:ReactNode;presentation?:'embedded';introProgress?:SharedValue<number>;origin?:RefObject<View>;onSave?:()=>void;saved?:boolean;busy?:boolean;enterDuration?:number}){
 const {width,height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets(),reduced=useReducedMotion(),progress=useSharedValue(presentation==='embedded'?1:0),scroll=useSharedValue(0),bannerOpacity=useSharedValue(0);
 const [from,setFrom]=useState<MotionRect>(),[expanded,setExpanded]=useState(false),[failed,setFailed]=useState(false),[posterFailed,setPosterFailed]=useState(false);
 const [linkError,setLinkError]=useState('');
 const reducedNow=useRef(reduced);reducedNow.current=reduced;
 const shown=useRef(false),prepared=useRef(false),entered=useRef(false),enterTimer=useRef<ReturnType<typeof setTimeout>>();
 const closing=useRef(false),alive=useRef(true),callback=useRef(onClose);callback.current=onClose;
 const target={x:(width-Math.min(width-16,640))/2,y:Math.max(8,insets.top),width:Math.min(width-16,640),height:height-Math.max(8,insets.top)-Math.max(8,insets.bottom)};
 const enter=()=>{if(!shown.current||!prepared.current||entered.current||closing.current||!alive.current)return;entered.current=true;enterTimer.current=setTimeout(()=>{if(!closing.current&&alive.current){progress.value=0;progress.value=reducedNow.current?1:withTiming(1,{duration:enterDuration});}},16);};
 useEffect(()=>{alive.current=true;if(presentation==='embedded')return;
  let timer:ReturnType<typeof setTimeout>;const bounded=new Promise<undefined>(resolve=>{timer=setTimeout(()=>resolve(undefined),motion.detailMeasure);});
  void Promise.race([origin?measureMotionRect(origin):Promise.resolve(undefined),bounded]).then(rect=>{clearTimeout(timer);if(!alive.current||closing.current)return;setFrom(usableDetailOrigin(rect,width,height)?rect:undefined);prepared.current=true;enter();});
  return()=>{alive.current=false;clearTimeout(timer);clearTimeout(enterTimer.current);cancelAnimation(progress);};
 },[]);
 const finish=()=>{if(alive.current)callback.current();};
 const close=()=>{if(closing.current)return;closing.current=true;
  if(presentation==='embedded'||reduced){finish();return;}
  // Return only to a still-visible, unchanged origin; otherwise use the stable fallback.
  let closeTimer:ReturnType<typeof setTimeout>;const limit=new Promise<undefined>(resolve=>{closeTimer=setTimeout(()=>resolve(undefined),motion.detailMeasure);});void Promise.race([origin?measureMotionRect(origin):Promise.resolve(undefined),limit]).then(rect=>{clearTimeout(closeTimer);if(!alive.current)return;if(!usableDetailOrigin(rect,width,height)||!from||Math.abs(rect!.y-from.y)>8||Math.abs(rect!.width-from.width)>8)setFrom(undefined);progress.value=withTiming(0,{duration:320},done=>{if(done)runOnJS(finish)();});});
 };
 useEffect(()=>{if(reduced){cancelAnimation(progress);progress.value=1;if(closing.current)finish();}},[reduced]);
 const gesture=PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>g.dy>12&&g.dy>Math.abs(g.dx)*1.4,onPanResponderRelease:(_,g)=>{if(g.dy>50||g.vy>.7)close();}});
 const frame=useAnimatedStyle(()=>{const f=detailFrame(progress.value,reduced?undefined:from,target);return {left:f.x,top:f.y,width:f.width,height:f.height,opacity:reduced?1:f.opacity,borderRadius:f.radius,transform:[{scale:reduced?1:f.scale}]};});
 const shade=useAnimatedStyle(()=>({opacity:progress.value*.78}));
 const heroMotion=useAnimatedStyle(()=>({transform:[{translateY:reduced?0:Math.min(36,Math.max(0,scroll.value)*.12)}]}));
 const onScroll=useAnimatedScrollHandler(event=>{scroll.value=event.contentOffset.y;});
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const providerOffers=platformOffers(availableOffers(item));
 const trailerUrl=`https://www.youtube.com/results?search_query=${encodeURIComponent([item.title,item.release_year,'trailer'].filter(Boolean).join(' '))}`;
 const outbound=(url:string)=>Platform.OS==='web'
  ? {href:url,hrefAttrs:{target:'_blank',rel:'noopener noreferrer'}}
  : {onPress:()=>{setLinkError('');void Linking.openURL(url).catch(()=>{if(alive.current)setLinkError('Non riesco ad aprire il link. Riprova tra poco.');});}};
 const heroWidth=presentation==='embedded'?Math.min(width,600):target.width;
 const hasArt=Boolean((item.banner_url&&!failed)||(item.image_url&&!posterFailed));
 const heroHeight=hasArt?(item.banner_url&&!failed?Math.min(360,heroWidth*.78):Math.min(440,heroWidth*1.04)):(fontScale>1.3?138:200);
 const banner=posterSource(item.banner_url,coverSourceWidth(heroWidth,heroHeight,16/9),2,'backdrop');
 const poster=discoveryPosterSource(item.image_url,heroWidth,heroHeight);
 const bannerStyle=useAnimatedStyle(()=>({opacity:bannerOpacity.value}));
 const genres=uniqueGenres(item.genres).slice(0,3).map(genreLabel);
 const heading=<View style={[links.heading,fontScale<=1.3&&links.headingOnArt]}>
  <View style={links.kind}><Film size={14} color={v.colors.accent} aria-hidden/><Text style={links.medium}>{item.content_type==='tv'?'Serie TV':'Film'}</Text></View>
  <Text accessibilityRole="header" style={links.heroTitle}>{item.title}</Text>
  <View style={links.tags}>
   {!!item.release_year&&<View style={links.fact}><CalendarDays size={14} color="#A1BCD3" aria-hidden/><Text style={links.factText}>{item.release_year}</Text></View>}
   {!!duration&&<View style={links.fact}><Clock size={14} color="#A1BCD3" aria-hidden/><Text style={links.factText}>{duration} min{item.content_type==='tv'?'/ep.':''}</Text></View>}
   {item.audience_rating!=null&&<View style={links.fact} accessible accessibilityLabel={'Voto del pubblico '+item.audience_rating.toFixed(1)+' su 10'}>
    <Star size={14} color="#EAC481" aria-hidden/><Text style={links.factText}>{item.audience_rating.toFixed(1)}/10</Text>
   </View>}
  </View>
  {!!genres.length&&<Text style={links.genres}>{genres.join(' · ')}</Text>}
 </View>;
 const body=<Animated.ScrollView testID="content-detail-scroll" style={presentation==='embedded'?undefined:links.scroll} showsVerticalScrollIndicator={false} scrollEventThrottle={16}
  onScroll={reduced?undefined:onScroll}
  contentContainerStyle={[links.scrollBody,{paddingBottom:presentation==='embedded'?20:Math.max(20,insets.bottom)}]}>
  <View testID="content-detail-hero" style={[links.hero,{minHeight:heroHeight}]}>
   <Animated.View style={[StyleSheet.absoluteFillObject,heroMotion]}>
    {poster&&!posterFailed?<Image accessibilityLabel={'Poster di '+item.title} source={{uri:poster}} resizeMode="cover" onError={()=>setPosterFailed(true)} style={links.image}/>:!banner||failed?<View style={links.placeholder}><Film color="#7693A7" size={44} strokeWidth={1.4}/></View>:null}
    {!!banner&&!failed&&<Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,bannerStyle]}>
     <Image accessibilityLabel={'Artwork di '+item.title} source={{uri:banner}} resizeMode="cover" onLoad={()=>{bannerOpacity.value=reduced?1:withTiming(1,{duration:160});}} onError={()=>setFailed(true)} style={links.image}/>
    </Animated.View>}
   </Animated.View>
   <LinearGradient pointerEvents="none" colors={['rgba(8,9,11,.17)','rgba(8,9,11,.57)',v.colors.background]} locations={[0,.52,1]} style={StyleSheet.absoluteFillObject}/>
   {fontScale<=1.3&&heading}
  </View>
  {fontScale>1.3&&heading}
  <View style={links.body}>
   <View style={links.actions}>
    {onSave&&<Pressable accessibilityRole="button" accessibilityLabel={saved?'Salvato nel Vault':saveState==='error'?'Controlla nel Vault':'Salva nel Vault'}
      accessibilityState={{disabled:busy||saved||saveState==='pending',busy:saveState==='pending'}} disabled={busy||saved||saveState==='pending'}
      onPress={onSave} style={({pressed})=>[links.action,links.save,saved&&links.saved,pressed&&links.pressed]}>
     <VaultSeal size={20} state={saved?'saved':saveState}/><Text style={links.actionLabel}>{saved?'Nel Vault':saveState==='pending'?'Salvataggio…':saveState==='error'?'Controlla nel Vault':'Salva nel Vault'}</Text>
    </Pressable>}
    <Pressable accessibilityRole="link" accessibilityLabel="Cerca un trailer su YouTube" {...outbound(trailerUrl)}
      style={({pressed})=>[links.action,links.trailer,pressed&&links.pressed]}>
     <View testID="youtube-trailer-icon" style={links.youtube}><Youtube size={20} strokeWidth={2} color="#FF7187"/></View>
     <Text style={links.actionLabel}>Trailer</Text><ArrowUpRight size={15} color={v.colors.muted} aria-hidden/>
    </Pressable>
   </View>
   {!!linkError&&<Text accessibilityRole="alert" style={links.linkError}>{linkError}</Text>}
   <View style={links.section}>
    <DetailHeading title="Trama" icon={<BookOpen color="#C4A5FC" size={17} strokeWidth={1.7}/>}/>
    <Text numberOfLines={expanded?undefined:5} style={links.synopsis}>{item.description||'Trama non disponibile.'}</Text>
    {item.description?.length>240&&<Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(current=>!current)}
      style={({pressed})=>[links.expand,pressed&&links.pressed]}>
     <Text style={links.expandLabel}>{expanded?'Mostra meno':'Leggi la trama'}</Text>
     {expanded?<ChevronUp size={16} color={v.colors.accent}/>:<ChevronDown size={16} color={v.colors.accent}/>}
    </Pressable>}
   </View>
   <View style={links.section}>
    <DetailHeading title="Dove guardarlo" icon={<MonitorPlay color="#8BCFFF" size={17} strokeWidth={1.7}/>}/>
    {!providerOffers.length&&<Text style={links.muted}>{availabilityNote(item)}</Text>}
    {providerOffers.map(provider=>{
     const date=availabilityDate(provider.checkedAt);
     const detail=<><PlatformLogo name={provider.name} url={provider.logo}/>
      <View style={links.copy}>
       <Text style={links.provider}>{provider.name}</Text>
       <View style={links.tags}>{provider.modes.map(mode=><Text key={mode} style={links.mode}>{mode}</Text>)}</View>
       <Text style={links.muted}>{[provider.region,date?'Verificato il '+date:undefined].filter(Boolean).join(' · ')}</Text>
      </View></>;
     return provider.home
      ? <Pressable key={provider.id} testID="provider-offer" accessibilityRole="link" accessibilityLabel={'Apri '+provider.name+', '+provider.modes.join(', ')}
        {...outbound(provider.home)} style={({pressed})=>[links.row,pressed&&links.pressed]}>
        {detail}<ArrowUpRight size={17} color="#8BCFFF" aria-hidden/>
       </Pressable>
      : <View key={provider.id} testID="provider-offer" style={links.row}>{detail}</View>;
    })}
   </View>
   {!!reasons.length&&<View style={[links.section,links.reason]}>
    <LinearGradient pointerEvents="none" colors={['#212B15',v.colors.surface]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFillObject}/>
    <DetailHeading title="Perché questo titolo" icon={<Sparkles size={17} strokeWidth={1.7} color={v.colors.accent}/>}/>
    {reasons.map(reason=><Text key={reason} style={links.synopsis}>{reason}</Text>)}
   </View>}
   {children}
  </View>
 </Animated.ScrollView>;
 if(presentation==='embedded')return <View style={{flexShrink:1,minHeight:0}}>{body}</View>;
 return <Modal onShow={()=>{shown.current=true;enter();}} visible transparent animationType="none" onRequestClose={close}>
  <View style={{flex:1}}>
   <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{backgroundColor:'#000'},shade]}/>
   <Animated.View testID="content-detail-sheet" accessibilityViewIsModal style={[links.sheet,frame]}>
    {body}
    <View pointerEvents="box-none" style={links.detailBar}>
     <View {...gesture.panHandlers} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={links.pull}><View style={links.handle}/></View>
     <Pressable accessibilityRole="button" accessibilityLabel="Chiudi dettagli" onPress={close} style={({pressed})=>[links.close,pressed&&links.pressed]}><X size={22} color={v.colors.text}/></Pressable>
    </View>
   </Animated.View>
  </View>
 </Modal>;
}
function DetailHeading({title,icon}:{title:string;icon:ReactNode}){
 return <View style={links.sectionHeading}><View style={links.sectionIcon}>{icon}</View>
  <Text accessibilityRole="header" style={links.sectionTitle}>{title}</Text>
 </View>;
}

const links=StyleSheet.create({
 sheet:{position:'absolute',overflow:'hidden',backgroundColor:v.colors.background,borderWidth:1,borderColor:'#363D43'},
 scroll:{flex:1,minHeight:0},
 scrollBody:{gap:10},
 hero:{justifyContent:'flex-end',overflow:'hidden',backgroundColor:'#101C24'},
 image:{width:'100%',height:'100%'},
 placeholder:{flex:1,justifyContent:'center',alignItems:'center',paddingBottom:30},
 heading:{paddingHorizontal:17,gap:7},
 headingOnArt:{paddingTop:68,paddingBottom:8},
 kind:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:9,paddingVertical:4,
  borderRadius:14,backgroundColor:'#202819',borderWidth:1,borderColor:'#445333'},
 medium:{fontSize:12,lineHeight:17,fontWeight:'700',color:v.colors.accent},
 heroTitle:{color:v.colors.text,fontSize:32,lineHeight:38,fontWeight:'700'},
 tags:{flexDirection:'row',flexWrap:'wrap',gap:6},
 fact:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:4,borderRadius:12,
  backgroundColor:'#141C24',borderWidth:1,borderColor:'#374650'},
 factText:{color:v.colors.text,fontSize:12,lineHeight:17,fontWeight:'700'},
 genres:{color:'#BFC6CE',fontSize:13,lineHeight:19},
 body:{paddingHorizontal:14,gap:12},
 section:{padding:13,gap:10,borderRadius:18,borderWidth:1,borderColor:'#282D34',backgroundColor:v.colors.surface},
 reason:{borderColor:'#445333',overflow:'hidden'},
 sectionHeading:{flexDirection:'row',alignItems:'center',gap:9},
 sectionIcon:{backgroundColor:v.colors.raised,width:32,height:32,borderRadius:11,justifyContent:'center',alignItems:'center'},
 sectionTitle:{color:v.colors.text,fontSize:17,lineHeight:23,fontWeight:'700',flex:1},
 synopsis:{color:v.colors.text,fontSize:15,lineHeight:23},
 expand:{minHeight:44,alignSelf:'flex-start',alignItems:'center',flexDirection:'row',gap:5,paddingHorizontal:8,borderRadius:12},
 expandLabel:{color:v.colors.accent,fontSize:13,fontWeight:'700',flexShrink:1},
 detailBar:{position:'absolute',top:0,left:0,right:0,padding:10,alignItems:'flex-end'},
 pull:{position:'absolute',top:0,left:'36%',right:'36%',height:44,alignItems:'center',justifyContent:'center'},
 handle:{width:28,height:4,borderRadius:2,backgroundColor:'rgba(244,243,239,.58)'},
 close:{width:48,height:48,justifyContent:'center',alignItems:'center',borderRadius:24,backgroundColor:'#11161E',borderWidth:1,borderColor:'#464E58'},
 row:{minHeight:52,padding:10,borderRadius:14,backgroundColor:'#141C24',borderWidth:1,borderColor:'#2C3945',flexDirection:'row',alignItems:'center',gap:10},
 pressed:{opacity:.76},
 copy:{flex:1,minWidth:0,gap:5},
 provider:{color:v.colors.text,fontSize:15,lineHeight:21,fontWeight:'700'},
 mode:{color:'#CFE1F0',fontSize:12,lineHeight:17,paddingHorizontal:8,paddingVertical:3,borderRadius:12,backgroundColor:'#202E3B'},
 muted:{color:v.colors.muted,fontSize:13,lineHeight:19},
 linkError:{color:v.colors.discard,fontSize:13,lineHeight:19},
 actions:{flexDirection:'row',gap:8,flexWrap:'wrap'},
 action:{minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:11,paddingVertical:8,
  borderRadius:17,borderWidth:1,flexDirection:'row',gap:7,maxWidth:'100%'},
 actionLabel:{color:v.colors.text,fontSize:14,lineHeight:20,fontWeight:'700',flexShrink:1},
 save:{flexGrow:1,backgroundColor:'#1E2817',borderColor:'#485B33'},
 saved:{backgroundColor:v.colors.raised,borderColor:v.colors.subtleBorder},
 trailer:{flexGrow:1,backgroundColor:'#20181D',borderColor:'#4D343F'},
 youtube:{width:26,height:26,borderRadius:8,alignItems:'center',justifyContent:'center'},
});
