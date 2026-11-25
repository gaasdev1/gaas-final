export function profileHeaderGeometry(width:number,fontScale:number,name:string){
 const shell=Math.max(240,Math.min(620,width));
 const lines=Math.max(1,Math.ceil(name.length/Math.max(8,Math.floor((shell-40)/(14*Math.max(1,fontScale))))));
 const expanded=184+32*Math.max(1,fontScale)*lines;
 const compact=Math.max(80,48+24*fontScale);
 return {width:shell,expanded,compact,distance:expanded-compact,avatar:104,avatarLeft:(shell-104)/2};
}
export type ProfileHeaderGeometry=ReturnType<typeof profileHeaderGeometry>;
export function collapseProgress(offset:number,distance:number){
 'worklet';
 return Math.max(0,Math.min(1,offset/Math.max(1,distance)));
}
