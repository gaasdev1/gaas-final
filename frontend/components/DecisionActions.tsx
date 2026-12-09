import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import Animated,{useAnimatedStyle,interpolateColor} from 'react-native-reanimated';
import {ConsumptionMotionTarget,useCinematicMotion} from './CinematicMotion';
import {MotionPressable,useReducedMotion} from './Motion';
import type {ReactNode} from 'react';
import {StyleSheet,View} from 'react-native';
import {X,Heart,Eye} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
function Action({label,disabled,onPress,children,background=v.colors.surface,direction}:{direction?:'left'|'right';label:string;disabled:boolean;onPress:()=>void;children:ReactNode;background?:string}){
 const motion=useCinematicMotion(),reduced=useReducedMotion();
 const response=useAnimatedStyle(()=>{const x=motion?.drag.value??0,p=Math.min(1,Math.max(0,(direction==='left'?-x:direction==='right'?x:0)/160));return {transform:[{scale:reduced?1:1+p*.12}],backgroundColor:direction?interpolateColor(p,[0,1],[background,direction==='left'?'#382329':'#E4FF86']):background};});
 return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
   style={[s.action,disabled&&s.disabled]}>
   <Animated.View style={[s.icon,direction==='right'&&s.interestIcon,response]}>{children}</Animated.View>
 </MotionPressable>;
}
export function DecisionActions({disabled,onDiscard,onInterest,onSave,onWatched,saved=false,saveState='idle',status}:{saved?:boolean;saveState?:VaultVisualState;status?:ReactNode;disabled:boolean;onDiscard:()=>void;onInterest:()=>void;onSave:()=>void;onWatched:()=>void}){
 return <View testID="discover-actions" style={s.group}>
  <View style={s.row}>
   <Action direction="left" label="Scarta per questa ricerca" disabled={disabled} onPress={onDiscard}><X size={20} color={v.colors.discard}/></Action>
   <Action direction="right" label="Mi interessa guardarlo" disabled={disabled} onPress={onInterest} background={v.colors.accent}><Heart size={22} color={v.colors.onAccent}/></Action>
   <Action label={saved?'Nel Vault':'Salva nel Vault'} disabled={disabled||saved} onPress={onSave}><VaultSeal size={20} state={saveState!=='idle'?saveState:saved?'saved':'idle'}/></Action>
   <Action label="Già visto: esprimi un giudizio" disabled={disabled} onPress={onWatched}><ConsumptionMotionTarget><Eye size={19} color={v.colors.text}/></ConsumptionMotionTarget></Action>
  </View>
  {status}
 </View>;
}
const s=StyleSheet.create({
 group:{alignItems:'center',gap:4},
 row:{width:'100%',maxWidth:264,flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',gap:4},
 action:{minWidth:44,minHeight:48,borderRadius:24,justifyContent:'center'},
 disabled:{opacity:.5},
 icon:{width:44,height:44,borderRadius:22,borderWidth:1,borderColor:v.colors.subtleBorder,alignItems:'center',justifyContent:'center'},
 interestIcon:{width:48,height:48,borderRadius:24,borderColor:v.colors.accent},
});
