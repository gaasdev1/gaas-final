// Presentation geometry only. Gesture acceptance and domain state live elsewhere.
export const cinematic={returnSpring:{stiffness:250,damping:23,mass:.8},exit:260,travel:440,reveal:1450};
export function swipePresentation(dx:number,dy=0,reduced=false){
 'worklet';
 const p=Math.max(-1,Math.min(1,dx/160)),strength=Math.abs(p);
 return {progress:p,rotation:reduced?0:p*10,tiltY:reduced?0:p*5,tiltX:reduced?0:Math.max(-2,Math.min(2,-dy/65)),parallax:reduced?0:p*6,glow:strength*.25,buttonScale:reduced?1:1+strength*.12,nextScale:reduced?1:.95+strength*.05};
}
export type MotionRect={x:number;y:number;width:number;height:number};
export function collectionPoint(t:number,from:MotionRect,to:MotionRect){
 'worklet';
 const p=Math.max(0,Math.min(1,t)),x=from.x+from.width/2,y=from.y+from.height/2,tx=to.x+to.width/2,ty=to.y+to.height/2;
 const cx=(x+tx)/2+Math.min(70,Math.abs(tx-x)*.25),cy=Math.min(y,ty)-60;
 return {x:(1-p)*(1-p)*x+2*(1-p)*p*cx+p*p*tx,y:(1-p)*(1-p)*y+2*(1-p)*p*cy+p*p*ty,scale:1-.84*p,rotation:12*p,opacity:p>.85?(1-p)/.15:1};
}
export function mayCelebrateSave(before:unknown,contentId:string,confirmed:unknown){
 return confirmed===true&&Array.isArray(before)&&before.length<1000&&before.every(row=>row&&typeof row.id==='string')&&!before.some(row=>row.id===contentId);
}
export function matchFrame(elapsed:number,reduced=false){
 'worklet';
 const progress=(start:number,duration:number)=>Math.max(0,Math.min(1,(elapsed-start)/duration));
 if(reduced)return {surface:1,morph:1,poster:1,heading:1,metadata:1,reason:1,actions:1,alternatives:1};
 return {surface:progress(0,280),morph:progress(200,600),poster:progress(340,350),heading:progress(700,240),metadata:progress(790,240),reason:progress(860,240),actions:progress(930,240),alternatives:progress(1040,350)};
}
