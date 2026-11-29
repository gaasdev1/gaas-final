import {Image} from 'react-native';

export type PosterStatus='ready'|'failed'|'missing'|'timeout';
// Shared, bounded image work only. No application requests, retries or state writes.
export function createMatchPosterLoader(load:(uri:string)=>Promise<unknown>,budget=1500){
 const requests=new Map<string,Promise<PosterStatus>>();
 function prime(uri?:string):Promise<PosterStatus>{
  if(!uri)return Promise.resolve('missing');
  const pending=requests.get(uri);if(pending)return pending;
  const request=Promise.resolve().then(()=>load(uri)).then<PosterStatus>(ok=>ok===false?'failed':'ready').catch(()=> 'failed' as const);
  if(requests.size>=16)requests.delete(requests.keys().next().value!);
  requests.set(uri,request);return request;
 }
 function prepare(uri?:string):Promise<PosterStatus>{
  if(!uri)return Promise.resolve('missing');
  return new Promise(resolve=>{let finished=false;const finish=(status:PosterStatus)=>{if(finished)return;finished=true;clearTimeout(timer);resolve(status);};const timer=setTimeout(()=>finish('timeout'),budget);void prime(uri).then(finish);});
 }
 return {prime,prepare};
}
const loader=createMatchPosterLoader(uri=>Image.prefetch(uri));
export const primeMatchPoster=loader.prime;
export const prepareMatchPoster=loader.prepare;
