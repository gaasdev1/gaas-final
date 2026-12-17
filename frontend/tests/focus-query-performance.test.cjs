const {test}=require('node:test');
const assert=require('node:assert/strict');
const {QueryClient,QueryObserver}=require('@tanstack/query-core');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

test('focus enablement fetches once; an extra refetch cancels and starts a second request with cached data',async()=>{
 for(const redundant of [true,false]){
  const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
  const key=['profile-summary','TEST_ACCOUNT'];client.setQueryData(key,{version:1});
  const calls=[];
  const options={queryKey:key,enabled:false,queryFn:({signal})=>new Promise((resolve,reject)=>{calls.push({resolve,signal});signal.addEventListener('abort',()=>reject(Error('aborted')));})};
  const observer=new QueryObserver(client,options),unsubscribe=observer.subscribe(()=>{});
  observer.setOptions({...options,enabled:true});
  if(redundant)void observer.refetch();
  assert.equal(calls.length,redundant?2:1);
  assert.equal(calls[0].signal.aborted,redundant);
  calls.at(-1).resolve({version:2});await tick();
  assert.equal(observer.getCurrentResult().data.version,2);
  unsubscribe();client.clear();
 }
});

test('focus activation respects account keys and invalidation without extending freshness',async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});let calls=0;
 const options=owner=>({queryKey:['favorites',owner],enabled:false,queryFn:async()=>({owner,version:++calls})});
 const observer=new QueryObserver(client,options('A')),unsubscribe=observer.subscribe(()=>{});
 observer.setOptions({...options('A'),enabled:true});await tick();assert.equal(calls,1);
 observer.setOptions(options('A'));await client.invalidateQueries({queryKey:['favorites'],refetchType:'none'});
 observer.setOptions({...options('A'),enabled:true});await tick();assert.equal(calls,2);
 observer.setOptions({...options('B'),enabled:true});await tick();
 assert.equal(observer.getCurrentResult().data.owner,'B');assert.equal(calls,3);
 unsubscribe();client.clear();
});

test('warm Per te visits skip the loader but writes, other categories and explicit refresh still load',async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 const calls=[];
 const options=(category,enabled)=>({queryKey:['for-you','A',category],enabled,staleTime:10_000,queryFn:async()=>{calls.push(category);return {category};}});
 const observer=new QueryObserver(client,options('movie',true)),unsubscribe=observer.subscribe(()=>{});
 try{
  await tick();assert.deepEqual(calls,['movie']);
  observer.setOptions(options('movie',false));observer.setOptions(options('movie',true));await tick();
  assert.deepEqual(calls,['movie']);
  await observer.refetch();
  await client.invalidateQueries({queryKey:['for-you','A','movie']});
  observer.setOptions(options('tv',true));await tick();
  assert.deepEqual(calls,['movie','movie','movie','tv']);
 }finally{unsubscribe();client.clear();}
});
