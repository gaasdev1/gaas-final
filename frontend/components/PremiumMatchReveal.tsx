import {matchPosterSource} from '@/services/poster-source';
import {Text} from '@/components/Typography';
import {Modal,View,Image,Pressable,ScrollView,useWindowDimensions,Platform,StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import Animated,{useAnimatedStyle,useAnimatedProps,useAnimatedReaction,runOnJS} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import Svg,{Rect} from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import {Film} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {premiumMatchFrame,alignmentCandidateFrame,alignmentLanding,cinematic,type MotionRect} from '@/services/cinematic-motion';
import {MatchWordmark} from './brand/MatchWordmark';
import type {Content} from '@/types/content';
import type {MatchCinema} from './MatchCinema';

const LightRect=Animated.createAnimatedComponent(Rect);
type Props={item:Content;candidates?:Content[];cinema:MatchCinema;posterAvailable?:boolean;candidateIds?:ReadonlySet<string>;target?:MotionRect;actions?:ReactNode};
function Poster({item,available,preparing=false}:{item:Content;available:boolean;preparing?:boolean}){
 const [failed,setFailed]=useState(false);useEffect(()=>setFailed(false),[item.id]);
 if(preparing)return <View accessibilityLabel="Caricamento locandina" style={styles.fallback}><LinearGradient colors={[v.colors.raised,v.colors.surface]} style={StyleSheet.absoluteFill}/></View>;
 return available&&item.image_url&&!failed?<Image accessibilityLabel={'Poster di '+item.title} source={{uri:matchPosterSource(item.image_url)}} onError={()=>setFailed(true)} resizeMode="cover" style={StyleSheet.absoluteFill}/>:<View style={styles.fallback}><Film color={v.colors.muted} size={28}/><Text style={styles.fallbackTitle}>{item.title}</Text></View>;
}
function Candidate({item,side,width,height,cinema,available}:{item:Content;side:number;width:number;height:number;cinema:MatchCinema;available:boolean}){
 const style=useAnimatedStyle(()=>{const f=alignmentCandidateFrame(cinema.preparing?0:cinema.elapsed.value,side,width);return {opacity:f.opacity,transform:[{perspective:1200},{translateX:f.x},{translateY:f.y},{rotateY:f.rotationY+'deg'},{rotateZ:f.rotationZ+'deg'},{scale:f.scale}]};});
 return <Animated.View testID={'match-candidate-'+side} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[styles.card,{width,height},style]}><Poster item={item} available={available} preparing={cinema.preparing}/><View style={[StyleSheet.absoluteFill,{backgroundColor:'rgba(8,9,11,.34)'}]}/></Animated.View>;
}
function MetallicSweep({width,height,cinema}:{width:number;height:number;cinema:MatchCinema}){
 const perimeter=2*(width+height-64)+32*Math.PI;
 const stroke=useAnimatedProps(()=>({strokeDashoffset:-premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value).sweep*perimeter}));
 const rim=useAnimatedStyle(()=>({opacity:premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value).sheen*3}));
 const sweep=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {opacity:f.sheen,transform:[{translateX:(f.sweep*2.8-1.4)*width},{rotateZ:'-24deg'}]};});
 return <>
  <Animated.View testID="premium-match-light-sweep" pointerEvents="none" style={[{position:'absolute',width:width*.4,height:height*1.7,top:-height*.3},sweep]}><LinearGradient colors={['transparent','rgba(244,243,239,.8)','transparent']} locations={[0,.5,1]} start={{x:0,y:0}} end={{x:1,y:0}} style={styles.fill}/></Animated.View>
  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,rim]}><Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}><LightRect animatedProps={stroke} x={.5} y={.5} width={width-1} height={height-1} rx={16} fill="none" stroke={v.colors.accent} strokeWidth={1} strokeLinecap="round" strokeDasharray={[perimeter*.17,perimeter*.83]}/></Svg></Animated.View>
 </>;
}
// One presentation clock; no ranking, selection or application requests.
// Exported scene also permits exact-pose QA without a production debug switch.
export function PerfectAlignmentScene({item,candidates=[],cinema,posterAvailable=true,candidateIds,target,actions}:Props){
 const {width,height,fontScale}=useWindowDimensions(),[bounds,setBounds]=useState({width:Math.min(width,520),height});
 const posterWidth=Math.max(96,Math.min(340,bounds.width*.84,Math.max(240,(bounds.height-240-32*fontScale)/1.5))),posterHeight=posterWidth*1.5;
 const others=candidates.filter(c=>c.id!==item.id).slice(0,2);
 const stage=useRef<View>(null),[center,setCenter]=useState<{x:number;y:number}>();
 useEffect(()=>{let active=true;stage.current?.measureInWindow((x,y,w,h)=>{if(active&&w>0&&h>0)setCenter({x:x+w/2,y:y+h/2});});return()=>{active=false;};},[posterWidth,posterHeight,bounds.width,bounds.height,fontScale]);
 const dim=useAnimatedStyle(()=>({opacity:premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value).dark}));
 const ambient=useAnimatedStyle(()=>({opacity:posterAvailable?premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value).ambient:0,transform:[{scale:1.45}]}));
 const card=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value),landing=alignmentLanding(f.caption,posterWidth,center,target,{width,height:Math.min(height,center?center.y+posterHeight/2+21:height)});return {transform:[{translateX:landing.x},{translateY:18*(1-f.convergence)+landing.y},{scale:(.86+.14*f.convergence)*landing.scale}]};});
 // WebKit can paint the clipped image on the reverse side even with
 // backface-visibility. Only draw the face turned toward the viewer.
 const front=useAnimatedStyle(()=>{const {rotation}=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {opacity:rotation<90?1:0,transform:[{perspective:1200},{rotateY:Math.min(90,rotation)+'deg'}]};});
 const initialPoster=useAnimatedStyle(()=>({opacity:1-premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value).obsidian}));
 const back=useAnimatedStyle(()=>{const {backRotation}=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {opacity:backRotation>=-90?1:0,transform:[{perspective:1200},{rotateY:Math.max(-90,backRotation)+'deg'}]};});
 const edge=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {opacity:f.glow*2.6};});
 const spine=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {opacity:Math.pow(Math.sin(f.rotation*Math.PI/180),8)*.9};});
 const heading=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {transform:[{translateY:(1-f.announcement)*34*fontScale}]};});
 const caption=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.preparing?0:cinema.elapsed.value);return {opacity:f.caption,transform:[{translateY:12*(1-f.caption)}]};});
 const exitStyle=useAnimatedStyle(()=>({opacity:1-(cinema.exit?.value??0)}));
 return <Animated.View testID="premium-match-reveal" accessibilityViewIsModal onAccessibilityEscape={cinema.settle} style={[styles.fill,exitStyle]}>
  <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{backgroundColor:v.colors.background},dim]}/>
  <View pointerEvents="none" style={[StyleSheet.absoluteFill,{alignItems:'center',justifyContent:'center',overflow:'hidden'}]}>{posterAvailable&&item.image_url&&<Animated.View style={[{width:posterWidth+128,height:posterHeight+120,overflow:'hidden',borderRadius:999},ambient]}><Image source={{uri:matchPosterSource(item.image_url)}} blurRadius={28} resizeMode="cover" style={styles.fill}/><LinearGradient colors={[v.colors.background,'transparent',v.colors.background]} locations={[0,.5,1]} style={StyleSheet.absoluteFill}/><LinearGradient colors={[v.colors.background,'transparent',v.colors.background]} locations={[0,.5,1]} start={{x:0,y:0}} end={{x:1,y:0}} style={StyleSheet.absoluteFill}/></Animated.View>}<LinearGradient colors={['rgba(8,9,11,.18)','rgba(8,9,11,0)','rgba(8,9,11,.65)']} locations={[0,.5,1]} style={StyleSheet.absoluteFill}/></View>
  <SafeAreaView style={styles.fill}><View onLayout={e=>{const {width,height}=e.nativeEvent.layout;if(width>0&&height>0)setBounds(old=>old.width===width&&old.height===height?old:{width,height});}} style={styles.shell}>
   <ScrollView style={{flex:1,width:'100%'}} contentContainerStyle={styles.composition}>
    <View pointerEvents="none" style={{minHeight:36,alignItems:'center',justifyContent:'center'}}><MatchWordmark confirmed={cinema.playing&&!cinema.preparing} clock={cinema.elapsed} clockScale={cinematic.revealDuration/cinematic.reveal} width={110}/></View>
    <View accessibilityElementsHidden={cinema.stage<1} importantForAccessibility={cinema.stage<1?'no-hide-descendants':'auto'} aria-hidden={cinema.stage<1} style={{height:32*fontScale,overflow:'hidden',alignItems:'center',justifyContent:'center'}}><Animated.View testID="match-announcement-mask" style={heading}><Text accessibilityRole="header" style={styles.announcement}>IT'S A MATCH<Text style={{color:v.colors.accent}}> ·</Text></Text></Animated.View></View>
    <View ref={stage} collapsable={false} style={{height:posterHeight+42,width:'100%',alignItems:'center',justifyContent:'center'}}>
     {others.map((other,index)=><Candidate key={other.id} item={other} side={index===0?-1:1} width={posterWidth} height={posterHeight} cinema={cinema} available={candidateIds?.has(other.id)??false}/>)}
     <Animated.View testID="premium-match-morph" style={[{width:posterWidth,height:posterHeight},card]}>
      <Animated.View testID="match-metal-front" style={[styles.card,styles.face,{width:posterWidth,height:posterHeight},front]}>
       <LinearGradient colors={[v.colors.raised,v.colors.surface,v.colors.background]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
       <Animated.View style={[StyleSheet.absoluteFill,initialPoster]}><Poster item={item} available={posterAvailable} preparing={cinema.preparing}/></Animated.View>
       <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,{borderRadius:16,borderWidth:1,borderColor:v.colors.accent},edge]}/>
      </Animated.View>
      <Animated.View testID="match-poster-back" style={[styles.card,styles.face,{width:posterWidth,height:posterHeight},back]}>
       <Poster item={item} available={posterAvailable} preparing={cinema.preparing}/><MetallicSweep width={posterWidth} height={posterHeight} cinema={cinema}/>
      </Animated.View>
      <Animated.View testID="match-lit-edge" pointerEvents="none" style={[{position:'absolute',left:posterWidth/2-1,top:1,bottom:1,width:2,borderRadius:1,backgroundColor:v.colors.accent,shadowColor:v.colors.accent,shadowOpacity:.65,shadowRadius:9,shadowOffset:{width:0,height:0}},spine]}/>
     </Animated.View>
    </View>
    <Animated.View pointerEvents={cinema.stage>=4?'auto':'none'} accessibilityElementsHidden={cinema.stage<4} importantForAccessibility={cinema.stage<4?'no-hide-descendants':'auto'} aria-hidden={cinema.stage<4} style={[{width:'100%',alignItems:'center',gap:16},caption]}><Text numberOfLines={2} style={styles.title}>{item.title}</Text><View style={{width:'100%',maxWidth:360,minHeight:actions?48*fontScale:0}}>{cinema.stage>=4?actions:null}</View></Animated.View>
    <Pressable accessibilityRole="button" accessibilityLabel="Salta animazione e mostra le proposte" onPress={cinema.settle} style={styles.skip}><Text style={styles.skipText}>Mostra risultato</Text></Pressable>
   </ScrollView>
  </View></SafeAreaView>
 </Animated.View>;
}
export function PremiumMatchReveal(props:Props){
 const {cinema}=props,active=useRef(false),hapticDone=useRef(false);active.current=cinema.playing&&!cinema.reduced;
 useEffect(()=>()=>{active.current=false;},[]);
 const haptic=()=>{if(!active.current||hapticDone.current||Platform.OS==='web')return;hapticDone.current=true;void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(()=>{});};
 useAnimatedReaction(()=>cinema.elapsed.value,(now,before)=>{if(before!==null&&before<1100&&now>=1100&&now<1350)runOnJS(haptic)();},[]);
 return <Modal visible={(cinema.playing||cinema.preparing)&&!cinema.reduced} transparent animationType="none" statusBarTranslucent onRequestClose={cinema.settle}><PerfectAlignmentScene {...props}/></Modal>;
}
const styles=StyleSheet.create({
 fill:{flex:1},shell:{flex:1,width:'100%',maxWidth:520,alignSelf:'center'},composition:{flexGrow:1,paddingHorizontal:20,paddingVertical:16,alignItems:'center',justifyContent:'center',gap:12},
 card:{position:'absolute',borderRadius:16,overflow:'hidden',backgroundColor:v.colors.raised,borderWidth:1,borderColor:'rgba(244,243,239,.18)'},face:{top:0,left:0},
 announcement:{fontFamily:v.font,color:v.colors.text,fontWeight:'700',fontSize:16,lineHeight:24,letterSpacing:3,textAlign:'center'},title:{fontFamily:v.font,color:v.colors.text,fontWeight:'700',fontSize:30,lineHeight:36,textAlign:'center'},
 fallback:{flex:1,alignItems:'center',justifyContent:'center',padding:16,gap:12},fallbackTitle:{fontFamily:v.font,color:v.colors.text,fontSize:16,lineHeight:22,textAlign:'center'},
 skip:{minHeight:48,paddingHorizontal:16,justifyContent:'center'},skipText:{fontFamily:v.font,color:v.colors.muted,fontSize:13,lineHeight:18},
});
