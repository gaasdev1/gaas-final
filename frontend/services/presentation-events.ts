type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
// Serializes presentation claims only. Never a decision receipt or a domain ID.
const flights=new Map<string,Promise<boolean>>();
export async function claimPresentation(storage:Storage,key:string,active:()=>boolean){
 if(flights.has(key)){await flights.get(key);return false;}
 const flight=(async()=>{if(await storage.getItem(key)||!active())return false;await storage.setItem(key,'seen');return active();})();
 flights.set(key,flight);try{return await flight;}finally{flights.delete(key);}
}
