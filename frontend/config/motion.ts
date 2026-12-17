import {Easing} from 'react-native';

// Design choices, in milliseconds. No interaction waits for these effects.
export const motion={press:110,confirm:180,panel:260,enter:220,content:170,research:310,detailMeasure:32,tab:220,selectionSpring:{damping:22,stiffness:240,overshootClamping:true},matchStep:90,matchDuration:260,
 ease:Easing.out(Easing.cubic),returnSpring:{damping:19,stiffness:230,mass:.8}};
export const revealDelay=(step:number)=>Math.min(Math.max(0,step),5)*motion.matchStep;
