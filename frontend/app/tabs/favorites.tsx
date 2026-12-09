import {ActionFeedback,useActionNotice} from '@/components/ActionFeedback';
import {PresentationPop} from '@/components/PresentationPop';
import {Text} from '@/components/Typography';
import {useIsFocused} from '@react-navigation/native';
import {router} from 'expo-router';
import {useRef,useState} from 'react';
import {VaultCollection} from '@/components/VaultCollection';
import {VaultSheet,VaultDepth} from '@/components/VaultSheet';
import {useSharedValue} from 'react-native-reanimated';
import {Bookmark,ArrowUpRight} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {SafeAreaView} from 'react-native-safe-area-context';
import {View,useWindowDimensions} from 'react-native';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,authSession} from '@/services/api';
import {newRequestId} from '@/services/discovery';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Header,Button,Chip,Sheet,StateNotice,uiStyles as u} from '@/components/MobileUI';
import type {Content} from '@/types/content';
import {vaultCategories,vaultCategory,type VaultCategory} from '@/services/vault-categories';
import {vaultIdentity} from '@/services/vault-motion';
const views=[{key:'unwatched',label:'Da guardare'},{key:'watched',label:'Guardati'},{key:'matches',label:'Match'}] as const;
type VaultView=typeof views[number]['key'];
export default function Vault(){return <AuthGate mode="authenticated"><OwnedVault/></AuthGate>;}
function OwnedVault(){
 const owner=useAuthState().profile?.id;
 return owner?<Saved key={owner} owner={owner}/>:null;
}
function Saved({owner}:{owner:string}){
 const depth=useSharedValue(0);
 const {width,fontScale}=useWindowDimensions();const [selected,setSelected]=useState<string>();
 const [pendingRemoval,setPendingRemoval]=useState<Content>();
 const focused=useIsFocused();const [view,setView]=useState<VaultView>('unwatched'),[category,setCategory]=useState<VaultCategory|'all'>('all'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);const lock=useRef(false);
 const client=useQueryClient(),scope=useRef('');scope.current=`${owner}:${view}:${selected}:${focused}`;const [confirmation,setConfirmation]=useState(0),[pendingKind,setPendingKind]=useState<string>();
 useActionNotice(notice,setNotice,`${owner}:${view}:${focused}`);
 const q=useQuery({queryKey:['favorites',owner],enabled:focused&&view!=='matches',queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 const matches=useQuery({queryKey:['match-history',owner],enabled:focused&&view==='matches',queryFn:async({signal})=>(await api.get<Content[]>('/favorites/matches',{signal})).data});
 async function update(item:Content,judgment?:'watched_liked'|'watched_disliked'){
  if(lock.current)return;const operationScope=scope.current;lock.current=true;setBusy(true);setPendingKind(judgment??'seen');
  try{const r=judgment?await api.post('/swipes',{content_id:item.id,swipe_type:'right',decision_kind:judgment,request_id:newRequestId(),expected_version:item.decision_version??0}):await api.put('/favorites/'+item.id+'/watched',{watched:true});
   if(judgment?r.data.interaction_saved!==true:r.data.consumption_saved!==true)throw Error();if(operationScope!==scope.current)return;
   client.setQueryData<Content[]>(['favorites',owner],previous=>previous?.map(row=>row.id===item.id?{...row,watched:true,...(judgment?{decision_kind:judgment,decision_version:r.data.decision_version??row.decision_version}:{})}:row));
   if(!r.data.duplicate){setConfirmation(n=>n+1);setNotice(judgment?'Giudizio aggiornato.':'Segnato come guardato. Puoi aggiungere un giudizio.');}await q.refetch();
  }catch{if(operationScope===scope.current)setNotice('Conferma non ricevuta: rileggi lo stato prima di riprovare.');}finally{lock.current=false;setBusy(false);setPendingKind(undefined);}
 }
 async function remove(item:Content,origin=view){
  if(lock.current||authSession.getState().profile?.id!==owner)return;
  const operationScope=scope.current,id=vaultIdentity(item);
  const keepsJudgment=item.decision_kind==='watched_liked'||item.decision_kind==='watched_disliked';
  const url=origin==='matches'?'/favorites/matches/'+item.match_session_id:'/favorites/'+item.id+(origin==='watched'?'/watched':'');
  const queryKey=origin==='matches'?['match-history',owner]:['favorites',owner];
  lock.current=true;setBusy(true);setPendingKind('remove');setNotice('');
  try{
   const response=await api.delete(url);
   if(response.data.ok!==true||(origin==='watched'&&response.data.removed_from_vault!==true))throw Error();
   if(authSession.getState().profile?.id!==owner)return;
   await client.cancelQueries({queryKey,exact:true});
   client.setQueryData<Content[]>(queryKey,previous=>previous?.flatMap(row=>vaultIdentity(row)!==id?[row]:origin==='unwatched'&&keepsJudgment?[{...row,saved:false}]:[]));
   if(operationScope===scope.current){
    if(origin===view||!keepsJudgment)setSelected(current=>current===id?undefined:current);
    setNotice(origin==='unwatched'?'Titolo rimosso dai salvati.':origin==='matches'?'Match tolto dalla raccolta.':response.data.judgment_removed?'Titolo e giudizio rimossi.':'Titolo tolto da Guardati.');
   }
  }catch{
   if(authSession.getState().profile?.id===owner)void client.invalidateQueries({queryKey,exact:true});
   if(operationScope===scope.current)setNotice('Rimozione da verificare. Controlla se il titolo compare ancora.');
  }
  finally{lock.current=false;setBusy(false);setPendingKind(undefined);}
 }
 function requestRemoval(item:Content){
  if(lock.current)return;
  if(view!=='watched'){void remove(item);return;}
  setSelected(undefined);
  setPendingRemoval(item);
 }
 const activeQuery=view==='matches'?matches:q;
 const items=view==='matches'?(matches.data??[]):(q.data??[]).filter(i=>view==='watched'
  ?i.watched&&(category==='all'||vaultCategory(i.content_type)===category)
  :!i.watched&&i.saved);
 const current=activeQuery.data?.find(i=>vaultIdentity(i)===selected);
 const columns=fontScale>1.3?1:width>=390?3:2,tileWidth=(Math.min(width,700)-32-12*(columns-1))/columns;
 const changeView=(next:VaultView)=>{setSelected(undefined);setView(next);setCategory('all');};
 const header=<View style={{gap:20}}>
  <Header title="Vault" action={<Bookmark size={24} color={v.colors.accent}/>}/>
  <View style={u.wrap}>{views.map(({key,label})=><Chip key={key} label={label} selected={view===key} onPress={()=>changeView(key)}/>)}</View>
  {view==='watched'&&<View style={u.wrap}><Chip label="Tutte" selected={category==='all'} onPress={()=>setCategory('all')}/>{vaultCategories.map(value=><Chip key={value.key} label={value.label} selected={category===value.key} onPress={()=>setCategory(value.key)}/>)}</View>}
  {pendingKind==='remove'?<Text style={u.muted} accessibilityLiveRegion="polite">Rimozione in corso…</Text>:notice?<ActionFeedback message={notice}/>:null}
  {activeQuery.isLoading&&<StateNotice loading message={view==='matches'?'Carico i tuoi Match…':'Carico i tuoi titoli…'}/>}
  {activeQuery.isError&&<StateNotice message={view==='matches'?'Non riesco a leggere i Match.':'Non riesco a leggere il Vault.'} onRetry={()=>void activeQuery.refetch()}/>}
 </View>;
 const empty=!activeQuery.isLoading&&!activeQuery.isError?<View style={{alignItems:'center',gap:16,paddingVertical:40}}>
  <Bookmark size={48} color={v.colors.accent}/>
  <Text style={u.heading}>{view==='matches'?'Qui ritrovi i tuoi Match':view==='watched'?'Nessun titolo in Guardati':'Qui il «poi lo guardo» ha un posto'}</Text>
  <Button label="Esplora in Scopri" onPress={()=>router.push('/tabs/feed')} icon={<ArrowUpRight size={18} color={v.colors.text}/>}/>
 </View>:null;
 return <SafeAreaView edges={['top','left','right']} style={u.screen}><View style={{flex:1,minHeight:0,width:'100%',maxWidth:700,alignSelf:'center'}}>
 <VaultDepth progress={depth} open={!!current}><VaultCollection items={items} owner={owner} view={view} ready={activeQuery.data!==undefined} focused={focused} columns={columns} tileWidth={tileWidth} modalOpen={!!current||!!pendingRemoval} onOpen={item=>setSelected(vaultIdentity(item))} onHide={requestRemoval} removeBusy={busy} header={header} empty={empty}/></VaultDepth>
 {current&&<VaultSheet title={current.title} progress={depth} onClose={()=>setSelected(undefined)}>
  <DiscoverDetails presentation="embedded" introProgress={depth} item={current} onClose={()=>setSelected(undefined)}>
   <View style={{gap:10}}>
    {view==='matches'?<Text style={u.muted}>{current.match_chosen?'Scelto':'Proposto'}{current.match_date?' · '+new Date(current.match_date).toLocaleDateString('it-IT'):''}</Text>:!current.watched?<Button label="Già guardato" loading={busy&&pendingKind==='seen'} disabled={busy} onPress={()=>void update(current)}/>:<>
     <Text style={u.heading}>Il tuo giudizio</Text>
     {!['watched_liked','watched_disliked'].includes(current.decision_kind??'')&&<Text style={u.muted}>Nessun giudizio espresso</Text>}
     <PresentationPop event={confirmation}><View style={u.wrap}>{(['watched_liked','watched_disliked'] as const).map(k=><Button key={k} label={k==='watched_liked'?'Apprezzato':'Non apprezzato'} selected={current.decision_kind===k} loading={busy&&pendingKind===k} disabled={busy} onPress={()=>void update(current,k)}/>)}</View></PresentationPop>
    </>}
    <Button label={view==='matches'?'Togli dai Match':view==='watched'?'Togli da Guardati':'Rimuovi dai salvati'} loading={busy&&pendingKind==='remove'} disabled={busy} onPress={()=>requestRemoval(current)}/>
    {view==='watched'&&current.saved&&<Button label="Rimuovi salvataggio" disabled={busy} onPress={()=>void remove(current,'unwatched')}/>}
    {notice&&<ActionFeedback message={notice}/>}
   </View>
  </DiscoverDetails>
 </VaultSheet>}
 {pendingRemoval&&focused&&<Sheet title="Rimuovere il titolo?" onClose={()=>setPendingRemoval(undefined)}>
  <Text style={u.body}>«{pendingRemoval.title}» verrà tolto dal Vault insieme al suo eventuale giudizio.</Text>
  <View style={u.wrap}>
   <Button label="Annulla" onPress={()=>setPendingRemoval(undefined)}/>
   <Button primary label="Rimuovi" onPress={()=>{const item=pendingRemoval;setPendingRemoval(undefined);void remove(item,'watched');}}/>
  </View>
 </Sheet>}

 </View></SafeAreaView>;
}
