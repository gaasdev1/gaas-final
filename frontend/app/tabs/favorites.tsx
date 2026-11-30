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
import {FlatList,View,Pressable,StyleSheet,ActivityIndicator,useWindowDimensions} from 'react-native';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {api} from '@/services/api';
import {newRequestId} from '@/services/discovery';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Page,Header,Button,Chip,StateNotice,LibraryPoster,uiStyles as u} from '@/components/MobileUI';
import type {Content} from '@/types/content';
import {theme as t} from '@/config/theme';
import {vaultCategories,vaultCategory,type VaultCategory} from '@/services/vault-categories';
export default function Vault(){return <AuthGate mode="authenticated"><Saved/></AuthGate>;}
function Saved(){
 const depth=useSharedValue(0);
 const {width,fontScale}=useWindowDimensions();const [selected,setSelected]=useState<string>();
 const focused=useIsFocused(),owner=useAuthState().profile?.id;const [view,setView]=useState<'unwatched'|'watched'>('unwatched'),[category,setCategory]=useState<VaultCategory|'all'>('all'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);const lock=useRef(false);
 const client=useQueryClient(),scope=useRef('');scope.current=`${owner}:${selected}:${focused}`;const [confirmation,setConfirmation]=useState(0),[pendingKind,setPendingKind]=useState<string>();
 useActionNotice(notice,setNotice,scope.current);
 const q=useQuery({queryKey:['favorites',owner],enabled:!!owner&&focused,queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 async function update(item:Content,judgment?:'watched_liked'|'watched_disliked'){
  if(lock.current)return;const operationScope=scope.current;lock.current=true;setBusy(true);setPendingKind(judgment??'seen');
  try{const r=judgment?await api.post('/swipes',{content_id:item.id,swipe_type:'right',decision_kind:judgment,request_id:newRequestId(),expected_version:item.decision_version??0}):await api.put('/favorites/'+item.id+'/watched',{watched:true});
   if(judgment?r.data.interaction_saved!==true:r.data.consumption_saved!==true)throw Error();if(operationScope!==scope.current)return;
   client.setQueryData<Content[]>(['favorites',owner],previous=>previous?.map(row=>row.id===item.id?{...row,watched:true,...(judgment?{decision_kind:judgment,decision_version:r.data.decision_version??row.decision_version}:{})}:row));
   if(!r.data.duplicate){setConfirmation(n=>n+1);setNotice(judgment?'Giudizio aggiornato.':'Segnato come guardato. Puoi aggiungere un giudizio.');}await q.refetch();
  }catch{if(operationScope===scope.current)setNotice('Conferma non ricevuta: rileggi lo stato prima di riprovare.');}finally{lock.current=false;setBusy(false);setPendingKind(undefined);}
 }
 async function remove(item:Content){
  if(lock.current||!item.saved)return;const operationScope=scope.current;lock.current=true;setBusy(true);setPendingKind('remove');
  try{
   const response=await api.delete('/favorites/'+item.id);if(response.data.ok!==true)throw Error();
   if(operationScope!==scope.current)return;
   const hasJudgment=item.decision_kind==='watched_liked'||item.decision_kind==='watched_disliked';
   client.setQueryData<Content[]>(['favorites',owner],previous=>previous?.flatMap(row=>row.id!==item.id?[row]:hasJudgment?[{...row,saved:false,watched:true}]:[]));
   setNotice(hasJudgment?'Rimosso dal Vault. Il giudizio resta in Guardati.':'Titolo rimosso dal Vault.');
   if(!hasJudgment)setSelected(undefined);
   await q.refetch();
  }catch{if(operationScope===scope.current)setNotice('Non riesco a rimuovere il titolo. Rileggi il Vault prima di riprovare.');}
  finally{lock.current=false;setBusy(false);setPendingKind(undefined);}
 }
 const items=(q.data??[]).filter(i=>!!i.watched===(view==='watched')&&(view!=='watched'||category==='all'||vaultCategory(i.content_type)===category));
 const current=q.data?.find(i=>i.id===selected);
 const columns=fontScale>1.3?1:width>=390?3:2,tileWidth=(Math.min(width,700)-32-12*(columns-1))/columns;
 return <SafeAreaView edges={['top','left','right']} style={u.screen}><View style={{flex:1,minHeight:0,width:'100%',maxWidth:700,alignSelf:'center'}}>
 <VaultDepth progress={depth} open={!!current}><VaultCollection items={items} owner={owner??''} view={view} ready={q.data!==undefined} focused={focused} columns={columns} tileWidth={tileWidth} modalOpen={!!current} onOpen={item=>setSelected(item.id)} header={<View style={{gap:20}}><Header title="Vault" action={<Bookmark size={24} color={v.colors.accent}/>}/><View style={u.wrap}>{(['unwatched','watched'] as const).map(v=><Chip key={v} label={v==='watched'?'Guardati':'Da guardare'} selected={view===v} onPress={()=>{setView(v);setCategory('all');}}/>)}</View>{view==='watched'&&<View style={{gap:8}}><Text style={u.muted}>Categoria</Text><View style={u.wrap}><Chip label="Tutte" selected={category==='all'} onPress={()=>setCategory('all')}/>{vaultCategories.map(value=><Chip key={value.key} label={value.label} selected={category===value.key} onPress={()=>setCategory(value.key)}/>)}</View></View>}{notice?<ActionFeedback message={notice}/>:null}{q.isLoading&&<StateNotice loading message="Carico i tuoi titoli…"/>}{q.isError&&<StateNotice message="Non riesco a leggere il Vault." onRetry={()=>void q.refetch()}/>}</View>} empty={!q.isLoading&&!q.isError?<View style={{alignItems:'center',gap:16,paddingVertical:40}}><Bookmark size={48} color={v.colors.accent}/><Text style={u.heading}>{view==='watched'?'Le storie che hai visto':'La tua prossima serata'}</Text><Text style={[u.muted,{textAlign:'center'}]}>{view==='watched'?(category==='all'?'Qui ritrovi tutti i titoli per cui hai espresso un giudizio.':`Nessun giudizio nella categoria ${vaultCategories.find(value=>value.key===category)?.label??category}.`):'Salva un titolo e tienilo vicino.'}</Text><Button label="Esplora in Scopri" onPress={()=>router.push('/tabs/feed')} icon={<ArrowUpRight size={18} color={v.colors.text}/>}/></View>:null}/></VaultDepth>
 {current&&<VaultSheet title={current.title} progress={depth} onClose={()=>setSelected(undefined)}>
  <DiscoverDetails presentation="embedded" introProgress={depth} item={current} onClose={()=>setSelected(undefined)}>
   <View style={{gap:10}}>
    {!current.watched?<Button label="Già guardato" loading={busy&&pendingKind==='seen'} disabled={busy} onPress={()=>void update(current)}/>:<>
     <Text style={u.heading}>Il tuo giudizio</Text>
     <Text style={u.muted}>{current.decision_kind==='watched_liked'?'Apprezzato':current.decision_kind==='watched_disliked'?'Non apprezzato':'Nessun giudizio espresso'}</Text>
     <PresentationPop event={confirmation}><View style={u.wrap}>{(['watched_liked','watched_disliked'] as const).map(k=><Button key={k} label={k==='watched_liked'?'Apprezzato':'Non apprezzato'} selected={current.decision_kind===k} loading={busy&&pendingKind===k} disabled={busy} onPress={()=>void update(current,k)}/>)}</View></PresentationPop>
    </>}
    {current.saved&&<Button label="Rimuovi dal Vault" loading={busy&&pendingKind==='remove'} disabled={busy} onPress={()=>void remove(current)}/>}
    {notice&&<ActionFeedback message={notice}/>}
   </View>
  </DiscoverDetails>
 </VaultSheet>}

 </View></SafeAreaView>;
}
