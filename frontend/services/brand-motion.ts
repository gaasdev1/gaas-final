// V11 visual geometry only. No requests, persistence or application state.
import {MORPH} from '../components/brand/morphPoints';
import {GLYPH} from '../components/brand/wordmarkPaths';
type Contour=readonly (readonly [number,number])[];
export const brandMotion={hold:240,check:670,pause:550,resolve:640,relay:920} as const;
export function wordmarkProgress(ms:number){
 'worklet';
 const ease=(t:number)=>{'worklet';return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;};
 if(ms<=240)return 0;
 if(ms<=910)return ease((ms-240)/670);
 if(ms<=1460)return 1;
 return 1+ease(Math.min(1,(ms-1460)/640));
}
function contour(from:Contour,to:Contour,u:number){
 'worklet';let d='';
 for(let i=0;i<from.length;i++)d+=(i?'L':'M')+(from[i][0]+(to[i][0]-from[i][0])*u).toFixed(2)+' '+(from[i][1]+(to[i][1]-from[i][1])*u).toFixed(2);
 return d+'Z';
}
export function wordmarkPath(t:number){
 'worklet';
 if(t<=1)return contour(MORPH.play,MORPH.check,Math.max(0,t));
 if(t>=2)return GLYPH.a;
 const u=t-1,h=Math.min(1,Math.max(0,(u-.72)/.28));let d=contour(MORPH.check,MORPH.a,u);
 if(h>0){let hole='';for(let i=0;i<MORPH.hole.length;i++){const p=MORPH.hole[i];hole+=(i?'L':'M')+(84+(p[0]-84)*h).toFixed(2)+' '+(81+(p[1]-81)*h).toFixed(2);}d+=hole+'Z';}
 return d;
}
export function vaultShackle(u:number){
 'worklet';
 const a=Math.max(0,Math.min(1,u))*.27,c=Math.cos(a),s=Math.sin(a);
 const p=(x:number,y:number)=>{'worklet';const dx=x-18.7,dy=y-9.15;return (18.7+dx*c-dy*s).toFixed(3)+' '+(9.15+dx*s+dy*c).toFixed(3);};
 return 'M'+p(18.7,9.15)+'C'+p(18.7,5.45)+' '+p(16.35,3.2)+' '+p(12.95,3.2)+'C'+p(9.55,3.2)+' '+p(7.2,5.45)+' '+p(7.2,8.95)+'L'+p(7.2,9.85);
}
