import {setBetaObserver} from './diagnostics';
import {Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {BetaAnalytics,analyticsId} from './beta-analytics';
export const analyticsNotice=process.env.EXPO_PUBLIC_ANALYTICS_NOTICE_URL??'';
const endpoint=process.env.EXPO_PUBLIC_ANALYTICS_URL??'';
export const analyticsAvailable=process.env.EXPO_PUBLIC_ANALYTICS_ENABLED==='true'&&/^https:\/\//.test(analyticsNotice)&&(/(localhost|127\.0\.0\.1)/.test(endpoint)?/^http:\/\/(localhost|127\.0\.0\.1):[0-9]+$/.test(endpoint):/^https:\/\/[^/?#]+$/.test(endpoint));
export const betaAnalytics=new BetaAnalytics(async(events,signal)=>{const response=await fetch(endpoint+'/v1/events',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({events}),signal,credentials:'omit'});if(!response.ok)throw Error('analytics unavailable');},{enabled:analyticsAvailable,build:process.env.EXPO_PUBLIC_GAAS_BUILD??'unknown',platform:Platform.OS});
let owner:string|undefined,epoch=0,consented=false;const listeners=new Set<()=>void>();
const key=(id:string)=>'gaas_beta_analytics_consent_v1:'+id;
const publish=()=>{for(const listener of listeners)try{listener();}catch{}};
export const analyticsPreferences={
 getSnapshot:()=>consented,
 subscribe:(listener:()=>void)=>{listeners.add(listener);return()=>{listeners.delete(listener);};},
 async setOwner(next?:string){if(owner===next)return;const version=++epoch;owner=next;consented=false;betaAnalytics.setIdentity();publish();if(!next||!analyticsAvailable)return;
  try{const saved=JSON.parse(await AsyncStorage.getItem(key(next))??'null');if(version!==epoch)return;if(saved?.notice===analyticsNotice&&typeof saved.pseudo==='string'&&/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(saved.pseudo)){consented=true;betaAnalytics.setIdentity(saved.pseudo,true);publish();}}catch{}
 },
 async setConsent(value:boolean){const account=owner,version=++epoch;consented=false;betaAnalytics.setIdentity(undefined,true);publish();if(!account||!analyticsAvailable)return;
  if(!value){await AsyncStorage.removeItem(key(account));return;}
  const pseudo=analyticsId();await AsyncStorage.setItem(key(account),JSON.stringify({notice:analyticsNotice,pseudo,accepted_at:new Date().toISOString()}));if(version===epoch&&owner===account){consented=true;betaAnalytics.setIdentity(pseudo,true);publish();}
 },
};
// These hooks only select metadata from existing observations/responses. Never copy a payload.
export function observeBetaDiagnostic(event:string,fields:Record<string,unknown>){try{
 if(event==='message_sent')betaAnalytics.emit('message_sent',{operation:'chat'},'client_observed',String(fields.operation_id??''));
 if(event==='match_presented')betaAnalytics.emit('match_presented',{duration_ms:fields.duration_ms,count:fields.count});
 if(event==='chat_response')betaAnalytics.emit('message_completed',{duration_ms:fields.duration_ms,operation:'chat'},'response_confirmed',String(fields.operation_id??''));
 if(event==='request_finished')betaAnalytics.emit('operation_finished',{duration_ms:fields.duration_ms,status:fields.status,operation:'request'});
 if(event==='chat_failed'&&Number(fields.status)>=400&&Number(fields.status)<500)betaAnalytics.emit('message_failed',{reason:Number(fields.status)>=500?'server':Number(fields.status)>=400?'rejected':'unknown'});
 if(event==='request_failed')betaAnalytics.emit('operation_failed',{reason:Number(fields.status)>=500?'server':Number(fields.status)>=400?'rejected':'network'});
}catch{}}
export function observeBetaResponse(path:string,method:string,data:any,requestId?:string){try{
 const rawSearch=data?.guided_session?.search_id??data?.guided_session?.id;
 const receipt=path==='/swipes'||/^\/swipes\/requests\/[a-f0-9-]{36}$/i.test(path);
 if(receipt&&data?.interaction_saved===true&&data.request_id){betaAnalytics.emit('action_confirmed',{decision_kind:data.decision_kind},'response_confirmed',data.request_id,rawSearch);if(['watched_liked','watched_disliked'].includes(data.decision_kind)){betaAnalytics.emit('viewing_declared',{},'response_confirmed',data.request_id,rawSearch);betaAnalytics.emit('rating_declared',{rating:data.decision_kind==='watched_liked'?'liked':'disliked'},'response_confirmed',data.request_id,rawSearch);}}
 if(path==='/swipes/consumption'&&data?.consumption_saved===true)betaAnalytics.emit('viewing_declared',{},'response_confirmed',requestId);
 if(method==='post'&&/^\/sessions\/[^/]+\/choose$/.test(path)&&data?.status==='CHOSEN')betaAnalytics.emit('proposal_chosen',{},'response_confirmed',data.id,data.search_id??data.id);
 if(method==='post'&&/^\/sessions\/[^/]+\/abandon$/.test(path)&&data?.status==='ABANDONED')betaAnalytics.emit('search_closed',{reason:'explicit'},'response_confirmed',data.id,data.search_id??data.id);
}catch{}}

if(analyticsAvailable)setBetaObserver(observeBetaDiagnostic);

export function observeBetaError(path:string,method:string,status:number){try{if(!['get','head'].includes(method)&&(status===0||status>=500))betaAnalytics.emit('request_uncertain',{reason:status===0?'network':'server',operation:path==='/discovery/chat'?'chat':path==='/swipes'?'decision':path.includes('/choose')?'choice':'request'});}catch{}}
