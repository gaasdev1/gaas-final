// Invalidation signals only. Data remains in the existing account-scoped caches.
type Resource='bootstrap'|'feed'|'session'|'config'|'profile'|'for-you'|'favorites'|'match-history';
const all:Resource[]=['bootstrap','feed','session','config','profile','for-you','favorites','match-history'];
const research:Resource[]=['bootstrap','feed','session','profile','for-you','match-history'];
const collection:Resource[]=[...research,'favorites'];
const listeners=new Set<(resources:ReadonlySet<Resource>)=>void>();

export const subscribeUserData=(listener:(resources:ReadonlySet<Resource>)=>void)=>{
 listeners.add(listener);
 return()=>{listeners.delete(listener);};
};

export function changedResources(path:string,method:string,data:any,body?:any):Resource[]{
 if(['get','head','options'].includes(method.toLowerCase()))return [];
 if(path==='/sessions')return ['bootstrap'];
 if(path.startsWith('/sessions/'))return path.endsWith('/choose')?collection:research;
 if(path.startsWith('/discovery/chat/requests/'))return ['bootstrap'];
 if(path==='/discovery/chat'){
  if(data?.operation==='preferences_saved')return [...research,'config'];
  return data?.feed_updated===true?research:['bootstrap','profile'];
 }
 if(path==='/discovery/intent'||path==='/discovery/reset')return research;
 if(path==='/discovery/preferences')return [...research,'config'];
 if(path==='/swipes'){
  if(body?.swipe_type==='superlike'||data?.vault_updated===true)return [...collection,'config'];
  // Vault sorts saved titles using the timestamp of their latest swipe.
  return collection;
 }
 if(path.startsWith('/swipes/')||path==='/interaction')return collection;
 if(path.startsWith('/favorites/matches/'))return ['match-history'];
 if(path==='/favorites'||path.startsWith('/favorites/'))return collection;
 if(path==='/profile/avatar')return ['profile'];
 return all;
}

export function noteUserMutation(path:string,method:string,data:any,body?:any){
 const resources=changedResources(path,method,data,body);
 if(resources.length){
  const change=new Set(resources);
  listeners.forEach(listener=>listener(change));
 }
}
export function resetUserDataSignals(){
 const resources=new Set(all);
 listeners.forEach(listener=>listener(resources));
}
