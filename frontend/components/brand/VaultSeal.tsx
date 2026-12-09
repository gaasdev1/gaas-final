import {useEffect} from 'react';
import Svg,{Path} from 'react-native-svg';
import Animated,{cancelAnimation,Easing,useAnimatedProps,useSharedValue,withTiming} from 'react-native-reanimated';
import {vaultShackle} from '@/services/brand-motion';
import {visual as v} from '@/config/visual';
import {useBrandMotion} from './useBrandMotion';
const AnimatedPath=Animated.createAnimatedComponent(Path);
const BODY='M18.7 20.55V9.15M18.7 11.2C17.65 9.75 16.1 9.15 14.35 9.15H9.85C6.5 9.15 5.1 11.25 5.1 14.6C5.1 18.15 7.25 20.4 11.35 20.4C14.65 20.4 17.0 19.45 18.7 17.55';
const KEY='M12.15 12.35a1.2 1.2 0 0 1 .6 2.24l.26 1.1a.4.4 0 0 1-.39.5h-.94a.4.4 0 0 1-.39-.5l.26-1.1a1.2 1.2 0 0 1 .6-2.24Z';
export type VaultVisualState='idle'|'pending'|'saved'|'error';
export function VaultSeal({state,size=22,color=v.colors.text,confirmedColor=v.colors.accent,selected=false}:{state:VaultVisualState;size?:number;color?:string;confirmedColor?:string;selected?:boolean}){
 const moving=useBrandMotion(),open=useSharedValue(0);
 useEffect(()=>{cancelAnimation(open);open.value=moving&&(state==='pending'||state==='saved')?withTiming(state==='pending'?1:0,{duration:state==='pending'?240:300,easing:Easing.out(Easing.cubic)}):state==='pending'||state==='error'?1:0;return()=>cancelAnimation(open);},[moving,state,open]);
 const props=useAnimatedProps(()=>({d:vaultShackle(open.value)}));
 const ink=state==='error'?v.colors.discard:state==='saved'||selected?confirmedColor:color;
 return <Svg testID="brand-vault-seal" width={size} height={size} viewBox="0 0 24 24" accessible={false}><Path d={BODY} stroke={ink} fill="none" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"/><AnimatedPath animatedProps={props} stroke={ink} fill="none" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"/><Path d={KEY} fill={ink}/></Svg>;
}
