import {Text} from '@/components/Typography';
import Animated,{useAnimatedStyle,interpolateColor} from 'react-native-reanimated';
import {ConsumptionMotionTarget,useCinematicMotion} from './CinematicMotion';
import {useReducedMotion} from './Motion';
import {MotionPressable} from './Motion';
import {useState,type ReactNode} from 'react';
import {View,Pressable,Platform} from 'react-native';
import {X,Heart,Bookmark,Eye,ThumbsUp,ThumbsDown} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
function Action({label,hint,disabled,onPress,children,size=52,background=v.colors.surface,direction}:{direction?:'left'|'right';label:string;hint:string;disabled:boolean;onPress:()=>void;children:ReactNode;size?:number;background?:string}){
 const motion=useCinematicMotion(),reduced=useReducedMotion();
 const response=useAnimatedStyle(()=>{const x=motion?.drag.value??0,p=Math.min(1,Math.max(0,(direction==='left'?-x:direction==='right'?x:0)/160));return {transform:[{scale:reduced?1:1+p*.12}],backgroundColor:direction?interpolateColor(p,[0,1],[background,direction==='left'?'#382329':'#E4FF86']):background};});
 const [hover,setHover]=useState(false),[focus,setFocus]=useState(false);
 return <Animated.View style={[{alignItems:'center',borderRadius:size/2},response]}><MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} onHoverIn={()=>setHover(true)} onHoverOut={()=>setHover(false)} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} style={{width:size,height:size,borderRadius:size/2,backgroundColor:direction?'transparent':background,alignItems:'center',justifyContent:'center',opacity:disabled?.5:1,borderWidth:1,borderColor:focus?v.colors.accent:v.colors.subtleBorder}}>{children}</MotionPressable>{Platform.OS==='web'&&(hover||focus)&&<View pointerEvents="none" style={{position:'absolute',bottom:size+8,minWidth:100,maxWidth:180,padding:8,borderRadius:8,backgroundColor:v.colors.raised,zIndex:10}}><Text style={{fontFamily:v.font,fontSize:14,color:v.colors.text,textAlign:'center'}}>{hint}</Text></View>}</Animated.View>;
}
export function DecisionActions({disabled,onDiscard,onInterest,onSave,onWatched,saved=false}:{saved?:boolean;disabled:boolean;onDiscard:()=>void;onInterest:()=>void;onSave:()=>void;onWatched:()=>void}){return <View style={{paddingHorizontal:16,paddingTop:6,paddingBottom:4,backgroundColor:v.colors.background}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:16}}>
 <Action direction="left" label="Scarta per questa ricerca" hint="Scarta" disabled={disabled} onPress={onDiscard} size={54} background={v.colors.surface}><X size={25} color={v.colors.discard}/></Action>
 <Action direction="right" label="Mi interessa guardarlo" hint="Mi interessa" disabled={disabled} onPress={onInterest} size={64} background={v.colors.accent}><Heart size={27} color={v.colors.onAccent}/></Action>
 <Action label={saved?'Nel Vault':'Salva nel Vault'} hint={saved?'Già nel Vault':'Salva nel Vault'} disabled={disabled||saved} onPress={onSave}><Bookmark size={22} color={saved?v.colors.accent:v.colors.text} fill={saved?v.colors.accent:'none'}/></Action>
 <Action label="Già visto: esprimi un giudizio" hint="Già visto" disabled={disabled} onPress={onWatched}><ConsumptionMotionTarget><Eye size={22} color={v.colors.text}/></ConsumptionMotionTarget></Action>
 </View></View>;}
