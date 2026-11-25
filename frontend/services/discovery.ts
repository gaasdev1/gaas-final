import type {PlatformChoice} from '@/config/platforms';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { api,authSession } from './api';
import type { Content } from '@/types/content';
import type {GuidedSession} from './guided';
import {acceptFeedResponse,mergePage,sameHardCriteria} from './feed-response';

export type DiscoveryIntent = { category: 'movie'|'tv'; personalization?:'usual'|'explore'; override_blocked_genres?:string[]; moods: string[]; genres: string[]; exclude_genres: string[]; platform_ids: string[]; platform_required: boolean; availability_modes: string[]; max_minutes: number|null; min_year: number|null; max_year: number|null; languages: string[]; popularity: 'any'|'less_known'|'popular'; excluded_content_ids: string[] };
export type Preferences = { favorite_genres: string[]; blocked_genres?:string[]; avoid_genres: string[]; categories: ('movie'|'tv')[]; platform_ids: string[] };
export type DiscoveryState = { intent: DiscoveryIntent; conversation: {role:'user'|'assistant';content:string;preference_proposal?:Preferences;proposal_status?:string}[]; version:number;feed_revision:number };
export type DiscoveryConfig = {ready:boolean;guided_ready:boolean;chat_operations_enabled?:boolean;ai_ready:boolean;language:string;region:string;remaining_super_likes:number;preferred_platform_ids?:string[];vocabulary:{genres:string[];genre_options?:import('./genres').GenreOption[];platforms:PlatformChoice[]}};
type Page = {items:Content[];revision:number;next_offset:number|null;candidate_count:number;empty_reason:string|null;region:string;language:string};

export function discoveryError(error:any) {
  const code=error?.response?.data?.detail?.code;
  if(code==='chat_reload_required')return 'Ricarica l’app per aggiornare la chat. La bozza resta conservata.';
  if(code==='chat_operation_closed'||code==='chat_request_reused')return 'Non posso ripetere questo messaggio. Verifica la risposta prima di proseguire.';
  const messages:Record<string,string>={conflicting_genres:'Un genere è incluso e anche evitato o escluso. Rivedi le selezioni prima di salvare.',stale_preferences:'Le preferenze sono cambiate altrove. Rileggi quelle salvate prima di riprovare; la bozza non è stata inviata di nuovo.',ai_transport_error:'Connessione al servizio AI interrotta. La bozza è conservata; nessun reinvio automatico.',ai_request_invalid:'Ricerca AI al momento non disponibile. La bozza è conservata; puoi usare i filtri.',permanent_exclusion_conflict:'Questi criteri contraddicono un’esclusione permanente. Chiedi nella chat un’eccezione per questa ricerca.',invalid_input:'Controlla i criteri inseriti: uno o più valori non sono validi.',chat_busy:'È già in corso una risposta. Attendi prima di inviare un altro messaggio.',decision_changed:'La decisione è cambiata: ricarica prima di modificarla.',super_limit:'Hai raggiunto il limite giornaliero di Super.',ai_not_configured:'Il modello AI reale non è configurato. I filtri restano disponibili.',ai_timeout:'Il modello non ha risposto in tempo. Nessun reinvio automatico.',ai_unavailable:'Il servizio AI non è disponibile o ha raggiunto un limite.',ai_invalid_response:'Risposta AI non valida: i criteri restano invariati.',discovery_migration_required:'La ricerca integrata attende la configurazione del database.',stale_discovery:'La ricerca è cambiata. Ricarica lo stato prima di riprovare.',stale_feed:'Questa pagina appartiene a una ricerca precedente.',unknown_genre:'Scegli un genere presente nel catalogo.',unknown_platform:'La piattaforma non dispone ancora di dati verificati.'};
  return messages[code]||'Non riesco a completare la richiesta. Lo stato potrebbe essere stato salvato: ricarica per verificarlo, senza reinvio automatico.';
}

export function newRequestId() {return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return (c==='x'?n:(n&3)|8).toString(16);});}

export function useDiscovery(initialCategory?:'movie'|'tv') {
  type ChatEnvelope={request_id:string;version:number;message?:string;selected_content_id?:string;proposed_content_ids:string[]};
  const [pendingChat,setPendingChat]=useState<ChatEnvelope>();const pendingChatRef=useRef<ChatEnvelope>();const chatFlight=useRef(false);const [chatRecoverable,setChatRecoverable]=useState(false);
  const chatOwner=authSession.getState().profile?.id;
  const chatKey=(id:string)=>'gaas_chat_request_v1:'+chatOwner+':'+id;
  const chatCurrent=()=>alive.current&&authSession.getState().profile?.id===chatOwner;
  const [initialSession,setInitialSession]=useState<GuidedSession>();
  const [config,setConfig]=useState<DiscoveryConfig>();const [state,setState]=useState<DiscoveryState>();const [items,setItems]=useState<Content[]>([]);
  const [page,setPage]=useState<Page>();const [booted,setBooted]=useState(false);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [proposal,setProposal]=useState<Preferences>();const latest=useRef<DiscoveryState>();const generation=useRef(0);const alive=useRef(true);const locked=useRef(false);const pageLocked=useRef(false);
  const initialApplied=useRef(false);
  useEffect(()=>{let active=true;if(!config?.chat_operations_enabled||!chatOwner)return;
    void AsyncStorage.getAllKeys().then(async keys=>{for(const key of keys.filter(k=>k.startsWith('gaas_chat_request_v1:'+chatOwner+':'))){const value=await AsyncStorage.getItem(key);if(!active||!chatCurrent())return;if(value){const saved=JSON.parse(value) as ChatEnvelope;if(typeof saved.request_id==='string'&&typeof saved.message==='string'&&Number.isInteger(saved.version)){pendingChatRef.current=saved;setPendingChat(saved);return;}}}}).catch(()=>{if(active&&chatCurrent())setError('Non riesco a recuperare la richiesta in attesa. La bozza è conservata.');});
    return()=>{active=false;};
  },[config?.chat_operations_enabled,chatOwner]);
  function publish(next:DiscoveryState) {latest.current=next;setState(next);setProposal([...next.conversation].reverse().find(entry=>entry.preference_proposal&&!entry.proposal_status)?.preference_proposal);}
  async function first(next:DiscoveryState,scope:number) {
    return await acceptFeedResponse(api.get<Page>('/discovery/feed',{params:{revision:next.feed_revision,offset:0}}).then(response=>response.data),scope,
      ()=>({active:alive.current,scope:generation.current}),next.feed_revision,0,result=>{setItems(result.items);setPage(result);});
  }
  async function reload() {
    if(locked.current)return;
    const scope=++generation.current;locked.current=true;setLoading(true);setError('');
    try {
      const initial=(authSession.takeBootstrap() as {config:DiscoveryConfig;state:DiscoveryState;page:Page;guided_session?:GuidedSession}|undefined)??(await api.get<{config:DiscoveryConfig;state:DiscoveryState;page:Page;guided_session?:GuidedSession}>('/discovery/bootstrap')).data;
      if(!alive.current||generation.current!==scope)return;setConfig(initial.config);
      if(initial.config.ready){let next=initial.state;
        if(!initialApplied.current&&initialCategory&&next.intent.category!==initialCategory){next=(await api.put<DiscoveryState>('/discovery/intent',{version:next.version,intent:{...next.intent,category:initialCategory}})).data;publish(next);await first(next,scope);}
        else{setInitialSession(initial.guided_session);publish(next);setItems(initial.page.items);setPage(initial.page);}
        if(!alive.current||generation.current!==scope)return;initialApplied.current=true;
      }
    } catch(failure) {if(alive.current&&generation.current===scope)setError(discoveryError(failure));}
    finally {locked.current=false;if(alive.current&&generation.current===scope){setLoading(false);setBooted(true);}}
  }
  useEffect(()=>{alive.current=true;void reload();return()=>{alive.current=false;generation.current++;};},[]);
  async function mutate(action:(current:DiscoveryState)=>Promise<{state:DiscoveryState;operation?:string;preference_proposal?:Preferences;proposal_status?:string}>) {
    if(locked.current||!latest.current)return false;
    locked.current=true;setBusy(true);setError('');setNotice('');const scope=++generation.current;const current=latest.current;const started=performance.now();
    try {
      const result=await action(current);if(!alive.current||generation.current!==scope)return false;
      const responseMs=performance.now()-started;
      publish(result.state);
      if(result.state.feed_revision!==current.feed_revision) {setLoading(true);if(!sameHardCriteria(result.state.intent,current.intent)||result.operation==='preferences_saved')setItems([]);if(!await first(result.state,scope))return false;setNotice('Proposte aggiornate con i criteri confermati.');}
      if(result.operation)requestAnimationFrame(()=>console.info('GAAS_CHAT '+JSON.stringify({operation:result.operation,response_ms:Math.round(responseMs),total_ms:Math.round(performance.now()-started)})));
      return true;
    } catch(failure:any) {
      if(alive.current&&generation.current===scope){
        if(failure?.response?.data?.detail?.code==='chat_busy'){
          const activeId=failure.response.data.detail.request_id,local=pendingChatRef.current;
          if(typeof activeId==='string'&&/^[a-f0-9-]{36}$/i.test(activeId)&&local&&local.request_id!==activeId){
            // This local attempt was definitively refused before the model.
            // Preserve its draft; track the other owned operation without inventing its payload.
            await AsyncStorage.removeItem(chatKey(local.request_id));
            if(chatCurrent()){const active={request_id:activeId,version:current.version,proposed_content_ids:[]};pendingChatRef.current=active;setPendingChat(active);}
          }
        }
        if(failure?.response?.data?.detail?.code==='stale_discovery'){
          try{const fresh=(await api.get<DiscoveryState>('/discovery/state')).data;
            if(!alive.current||generation.current!==scope)return false;publish(fresh);
            if(fresh.feed_revision!==current.feed_revision)await first(fresh,scope);
            setError('Ricerca riallineata. La bozza è conservata: puoi inviarla quando vuoi. Nessun reinvio automatico.');
          }catch{setError(discoveryError(failure));}
        }else setError(discoveryError(failure));
      }return false;
    }
    finally {locked.current=false;if(alive.current&&generation.current===scope){setLoading(false);setBusy(false);}}
  }
  useEffect(()=>{const listener=AppState.addEventListener('change',status=>{if(status==='active'&&alive.current&&!locked.current)void reload();});return()=>listener.remove();},[]);
  const updateIntent=(intent:DiscoveryIntent)=>mutate(async current=>({state:(await api.put<DiscoveryState>('/discovery/intent',{version:current.version,intent})).data}));
  const otherSuggestions=()=>mutate(async current=>({state:(await api.put<DiscoveryState>('/discovery/intent',{version:current.version,intent:current.intent,refresh:true})).data}));
  const reset=()=>mutate(async current=>({state:(await api.post<DiscoveryState>('/discovery/reset',{version:current.version,intent:current.intent})).data}));
  // Backend model timeout is 25s; allow time for authenticated DB reads and commit.
  async function clearPendingChat(envelope:ChatEnvelope){await AsyncStorage.removeItem(chatKey(envelope.request_id));if(chatCurrent()&&pendingChatRef.current?.request_id===envelope.request_id){pendingChatRef.current=undefined;setPendingChat(undefined);setChatRecoverable(false);}}
  async function sendChatEnvelope(envelope:ChatEnvelope){
    const result=await mutate(async()=>{
      const response=(await api.post('/discovery/chat',envelope,{timeout:50000})).data;
      // A receipt may predate later intent/profile edits. Re-read current owned
      // state instead of installing the historical snapshot from the receipt.
      if(response.operation_replayed)response.state=(await api.get('/discovery/state')).data;
      return response;
    });
    if(result&&config?.chat_operations_enabled)await clearPendingChat(envelope);
    return result;
  }
  async function chat(message:string,selected?:string,proposed:string[]=[]){
    if(chatFlight.current||locked.current||!latest.current)return false;
    if(pendingChatRef.current){setError('Verifica la risposta precedente prima di inviare un altro messaggio.');return false;}
    chatFlight.current=true;
    const envelope={request_id:newRequestId(),version:latest.current.version,message,selected_content_id:selected,proposed_content_ids:proposed.slice(0,5)};
    try{
      if(config?.chat_operations_enabled){await AsyncStorage.setItem(chatKey(envelope.request_id),JSON.stringify(envelope));if(!chatCurrent())return false;pendingChatRef.current=envelope;setPendingChat(envelope);}
      return await sendChatEnvelope(envelope);
    }catch{if(chatCurrent())setError('Non riesco a conservare la richiesta. Verifica la risposta prima di inviare di nuovo.');return false;}
    finally{chatFlight.current=false;}
  }
  async function checkChat(){const envelope=pendingChatRef.current;if(!envelope||locked.current)return;
    try{const result=(await api.get('/discovery/chat/requests/'+envelope.request_id)).data;if(!chatCurrent())return;
      setChatRecoverable(result.recoverable===true);
      if(['COMPLETED','FAILED','ABANDONED'].includes(result.status)){await clearPendingChat(envelope);await reload();if(result.status!=='COMPLETED')setError('Richiesta conclusa senza una risposta applicata. La bozza è conservata; nessun reinvio automatico.');}
      else setError(result.recoverable?'La risposta è rimasta interrotta. Puoi chiudere questa attesa senza reinviare il messaggio.':'La risposta è ancora in verifica. Nessun messaggio è stato reinviato.');
    }catch{if(chatCurrent())setError('Conferma non disponibile: non significa che il messaggio non sia stato elaborato. Nessun reinvio automatico.');}
  }
  async function retryChat(){const envelope=pendingChatRef.current;if(!envelope?.message||chatFlight.current||locked.current)return;chatFlight.current=true;try{return await sendChatEnvelope(envelope);}finally{chatFlight.current=false;}}
  async function releaseChat(){const envelope=pendingChatRef.current;if(!envelope||!chatRecoverable||locked.current)return;
    try{await api.post('/discovery/chat/requests/'+envelope.request_id+'/release');if(chatCurrent()){await clearPendingChat(envelope);await reload();setError('Attesa chiusa. Il precedente messaggio non verrà reinviato automaticamente.');}}
    catch{if(chatCurrent())setError('Chiusura non confermata. Verifica di nuovo la risposta prima di proseguire.');}
  }
  async function more() {
    if(pageLocked.current||locked.current||!page||page.next_offset===null||!latest.current)return;
    pageLocked.current=true;const scope=generation.current;const revision=latest.current.feed_revision;
    try {await acceptFeedResponse(api.get<Page>('/discovery/feed',{params:{revision,offset:page.next_offset}}).then(response=>response.data),scope,
      ()=>({active:alive.current,scope:generation.current}),revision,page.next_offset,next=>{setItems(current=>mergePage(current,next.items));setPage(next);});}
    catch(failure){if(alive.current&&generation.current===scope)setError(discoveryError(failure));}
    finally{pageLocked.current=false;}
  }
  async function acceptPreference() {if(!proposal)return false;const result=await mutate(async()=> ({...(await api.put('/discovery/preferences',proposal,{headers:{'X-Discovery-Version':latest.current?.version}})).data,operation:'preferences_saved'}));if(result)setProposal(undefined);return result;}
  const updateSuperQuota=(value:number)=>setConfig(current=>current?{...current,remaining_super_likes:value}:current);
  return {config,state,items,page,initialSession,pendingChat,chatRecoverable,checkChat,retryChat,releaseChat,booted,ready:!!config?.ready,loading,busy,error,notice,proposal,reload,updateIntent,reset,otherSuggestions,chat,more,acceptPreference,updateSuperQuota};
}
