import {visual as v} from './visual';

// Only shipped weights: 600/800 are intentionally resolved to real 700 glyphs.
export function textFace(weight:unknown,match=false){
 const value=weight==='bold'?700:Number(weight)||400;
 return {family:match?v.fonts.match:value>=600?v.fonts.bold:value>=500?v.fonts.medium:v.fonts.regular,weight:match||value>=600?'700':value>=500?'500':'400'} as const;
}
