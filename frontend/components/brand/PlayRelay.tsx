import {useEffect} from 'react';
import {View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import Animated,{cancelAnimation,Easing,type SharedValue,useAnimatedStyle,useSharedValue,withRepeat,withTiming} from 'react-native-reanimated';
import {GLYPH} from './wordmarkPaths';
import {visual as v} from '@/config/visual';
import {useBrandMotion} from './useBrandMotion';
function RelayDot({progress,index,size,moving}:{progress:SharedValue<number>;index:number;size:number;moving:boolean}){
 const style=useAnimatedStyle(()=>{const p=moving?.5+.5*Math.sin(2*Math.PI*(progress.value-index*.21)):1;return {opacity:.35+.65*p,transform:[{scale:moving?.86+.14*p:1}]};});
 return <Animated.View style={style}><Svg width={size} height={size} viewBox="0 0 130 162" accessible={false}><Path d={GLYPH.play} fill={v.colors.accent}/></Svg></Animated.View>;
}
export function PlayRelay({pending,size=12,label='Caricamento',motion=true}:{pending:boolean;size?:number;label?:string;motion?:boolean}){
 const moving=useBrandMotion(pending&&motion),progress=useSharedValue(0);
 useEffect(()=>{cancelAnimation(progress);progress.value=0;if(moving)progress.value=withRepeat(withTiming(1,{duration:920,easing:Easing.linear}),-1,false);return()=>cancelAnimation(progress);},[moving,progress]);
 if(!pending)return null;
 return <View testID="brand-play-relay" accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityState={{busy:true}} style={{flexDirection:'row',gap:4,alignItems:'center'}}>{[0,1,2].map(index=><RelayDot key={index} index={index} size={size} moving={moving} progress={progress}/>)}</View>;
}
