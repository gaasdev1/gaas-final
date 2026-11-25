import {activeCategories} from '@/config/categories';
import type {Preferences} from './discovery';
export const sameCategories=(a:string[],b:string[])=>a.length===b.length&&a.every(value=>b.includes(value));
export function categoryPreferences(snapshot:Preferences,categories:string[]):Preferences{
 const allowed=new Set(activeCategories.map(c=>c.key));
 if(!categories.length||categories.some(value=>!allowed.has(value))||new Set(categories).size!==categories.length)throw Error('Unsupported category selection');
 return {...snapshot,categories:[...categories] as Preferences['categories'],favorite_genres:[...snapshot.favorite_genres],avoid_genres:[...snapshot.avoid_genres],blocked_genres:[...(snapshot.blocked_genres??[])],platform_ids:[...snapshot.platform_ids]};
}
type PreferenceTransport={put:(url:string,body:Preferences,config:{headers:Record<string,string>})=>Promise<{data:{preferences?:Preferences}}>};
export async function saveProfileCategories(transport:PreferenceTransport,snapshot:Preferences,categories:string[],revision:string){
 const response=await transport.put('/discovery/preferences',categoryPreferences(snapshot,categories),{headers:{'X-Preferences-Version':revision}});
 if(!response.data.preferences||!sameCategories(response.data.preferences.categories,categories))throw Error('Missing preference confirmation');
 return response.data.preferences;
}
