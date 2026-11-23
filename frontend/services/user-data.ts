// Invalidation signals only, no profile or conversation cache.
type Change={revision:number;discovery:boolean};
let revision=0,discovery=0;const listeners=new Set<()=>void>();
export const userDataRevision=()=>revision;
export const discoveryDataRevision=()=>discovery;
export const subscribeUserData=(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};};
export function noteUserMutation(path:string,method:string,data:any){
 if(['get','head','options'].includes(method.toLowerCase()))return;
 const profileChange=['/discovery/preferences','/discovery/chat','/discovery/intent','/discovery/reset','/swipes','/interaction','/onboarding','/favorites'].includes(path)||path.startsWith('/favorites/')||path.startsWith('/swipes/');
 if(!profileChange)return;
 revision++;
 if(path.startsWith('/discovery/')||data?.taste_updated===true||data?.consumption_saved===true||path==='/onboarding')discovery++;
 listeners.forEach(listener=>listener());
}
export function resetUserDataSignals(){revision++;discovery++;listeners.forEach(listener=>listener());}
