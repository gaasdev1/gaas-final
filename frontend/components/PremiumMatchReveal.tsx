import {Modal,View,Text,Image,Pressable,ScrollView,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useEffect,useState} from 'react';
import Animated,{useAnimatedStyle} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {Film} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {premiumMatchFrame} from '@/services/cinematic-motion';
import type {Content} from '@/types/content';
import type {MatchCinema} from './MatchCinema';

// Mounted by the actual result component; never changes or submits a choice.
export function PremiumMatchReveal({item,cinema}:{item:Content;cinema:MatchCinema}){
 const {width,height,fontScale}=useWindowDimensions(),[bounds,setBounds]=useState({width:Math.min(width,440)-48,height:height-100}),[failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[item.id]);
 const posterWidth=Math.max(80,Math.min(300,bounds.width*.86,Math.max(120,bounds.height-112*fontScale-72)/1.5)),posterHeight=posterWidth*1.5;
 const darkness=useAnimatedStyle(()=>({opacity:premiumMatchFrame(cinema.elapsed.value).dark*.97}));
 const glow=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.elapsed.value);return {opacity:f.glow,transform:[{scale:.85+.22*f.morph}]};});
 const heading=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.elapsed.value);return {opacity:f.announcement,transform:[{translateY:22*(1-f.announcement)},{scale:.9+.1*f.announcement}]};});
 const surface=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.elapsed.value),p=f.morph;return {width:bounds.width*.94+(posterWidth-bounds.width*.94)*p,height:150+(posterHeight-150)*p,borderRadius:32-14*p,transform:[{perspective:1100},{translateY:18*(1-p)},{rotateY:`${f.rotation}deg`},{rotateZ:`${-5*(1-p)}deg`},{scale:.86+.14*f.announcement}]};});
 const poster=useAnimatedStyle(()=>({opacity:premiumMatchFrame(cinema.elapsed.value).poster}));
 const illumination=useAnimatedStyle(()=>({opacity:1-premiumMatchFrame(cinema.elapsed.value).poster}));
 const sheen=useAnimatedStyle(()=>{const f=premiumMatchFrame(cinema.elapsed.value);return {opacity:f.sheen,transform:[{translateX:(f.sweep*2.8-1.4)*posterWidth},{rotateZ:'-24deg'}]};});
 const caption=useAnimatedStyle(()=>{const p=Math.max(0,Math.min(1,(cinema.elapsed.value-1460)/220));return {opacity:p,transform:[{translateY:12*(1-p)}]};});
 return <Modal visible={cinema.playing&&!cinema.reduced} transparent animationType="none" statusBarTranslucent onRequestClose={cinema.settle}>
  <View testID="premium-match-reveal" accessibilityViewIsModal onAccessibilityEscape={cinema.settle} style={{flex:1}}>
   <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'#030507'},darkness]}/>
   <SafeAreaView style={{flex:1}}><View onLayout={e=>{const width=e.nativeEvent.layout.width-48,height=e.nativeEvent.layout.height-32;if(width>0&&height>0)setBounds(old=>old.width===width&&old.height===height?old:{width,height});}} style={{flex:1,width:'100%',maxWidth:440,alignSelf:'center'}}><ScrollView style={{flex:1,width:'100%'}} contentContainerStyle={{flexGrow:1,paddingHorizontal:24,paddingVertical:16,alignItems:'center',justifyContent:'center',gap:16}}>
    <Animated.View style={[{width:'100%',alignItems:'center'},heading]}><Text accessibilityRole="header" accessibilityLiveRegion="polite" style={{fontFamily:v.font,color:v.colors.text,fontSize:32,lineHeight:38,fontWeight:'800',letterSpacing:1,textAlign:'center'}}>IT'S A MATCH<Text style={{color:v.colors.accent}}>.</Text></Text></Animated.View>
    <View style={{width:'100%',height:Math.max(180,posterHeight+32),alignItems:'center',justifyContent:'center'}}>
     <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',width:posterWidth+12,height:posterHeight+12,borderRadius:44,backgroundColor:v.colors.accent,shadowColor:v.colors.accent,shadowOpacity:.8,shadowRadius:36,shadowOffset:{width:0,height:0}},glow]}/>
     <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',width:posterWidth+90,height:posterHeight+36,borderRadius:999,overflow:'hidden'},glow]}><LinearGradient colors={['rgba(215,255,63,0)','rgba(215,255,63,.3)','rgba(215,255,63,0)']} style={{flex:1}}/></Animated.View>
     <Animated.View testID="premium-match-morph" style={[{overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:v.colors.surface,borderWidth:1,borderColor:'rgba(215,255,63,.45)'},surface]}>
      <Animated.View style={[{position:'absolute',top:0,left:0,right:0,bottom:0},illumination]}><LinearGradient colors={['#E5FF8A',v.colors.accent,'#465B17']} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1}}/></Animated.View>
      <Animated.View style={[{width:posterWidth,height:posterHeight,alignItems:'center',justifyContent:'center'},poster]}>{item.image_url&&!failed?<Image accessibilityLabel={'Poster di '+item.title} source={{uri:item.image_url}} onError={()=>setFailed(true)} resizeMode="contain" style={{width:posterWidth,height:posterHeight}}/>:<View style={{alignItems:'center',padding:16,gap:8}}><Film color={v.colors.muted} size={36}/><Text style={{fontFamily:v.font,color:v.colors.text,textAlign:'center'}}>{item.title}</Text></View>}</Animated.View>
      <Animated.View testID="premium-match-light-sweep" pointerEvents="none" style={[{position:'absolute',width:posterWidth*.6,height:posterHeight*1.8},sheen]}><LinearGradient colors={['rgba(255,255,255,0)','rgba(255,255,255,.95)','rgba(255,255,255,0)']} locations={[0,.5,1]} start={{x:0,y:0}} end={{x:1,y:0}} style={{flex:1}}/></Animated.View>
     </Animated.View>
    </View>
    <Animated.View style={[{width:'100%'},caption]}><Text numberOfLines={2} style={{fontFamily:v.font,color:v.colors.text,fontSize:20,lineHeight:26,fontWeight:'600',textAlign:'center'}}>{item.title}</Text></Animated.View>
    <Pressable accessibilityRole="button" accessibilityLabel="Salta animazione e mostra le proposte" onPress={cinema.settle} style={{minHeight:48,paddingHorizontal:16,justifyContent:'center'}}><Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:14}}>Mostra risultato</Text></Pressable>
   </ScrollView></View></SafeAreaView>
  </View>
 </Modal>;
}
