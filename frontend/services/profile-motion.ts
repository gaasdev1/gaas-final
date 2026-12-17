export const profileAvatarSize=92;
export const profileAvatarScale=.56;
export const profileAvatarTop=40;

export function profileHeaderGeometry(width:number,fontScale:number,name:string,resume=false){
 const shell=Math.max(240,Math.min(620,width));
 const scale=Math.max(1,fontScale);
 const lines=Math.max(1,Math.ceil(name.length/Math.max(8,Math.floor((shell-40)/(15*scale)))));
 const copyTop=profileAvatarTop+profileAvatarSize+10;
 const expanded=copyTop+(32*lines+20)*scale+12+(resume?48:0);
 const compact=resume?106:76;
 return {width:shell,expanded,compact,distance:expanded-compact,copyTop,avatar:profileAvatarSize,avatarLeft:(shell-profileAvatarSize)/2};
}
export type ProfileHeaderGeometry=ReturnType<typeof profileHeaderGeometry>;
export function collapseProgress(offset:number,distance:number){
 'worklet';
 return Math.max(0,Math.min(1,offset/Math.max(1,distance)));
}
