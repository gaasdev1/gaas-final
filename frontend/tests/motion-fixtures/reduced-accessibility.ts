let reduced=false;const listeners=new Set<(value:boolean)=>void>();
export const setFixtureReducedMotion=(value:boolean)=>{reduced=value;listeners.forEach(fn=>fn(value));};
export default {isReduceMotionEnabled:async()=>reduced,addEventListener:(_name:string,fn:(value:boolean)=>void)=>{listeners.add(fn);return{remove:()=>listeners.delete(fn)};},announceForAccessibility:()=>{}};
