import {achievementEvents} from './achievement-events';
type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
const flights=new Map<string,Promise<string[]>>();
export async function recordProfileAchievements(storage:Storage,owner:string,earned:string[],active:()=>boolean){
 const key='gaas_achievements_v1:'+owner,prior=flights.get(key)??Promise.resolve([]);
 const work=prior.catch(()=>[]).then(async()=>{
  if(!active())return [];
  const raw=await storage.getItem(key),previous=raw?JSON.parse(raw):null;
  if(!active()||previous!==null&&(!Array.isArray(previous)||previous.some(id=>typeof id!=='string')))return [];
  const result=achievementEvents(previous,earned);
  await storage.setItem(key,JSON.stringify(result.known));
  return active()?result.fresh:[];
 });
 flights.set(key,work);
 try{return await work;}finally{if(flights.get(key)===work)flights.delete(key);}
}
