// Existing gesture thresholds; vertical browsing must never become a decision.
export const capturesDiscoveryGesture=(dx:number,dy:number,disabled:boolean)=>!disabled&&Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.4;
export function decisionForDrag(dx:number,startedScope:string,currentScope:string,disabled:boolean):'left'|'right'|undefined{
 if(disabled||startedScope!==currentScope||Math.abs(dx)<80)return undefined;
 return dx>0?'right':'left';
}
