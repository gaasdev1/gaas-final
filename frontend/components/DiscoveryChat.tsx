import {ChatCompanion} from './brand/ChatCompanion';
import {chatCompanionEnabled} from '@/services/companion-expression';
import {useChatCompanion} from '@/services/use-chat-companion';
import {useCompanionGuidance} from '@/services/companion-guidance';
import {useChatScroll} from './useChatScroll';
import {MotionPressable,MotionTransition,useReducedMotion} from './Motion';
import {CatalogFilterControls} from './CatalogFilterControls';
import {catalogFilterError,catalogFilterOverrides,catalogFilterValues,type CatalogFilters} from '@/services/catalog-filters';
import {activeGenreException,chatRows,currentChatStart,keyedConversation,visibleLocalMessages,genreExceptionMessages,type ChatFocus,type ChatEnvelope,type ConversationMessage} from '@/services/chat-presentation';
import {recordUIEvent} from '@/services/diagnostics';
import {ChatWaiting,ChatMessageEntry} from './ChatWaiting';
import {Text,TextInput} from '@/components/Typography';
import {uniqueGenres} from '@/services/genres';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Modal,View,Pressable,ScrollView,StyleSheet,KeyboardAvoidingView,Platform,Image} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {ArrowLeft,Send,Film,ChevronDown,X,ArrowDown} from 'lucide-react-native';
import {visual as v,genreLabel} from '@/config/visual';
import type {useDiscovery} from '@/services/discovery';
import type {Content} from '@/types/content';
type Discovery=ReturnType<typeof useDiscovery>;
const noConversation:ConversationMessage[]=[];
const noLocalMessages:ChatEnvelope[]=[];
export function DiscoveryChat({open,onClose,draft,onDraft,onSend,discovery,reference,referenceItem,attachableItem,onAttachReference,question,onClearReference,onFocusChoice,onGenreException,onDecline,onSaveContent,onCriteriaApplied}:{open:boolean;onClose:()=>void;draft:string;onDraft:(value:string)=>void;onSend:()=>void;discovery:Discovery;reference?:string;referenceItem?:Content;attachableItem?:Content;onAttachReference?:()=>void;question?:string;onDecline?:()=>void;onClearReference?:()=>void;onFocusChoice?:(mode:ChatFocus)=>void;onGenreException?:(choice:keyof typeof genreExceptionMessages)=>void;onSaveContent?:(item:Content)=>void;onCriteriaApplied?:(revision:number)=>void}){
 const [detail,setDetail]=useState<Content>();
 const [archiveOpen,setArchiveOpen]=useState(false),[historyOpen,setHistoryOpen]=useState(false);
 const motion=!useReducedMotion();
 const [proposalDetails,setProposalDetails]=useState(false),[composerHeight,setComposerHeight]=useState(48);
 const guidance=useCompanionGuidance();
 const conversation=discovery.state?.conversation??noConversation;
 const local=discovery.localChats??noLocalMessages;
 const searchStart=useMemo(()=>currentChatStart(conversation),[conversation]);
 const currentConversation=useMemo(()=>searchStart?conversation.slice(searchStart):conversation,[conversation,searchStart]);
 const localMessages=useMemo(()=>visibleLocalMessages(local,conversation),[local,conversation]);
 const failedMessages=useMemo(()=>localMessages.filter(message=>message._local_status==='failed'),[localMessages]);
 const activeMessages=useMemo(()=>localMessages.filter(message=>message._local_status!=='failed'),[localMessages]);
 const history=useMemo(()=>historyOpen&&searchStart?keyedConversation(conversation.slice(0,searchStart)):[],[conversation,historyOpen,searchStart]);
 const rows=useMemo(()=>chatRows(currentConversation,activeMessages,guidance?question:undefined),[currentConversation,activeMessages,guidance,question]);
 useEffect(()=>{setArchiveOpen(false);setHistoryOpen(false);},[discovery.chatCompanionScope,open,searchStart]);
 const last=rows.at(-1),emptyChat=rows.length===0;
 const {messages,unread,follow,jumpToLatest,onScroll,onContentLayout}=useChatScroll(open,discovery.chatCompanionScope,last);
 const [initialMessageKeys]=useState(()=>new Set(rows.map(row=>row.key)));
 const [measuredLocal]=useState(()=>new Set<string>());
 const edit=useRef({draft,onDraft,recover:discovery.recoverChat});
 edit.current={draft,onDraft,recover:discovery.recoverChat};
 const recoverMessage=useCallback((envelope:ChatEnvelope)=>{
  const current=edit.current,text=current.recover(envelope);
  if(text===undefined)return;
  if(current.draft!==text)current.onDraft(current.draft?current.draft+'\n'+text:text);
  setArchiveOpen(false);
 },[]);
 useEffect(()=>{if(!draft)setComposerHeight(48);},[draft]);
 const latestAssistant=useMemo(()=>[...currentConversation].reverse().find(message=>message.role==='assistant'),[currentConversation]);
 const focusQuestion=latestAssistant?.focus_question;
 const exception=activeGenreException(currentConversation,discovery.state?.version);
 const busy=discovery.busy,pending=discovery.pendingChat;
 const showCompanion=open&&guidance&&chatCompanionEnabled;
 const companion=useChatCompanion({open,scope:discovery.chatCompanionScope,welcome:emptyChat&&showCompanion,draft,pending,
  local,conversation,loading:discovery.loading,busy,error:discovery.error,recoverable:discovery.chatRecoverable,cue:discovery.companionCue});
 const canSend=!!draft.trim()&&!busy&&!pending&&!discovery.chatRestoring&&!!discovery.config?.ai_ready;
 const submit=()=>{if(canSend){setArchiveOpen(false);onSend();}};
 const failedNotice=failedMessages.some(message=>message._local_error===discovery.error);
 const waitingLabel=companion.phase==='saving'?'Conservo il messaggio…':
  companion.phase==='requesting'?'Attendo la risposta':
  discovery.loading&&busy?'Carico le nuove card…':
  busy&&companion.phase==='idle'?'Aggiorno la ricerca…':undefined;
 const bubbles=useMemo(()=>[...history.map(message=>({...message,local:undefined})),...rows].map((message,index)=>{
  const localMessage=message.local;
  return <ChatMessageEntry enabled={index>=history.length&&message.role==='assistant'&&motion&&!initialMessageKeys.has(message.key)} key={message.key}
   onLayout={localMessage?()=>{
    if(localMessage._started_at===undefined||localMessage._local_status==='uncertain'||measuredLocal.has(localMessage.request_id))return;
    measuredLocal.add(localMessage.request_id);
    recordUIEvent('chat_local_visible',{operation_id:localMessage.request_id,duration_ms:Math.max(0,performance.now()-localMessage._started_at)});
   }:undefined}
   style={[s.message,message.role==='user'?s.user:s.ai]} accessibilityLabel={(message.role==='user'?'Tu: ':'GAAS: ')+message.content}>
   <Text selectable style={s.body}>{message.content}</Text>
   {message.catalog_references?.slice(0,3).map(reference=><View key={reference.id??reference.title} style={s.reference}>
    {reference.image_url&&<Image source={{uri:reference.image_url}} style={s.thumb}/>}
    <Text numberOfLines={2} style={s.caption}>{reference.title}{reference.release_year?' · '+reference.release_year:''}</Text>
   </View>)}
  </ChatMessageEntry>;
 }),[history,rows,motion,initialMessageKeys,measuredLocal]);
 const [filtersOpen,setFiltersOpen]=useState(false),[filterDraft,setFilterDraft]=useState<CatalogFilters>({}),[filterError,setFilterError]=useState('');
 useEffect(()=>{if(discovery.state)setFilterDraft(catalogFilterValues(discovery.state.intent));},[discovery.state?.intent]);
 async function applyFilters(){if(!discovery.state)return;const problem=catalogFilterError(filterDraft);setFilterError(problem);if(problem)return;const ok=await discovery.updateIntent({...discovery.state.intent,...filterDraft,catalog_filter_overrides:catalogFilterOverrides(discovery.state.intent.catalog_filter_overrides)});if(ok){const revision=discovery.currentRevision();if(revision!==undefined)onCriteriaApplied?.(revision);setFiltersOpen(false);onClose();}}
 return <Modal visible={open} animationType={motion?'fade':'none'} onRequestClose={onClose} presentationStyle="fullScreen"><SafeAreaView style={s.safe}><KeyboardAvoidingView style={s.flex} behavior={Platform.OS==='ios'?'padding':'height'}><View style={s.shell}>
  <View style={s.header}>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Torna alle card" style={s.icon} onPress={onClose}><ArrowLeft size={22} color={v.colors.text}/></MotionPressable>
   <View style={[s.flex,s.headerIdentity]}>
    {showCompanion&&!emptyChat&&<ChatCompanion expression={companion.expression} active={!detail} compact size={34}/>}
   </View>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Anno e voto nella Chat" accessibilityState={{expanded:filtersOpen}} disabled={busy||!!pending} onPress={()=>{if(!filtersOpen)follow();setFiltersOpen(!filtersOpen);}} style={s.confirm}><Text style={s.confirmText}>Anno e voto</Text></MotionPressable>
  </View>
  {!reference&&attachableItem&&onAttachReference&&<Pressable accessibilityRole="button" accessibilityLabel={'Aggiungi alla chat '+attachableItem.title} disabled={busy||!!pending} onPress={onAttachReference} style={[s.context,{minHeight:44}]}><Film size={18} color={v.colors.muted}/><Text numberOfLines={2} style={s.caption}>Aggiungi questa card: {attachableItem.title}</Text></Pressable>}
  {reference&&<View style={s.context}><Pressable accessibilityRole="button" accessibilityLabel={'Dettagli di '+reference} disabled={!referenceItem} onPress={()=>setDetail(referenceItem)} style={{flex:1,minHeight:48,flexDirection:'row',alignItems:'center',gap:10}}>{referenceItem?.image_url?<Image source={{uri:referenceItem.image_url}} style={s.thumb}/>:<Film size={20} color={v.colors.muted}/>}<View style={{flex:1,gap:2}}><Text style={s.caption}>Su questo titolo</Text><Text numberOfLines={1} style={s.caption}>{reference}</Text></View></Pressable>{onClearReference&&<Pressable accessibilityRole="button" accessibilityLabel="Rimuovi riferimento e cambia focus" onPress={onClearReference} style={s.icon}><X size={18} color={v.colors.muted}/></Pressable>}</View>}
  <View style={s.flex}>
  <ScrollView ref={messages} testID="chat-messages" onScroll={onScroll} scrollEventThrottle={32} onLayout={onContentLayout}
   style={s.flex} contentContainerStyle={s.messages} keyboardShouldPersistTaps="handled" onContentSizeChange={onContentLayout}>
   {emptyChat&&<View style={s.welcome}>
    {showCompanion&&<ChatCompanion expression={companion.expression} active={!detail} size={136}/>}
    <Text accessibilityRole="header" style={s.welcomeTitle}>Che guardiamo?</Text>
    <Text style={s.caption}>Dimmi il genere, quanto tempo hai o che atmosfera cerchi.</Text>
   </View>}
   {searchStart>0&&<Pressable accessibilityRole="button" accessibilityState={{expanded:historyOpen}} onPress={()=>setHistoryOpen(value=>!value)} style={s.detail}>
    <Text style={s.caption}>{historyOpen?'Chiudi conversazioni precedenti':'Conversazioni precedenti'}</Text>
    <ChevronDown size={16} color={v.colors.muted}/>
   </Pressable>}
   {bubbles}
   {focusQuestion&&!busy&&!discovery.pendingChat&&onFocusChoice&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{([{mode:'title',label:'Simile a questo'},{mode:'independent',label:'Nuova ricerca'}] as const).map(choice=><Pressable key={choice.mode} accessibilityRole="button" style={s.suggestion} onPress={()=>onFocusChoice(choice.mode)}><Text style={s.caption}>{choice.label}</Text></Pressable>)}</View>}
   {exception&&!busy&&!discovery.pendingChat&&!discovery.chatRestoring&&onGenreException&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    <Pressable accessibilityRole="button" style={s.confirm} onPress={()=>onGenreException('accept')}><Text style={s.confirmText}>{genreExceptionMessages.accept}</Text></Pressable>
    <Pressable accessibilityRole="button" style={s.suggestion} onPress={()=>onGenreException('decline')}><Text style={s.caption}>{genreExceptionMessages.decline}</Text></Pressable>
   </View>}
   <MotionTransition changeKey={String(filtersOpen)} style={!filtersOpen&&s.hiddenPanel}>
   {filtersOpen&&<View style={[s.proposal,{maxWidth:'100%',width:'100%'}]}><Text style={s.label}>Solo per questa ricerca</Text><CatalogFilterControls value={filterDraft} onChange={setFilterDraft} disabled={busy}/>{!!filterError&&<Text accessibilityRole='alert' style={s.caption}>{filterError}</Text>}<Pressable accessibilityRole='button' disabled={busy} onPress={()=>void applyFilters()} style={s.confirm}><Text style={s.confirmText}>Applica</Text></Pressable></View>}
   </MotionTransition>
   {discovery.proposal&&<View style={s.proposal}><Text style={s.label}>Vuoi aggiungerlo ai tuoi gusti?</Text><Text style={s.caption}>Anni: {discovery.proposal.min_year??'qualsiasi'}–{discovery.proposal.max_year??'qualsiasi'} · Voto minimo: {discovery.proposal.min_public_rating??'nessuno'}</Text><Pressable accessibilityRole="button" accessibilityState={{expanded:proposalDetails}} style={s.detail} onPress={()=>setProposalDetails(x=>!x)}><Text style={s.caption}>Rivedi le modifiche</Text><ChevronDown size={18} color={v.colors.muted}/></Pressable>{proposalDetails&&<Text style={s.caption}>Graditi: {uniqueGenres(discovery.proposal.favorite_genres).map(genreLabel).join(', ')||'nessuno'}{'\n'}Meno graditi: {uniqueGenres(discovery.proposal.avoid_genres).map(genreLabel).join(', ')||'nessuno'}{'\n'}Esclusi: {uniqueGenres(discovery.proposal.blocked_genres??[]).map(genreLabel).join(', ')||'nessuno'}</Text>}<Pressable accessibilityRole="button" disabled={busy} style={s.confirm} onPress={()=>void discovery.acceptPreference()}><Text style={s.confirmText}>Conferma nei miei gusti</Text></Pressable>{onDecline&&<Pressable accessibilityRole="button" disabled={busy} onPress={onDecline} style={s.detail}><Text style={s.caption}>Non aggiungere ai miei gusti</Text></Pressable>}</View>}
   {pending&&!busy&&companion.phase!=='requesting'&&<View accessibilityRole="alert" style={s.error}>
    <Text style={s.body}>{discovery.error||'La risposta è da verificare. Il messaggio resta conservato.'}</Text>
    <Pressable accessibilityRole="button" onPress={()=>void discovery.checkChat()} style={s.detail}><Text style={s.resultText}>Verifica risposta</Text></Pressable>
    {discovery.chatRecoverable?<Pressable accessibilityRole="button" onPress={()=>void discovery.releaseChat()} style={s.detail}><Text style={s.resultText}>Chiudi l’attesa senza reinviare</Text></Pressable>:
     pending.message&&<Pressable accessibilityRole="button" onPress={()=>void discovery.retryChat()} style={s.detail}><Text style={s.resultText}>Riprova il messaggio conservato</Text></Pressable>}
   </View>}
   {discovery.error&&!pending&&!failedNotice&&<View accessibilityRole="alert" style={s.error}>
    <Text style={s.body}>{discovery.error}</Text>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>void discovery.reload()} style={s.detail}><Text style={s.resultText}>Rileggi lo stato</Text></Pressable>
   </View>}
   {!!waitingLabel&&<ChatWaiting motion={motion} useMark={!showCompanion||companion.phase!=='requesting'} label={waitingLabel}/>}
  </ScrollView>
   {unread&&<MotionPressable accessibilityRole="button" accessibilityLabel="Vai ai nuovi messaggi" onPress={jumpToLatest} style={s.result}>
    <ArrowDown size={16} color={v.colors.muted}/><Text style={s.caption}>Nuovi messaggi</Text>
   </MotionPressable>}
  </View>
  {!busy&&!pending&&(failedMessages.length>0||discovery.hasUnreadArchive)&&<View style={s.archive}>
   <Pressable accessibilityRole="button" accessibilityState={{expanded:archiveOpen}} accessibilityLiveRegion={failedNotice?'polite':'none'} onPress={()=>{if(!archiveOpen)void discovery.loadChatArchive();setArchiveOpen(!archiveOpen);}} style={s.detail}>
    <Text style={s.caption}>{failedNotice?'Invio non completato · Recupera':'Invii da recuperare'}</Text>
    <ChevronDown size={16} color={v.colors.muted}/>
   </Pressable>
   {archiveOpen&&<ScrollView keyboardShouldPersistTaps="handled" style={s.archiveList} contentContainerStyle={{gap:8}}>
    {discovery.archiveLoading&&<Text accessibilityLiveRegion="polite" style={s.caption}>Recupero gli invii…</Text>}
    {!!discovery.archiveError&&<Text accessibilityLiveRegion="polite" style={s.caption}>{discovery.archiveError}</Text>}
    {[...failedMessages].reverse().map(message=><View key={message.request_id} style={s.archivedMessage}>
     <Text selectable style={s.body}>{message.message}</Text>
     {message._local_error&&<Text style={s.caption}>{message._local_error}</Text>}
     <Pressable accessibilityRole="button" onPress={()=>recoverMessage(message)} style={s.detail}><Text style={s.resultText}>Recupera testo nella bozza</Text></Pressable>
    </View>)}
   </ScrollView>}
  </View>}
  <View style={s.composer}>
   <TextInput accessibilityLabel="Messaggio a GAAS" placeholder="Scrivi a GAAS…" placeholderTextColor={v.colors.muted} value={draft} onChangeText={onDraft}
    multiline returnKeyType="send" submitBehavior={Platform.OS==='web'?'newline':'submit'} onSubmitEditing={()=>{if(Platform.OS!=='web')submit();}}
    onKeyPress={event=>{
     const key=event.nativeEvent as typeof event.nativeEvent&{shiftKey?:boolean;isComposing?:boolean;keyCode?:number};
     if(Platform.OS==='web'&&key.key==='Enter'&&!key.shiftKey&&!key.isComposing&&key.keyCode!==229){event.preventDefault();submit();}
    }}
    maxLength={2000} scrollEnabled={composerHeight>=112} onContentSizeChange={event=>setComposerHeight(Math.max(48,Math.min(112,event.nativeEvent.contentSize.height)))} style={[s.input,{height:composerHeight}]}/>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Invia messaggio" disabled={!canSend} style={[s.send,!canSend&&{opacity:.45}]} onPress={submit}>
    <Send size={21} strokeWidth={2} color={v.colors.onAccent}/>
   </MotionPressable>
  </View>
 </View></KeyboardAvoidingView>{detail&&<DiscoverDetails item={detail} onSave={onSaveContent?()=>onSaveContent(detail):undefined} onClose={()=>setDetail(undefined)}/>}</SafeAreaView></Modal>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:v.colors.background},flex:{flex:1,minHeight:0},shell:{flex:1,minHeight:0,width:'100%',maxWidth:760,alignSelf:'center'},headerIdentity:{flexDirection:'row',alignItems:'center'},header:{flexDirection:'row',alignItems:'center',gap:10,padding:8,borderBottomWidth:1,borderBottomColor:v.colors.surface},icon:{width:48,height:48,alignItems:'center',justifyContent:'center'},caption:{fontFamily:v.font,fontSize:14,lineHeight:21,color:v.colors.muted},label:{fontFamily:v.font,fontSize:15,lineHeight:21,fontWeight:'600',color:v.colors.text},body:{fontFamily:v.font,fontSize:16,lineHeight:24,fontWeight:'400',color:v.colors.text},context:{marginHorizontal:16,marginTop:8,padding:8,backgroundColor:v.colors.surface,borderRadius:12,flexDirection:'row',alignItems:'center',gap:10},thumb:{width:28,height:42,borderRadius:4},messages:{padding:16,gap:12,paddingBottom:22},message:{maxWidth:'84%',paddingHorizontal:14,paddingVertical:12,borderRadius:20,gap:8},user:{alignSelf:'flex-end',backgroundColor:v.colors.raised,borderBottomRightRadius:5},ai:{alignSelf:'flex-start',backgroundColor:v.colors.surface,borderBottomLeftRadius:5},welcome:{alignItems:'center',gap:7,paddingVertical:18},welcomeTitle:{fontFamily:v.font,fontSize:26,lineHeight:32,color:v.colors.text,fontWeight:'600'},reference:{padding:8,borderRadius:10,backgroundColor:v.colors.background,flexDirection:'row',alignItems:'center',gap:8},hiddenPanel:{display:'none'},proposal:{alignSelf:'flex-start',maxWidth:'94%',padding:14,borderRadius:16,borderWidth:1,borderColor:v.colors.border,gap:10},detail:{minHeight:44,flexDirection:'row',alignItems:'center',gap:8},confirm:{minHeight:44,borderRadius:12,backgroundColor:v.colors.raised,padding:12,justifyContent:'center'},confirmText:{fontFamily:v.font,fontSize:14,color:v.colors.accent,fontWeight:'600'},result:{position:'absolute',right:12,bottom:9,minHeight:44,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,borderRadius:12,backgroundColor:v.colors.surface},resultText:{fontFamily:v.font,fontSize:14,lineHeight:20,color:v.colors.accent,fontWeight:'500'},error:{padding:12,gap:6,borderLeftWidth:2,borderLeftColor:v.colors.discard},archive:{flexShrink:0,paddingHorizontal:16,borderTopWidth:1,borderTopColor:v.colors.surface},archiveList:{flexGrow:0,maxHeight:150},archivedMessage:{borderRadius:12,paddingHorizontal:12,paddingTop:10,backgroundColor:v.colors.surface,gap:4},suggestion:{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderRadius:22,backgroundColor:v.colors.surface},composer:{flexDirection:'row',alignItems:'flex-end',gap:8,padding:12,borderTopWidth:1,borderTopColor:v.colors.surface},input:{flex:1,fontFamily:v.font,fontWeight:'400',fontSize:16,lineHeight:22,color:v.colors.text,backgroundColor:v.colors.surface,paddingHorizontal:16,paddingVertical:12,borderRadius:24,minHeight:48,maxHeight:112},send:{height:48,width:48,alignItems:'center',justifyContent:'center',backgroundColor:v.colors.accent,borderRadius:24}});
