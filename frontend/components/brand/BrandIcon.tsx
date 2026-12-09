import React from 'react';
import Svg, {G, Path} from 'react-native-svg';
export type BrandIconName = 'discover' | 'forYou' | 'vault' | 'profile';
export type BrandIconProps = {name: BrandIconName; size?: number; color?: string};
export const BRAND_COLORS = {background:'#08090B',surface:'#101216',raised:'#191C22',border:'#30343B',ivory:'#F4F3EF',muted:'#9298A3',accent:'#D5FF3F'} as const;
const definitions = {
  "discover": [
    "translate(0 -0.65)",
    [
      {
        "d": "M18.5 10.35C15.85 12.25 11.8 14.7 8.7 15.5C6.35 16.15 4.95 14.45 4.95 10.35C4.95 6.25 6.35 4.55 8.7 5.2C11.8 6 15.1 7.9 17.55 9.2Q19.1 10.1 19.1 12.15V15.55C19.1 19.35 16.4 21.3 12.65 21.3C10.25 21.3 8.55 20.45 7 19.2"
      }
    ]
  ],
  "forYou": [
    "translate(0 -0.1)",
    [
      {
        "d": "M18.55 20.5V6.05Q18.55 5.05 17.8 5.7L16.25 7.05Q15.8 7.45 15.4 6.85L13.75 4.35Q13.22 3.55 12.7 4.35L10.95 6.9Q10.6 7.4 10.1 7L8.6 5.8Q7.8 5.15 7.85 6.25L8.12 8.8Q8.2 9.5 7.6 10.05C6.15 11.5 5.5 13.05 5.5 14.9C5.5 18.4 8.45 20.65 12.05 20.65C14.55 20.65 16.65 19.75 18.55 17.85M7.6 10.05C9 8.65 10.75 8.25 12.75 8.35C15.1 8.45 17.1 9.3 18.55 10.8"
      }
    ]
  ],
  "vault": [
    "translate(0 0)",
    [
      {
        "d": "M18.7 20.55V9.15C18.7 5.45 16.35 3.2 12.95 3.2C9.55 3.2 7.2 5.45 7.2 8.95V9.85M18.7 11.2C17.65 9.75 16.1 9.15 14.35 9.15H9.85C6.5 9.15 5.1 11.25 5.1 14.6C5.1 18.15 7.25 20.4 11.35 20.4C14.65 20.4 17.0 19.45 18.7 17.55"
      },
      {
        "d": "M12.15 12.35a1.2 1.2 0 0 1 .6 2.24l.26 1.1a.4.4 0 0 1-.39.5h-.94a.4.4 0 0 1-.39-.5l.26-1.1a1.2 1.2 0 0 1 .6-2.24Z",
        "fill": "currentColor",
        "stroke": "none"
      }
    ]
  ],
  "profile": [
    "translate(0 0.4)",
    [
      {
        "d": "M17.25 5.8C16.35 4 14.65 3.1 12.45 3.1C9.55 3.1 7.75 4.6 7.75 6.6C7.75 8.55 9.65 9.5 11.9 10.25C13.35 10.75 13.5 11.9 12.25 12.72L4.85 17.4C3.45 18.3 3.9 20.05 5.55 20.05H18.6C20.45 20.05 20.75 18.2 19.35 17.35L14.9 14.5"
      }
    ]
  ]
} as const;

export function BrandIcon({name,size=26,color=BRAND_COLORS.ivory}:BrandIconProps) {
 const [transform, glyph] = definitions[name];
 return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
  <G transform={transform}>
   {glyph.map((p,i)=><Path key={i} d={p.d} fill={'fill' in p && p.fill==='currentColor'?color:'none'} stroke={'stroke' in p && p.stroke==='none'?'none':color} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"/>)}
  </G>
 </Svg>;
}
