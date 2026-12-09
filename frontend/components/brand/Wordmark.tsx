import React from 'react';
import Svg,{G,Path} from 'react-native-svg';
import {GLYPH} from './wordmarkPaths';
import {BRAND_COLORS} from './BrandIcon';
export function Wordmark({width=180,resolved=false,ink=BRAND_COLORS.ivory,accent=BRAND_COLORS.accent}:{width?:number;resolved?:boolean;ink?:string;accent?:string}) {
 const vw=resolved?704:660;
 return <Svg width={width} height={width*224/vw} viewBox={`0 0 ${vw} 224`} accessible accessibilityLabel="GAAS">
   <Path d={GLYPH.g} fill={ink} fillRule="evenodd"/>
   <G transform="translate(190 0)"><Path d={GLYPH.a} fill={ink} fillRule="evenodd"/></G>
   <G transform="translate(376 0)"><Path d={resolved?GLYPH.a:GLYPH.play} fill={accent} fillRule="evenodd"/></G>
   <G transform={`translate(${resolved?564:520} 0)`}><Path d={GLYPH.s} fill={ink}/></G>
 </Svg>
}
