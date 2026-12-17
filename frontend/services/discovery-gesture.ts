export type DiscoveryGesture='left'|'right'|'up'|'down';

export function discoveryGestureDirection(dx:number,dy:number,vertical:boolean):DiscoveryGesture|undefined {
 const x=Math.abs(dx),y=Math.abs(dy);
 if(x>12&&x>y*1.4)return dx>0?'right':'left';
 if(vertical&&y>16&&y>x*1.4)return dy<0?'up':'down';
}

export function decisionForDrag(dx:number,dy:number,started:DiscoveryGesture|undefined,startedScope:string,currentScope:string,vertical:boolean){
 const current=discoveryGestureDirection(dx,dy,vertical);
 if(!current||current!==started||startedScope!==currentScope)return undefined;
 const threshold=current==='up'||current==='down'?90:80;
 return Math.max(Math.abs(dx),Math.abs(dy))>=threshold?current:undefined;
}
