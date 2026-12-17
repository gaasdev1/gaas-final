import {Component,memo,useEffect,useState,type ReactNode} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import Animated,{cancelAnimation,Easing,useAnimatedStyle,useSharedValue,withDelay,withRepeat,withSequence,withTiming} from 'react-native-reanimated';
import Svg,{G,Path} from 'react-native-svg';
import {type CompanionExpression,companionTiming} from '@/services/companion-expression';
import {GLYPH} from './wordmarkPaths';
import {useBrandMotion} from './useBrandMotion';

const sprites={
 head:require('../../assets/companion/head-v2.png'),
 body:require('../../assets/companion/body-v2.png'),
 hand:require('../../assets/companion/hand-v2.png'),
 face:require('../../assets/companion/face-v2.png'),
 fallback:require('../../assets/companion/fallback-v2.png'),
};
const lime='#D5FF3F';
const happyEyes='M 21 29 Q 27 15 34 29 M 65 29 Q 72 15 79 29';
const attentiveEyes='M 23 25 Q 27 19 31 25 M 68 25 Q 72 19 76 25';
const softEyes='M 21 24 Q 27 33 34 24 M 65 24 Q 72 33 79 24';
const smile='M 43 40 Q 50 48 57 40';
const faces:Record<CompanionExpression,{eyes:string;mouth:string}>={
 greeting:{eyes:happyEyes,mouth:smile},
 neutral:{eyes:happyEyes,mouth:'M 45 42 Q 50 47 55 42'},
 typing:{eyes:attentiveEyes,mouth:'M 46 41 L 54 41'},
 waiting:{eyes:'M 22 25 Q 28 22 33 26 M 66 26 Q 72 22 78 25',mouth:'M 46 43 Q 50 41 54 43'},
 response:{eyes:happyEyes,mouth:'M 41 40 Q 50 52 59 40 M 41 40 L 59 40'},
 suggestions:{eyes:'M 21 30 L 27 21 L 34 30 M 65 30 L 72 21 L 79 30',mouth:'M 40 39 Q 50 53 60 39 M 40 39 L 60 39'},
 empty:{eyes:'M 21 26 Q 25 19 31 23 M 67 22 Q 73 19 79 24',mouth:'M 46 44 Q 51 39 56 43'},
 error:{eyes:softEyes,mouth:'M 43 45 Q 50 38 57 45'},
 uncertain:{eyes:'M 22 24 L 32 24 M 67 24 Q 72 18 77 24',mouth:'M 46 42 L 54 42'},
};

function PlayMark({size}:{size:number}){
 return <Svg width={size} height={size} viewBox="0 0 130 162" accessible={false}><Path d={GLYPH.play} fill={lime}/></Svg>;
}

function StaticCompanion({size,compact}:{size:number;compact:boolean}){
 const [failed,setFailed]=useState(false);
 const width=compact?size:size*.66;
 return <View style={[styles.static,{width:size,height:compact?size*.88:size*.96}]}>
  {failed?<PlayMark size={compact?20:34}/>:<Image source={sprites.fallback} resizeMode="contain" fadeDuration={0} style={{width,height:width*.88}} onError={()=>setFailed(true)}/>}
 </View>;
}

class CompanionBoundary extends Component<{fallback:ReactNode;children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?this.props.fallback:this.props.children;}
}

function Mouth({expression}:{expression:CompanionExpression}){
 return <Svg width="100%" height="100%" viewBox="0 0 100 62" accessible={false}>
  <Path d={faces[expression].mouth} stroke={lime} strokeOpacity={.23} strokeWidth={8} strokeLinecap="round" fill="none"/>
  <Path d={faces[expression].mouth} stroke={lime} strokeWidth={3} strokeLinecap="round" fill="none"/>
 </Svg>;
}

function Eyes({expression}:{expression:CompanionExpression}){
 const eyes=faces[expression].eyes;
 return <Svg width="100%" height="100%" viewBox="0 0 100 62" accessible={false}>
  <G fill="none" strokeLinecap="round" strokeLinejoin="round">
   <Path d={eyes} stroke={lime} strokeOpacity={.23} strokeWidth={12}/>
   <Path d={eyes} stroke={lime} strokeWidth={5}/>
  </G>
 </Svg>;
}

const pose:Record<CompanionExpression,{turn:number;lift:number;wrist:number}>={
 greeting:{turn:-2,lift:-2,wrist:-8},neutral:{turn:0,lift:0,wrist:3},typing:{turn:2,lift:-1,wrist:3},
 waiting:{turn:2,lift:0,wrist:5},response:{turn:-2,lift:-2,wrist:1},suggestions:{turn:-3,lift:-3,wrist:-8},
 empty:{turn:4,lift:1,wrist:6},error:{turn:2,lift:1,wrist:7},uncertain:{turn:-3,lift:1,wrist:2},
};

function CompanionLayers({expression,active,size,compact,simulateMissing}:{
 expression:CompanionExpression;active:boolean;size:number;compact:boolean;simulateMissing:boolean;
}){
 const motion=useBrandMotion(active),target=pose[expression];
 const turn=useSharedValue(0),lift=useSharedValue(0),wrist=useSharedValue(3),blink=useSharedValue(1);
 const [loaded,setLoaded]=useState(0),[failed,setFailed]=useState(false);
 const expected=compact?1:7,ready=(loaded&expected)===expected;
 const scale=size/210;
 useEffect(()=>{
  if(!motion||!ready){
   turn.value=0;lift.value=0;wrist.value=3;blink.value=1;
   return;
  }
  const transition={duration:companionTiming.transition,easing:Easing.out(Easing.cubic)};
  turn.value=withTiming(target.turn,transition);
  lift.value=withTiming(target.lift,transition);
  wrist.value=withTiming(target.wrist,transition);
  blink.value=1;
  if(expression==='greeting'){
   const beat={duration:110,easing:Easing.inOut(Easing.sin)};
   const turnWrist={...beat,duration:(companionTiming.greeting-220)/2};
   wrist.value=withSequence(withTiming(-12,turnWrist),withTiming(12,beat),withTiming(-10,beat),withTiming(3,turnWrist));
  } else if(expression==='waiting'){
   const beat={duration:companionTiming.waitHalf,easing:Easing.inOut(Easing.sin)};
   lift.value=withRepeat(withSequence(withTiming(-2.2,beat),withTiming(.2,beat)),-1);
  } else if(expression==='neutral'){
   const blinkHalf={duration:companionTiming.blink/2};
   blink.value=withDelay(3000,withSequence(withTiming(.11,blinkHalf),withTiming(1,blinkHalf)));
  }
  return ()=>{cancelAnimation(turn);cancelAnimation(lift);cancelAnimation(wrist);cancelAnimation(blink);};
 },[expression,motion,ready,target,turn,lift,wrist,blink]);
 const headStyle=useAnimatedStyle(()=>({transform:[{translateY:lift.value*(compact ? .36 : scale)},{rotate:turn.value+'deg'}]}));
 const wristStyle=useAnimatedStyle(()=>({transform:[{rotate:wrist.value+'deg'}]}));
 const eyeStyle=useAnimatedStyle(()=>({transform:[{scaleY:blink.value}]}));
 if(failed||simulateMissing)return <StaticCompanion size={size} compact={compact}/>;
 function head(){
  return <>
   <Image style={styles.fill} resizeMode="stretch" fadeDuration={0} source={compact?sprites.face:sprites.head} onLoad={()=>setLoaded(value=>value|1)} onError={()=>setFailed(true)}/>
   <View style={styles.display}><Animated.View style={[styles.fill,eyeStyle]}><Eyes expression={expression}/></Animated.View><Mouth expression={expression}/></View>
  </>;
 }
 const layerStyle=ready?styles.fill:[styles.fill,styles.hidden];
 return <View style={{width:size,height:compact?size*.88:202*scale}}>
  {!ready&&<View style={styles.fill}><StaticCompanion size={size} compact={compact}/></View>}
  {compact?<Animated.View style={[layerStyle,headStyle]}>{head()}</Animated.View>:
   <View style={layerStyle}>
    <Animated.View collapsable={false} style={[{position:'absolute',left:147*scale,top:117*scale,width:2,height:2},wristStyle]}>
     <Image source={sprites.hand} resizeMode="stretch" fadeDuration={0} style={{position:'absolute',left:-14*scale,top:-43*scale,width:44*scale,height:48*scale}} onLoad={()=>setLoaded(value=>value|2)} onError={()=>setFailed(true)}/>
    </Animated.View>
    <Image source={sprites.body} resizeMode="stretch" fadeDuration={0} style={{position:'absolute',left:39*scale,top:99*scale,width:119*scale,height:98*scale}} onLoad={()=>setLoaded(value=>value|4)} onError={()=>setFailed(true)}/>
    <View style={{position:'absolute',left:101*scale,top:145*scale}}><PlayMark size={20*scale}/></View>
    <Animated.View style={[{position:'absolute',left:36*scale,top:6*scale,width:126*scale,height:110*scale},headStyle]}>{head()}</Animated.View>
   </View>}
 </View>;
}

export const ChatCompanion=memo(function ChatCompanion({expression,active=true,size=154,compact=false,staticOnly=false,simulateMissing=false}:{
 expression:CompanionExpression;active?:boolean;size?:number;compact?:boolean;staticOnly?:boolean;simulateMissing?:boolean;
}){
 const fallback=<StaticCompanion size={size} compact={compact}/>;
 return <View testID={'chat-companion-'+expression} pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
  <CompanionBoundary fallback={fallback}>{staticOnly?fallback:<CompanionLayers expression={expression} active={active} size={size} compact={compact} simulateMissing={simulateMissing}/>}</CompanionBoundary>
 </View>;
});

const styles=StyleSheet.create({
 fill:{...StyleSheet.absoluteFillObject,width:'100%',height:'100%'},
 hidden:{opacity:0},
 static:{alignItems:'center',justifyContent:'center'},
 display:{position:'absolute',left:'29%',top:'43%',width:'56%',height:'49%',transform:[{rotate:'-14deg'}]},
});
