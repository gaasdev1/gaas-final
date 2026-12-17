// Memory only. Authentication/data epochs are supplied by the existing owners.
// Completed Match/session responses are deliberately never cached here.
type Entry<T>={until:number;value:T};
export class ScopedReads<T> {
 private epoch=0;private scope='';private values=new Map<string,Entry<T>>();
 private flights=new Map<string,{task:Promise<T>;controller:AbortController}>();
 constructor(private now=()=>Date.now()){}
 clear(){this.epoch++;this.invalidate(()=>true);}
 invalidate(matches:(key:string)=>boolean){
  for(const key of this.values.keys())if(matches(key))this.values.delete(key);
  for(const [key,flight] of this.flights)if(matches(key)){this.flights.delete(key);flight.controller.abort();}
 }
 async read(scope:string,key:string,load:(signal:AbortSignal)=>Promise<T>,options:{ttl?:number;fresh?:boolean;signal?:AbortSignal;project?:(value:T)=>T}={}):Promise<{value:T;hit:boolean}>{
  if(this.scope!==scope){this.clear();this.scope=scope;}
  if(options.signal?.aborted)throw Object.assign(new Error('Read cancelled'),{code:'ERR_CANCELED'});
  if(options.fresh)this.values.delete(key);
  const cached=this.values.get(key);
  if(!options.fresh&&cached&&cached.until>this.now())return {value:cached.value,hit:true};
  let flight=this.flights.get(key);const epoch=this.epoch;
  if(!flight){
   const controller=new AbortController();const task=Promise.resolve().then(()=>load(controller.signal));flight={task,controller};this.flights.set(key,flight);
   const current=flight;
   void task.then(value=>{if(!current.controller.signal.aborted&&this.epoch===epoch&&(options.ttl??0)>0)this.values.set(key,{until:this.now()+options.ttl!,value:options.project?options.project(value):value});},()=>{}).finally(()=>{if(this.flights.get(key)===current)this.flights.delete(key);}).catch(()=>{});
  }
  const value=await new Promise<T>((resolve,reject)=>{
   const abort=()=>reject(Object.assign(new Error('Read cancelled'),{code:'ERR_CANCELED'}));
   const sharedSignal=flight.controller.signal;
   if(options.signal?.aborted||sharedSignal.aborted){abort();return;}
   options.signal?.addEventListener('abort',abort,{once:true});
   sharedSignal.addEventListener('abort',abort,{once:true});
   void flight.task.then(resolve,reject).finally(()=>{
    options.signal?.removeEventListener('abort',abort);
    sharedSignal.removeEventListener('abort',abort);
   });
  });
  if(this.epoch!==epoch||flight.controller.signal.aborted)throw Object.assign(new Error('Obsolete read'),{code:'ERR_CANCELED'});
  return {value,hit:false};
 }
}
