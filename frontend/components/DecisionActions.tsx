import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import Animated,{cancelAnimation,interpolateColor,useAnimatedStyle,useSharedValue,withSequence,withTiming} from 'react-native-reanimated';
import {ConsumptionMotionTarget,useCinematicMotion} from './CinematicMotion';
import {MotionPressable,useReducedMotion} from './Motion';
import {useEffect,type ReactNode} from 'react';
import {StyleSheet,View} from 'react-native';
import {X,Heart,Eye} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
function Action({label,disabled,onPress,children,direction}:{direction?:'left'|'right';label:string;disabled:boolean;onPress:()=>void;children:ReactNode}){
 const motion=useCinematicMotion(),reduced=useReducedMotion(),beat=useSharedValue(0);
 const primary=direction==='right';
 const fill=primary?'#253216':v.colors.surface;
 const flash=primary?'#485E22':direction==='left'?'#382329':'#263037';
 useEffect(()=>{cancelAnimation(beat);beat.value=0;return()=>cancelAnimation(beat);},[reduced,beat]);
 const response=useAnimatedStyle(()=>{
  const x=motion?.drag.value??0;
  const drag=Math.min(1,Math.max(0,(direction==='left'?-x:primary?x:0)/160));
  return {backgroundColor:interpolateColor(Math.max(drag,Math.abs(beat.value)),[0,1],[fill,flash])};
 });
 const amplitude=primary ? .18 : direction==='left' ? .07 : .1;
 const iconMotion=useAnimatedStyle(()=>({transform:[{scale:reduced?1:1+beat.value*amplitude}]}));
 const activate=()=>{
  if(!reduced){
   cancelAnimation(beat);
   beat.value=withSequence(withTiming(direction==='left'?-1:1,{duration:70}),withTiming(0,{duration:primary?180:125}));
  }
  onPress();
 };
 return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={activate}
   style={[s.action,primary&&s.primary,disabled&&s.disabled]}>
   <Animated.View style={[s.response,response]}><Animated.View style={iconMotion}>{children}</Animated.View></Animated.View>
 </MotionPressable>;
}
export function DecisionActions({disabled,gestureDisabled=disabled,onDiscard,onInterest,onSave,onWatched,saved=false,saveState='idle'}:{saved?:boolean;saveState?:VaultVisualState;disabled:boolean;gestureDisabled?:boolean;onDiscard:()=>void;onInterest:()=>void;onSave:()=>void;onWatched:()=>void}){
 return <View testID="discover-actions" style={s.group}>
  <View style={s.row}>
   <Action direction="left" label="Scarta per questa ricerca" disabled={gestureDisabled} onPress={onDiscard}><X size={20} color={v.colors.discard}/></Action>
   <Action direction="right" label="Mi interessa guardarlo" disabled={gestureDisabled} onPress={onInterest}><Heart size={26} color={v.colors.accent} fill={v.colors.accent} strokeWidth={v.icon.stroke}/></Action>
   <Action label={saved?'Nel Vault':saveState==='error'?'Controlla nel Vault':'Salva nel Vault'} disabled={disabled||saved} onPress={onSave}><VaultSeal size={20} state={saveState!=='idle'?saveState:saved?'saved':'idle'}/></Action>
   <Action label="Già visto: esprimi un giudizio" disabled={gestureDisabled} onPress={onWatched}><ConsumptionMotionTarget><Eye size={19} color={v.colors.text}/></ConsumptionMotionTarget></Action>
  </View>
 </View>;
}
const s=StyleSheet.create({
 group:{alignItems:'center',gap:4},
 row:{width:'100%',maxWidth:304,flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',gap:6},
 action:{width:48,height:48,borderRadius:24,justifyContent:'center',borderWidth:1,borderColor:'#353940',backgroundColor:v.colors.surface},
 disabled:{opacity:.5},
 response:{width:'100%',height:'100%',borderRadius:32,alignItems:'center',justifyContent:'center'},
 primary:{width:60,height:60,borderRadius:30,borderColor:v.colors.accent,backgroundColor:'#253216',shadowColor:v.colors.accent,shadowOpacity:.3,shadowRadius:10,shadowOffset:{width:0,height:0}},
});
