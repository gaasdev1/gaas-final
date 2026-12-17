import {ChatCompanion} from '@/components/brand/ChatCompanion';
import {useCompanionGuidance} from '@/services/companion-guidance';
import {chatCompanionEnabled} from '@/services/companion-expression';
import {ActionFeedback,useActionNotice} from '@/components/ActionFeedback';
import {PresentationPop} from '@/components/PresentationPop';
import {Text} from '@/components/Typography';
import {useIsFocused} from '@react-navigation/native';
import {router} from 'expo-router';
import {useMemo,useRef,useState} from 'react';
import {VaultHeader,type VaultView} from '@/components/VaultHeader';
import {VaultActions,VaultFilterPanel} from '@/components/VaultPanels';
import {VaultCollection} from '@/components/VaultCollection';
import {VaultSheet,VaultDepth} from '@/components/VaultSheet';
import {useSharedValue} from 'react-native-reanimated';
import {ArrowUpRight,Bookmark,Eye,Sparkles} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {SafeAreaView} from 'react-native-safe-area-context';
import {View,useWindowDimensions} from 'react-native';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api,authSession} from '@/services/api';
import {newRequestId} from '@/services/discovery';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Button,Sheet,StateNotice,uiStyles as u} from '@/components/MobileUI';
import type {Content} from '@/types/content';
import {vaultCategories,vaultCategory,type VaultCategory} from '@/services/vault-categories';
import {vaultIdentity} from '@/services/vault-motion';
type Category=VaultCategory|'all';
const vaultTip:Record<VaultView,string>={
 matches:'Qui ritrovi i Match delle tue ricerche. Se vuoi sceglierne uno nuovo, riparti da Scopri.',
 unwatched:'Tocca il lucchetto su una scheda in Scopri per tenerla qui per dopo.',
 watched:'Tocca l’occhio in Scopri per ritrovare qui un titolo che hai già visto, insieme al tuo eventuale giudizio.',
};
export default function Vault(){return <AuthGate mode="authenticated"><OwnedVault/></AuthGate>;}
function OwnedVault(){
 const owner=useAuthState().profile?.id;
 return owner?<Saved key={owner} owner={owner}/>:null;
}
function Saved({owner}:{owner:string}){
 const companion=useCompanionGuidance()&&chatCompanionEnabled;
 const depth=useSharedValue(0);
 const {width,fontScale}=useWindowDimensions();const [selected,setSelected]=useState<string>();
 const [filterOpen,setFilterOpen]=useState(false),[filterDraft,setFilterDraft]=useState<Category>('all'),[actionsOpen,setActionsOpen]=useState(false);
 const appliedFilter=useRef<Category>();
 const [pendingRemoval,setPendingRemoval]=useState<Content>();
 const focused=useIsFocused();const [view,setView]=useState<VaultView>('unwatched'),[category,setCategory]=useState<VaultCategory|'all'>('all'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);const lock=useRef(false);
 const client=useQueryClient(),scope=useRef('');scope.current=`${owner}:${view}:${selected}:${focused}:${actionsOpen}`;const [confirmation,setConfirmation]=useState(0),[pendingKind,setPendingKind]=useState<string>();
 useActionNotice(notice,setNotice,`${owner}:${view}:${focused}`);
 const q=useQuery({queryKey:['favorites',owner],enabled:focused&&view!=='matches',queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 const matches=useQuery({queryKey:['match-history',owner],enabled:focused&&view==='matches',queryFn:async({signal})=>(await api.get<Content[]>('/favorites/matches',{signal})).data});
 async function update(item:Content,judgment?:'watched_liked'|'watched_disliked'){
  if(lock.current)return;const operationScope=scope.current;lock.current=true;setBusy(true);setPendingKind(judgment??'seen');
  try{const r=judgment?await api.post('/swipes',{content_id:item.id,swipe_type:'right',decision_kind:judgment,request_id:newRequestId(),expected_version:item.decision_version??0}):await api.put('/favorites/'+item.id+'/watched',{watched:true});
   if(judgment?r.data.interaction_saved!==true:r.data.consumption_saved!==true)throw Error();if(operationScope!==scope.current)return;
   client.setQueryData<Content[]>(['favorites',owner],previous=>previous?.map(row=>row.id===item.id?{...row,watched:true,...(judgment?{decision_kind:judgment,decision_version:r.data.decision_version??row.decision_version}:{})}:row));
   if(!r.data.duplicate){setConfirmation(n=>n+1);setNotice(judgment?'Giudizio aggiornato.':'Segnato come guardato. Puoi aggiungere un giudizio.');}await q.refetch();return operationScope===scope.current;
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
 const collections=useMemo(()=>({
  watched:q.data?.filter(item=>item.watched),
  unwatched:q.data?.filter(item=>!item.watched&&item.saved),
  matches:matches.data,
 }),[matches.data,q.data]);
 const categoryItems=collections.watched;
 const categoryCounts=useMemo(()=>{
  const counts=new Map<Category,number>();
  if(!categoryItems)return counts;
  counts.set('all',categoryItems.length);
  for(const item of categoryItems){
   const key=vaultCategory(item.content_type);
   if(key)counts.set(key,(counts.get(key)??0)+1);
  }
  return counts;
 },[categoryItems]);
 const categoryOptions=[{key:'all' as const,label:'Tutte'},...vaultCategories.filter(option=>
  option.key==='movie'||option.key==='tv'||(categoryCounts.get(option.key)??0)>0)];
 const items=(collections[view]??[]).filter(item=>view!=='watched'||category==='all'||vaultCategory(item.content_type)===category);
 const current=activeQuery.data?.find(item=>vaultIdentity(item)===selected);
 const largeText=fontScale>1.3,columns=largeText?1:width>=390?3:2;
 const tileWidth=(Math.min(width,700)-28-10*(columns-1))/columns;
 const closeItem=()=>{setSelected(undefined);setActionsOpen(false);};
 const changeView=(next:VaultView)=>{if(view===next)return;closeItem();setView(next);setCategory('all');};
 const status=pendingKind==='remove'?<Text style={u.muted} accessibilityLiveRegion="polite">Rimozione in corso…</Text>:notice?<ActionFeedback message={notice}/>:null;
 const header=<VaultHeader view={view} onView={changeView} category={category} categoryOptions={categoryOptions} onCategory={setCategory}
  counts={{matches:collections.matches?.length,unwatched:collections.unwatched?.length,watched:collections.watched?.length}}
  onFilter={()=>{setFilterDraft(category);setFilterOpen(true);}} status={status}/>;
 const filteredEmpty=view==='watched'&&category!=='all';
 const empty=activeQuery.isLoading
  ?<StateNotice loading message={view==='matches'?'Carico i tuoi Match…':'Carico i tuoi titoli…'}/>
  :activeQuery.isError
  ?<StateNotice message={view==='matches'?'Non riesco a leggere i Match.':'Non riesco a leggere il Vault.'} onRetry={()=>void activeQuery.refetch()}/>
  :activeQuery.data&&<View style={{alignItems:'center',gap:12,paddingVertical:33,paddingHorizontal:12}}>
   {companion?<ChatCompanion expression="neutral" compact staticOnly size={54}/>:view==='matches'?<Sparkles size={30} color={v.colors.accent}/>:view==='watched'?<Eye size={30} color="#8BCFFF"/>:<Bookmark size={30} color={v.colors.accent}/>}
   <Text style={[u.heading,{textAlign:'center'}]}>{filteredEmpty?'Nessun titolo con questo filtro':view==='matches'?'I tuoi Match compariranno qui':view==='watched'?'Nessun titolo in Guardati':'Nessun titolo da guardare'}</Text>
   {companion&&<Text style={[u.muted,{textAlign:'center',maxWidth:300}]}>{filteredEmpty?'Togli il filtro per rivedere tutti i tuoi Guardati.':vaultTip[view]}</Text>}
   {filteredEmpty?<Button label="Togli il filtro" onPress={()=>setCategory('all')}/>:<Button label="Esplora in Scopri" onPress={()=>router.push('/tabs/feed')} icon={<ArrowUpRight size={17} color={v.colors.text}/>}/>}
  </View>;
 return <SafeAreaView edges={['top','left','right']} style={u.screen}><View style={{flex:1,minHeight:0,width:'100%',maxWidth:700,alignSelf:'center'}}>
 <VaultDepth progress={depth} open={!!current||!!pendingRemoval||filterOpen}>
  <VaultCollection items={items} owner={owner} view={view} ready={activeQuery.data!==undefined} focused={focused} columns={columns} tileWidth={tileWidth}
   largeText={largeText} modalOpen={!!current||!!pendingRemoval||filterOpen} onOpen={item=>{setActionsOpen(false);setSelected(vaultIdentity(item));}}
   onManage={item=>{
    if(view==='matches'){
     if(item.match_session_id)requestRemoval(item);
     return;
    }
    setActionsOpen(true);setSelected(vaultIdentity(item));
   }} removeBusy={busy} header={header} empty={empty??null}/>
 </VaultDepth>
 {filterOpen&&<VaultSheet variant="filters" progress={depth} onClose={()=>{
  if(appliedFilter.current)setCategory(appliedFilter.current);
  appliedFilter.current=undefined;
  setFilterOpen(false);
 }}>
  {dismiss=><VaultFilterPanel options={categoryOptions} value={filterDraft} onChange={setFilterDraft}
   resultCount={categoryItems===undefined?undefined:categoryCounts.get(filterDraft)??0}
   onApply={()=>{appliedFilter.current=filterDraft;dismiss();}}/>}
 </VaultSheet>}
 {current&&<VaultSheet variant={actionsOpen?'actions':'detail'} progress={depth} onClose={closeItem}>
 {actionsOpen?<VaultActions title={current.title} notice={notice} onDetails={()=>setActionsOpen(false)} busy={busy}
  onWatch={view==='unwatched'&&!current.watched?()=>void update(current).then(ok=>{if(ok)closeItem();}):undefined}
  onJudgment={view==='watched'&&current.watched?()=>setActionsOpen(false):undefined}
  removeLabel={view==='matches'?'Togli dai Match':view==='watched'?'Togli da Guardati':'Rimuovi dai salvati'}
  removeHint={view==='watched'?'Rimuove anche l’eventuale giudizio.':undefined} onRemove={()=>requestRemoval(current)}/>
 :<DiscoverDetails presentation="embedded" introProgress={depth} item={current} onClose={closeItem}>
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
  </DiscoverDetails>}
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
