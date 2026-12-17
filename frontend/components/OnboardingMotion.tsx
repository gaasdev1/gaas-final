import {AnimatedText} from '@/components/AnimatedTypography';
import {Text} from '@/components/Typography';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {View,Image,Pressable,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,Easing,cancelAnimation,runOnJS,type SharedValue} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {useIsFocused} from '@react-navigation/native';
import {useMotionPreferenceReady,useReducedMotion} from './Motion';
import {Button,uiStyles as s} from './MobileUI';
import {visual as v} from '@/config/visual';
import {genreLabel} from '@/services/genres';
import type {Content} from '@/types/content';
function useFiniteScene(duration:number){
 const reduced=useReducedMotion(),ready=useMotionPreferenceReady(),focused=useIsFocused(),played=useRef(false),p=useSharedValue(0);
 useEffect(()=>{if(!ready)return;cancelAnimation(p);if(reduced||!focused){if(reduced)played.current=true;p.value=1;return;}if(played.current)return;played.current=true;p.value=0;p.value=withTiming(1,{duration,easing:Easing.linear});return()=>cancelAnimation(p);},[ready,reduced,focused]);
 return {p,reduced};
}
function Artwork({item,index,progress,width}:{item?:Content;index:number;progress:SharedValue<number>;width:number}){
 const foreground=index%3===0,size=foreground?104:68;
 const style=useAnimatedStyle(()=>{const p=progress.value,t=Math.min(1,p*(foreground?1.22:.85)),fade=Math.min(1,p*7)*Math.max(0,Math.min(1,(.87-p)/.22));return {opacity:fade*(foreground?.8:.42),transform:[{translateX:(index%2?1:-1)*(60+index%4*28)*t},{translateY:(foreground?-130:70)*t},{rotate:`${(index%2?1:-1)*(8+10*t)}deg`},{scale:.75+.35*t}]};});
 return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',left:(index%4)*Math.max(40,(width-100)/3)-12,top:25+Math.floor(index/4)*130,width:size,height:size*1.5,borderRadius:12,overflow:'hidden',backgroundColor:'#27362C'},style]}>{item?.image_url?<Image source={{uri:item.image_url}} resizeMode="contain" style={{width:'100%',height:'100%'}}/>:<LinearGradient colors={['#3D5232','#192D37','#0A0D12']} style={{flex:1,borderRadius:index%2?45:12}}/>}</Animated.View>;
}
export function OnboardingIntro({items,onContinue}:{items:Content[];onContinue:()=>void}){
 const {width:windowWidth,fontScale}=useWindowDimensions(),width=Math.min(540,windowWidth-32),{p,reduced}=useFiniteScene(2600);
 const slogan=useAnimatedStyle(()=>({opacity:Math.min(1,p.value*4),transform:[{translateY:reduced?0:24*(1-Math.min(1,p.value*3))}]}));
 const logo=useAnimatedStyle(()=>{const phase=reduced?1:Math.max(0,Math.min(1,(p.value-.62)/.28));return {opacity:phase,transform:[{scale:.7+.3*phase},{translateY:18*(1-phase)}]};});
 const artwork=items.filter(x=>x.image_url).slice(0,5);
 return <View testID="onboarding-intro" style={{width:'100%',maxWidth:540,alignSelf:'center',gap:20}}><View style={{height:fontScale>1.3?undefined:440,minHeight:440,backgroundColor:'#080B0F',borderRadius:28,overflow:'hidden',justifyContent:'center',padding:20}}>{Array.from({length:10},(_,index)=><Artwork key={index} index={index} item={artwork.length?artwork[index%artwork.length]:undefined} progress={p} width={width}/>)}<LinearGradient colors={['transparent','rgba(8,11,15,.75)','#080B0F']} style={{position:'absolute',inset:0}}/><Animated.View style={slogan}><Text style={[s.title,{fontSize:36,lineHeight:42}]}>Meno «che guardiamo?».</Text><Text style={[s.title,{fontSize:36,lineHeight:42,color:v.colors.accent}]}>Più titoli di coda.</Text></Animated.View><AnimatedText style={[{fontFamily:v.font,fontSize:64,fontWeight:'800',color:v.colors.text,letterSpacing:8,marginTop:28},logo]}>GAAS</AnimatedText></View><Button primary label="Continua" onPress={onContinue}/><Pressable accessibilityRole="button" onPress={onContinue} style={{minHeight:44,alignItems:'center',justifyContent:'center'}}><Text style={s.muted}>Salta introduzione</Text></Pressable></View>;
}
export function OnboardingCompletion({genres,categories,onContinue}:{genres:string[];categories:string[];onContinue:()=>void}){
 const {p,reduced}=useFiniteScene(1600),{width,fontScale}=useWindowDimensions(),space=Math.min(480,width-48),labels=[...categories,...genres.slice(0,4)],capsules=fontScale>1.3||labels.some(label=>genreLabel(label).length>18);
 const title=useAnimatedStyle(()=>({opacity:Math.max(0,Math.min(1,(p.value-.7)/.25)),transform:[{translateY:reduced?0:18*(1-Math.min(1,p.value/.9))}]}));
 return <View testID="onboarding-completed" style={{width:'100%',maxWidth:520,alignSelf:'center',gap:24,padding:20}}><View style={{height:capsules?undefined:300,gap:10,alignItems:'center',justifyContent:'center'}}>{labels.map((label,index)=><CompletionShape key={label+index} label={genreLabel(label==='movie'?'Film':label==='tv'?'Serie TV':label)} index={index} count={categories.length+Math.min(4,genres.length)} progress={p} space={space} reduced={reduced} large={capsules}/>)}</View><Animated.View style={[{gap:12},title]}><Text accessibilityRole="header" style={s.title}>Gusti pronti. Popcorn facoltativi.</Text><Text style={s.body}>Si parte dai tuoi gusti. Il divano lo scegli tu.</Text></Animated.View><Button primary label="Inizia a esplorare" onPress={onContinue}/></View>;
}
function CompletionShape({label,index,count,progress,space,reduced,large}:{label:string;index:number;count:number;progress:SharedValue<number>;space:number;reduced:boolean;large:boolean}){
 const style=useAnimatedStyle(()=>{const p=progress.value,entry=Math.min(1,p/.2),converge=Math.max(0,Math.min(1,(p-.18)/.4)),taste=Math.max(0,Math.min(1,(p-.53)/.22));const angle=index*Math.PI*2/Math.max(1,count),radius=Math.min(space*.3,96);return {opacity:entry,backgroundColor: index%2?'#293D44':'#34472C',borderRadius:18+26*taste,transform:[{translateX:reduced?Math.cos(angle)*radius:Math.cos(angle)*(180*(1-converge)+radius*converge)},{translateY:reduced?Math.sin(angle)*radius:Math.sin(angle)*(180*(1-converge)+radius*converge)},{rotate:`${reduced?0:(index%2?30:-30)*(1-taste)}deg`},{scale:reduced?1:.35+.65*entry}]};});
 if(large)return <View style={{width:'100%',padding:14,borderRadius:24,backgroundColor:'#293D32'}}><Text style={s.label}>{label}</Text></View>;
 return <Animated.View style={[{position:'absolute',width:Math.min(88,space*.26),minHeight:Math.min(88,space*.26),padding:8,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'#69754C'},style]}><Text style={[s.label,{textAlign:'center'}]}>{label}</Text></Animated.View>;
}
export function QuestionTransition({step,previous,direction,progress,render}:{step:number;previous:number|undefined;direction:number;progress:SharedValue<number>;render:(step:number,outgoing:boolean)=>ReactNode}){
 const [height,setHeight]=useState(0),[oldHeight,setOldHeight]=useState(0),last=useRef(step);
 useEffect(()=>{if(last.current!==step){setOldHeight(height);last.current=step;}},[step]);
 const incoming=useAnimatedStyle(()=>({opacity:progress.value,transform:[{translateX:40*direction*(1-progress.value)}]}));
 const outgoing=useAnimatedStyle(()=>({opacity:1-progress.value,transform:[{translateX:-40*direction*progress.value}]}));
 return <View style={{position:'relative',minHeight:previous===undefined?undefined:Math.max(height,oldHeight)}}>{previous!==undefined&&<Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={[{position:'absolute',top:0,left:0,right:0},outgoing]}>{render(previous,true)}</Animated.View>}<Animated.View onLayout={e=>setHeight(e.nativeEvent.layout.height)} style={incoming}>{render(step,false)}</Animated.View></View>;
}
export function QuestionStagger({progress,outgoing,index,children}:{progress:SharedValue<number>;outgoing:boolean;index:number;children:ReactNode}){
 const style=useAnimatedStyle(()=>{const p=outgoing?1:Math.max(0,Math.min(1,(progress.value-index*.15)/(1-index*.15)));return {opacity:p,transform:[{translateY:8*(1-p)}]};});
 return <Animated.View style={style}>{children}</Animated.View>;
}
export function useOnboardingQuestions(){
 const reduced=useReducedMotion(),focused=useIsFocused(),[step,setStep]=useState(0),[previous,setPrevious]=useState<number>(),[direction,setDirection]=useState(1),progress=useSharedValue(1),meter=useSharedValue(1/3),lock=useRef(false),alive=useRef(true);
 const settle=()=>{if(!alive.current)return;lock.current=false;setPrevious(undefined);progress.value=1;};
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;cancelAnimation(progress);cancelAnimation(meter);};},[]);
 useEffect(()=>{if(reduced||!focused){cancelAnimation(progress);cancelAnimation(meter);meter.value=(step+1)/3;settle();}},[reduced,focused]);
 function move(next:number){if(lock.current||next<0||next>2||next===step)return;lock.current=true;setDirection(next>step?1:-1);setPrevious(step);setStep(next);progress.value=reduced?1:0;meter.value=reduced?(next+1)/3:withTiming((next+1)/3,{duration:330});if(reduced)settle();else progress.value=withTiming(1,{duration:330},done=>{if(done)runOnJS(settle)();});}
 const bar=useAnimatedStyle(()=>({width:`${meter.value*100}%` as `${number}%`}));
 return {step,previous,direction,progress,bar,move,moving:previous!==undefined};
}
