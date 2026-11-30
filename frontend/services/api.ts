import {observeBetaResponse,observeBetaError} from './beta-analytics-runtime';
import {Platform} from 'react-native';
import axios from 'axios';
import {recordUIEvent} from './diagnostics';
import {serverTiming,operationIdFromPayload} from './server-timing';
import {noteUserMutation} from './user-data';
import {sessionStorage} from './session-storage';
import { SessionManager } from './session-manager';
import { installSessionInterceptors } from './session-api';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:8000';

export const api = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });
export const authApi = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });
export const authSession = new SessionManager(sessionStorage, authApi,()=>Date.now(),()=>Platform.OS!=='web'||typeof window!=='undefined'&&['/','/login','/tabs/feed'].includes(window.location.pathname));

installSessionInterceptors(api, authSession);

// Client operation IDs are diagnostic correlation, never proof of who clicked.
declare module 'axios' {interface InternalAxiosRequestConfig {gaasStartedAt?:number;}}
const decorateRequest=(config:any)=>{
 config.gaasStartedAt=performance.now();
 config.headers['X-GAAS-Client']=Platform.OS;
 config.headers['X-GAAS-Build']=process.env.EXPO_PUBLIC_GAAS_BUILD??'consolidation-20261118';
 const operation=operationIdFromPayload(config.url,config.data);if(operation)config.headers['X-GAAS-Operation-ID']=operation;
 config.headers['X-GAAS-Operation-ID']??='xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
 return config;
};
api.interceptors.request.use(decorateRequest);authApi.interceptors.request.use(decorateRequest);
authApi.interceptors.response.use(response=>{
 recordUIEvent('request_finished',{...serverTiming(response.headers['server-timing']),route:(response.config.url??'').split('?')[0],duration_ms:performance.now()-(response.config.gaasStartedAt??performance.now()),status:response.status,query_count:Number(response.headers['x-gaas-query-count']),request_id:response.headers['x-gaas-request-id'],operation_id:response.config.headers['X-GAAS-Operation-ID']});
 return response;
},error=>{recordUIEvent('request_failed',{route:error?.config?.url,status:error?.response?.status??0});return Promise.reject(error);});
api.interceptors.response.use(response=>{
 const path=(response.config.url??'').split('?')[0],method=response.config.method??'get';
 try{observeBetaResponse(path,method,response.data,response.config.headers['X-GAAS-Operation-ID']);}catch{}
 noteUserMutation(path,method,response.data);
 if(!['get','head'].includes(method))authSession.clearBootstrap();
 recordUIEvent('request_finished',{...serverTiming(response.headers['server-timing']),route:path.replace(/[a-f0-9-]{36}/ig,':id'),duration_ms:performance.now()-(response.config.gaasStartedAt??performance.now()),status:response.status,query_count:Number(response.headers['x-gaas-query-count']),request_id:response.headers['x-gaas-request-id'],operation_id:response.config.headers['X-GAAS-Operation-ID']});
 if(response.data?.items)recordUIEvent('cards_delivered',{revision:response.data.revision,count:response.data.items.length});
 if(response.data?.consumption_saved===true)recordUIEvent('consumption_confirmed',{status:response.status});
 if(path.startsWith('/favorites/')&&method==='post'&&response.data?.ok===true)recordUIEvent('vault_saved',{status:response.status});
 if(response.data?.interaction_saved===true)recordUIEvent('decision_confirmed',{status:response.status});
 if(method!=='get'&&path==='/discovery/preferences'&&response.data?.preferences)recordUIEvent('preference_confirmed');
 if(response.data?.state?.feed_revision!==undefined&&method!=='get')recordUIEvent('intent_changed',{revision:response.data.state.feed_revision});
 if(response.data?.status==='READY')recordUIEvent('selection_ready');
 if(response.data?.status==='CHOSEN')recordUIEvent('choice_confirmed');
 return response;
},error=>{
 const path=error?.config?.url??'';try{observeBetaError(path,error?.config?.method??'get',error?.response?.status??0);}catch{}recordUIEvent(path==='/discovery/chat'?'chat_failed':'request_failed',{status:error?.response?.status??0,request_id:error?.response?.headers?.['x-gaas-request-id']});
 if(path==='/swipes')recordUIEvent('decision_rejected',{status:error?.response?.status??0});
 return Promise.reject(error);
});
