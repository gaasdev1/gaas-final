import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';
import {api,authSession} from './api';
import {DecisionQueue} from './decision-queue';
import {recordUIEvent} from './diagnostics';
const identity=()=>authSession.getState().status==='ready'?authSession.getState().profile?.id:undefined;
function verify(account:string){if(identity()!==account)throw Error('Account changed');}
export const decisionQueue=new DecisionQueue(AsyncStorage,{
 send:async(record,account)=>{verify(account);const {content_id,swipe_type,request_id,expected_version,session_id,expected_catalog_updated_at}=record;return(await api.post('/swipes',{content_id,swipe_type,request_id,expected_version,session_id,expected_catalog_updated_at})).data;},
 receipt:async(id,account)=>{verify(account);return(await api.get('/swipes/requests/'+id)).data;}
},identity,recordUIEvent);
export const useDecisionQueue=()=>useSyncExternalStore(decisionQueue.subscribe,decisionQueue.getState,decisionQueue.getState);
