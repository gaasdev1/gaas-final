import {chatCompanionEnabled,reactionFromPage} from './companion-expression';
import type {ChatCompanionCue} from './use-chat-companion';
import {recordUIEvent} from './diagnostics';
import {chatPayload,type ChatEnvelope,type ConversationMessage} from './chat-presentation';
import type {PlatformChoice} from '@/config/platforms';
import {AppState} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { api,authSession } from './api';
import type { Content } from '@/types/content';
import type {GuidedSession} from './guided';
import {acceptFeedResponse,mergePage,sameHardCriteria} from './feed-response';

export type DiscoveryIntent = { category: 'movie'|'tv'; personalization?:'usual'|'explore'|'current_search'; override_blocked_genres?:string[]; moods: string[]; genres: string[]; exclude_genres: string[]; platform_ids: string[]; platform_required: boolean; availability_modes: string[]; max_minutes: number|null; min_year: number|null; max_year: number|null; min_public_rating?:number|null; catalog_filter_overrides?:string[]; languages: string[]; popularity: 'any'|'less_known'|'popular'; excluded_content_ids: string[]; rejected_proposal_ids?:string[] };
export type Preferences = import('./catalog-filters').CatalogFilters & { favorite_genres: string[]; blocked_genres?:string[]; avoid_genres: string[]; categories: ('movie'|'tv')[]; platform_ids: string[] };
export type DiscoveryState = { intent: DiscoveryIntent; conversation: ConversationMessage[]; version:number;feed_revision:number };
type SessionReference=Pick<GuidedSession,'id'|'category'|'feed_revision'|'decision_count'|'persisted_status'|'proposal_key'>;
export type DiscoveryConfig = {ready:boolean;guided_ready:boolean;chat_operations_enabled?:boolean;ai_ready:boolean;language:string;region:string;remaining_super_likes:number;preferred_platform_ids?:string[];vocabulary:{genres:string[];genre_options?:import('./genres').GenreOption[];platforms:PlatformChoice[]}};
type Page = {items:Content[];revision:number;next_offset:number|null;candidate_count:number;empty_reason:string|null;region:string;language:string};

const chatRejectionMessages=new Map([
  ['invalid_catalog_filters','Gli anni o il voto non sono validi. Recupera il testo e indica un intervallo coerente o un voto a passi di 0,5.'],
  ['conflicting_catalog_filters','Gli anni richiesti sono in conflitto con i filtri attivi. Recupera il testo e indica il nuovo intervallo completo.'],
  ['unknown_card_context','La card allegata appartiene a un’altra ricerca. Recupera il testo e rimuovi il riferimento per continuare.'],
  ['conflicting_genres','Un genere è incluso e anche escluso. Recupera il testo e indica quale criterio usare per questa ricerca.'],
  ['ai_invalid_response','La risposta non rispettava i criteri. Recupera il testo e indica il genere o i filtri che vuoi usare.'],
]);

export function discoveryError(error:any) {
  const code=error?.response?.data?.detail?.code;
  const rejectionMessage=chatRejectionMessages.get(code);
  if(rejectionMessage)return rejectionMessage;
  if(code==='chat_reload_required')return 'Ricarica l’app per aggiornare la chat. La bozza resta conservata.';
  if(code==='chat_operation_closed'||code==='chat_request_reused')return 'Non posso ripetere questo messaggio. Verifica la risposta prima di proseguire.';
  const messages:Record<string,string>={proposal_exclusions_full:'Hai esplorato molte alternative. Avvia una nuova ricerca o cambia categoria.',conflicting_genres:'Un genere è incluso e anche evitato o escluso. Rivedi le selezioni prima di salvare.',stale_preferences:'Le preferenze sono cambiate altrove. Rileggi quelle salvate prima di riprovare; la bozza non è stata inviata di nuovo.',ai_transport_error:'Connessione al servizio AI interrotta. La bozza è conservata; nessun reinvio automatico.',ai_request_invalid:'Ricerca AI al momento non disponibile. La bozza è conservata; puoi usare i filtri.',permanent_exclusion_conflict:'Questi criteri contraddicono un’esclusione permanente. Chiedi nella chat un’eccezione per questa ricerca.',invalid_input:'Controlla i criteri inseriti: uno o più valori non sono validi.',chat_busy:'È già in corso una risposta. Attendi prima di inviare un altro messaggio.',decision_changed:'La decisione è cambiata: ricarica prima di modificarla.',super_limit:'Hai raggiunto il limite giornaliero di Super.',ai_not_configured:'Il modello AI reale non è configurato. I filtri restano disponibili.',ai_timeout:'Il modello non ha risposto in tempo. Nessun reinvio automatico.',ai_unavailable:'Il servizio AI non è disponibile o ha raggiunto un limite.',ai_invalid_response:'Risposta AI non valida: i criteri restano invariati.',discovery_migration_required:'La ricerca integrata attende la configurazione del database.',stale_discovery:'La ricerca è cambiata. Ricarica lo stato prima di riprovare.',stale_feed:'Questa pagina appartiene a una ricerca precedente.',unknown_genre:'Scegli un genere presente nel catalogo.',unknown_platform:'La piattaforma non dispone ancora di dati verificati.'};
  return messages[code]||'Non riesco a completare la richiesta. Lo stato potrebbe essere stato salvato: ricarica per verificarlo, senza reinvio automatico.';
}

export function newRequestId() {return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return (c==='x'?n:(n&3)|8).toString(16);});}

export function useDiscovery(initialCategory?:'movie'|'tv') {
  const [localChats,setLocalChats]=useState<ChatEnvelope[]>([]);
  function localUpdate(envelope:ChatEnvelope){if(chatCurrent())setLocalChats(current=>[...current.filter(e=>e.request_id!==envelope.request_id),{...envelope}]);}
  const [pendingChat,setPendingChat]=useState<ChatEnvelope>();const pendingChatRef=useRef<ChatEnvelope>();const cancelledChats=useRef(new Set<string>());const chatFlight=useRef<string>();const replacementChat=useRef<string>();const [chatRecoverable,setChatRecoverable]=useState(false);
  const chatOwner=authSession.getState().profile?.id;
  const chatAuthRevision=authSession.revision;
  const [companionCue,setCompanionCue]=useState<ChatCompanionCue&{owner:string}>();
  const [chatRestoring,setChatRestoring]=useState(true);const localOwner=useRef(chatOwner);
  const chatPrefix='gaas_chat_request_v1:'+chatOwner+':',archivePrefix='gaas_chat_failed_v1:'+chatOwner+':';
  const chatKey=(id:string)=>chatPrefix+id;
  const [unreadArchive,setUnreadArchive]=useState<string[]>([]);
  const [archiveLoading,setArchiveLoading]=useState(false),[archiveError,setArchiveError]=useState('');
  const archiveFlight=useRef<object>();
  const chatCurrent=()=>alive.current&&authSession.getState().profile?.id===chatOwner&&authSession.revision===chatAuthRevision;
  const [initialSession,setInitialSession]=useState<GuidedSession>();
  const [config,setConfig]=useState<DiscoveryConfig>();const [state,setState]=useState<DiscoveryState>();const [items,setItems]=useState<Content[]>([]);
  const [page,setPage]=useState<Page>();const [booted,setBooted]=useState(false);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const [pageLoading,setPageLoading]=useState(false);const [pageError,setPageError]=useState('');
  const pageRef=useRef<Page>();const pageOwner=useRef<string>();
  const pageFlight=useRef<object>();
  const [proposal,setProposal]=useState<Preferences>();const latest=useRef<DiscoveryState>();const generation=useRef(0);const alive=useRef(true);const locked=useRef(false);
  const initialApplied=useRef(false);
  function parseChat(value:string|null):ChatEnvelope|undefined{
    if(!value)return;
    try{
      const saved=JSON.parse(value) as ChatEnvelope;
      if(typeof saved.request_id==='string'&&typeof saved.message==='string'&&Number.isInteger(saved.version))return saved;
    }catch{}
  }
  useEffect(()=>{
    let active=true;localOwner.current=chatOwner;replacementChat.current=undefined;
    setChatRestoring(true);setLocalChats([]);setPendingChat(undefined);pendingChatRef.current=undefined;
    archiveFlight.current=undefined;setUnreadArchive([]);setArchiveLoading(false);setArchiveError('');
    if(!chatOwner){setChatRestoring(false);return;}
    void(async()=>{
      try{
        const keys=await AsyncStorage.getAllKeys();
        const archived=new Set(keys.filter(key=>key.startsWith(archivePrefix)).map(key=>key.slice(archivePrefix.length)));
        const activeKeys=keys.filter(key=>key.startsWith(chatPrefix)&&!archived.has(key.slice(chatPrefix.length)));
        const entries=activeKeys.length?await AsyncStorage.multiGet(activeKeys):[];
        if(!active||!chatCurrent())return;
        const restored=entries.flatMap(([,value])=>{
          const saved=parseChat(value);
          return saved?[{...saved,_local_status:saved._local_status==='failed'?'failed' as const:'uncertain' as const}]:[];
        });
        const pending=restored.find(message=>message._local_status==='uncertain');
        const replaced=new Set(restored.map(message=>message._replaces_request_id));
        setUnreadArchive([...archived].filter(id=>!replaced.has(id)));
        setLocalChats(restored.filter(message=>!replaced.has(message.request_id)));
        pendingChatRef.current=pending;setPendingChat(pending);
      }catch{if(active&&chatCurrent())setError('Non riesco a recuperare la richiesta in attesa. La bozza è conservata.');}
      finally{if(active&&chatCurrent())setChatRestoring(false);}
    })();
    return()=>{active=false;};
  },[chatOwner]);
  async function loadChatArchive(){
    if(!chatCurrent()||archiveFlight.current||!unreadArchive.length)return;
    const flight={};archiveFlight.current=flight;setArchiveLoading(true);setArchiveError('');
    try{
      const rows=await AsyncStorage.multiGet(unreadArchive.map(id=>archivePrefix+id));
      if(!chatCurrent()||archiveFlight.current!==flight)return;
      const loaded=rows.flatMap(([,value])=>{const message=parseChat(value);return message? [message]:[];});
      setLocalChats(current=>[...loaded.filter(message=>!current.some(entry=>entry.request_id===message.request_id)),...current]);
      setUnreadArchive([]);
    }catch{if(chatCurrent()&&archiveFlight.current===flight)setArchiveError('Non riesco a leggere gli invii. Chiudi e riapri per riprovare.');}
    finally{if(chatCurrent()&&archiveFlight.current===flight){archiveFlight.current=undefined;setArchiveLoading(false);}}
  }
  async function persistFailedChat(envelope:ChatEnvelope){
    const value=JSON.stringify(envelope),activeKey=chatKey(envelope.request_id),archiveKey=archivePrefix+envelope.request_id;
    try{await AsyncStorage.setItem(archiveKey,value);}
    catch{await AsyncStorage.setItem(activeKey,value);return;}
    // A restart prefers the durable archive copy even if removing the original fails.
    await AsyncStorage.removeItem(activeKey).catch(()=>{});
  }
  async function removeChatRequest(id:string){
    await AsyncStorage.removeItem(chatKey(id));
    await AsyncStorage.removeItem(archivePrefix+id);
    if(chatCurrent())setUnreadArchive(current=>current.filter(key=>key!==id));
  }
  function publish(next:DiscoveryState) {latest.current=next;setState(next);setProposal([...next.conversation].reverse().find(entry=>entry.preference_proposal&&!entry.proposal_status)?.preference_proposal);}
  function publishPage(next:Page){pageRef.current=next;pageOwner.current=chatOwner;setPage(next);}
  function invalidatePageRequest(){pageFlight.current=undefined;setPageLoading(false);setPageError('');}
  async function first(next:DiscoveryState,scope:number,prepared?:Page) {
    return await acceptFeedResponse(prepared?Promise.resolve(prepared):api.get<Page>('/discovery/feed',{params:{revision:next.feed_revision,offset:0}}).then(response=>response.data),scope,
      ()=>({active:chatCurrent(),scope:generation.current}),next.feed_revision,0,result=>{setItems(result.items);publishPage(result);});
  }
  async function reload(fresh=true) {
    if(locked.current)return false;
    const scope=++generation.current;locked.current=true;invalidatePageRequest();setLoading(true);setError('');
    try {
      const initial=((fresh?undefined:authSession.takeBootstrap()) as {config:DiscoveryConfig;state:DiscoveryState;page:Page;guided_session?:GuidedSession;session_reference?:SessionReference}|undefined)??(await api.get<{config:DiscoveryConfig;state:DiscoveryState;page:Page;guided_session?:GuidedSession;session_reference?:SessionReference}>('/discovery/bootstrap',{gaasFresh:fresh,params:{include_session:false}})).data;
      if(!chatCurrent()||generation.current!==scope)return false;setConfig(initial.config);
      if(initial.config.ready){let next=initial.state;
        if(!initialApplied.current&&initialCategory&&next.intent.category!==initialCategory){next=(await api.put<DiscoveryState>('/discovery/intent',{version:next.version,intent:{...next.intent,category:initialCategory}})).data;publish(next);await first(next,scope);}
        else{setInitialSession(initial.guided_session??(initial.session_reference?{...initial.session_reference,validation_scope:scope,status:'VALIDATING',target_decisions:null,presentable:false,result_kind:null,chosen_content_id:null,final_items:[]}:undefined));publish(next);setItems(initial.page.items);publishPage(initial.page);}
        if(!chatCurrent()||generation.current!==scope)return false;initialApplied.current=true;
      }
      return initial.config.ready;
    } catch(failure) {if(chatCurrent()&&generation.current===scope)setError(discoveryError(failure));return false;}
    finally {locked.current=false;if(alive.current&&generation.current===scope){setLoading(false);setBooted(true);}}
  }
  useEffect(()=>{alive.current=true;void reload(false);return()=>{alive.current=false;generation.current++;};},[]);
  async function mutate(action:(current:DiscoveryState)=>Promise<{state:DiscoveryState;operation?:string;preference_proposal?:Preferences;proposal_status?:string;page?:Page;guided_session?:GuidedSession;operation_replayed?:boolean}>) {
    if(locked.current||!latest.current)return false;
    locked.current=true;invalidatePageRequest();setBusy(true);setError('');const scope=++generation.current;const current=latest.current;const started=performance.now();
    try {
      const result=await action(current);if(!chatCurrent()||generation.current!==scope)return false;
      const responseMs=performance.now()-started;
      const prepared=!result.operation_replayed&&result.page?.revision===result.state.feed_revision&&result.guided_session?.feed_revision===result.state.feed_revision&&result.guided_session?.category===result.state.intent.category?result.page:undefined;
      if(prepared)setInitialSession(result.guided_session);
      publish(result.state);
      if(result.state.feed_revision!==current.feed_revision) {setLoading(true);if(!sameHardCriteria(result.state.intent,current.intent)||['preferences_saved','update_intent','more','new_tonight'].includes(result.operation??''))setItems([]);if(!await first(result.state,scope,prepared))return false;}
      if(result.operation)requestAnimationFrame(()=>console.info('GAAS_CHAT '+JSON.stringify({operation:result.operation,response_ms:Math.round(responseMs),total_ms:Math.round(performance.now()-started)})));
      return true;
    } catch(failure:any) {
      if(chatCurrent()&&generation.current===scope){
        if(failure?.response?.data?.detail?.code==='chat_busy'){
          const activeId=failure.response.data.detail.request_id,local=pendingChatRef.current;
          if(typeof activeId==='string'&&/^[a-f0-9-]{36}$/i.test(activeId)&&local&&local.request_id!==activeId){
            // This local attempt was definitively refused before the model.
            // Preserve its draft; track the other owned operation without inventing its payload.
            const refused={...local,_local_status:'failed' as const,_local_error:'Un’altra risposta è in corso. Questo testo non è stato inviato.'};await persistFailedChat(refused);localUpdate(refused);
            if(chatCurrent()){const active={request_id:activeId,version:current.version,proposed_content_ids:[]};pendingChatRef.current=active;setPendingChat(active);}
          }
        }
        if(failure?.response?.data?.detail?.code==='stale_discovery'){
          try{const fresh=(await api.get<DiscoveryState>('/discovery/state')).data;
            if(!chatCurrent()||generation.current!==scope)return false;publish(fresh);
            if(fresh.feed_revision!==current.feed_revision)await first(fresh,scope);
            setError('Ricerca riallineata. La bozza è conservata: puoi inviarla quando vuoi. Nessun reinvio automatico.');
          }catch{setError(discoveryError(failure));}
        }else setError(discoveryError(failure));
      }return false;
    }
    finally {if(generation.current===scope){locked.current=false;if(alive.current){setLoading(false);setBusy(false);}}}
  }
  useEffect(()=>{const listener=AppState.addEventListener('change',status=>{if(status==='active'&&alive.current&&!locked.current)void reload();});return()=>listener.remove();},[]);
  const updateIntent=(intent:DiscoveryIntent)=>mutate(async current=>({state:(await api.put<DiscoveryState>('/discovery/intent',{version:current.version,intent})).data}));
  const startTonight=(intent:DiscoveryIntent)=>mutate(async current=>({state:(await api.post<DiscoveryState>('/discovery/reset',{version:current.version,intent,start_with_criteria:true})).data,operation:'new_tonight'}));
  const otherSuggestions=()=>mutate(async current=>({state:(await api.put<DiscoveryState>('/discovery/intent',{version:current.version,intent:current.intent,refresh:true})).data}));
  const reset=()=>mutate(async current=>({state:(await api.post<DiscoveryState>('/discovery/reset',{version:current.version,intent:current.intent})).data}));
  // Backend model timeout is 25s; allow time for authenticated DB reads and commit.
  async function clearPendingChat(envelope:ChatEnvelope){await AsyncStorage.removeItem(chatKey(envelope.request_id));if(envelope._replaces_request_id)await removeChatRequest(envelope._replaces_request_id);if(chatCurrent())setLocalChats(current=>current.filter(e=>e.request_id!==envelope.request_id&&e.request_id!==envelope._replaces_request_id));if(chatCurrent()&&pendingChatRef.current?.request_id===envelope.request_id){pendingChatRef.current=undefined;setPendingChat(undefined);setChatRecoverable(false);}}
  function noteCompanionResponse(requestId:string,outcome:{feed_updated?:boolean;state?:DiscoveryState;operation_replayed?:boolean}|undefined){
    const current=latest.current;
    if(!chatCompanionEnabled||!chatOwner||!chatCurrent()||!current||
       !current.conversation.some(message=>message.role==='assistant'&&message.operation_id===requestId))return;
    const reaction=reactionFromPage({changed:outcome?.feed_updated===true&&!outcome.operation_replayed&&outcome.state?.feed_revision===current.feed_revision,
      revision:current.feed_revision,page:pageRef.current??undefined});
    setCompanionCue({owner:chatOwner,requestId,reaction});
  }
  async function sendChatEnvelope(envelope:ChatEnvelope){
    const sending={...envelope,_local_status:'sending' as const};
    if(chatCurrent()&&pendingChatRef.current?.request_id===envelope.request_id){
      setPendingChat(sending);
      localUpdate(sending);
    }
    let outcome:any,rejectedCode:string|undefined;
    const result=await mutate(async()=>{
      let response:any;
      try{
        recordUIEvent('message_sent',{operation_id:envelope.request_id});
        response=(await api.post('/discovery/chat',chatPayload(envelope),{timeout:50000,params:{include_feed:true}})).data;
      }catch(failure:any){
        const status=failure?.response?.status,code=failure?.response?.data?.detail?.code;
        if(status===409||status===422||(status===502&&code==='ai_invalid_response'))rejectedCode=code;
        throw failure;
      }
      if(!chatCurrent())throw Error('Account changed');
      if(response.request_id&&response.request_id!==envelope.request_id)throw Error('Operation mismatch');
      outcome=response;
      recordUIEvent('chat_response',{operation_id:envelope.request_id,duration_ms:envelope._started_at===undefined?0:Math.max(0,performance.now()-envelope._started_at),status:200});
      // A receipt may predate later intent/profile edits. Re-read current owned
      // state instead of installing the historical snapshot from the receipt.
      if(response.operation_replayed)response.state=(await api.get('/discovery/state')).data;
      return response;
    });
    if(result){if(outcome.feed_updated)recordUIEvent('chat_feed_ready',{operation_id:envelope.request_id,revision:outcome.state.feed_revision,duration_ms:envelope._started_at===undefined?0:Math.max(0,performance.now()-envelope._started_at)});await clearPendingChat(envelope);noteCompanionResponse(envelope.request_id,outcome);return {request_id:envelope.request_id,operation:outcome.operation,feed_updated:outcome.feed_updated,feed_revision:outcome.state.feed_revision,operation_replayed:outcome.operation_replayed};}
    // Only an authenticated terminal receipt can end the wait. A 409 alone,
    // missing receipt, timeout or running operation never authorizes a new send.
    if((['chat_operation_closed','chat_request_reused','stale_discovery'].includes(rejectedCode??'')||chatRejectionMessages.has(rejectedCode??''))&&chatCurrent()&&pendingChatRef.current?.request_id===envelope.request_id)await checkChat(rejectedCode);
    if(chatCurrent()&&!cancelledChats.current.has(envelope.request_id)&&pendingChatRef.current?.request_id===envelope.request_id){const uncertain={...envelope,_local_status:'uncertain' as const};localUpdate(uncertain);setPendingChat(uncertain);void AsyncStorage.setItem(chatKey(envelope.request_id),JSON.stringify(uncertain)).catch(()=>{});}
    return false;
  }
  async function chat(message:string,selected?:string,proposed:string[]=[],options:{focus?:ChatEnvelope['focus'];resolve_focus_request_id?:string;onLocal?:(request_id:string)=>void}={}){
    if(chatRestoring||chatFlight.current||locked.current||!latest.current||!chatCurrent())return false;
    if(pendingChatRef.current){setError('Verifica la risposta precedente prima di inviare un altro messaggio.');return false;}
    const envelope:ChatEnvelope={request_id:newRequestId(),version:latest.current.version,message,selected_content_id:selected,proposed_content_ids:proposed.slice(0,5),focus:options.focus,resolve_focus_request_id:options.resolve_focus_request_id,_local_status:'saving',_started_at:performance.now(),...(replacementChat.current?{_replaces_request_id:replacementChat.current}:{})};
    chatFlight.current=envelope.request_id;pendingChatRef.current=envelope;setPendingChat(envelope);localUpdate(envelope);options.onLocal?.(envelope.request_id);
    let stored=false;
    try{
      await AsyncStorage.setItem(chatKey(envelope.request_id),JSON.stringify(envelope));stored=true;if(!chatCurrent())return false;
      if(envelope._replaces_request_id){await removeChatRequest(envelope._replaces_request_id);if(!chatCurrent())return false;setLocalChats(current=>current.filter(e=>e.request_id!==envelope._replaces_request_id));replacementChat.current=undefined;}
      if(pendingChatRef.current?.request_id!==envelope.request_id)return false;
      return await sendChatEnvelope(envelope);
    }catch{if(chatCurrent()&&!cancelledChats.current.has(envelope.request_id)){const failed:ChatEnvelope={...envelope,_local_status:stored?'uncertain':'failed',_local_error:stored?'Conferma da verificare. Il testo resta conservato.':'Non inviato: memoria non disponibile. Conserva il testo prima di chiudere.'};localUpdate(failed);if(!stored){pendingChatRef.current=undefined;setPendingChat(undefined);}setError(failed._local_error!);}return false;}
    finally{if(chatFlight.current===envelope.request_id)chatFlight.current=undefined;cancelledChats.current.delete(envelope.request_id);}
  }
  async function terminalChat(envelope:ChatEnvelope,message:string){
    const failed={...envelope,_local_status:'failed' as const,_local_error:message};await persistFailedChat(failed);
    if(!chatCurrent()||pendingChatRef.current?.request_id!==envelope.request_id)return;localUpdate(failed);pendingChatRef.current=undefined;setPendingChat(undefined);setChatRecoverable(false);setError(message);
  }
  async function checkChat(rejection?:string){const envelope=pendingChatRef.current;if(!envelope||locked.current)return;
    try{const result=(await api.get('/discovery/chat/requests/'+envelope.request_id)).data;if(!chatCurrent()||pendingChatRef.current?.request_id!==envelope.request_id)return;
      setChatRecoverable(result.recoverable===true);
      if(['COMPLETED','FAILED','ABANDONED'].includes(result.status)){
        const applied=result.response?.state?.conversation?.find((m:ConversationMessage)=>m.role==='user'&&m.operation_id===envelope.request_id);
        const different=result.status==='COMPLETED'&&applied&&envelope.message&&applied.content!==envelope.message;
        const message=different?'Identificativo già usato: recupera il testo per un nuovo invio.':(result.status==='FAILED'&&chatRejectionMessages.get(rejection??''))||'Richiesta conclusa senza una risposta applicata. Puoi recuperare e modificare il testo.';
        if(result.status==='COMPLETED'&&!different)await clearPendingChat(envelope);else await terminalChat(envelope,message);
        await reload();if(chatCurrent()&&(different||result.status!=='COMPLETED'))setError(message);
        else if(result.status==='COMPLETED'&&!different)noteCompanionResponse(envelope.request_id,result.response);
      }else{if(result.status==='RUNNING'){const accepted={...envelope,_local_status:'accepted' as const};localUpdate(accepted);}setError(result.recoverable?'La risposta è rimasta interrotta. Puoi chiudere questa attesa senza reinviare il messaggio.':'La risposta è ancora in verifica. Nessun messaggio è stato reinviato.');}
    }catch(failure:any){if(!chatCurrent())return;
      // This specific 409 is a definitive version rejection. claim checks a
      // pre-existing receipt BEFORE the version, so authenticated absence plus
      // stale_discovery means this attempt never acquired/applied an operation.
      // A standalone 404, timeout or closed/reused request does NOT imply this.
      if(rejection==='stale_discovery'&&failure?.response?.status===404)await terminalChat(envelope,'La ricerca è cambiata. Recupera il testo e invialo come nuovo messaggio.');
      else setError('Conferma non disponibile: non significa che il messaggio non sia stato elaborato. Nessun reinvio automatico.');
    }
  }
  function recoverChat(envelope:ChatEnvelope){if(envelope._local_status!=='failed'||!chatCurrent()||pendingChatRef.current)return;replacementChat.current=envelope.request_id;return envelope.message;}
  const checkedRestored=useRef(new Set<string>());
  useEffect(()=>{checkedRestored.current.clear();},[chatOwner]);
  useEffect(()=>{if(!pendingChat||chatRestoring||busy||loading||chatFlight.current||!config?.ready||checkedRestored.current.has(pendingChat.request_id))return;if(checkedRestored.current.size>=32)checkedRestored.current.delete(checkedRestored.current.values().next().value!);checkedRestored.current.add(pendingChat.request_id);void checkChat();},[pendingChat?.request_id,chatRestoring,busy,loading,config?.ready]);
  async function retryChat(){const envelope=pendingChatRef.current;if(!envelope?.message||chatFlight.current||locked.current)return;chatFlight.current=envelope.request_id;try{return await sendChatEnvelope(envelope);}finally{if(chatFlight.current===envelope.request_id)chatFlight.current=undefined;}}
  async function releaseChat(){const envelope=pendingChatRef.current;if(!envelope||!chatRecoverable||locked.current)return;
    try{await api.post('/discovery/chat/requests/'+envelope.request_id+'/release');if(chatCurrent()){const closed={...envelope,_local_status:'failed' as const,_local_error:'Attesa chiusa. Puoi recuperare il testo.'};await persistFailedChat(closed);localUpdate(closed);pendingChatRef.current=undefined;setPendingChat(undefined);setChatRecoverable(false);await reload();setError('Attesa chiusa. Il precedente messaggio non verrà reinviato automaticamente.');}}
    catch{if(chatCurrent())setError('Chiusura non confermata. Verifica di nuovo la risposta prima di proseguire.');}
  }
  async function cancelChat(){const envelope=pendingChatRef.current;if(!envelope)return true;cancelledChats.current.add(envelope.request_id);const scope=++generation.current;
    try{const result=(await api.post('/discovery/chat/requests/'+envelope.request_id+'/cancel',chatPayload(envelope))).data;if(!chatCurrent()||scope!==generation.current)return false;
      if(!['COMPLETED','FAILED','ABANDONED'].includes(result.status)||(result.request_id&&result.request_id!==envelope.request_id))throw Error('Cancellation unconfirmed');
      if(result.status==='COMPLETED')await clearPendingChat(envelope);else {const closed={...envelope,_local_status:'failed' as const,_local_error:'Richiesta interrotta per cambio contesto.'};await persistFailedChat(closed);localUpdate(closed);pendingChatRef.current=undefined;setPendingChat(undefined);}
      chatFlight.current=undefined;locked.current=false;setBusy(false);await reload();return true;
    }catch{if(chatCurrent()){locked.current=false;setBusy(false);setError('Cambio contesto non confermato. Verifica la risposta prima di proseguire.');}return false;}
  }
  async function more() {
    const currentPage=pageRef.current;
    if(!chatCurrent()||pageOwner.current!==chatOwner||pageFlight.current||locked.current||!currentPage||currentPage.next_offset===null||currentPage.revision!==latest.current?.feed_revision)return;
    const flight={};pageFlight.current=flight;const scope=generation.current;const revision=currentPage.revision,offset=currentPage.next_offset;
    const current=()=>chatCurrent()&&generation.current===scope&&pageFlight.current===flight&&latest.current?.feed_revision===revision;
    setPageLoading(true);setPageError('');
    try {await acceptFeedResponse(api.get<Page>('/discovery/feed',{params:{revision,offset}}).then(response=>response.data),scope,
      ()=>({active:current(),scope:generation.current}),revision,offset,next=>{setItems(items=>mergePage(items,next.items));publishPage(next);});}
    catch(failure){if(current())setPageError('Non riesco a caricare altre proposte. Puoi riprovare senza cambiare la ricerca.');}
    finally{if(current()){pageFlight.current=undefined;setPageLoading(false);}}
  }
  async function acceptPreference() {if(!proposal)return false;const result=await mutate(async()=> ({...(await api.put('/discovery/preferences',proposal,{headers:{'X-Discovery-Version':latest.current?.version}})).data,operation:'preferences_saved'}));if(result)setProposal(undefined);return result;}
  const updateSuperQuota=(value:number)=>setConfig(current=>current?{...current,remaining_super_likes:value}:current);
  return {chatCompanionScope:chatOwner,companionCue:companionCue?.owner===chatOwner?companionCue:undefined,config,state,items,page,pageLoading:pageOwner.current===chatOwner&&pageLoading,pageError:pageOwner.current===chatOwner?pageError:'',currentRevision:()=>latest.current?.feed_revision,initialSession,localChats:localOwner.current===chatOwner?localChats:[],hasUnreadArchive:localOwner.current===chatOwner&&unreadArchive.length>0,loadChatArchive,archiveLoading,archiveError,chatRestoring,cancelChat,pendingChat:localOwner.current===chatOwner?pendingChat:undefined,chatRecoverable,checkChat,retryChat,recoverChat,releaseChat,booted,ready:!!config?.ready,loading,busy,error,proposal,reload,updateIntent,reset,startTonight,otherSuggestions,chat,more,acceptPreference,updateSuperQuota};
}
