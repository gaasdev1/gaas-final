import {useEffect,useMemo,useRef,useState} from 'react';
import {Text,View,Pressable,useWindowDimensions} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withDelay,withSpring,withSequence,withTiming,withRepeat,cancelAnimation} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {Sparkles,Compass,Clapperboard,Search,Music} from 'lucide-react-native';
import {useIsFocused} from '@react-navigation/native';
import type {ProfileSummary} from '@/services/profile-data';
import {tasteBubbles,bubbleLayout} from '@/services/profile-universe';
import {visual as v} from '@/config/visual';
import {Section,Sheet,QuietAction,uiStyles as s} from './MobileUI';
import {useReducedMotion,useMotionPreferenceReady} from './Motion';

type Placed=ReturnType<typeof bubbleLayout>['items'][number];
function TasteOrb({item,onOpen}:{item:Placed;onOpen:()=>void}){
 const reduced=useReducedMotion(),ready=useMotionPreferenceReady(),focused=useIsFocused(),entered=useRef(false),driftPlayed=useRef(false);
 const enter=useSharedValue(reduced?1:0),float=useSharedValue(0),press=useSharedValue(1);
 const x=useSharedValue(item.x),y=useSharedValue(item.y),width=useSharedValue(item.width),height=useSharedValue(item.height);
 useEffect(()=>{
  const move=(value:number)=>reduced||!focused?value:withSpring(value,{damping:24,stiffness:220,overshootClamping:true});
  x.value=move(item.x);y.value=move(item.y);width.value=move(item.width);height.value=move(item.height);
  return()=>{for(const value of [x,y,width,height])cancelAnimation(value);};
 },[item.x,item.y,item.width,item.height,reduced,focused]);
 useEffect(()=>{
  if(!ready)return;
  if(reduced){entered.current=true;cancelAnimation(enter);cancelAnimation(float);cancelAnimation(press);enter.value=1;float.value=0;press.value=1;return;}
  if(entered.current)return;
  entered.current=true;enter.value=0;
  enter.value=withDelay(item.order*70,withSpring(1,{damping:14,stiffness:150,mass:.8}));
  return()=>{cancelAnimation(enter);cancelAnimation(float);cancelAnimation(press);};
 },[reduced,ready]);
 useEffect(()=>{
  cancelAnimation(float);float.value=0;
  if(!focused){cancelAnimation(enter);cancelAnimation(press);enter.value=1;press.value=1;}
  // Two quiet cycles, then rest: no permanent animation on an idle Profile.
  if(ready&&focused&&!driftPlayed.current){
   driftPlayed.current=true;
   if(!reduced&&!item.capsule)float.value=withDelay(600+item.order*70,withSequence(withRepeat(withSequence(withTiming(-2,{duration:2600}),withTiming(2,{duration:2600})),2,false),withTiming(0,{duration:800})));
  }
  return()=>cancelAnimation(float);
 },[focused,reduced,ready,item.capsule]);
 const animated=useAnimatedStyle(()=>({left:x.value,top:y.value,width:width.value,height:height.value,opacity:Math.min(1,enter.value*2),transform:[{translateY:float.value},{scale:(.35+.65*enter.value)*press.value}]}));
 const tone=item.support>1?0:/music|romance|drama/.test(item.id)?2:1;
 const colors=[['#354728','#1A251A'],['#293E48','#172028'],['#39314A','#211C2A']] as const;
 const Icon=/anim|fantasy/.test(item.id)?Sparkles:/adventure/.test(item.id)?Compass:/mystery/.test(item.id)?Search:/music/.test(item.id)?Music:Clapperboard;
 return <Animated.View style={[{position:'absolute'},animated]}>
  <Pressable accessibilityRole="button" accessibilityLabel={item.label+'. Scopri il criterio'} onPress={onOpen} onPressIn={()=>{press.value=reduced?1:withTiming(.95,{duration:80});}} onPressOut={()=>{press.value=reduced?1:withSpring(1,{damping:18,stiffness:220});}} style={{flex:1,borderRadius:item.capsule?28:item.width/2,overflow:'hidden',borderWidth:1,borderColor:item.support>1?'#62753B':'#48515A'}}>
   <LinearGradient colors={colors[tone]} style={{flex:1,padding:14,alignItems:'center',justifyContent:'center',gap:8,flexDirection:item.capsule?'row':'column'}}>
    <Icon size={22} strokeWidth={1.8} color={item.support>1?v.colors.accent:'#D7DFE6'}/>
    <Text style={[s.label,{fontSize:15,lineHeight:21,textAlign:'center',flexShrink:1}]}>{item.label}</Text>
   </LinearGradient>
  </Pressable>
 </Animated.View>;
}
export function TasteIdentity({data,owner}:{data:ProfileSummary;owner?:string}){
 const window=useWindowDimensions(),[width,setWidth]=useState(Math.min(588,window.width-32)),[all,setAll]=useState(false),[detail,setDetail]=useState<{label:string;explanation:string}>();
 const bubbles=useMemo(()=>tasteBubbles(data),[data]),layout=useMemo(()=>bubbleLayout(all?bubbles:bubbles.slice(0,6),width,window.fontScale),[all,bubbles,width,window.fontScale]);
 useEffect(()=>{setDetail(undefined);setAll(false);},[owner]);
 return <><Section title="Il tuo universo" action={bubbles.length>6?<QuietAction compact label={all?'Mostra meno':`Altri gusti (${bubbles.length-6})`} onPress={()=>setAll(x=>!x)}/>:undefined}>
  {!bubbles.length?<Text style={s.muted}>Il tuo universo prende forma con i gusti che scegli e i titoli che valuti.</Text>:<View onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{height:layout.height,position:'relative'}}>{layout.items.map(item=><TasteOrb key={(owner??'')+':'+item.id} item={item} onOpen={()=>setDetail(item)}/>)}</View>}
 </Section>{detail&&<Sheet title={detail.label} onClose={()=>setDetail(undefined)}><Text style={s.body}>{detail.explanation}</Text><Text style={s.muted}>La dimensione distingue i gusti dichiarati da quelli sostenuti anche dai giudizi attuali. Non è una classifica.</Text></Sheet>}</>;
}
