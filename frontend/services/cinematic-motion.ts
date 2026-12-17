// reveal is the shared scene timeline; revealDuration is its playback time in ms.
// Presentation geometry only. Gesture acceptance and domain state live elsewhere.
export const cinematic={returnSpring:{stiffness:250,damping:23,mass:.8},exit:260,travel:680,reveal:1800,revealDuration:3000,revealHold:1400,revealExit:360};
const matchExitStart=cinematic.revealDuration+cinematic.revealHold;
export const matchPlaybackEnd=matchExitStart+cinematic.revealExit;
export function matchPlaybackFrame(time:number){
 'worklet';
 const elapsed=Math.min(cinematic.reveal,time*cinematic.reveal/cinematic.revealDuration);
 const phase=time>=matchPlaybackEnd?6:elapsed>=1740?5:elapsed>=1600?4:elapsed>=1350?1:0;
 const fade=Math.max(0,Math.min(1,(time-matchExitStart)/cinematic.revealExit));
 return {elapsed,phase,fade};
}
export function advanceMatchPlayback(time:number,frameDelta:number){
 'worklet';
 // A suspended browser must resume the scene instead of skipping its frames.
 const delta=frameDelta>1000?50:Math.max(0,frameDelta);
 return Math.min(matchPlaybackEnd,time+delta);
}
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
 const width=Math.max(1,available),surface=width*.88,hero=Math.min(360,width*.88),f=matchFrame(elapsed,reduced),p=1-Math.pow(1-f.morph,3);
 const rotation=reduced||p===1?0:p<.8?25+( -33*p/.8):-8+8*(p-.8)/.2;
 return {surface,hero,width:surface+(hero-surface)*p,height:190+(hero*1.5-190)*p,radius:36-22*p,y:24*(1-p),rotation};
}
// One finite presentation clock, independent of Match eligibility or ranking.
export function premiumMatchFrame(elapsed:number,reduced=false){
 'worklet';
 const ramp=(start:number,duration:number)=>Math.max(0,Math.min(1,(elapsed-start)/duration));
 if(reduced)return {dark:1,convergence:1,others:0,obsidian:1,glow:0,announcement:1,caption:1,morph:1,poster:1,rotation:180,backRotation:0,sweep:1,sheen:0,metalShift:0,ambient:0};
 const cubic=(p:number)=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
 const out=(p:number)=>1-Math.pow(1-p,3),flip=cubic(ramp(600,600)),sweep=out(ramp(1200,220));
 return {dark:out(ramp(0,180)),convergence:cubic(ramp(180,270)),others:1-Math.pow(ramp(450,250),3),obsidian:Math.pow(ramp(450,250),3),
  glow:elapsed>=1450?0:Math.sin(ramp(600,850)*Math.PI)*.28,announcement:out(ramp(1350,250)),caption:out(ramp(1600,200)),
  morph:cubic(ramp(180,270)),poster:flip,rotation:180*flip,backRotation:180*flip-180,
  metalShift:ramp(450,750),sweep,sheen:elapsed>1200&&elapsed<1420?Math.sin(ramp(1200,220)*Math.PI)*.32:0,
  ambient:out(ramp(450,650))*.28};
}

export function alignmentCandidateFrame(elapsed:number,side:number,width:number,reduced=false){
 'worklet';
 const f=premiumMatchFrame(elapsed,reduced),p=f.convergence;
 return {x:side*width*.56*(1-p),y:18*(1-p),rotationY:-side*24*(1-p),rotationZ:side*9*(1-p),scale:.82+.18*p,opacity:reduced?0:f.others};
}

// Only land on a measured, fully visible result. Never fly toward an offscreen
// target from a previous scroll position. No domain state is involved.
export function alignmentLanding(progress:number,width:number,center:{x:number;y:number}|undefined,target:MotionRect|undefined,viewport:{width:number;height:number}){
 'worklet';
 if(!center||!target||target.width<=0||target.height<=0||target.x<0||target.y<0||target.x+target.width>viewport.width||target.y+target.height>viewport.height)return {x:0,y:0,scale:1};
 const p=Math.max(0,Math.min(1,progress));
 return {x:(target.x+target.width/2-center.x)*p,y:(target.y+target.height/2-center.y)*p,scale:1+(target.width/width-1)*p};
}
