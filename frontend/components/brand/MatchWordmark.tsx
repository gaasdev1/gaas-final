import {useEffect} from 'react';
import Svg,{G,Path} from 'react-native-svg';
import Animated,{cancelAnimation,Easing,type SharedValue,useAnimatedProps,useSharedValue,withDelay,withSequence,withTiming} from 'react-native-reanimated';
import {GLYPH} from './wordmarkPaths';
import {wordmarkPath,wordmarkProgress} from '@/services/brand-motion';
import {visual as v} from '@/config/visual';
import {useBrandMotion} from './useBrandMotion';
const AnimatedPath=Animated.createAnimatedComponent(Path);
// Use the existing reveal clock in GAAS; the fallback clock is only for isolated
// presentation. This component never triggers READY, choice or the seen ledger.
export function MatchWordmark({confirmed,width=110,clock,clockScale=1}:{confirmed:boolean;width?:number;clock?:SharedValue<number>;clockScale?:number}){
 const moving=useBrandMotion(confirmed),progress=useSharedValue(confirmed?2:0);
 useEffect(()=>{cancelAnimation(progress);progress.value=confirmed?2:0;if(moving&&!clock){progress.value=0;progress.value=withDelay(240,withSequence(withTiming(1,{duration:670,easing:Easing.inOut(Easing.cubic)}),withDelay(550,withTiming(2,{duration:640,easing:Easing.inOut(Easing.cubic)}))));}return()=>cancelAnimation(progress);},[confirmed,moving,clock,progress]);
 const animatedProps=useAnimatedProps(()=>({d:wordmarkPath(!confirmed?0:!moving?2:clock?wordmarkProgress(clock.value*clockScale):progress.value)}));
 return <Svg testID="brand-match-wordmark" width={width} height={width*224/704} viewBox="0 0 704 224" accessible accessibilityLabel="GAAS">
  <Path d={GLYPH.g} fill={v.colors.text} fillRule="evenodd"/><G transform="translate(190 0)"><Path d={GLYPH.a} fill={v.colors.text} fillRule="evenodd"/></G><G transform="translate(376 0)"><AnimatedPath animatedProps={animatedProps} fill={v.colors.accent} fillRule="evenodd"/></G><G transform="translate(564 0)"><Path d={GLYPH.s} fill={v.colors.text}/></G>
 </Svg>;
}
