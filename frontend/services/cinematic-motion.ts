// reveal is the shared scene timeline; revealDuration is its playback time in ms.
// Presentation geometry only. Gesture acceptance and domain state live elsewhere.
export const cinematic={returnSpring:{stiffness:250,damping:23,mass:.8},exit:260,travel:440,reveal:1750,revealDuration:3000};
export function swipePresentation(dx:number,dy=0,reduced=false){
 'worklet';
 const p=Math.max(-1,Math.min(1,dx/160)),strength=Math.abs(p);
 return {progress:p,rotation:reduced?0:p*10,tiltY:reduced?0:p*5,tiltX:reduced?0:Math.max(-2,Math.min(2,-dy/65)),parallax:reduced?0:p*6,glow:strength*.25,buttonScale:reduced?1:1+strength*.12,nextScale:reduced?1:.95+strength*.05};
}
export type MotionRect={x:number;y:number;width:number;height:number};
// Optional decoration must never delay access to valid proposals. Late reads
// are scoped again before drawing; they do not represent persistence.
export function observeDeparture(measured:Promise<MotionRect|undefined>,isCurrent:()=>boolean,apply:(rect:MotionRect)=>void){
 void measured.then(rect=>{if(rect&&isCurrent())apply(rect);}).catch(()=>{});
}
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
 return {surface:progress(180,320),morph:progress(400,600),poster:progress(480,500),heading:progress(1050,280),metadata:progress(1300,220),reason:progress(1370,220),actions:progress(1440,220),alternatives:progress(1510,240)};
}
export function matchSurface(elapsed:number,available:number,reduced=false){
 'worklet';
 const width=Math.max(1,available),surface=width*.88,hero=Math.min(300,width*.62),f=matchFrame(elapsed,reduced),p=1-Math.pow(1-f.morph,3);
 const rotation=reduced||p===1?0:p<.8?25+( -33*p/.8):-8+8*(p-.8)/.2;
 return {surface,hero,width:surface+(hero-surface)*p,height:190+(hero*1.5-190)*p,radius:36-22*p,y:24*(1-p),rotation};
}
// One finite presentation clock, independent of Match eligibility or ranking.
export function premiumMatchFrame(elapsed:number,reduced=false){
 'worklet';
 const ramp=(start:number,duration:number)=>Math.max(0,Math.min(1,(elapsed-start)/duration));
 if(reduced)return {dark:1,glow:0,announcement:1,morph:1,poster:1,rotation:0,sweep:1,sheen:0};
 const morph=ramp(500,650),p=1-Math.pow(1-morph,3),turn=ramp(420,260),settle=ramp(680,420),sweep=ramp(1140,360);
 return {dark:ramp(0,150),glow:elapsed>=1390?0:Math.sin(ramp(70,1320)*Math.PI)*.32,
  announcement:ramp(160,210),morph:p,poster:ramp(670,260),
  rotation:elapsed>=1260?0:elapsed<680?turn*68:elapsed<1100?68-76*settle:-8*(1-ramp(1100,160)),
  sweep,sheen:sweep>0&&sweep<1?Math.sin(sweep*Math.PI)*.62:0};
}
