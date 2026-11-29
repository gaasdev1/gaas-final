import type {MotionRect} from './cinematic-motion';
export function usableDetailOrigin(rect:MotionRect|undefined,width:number,height:number){return !!rect&&rect.width>0&&rect.height>0&&rect.x<width&&rect.x+rect.width>0&&rect.y<height&&rect.y+rect.height>0;}
export function detailFrame(progress:number,from:MotionRect|undefined,to:MotionRect){
 'worklet';const p=Math.max(0,Math.min(1,progress));
 if(!from)return {...to,opacity:p,scale:.98+.02*p,radius:22};
 const mix=(a:number,b:number)=>a+(b-a)*p;
 return {x:mix(from.x,to.x),y:mix(from.y,to.y),width:mix(from.width,to.width),height:mix(from.height,to.height),opacity:1,scale:1,radius:22};
}
