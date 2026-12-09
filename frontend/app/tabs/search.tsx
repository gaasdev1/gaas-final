import type {VaultVisualState} from '@/components/brand/VaultSeal';
import {ActionFeedback,useActionNotice} from '@/components/ActionFeedback';
import {stableForYou} from '@/services/for-you-snapshot';
import {measureMotionRect,useCinematicMotion} from '@/components/CinematicMotion';
import {CategorySwitch} from '@/components/CategorySwitch';
import {Text} from '@/components/Typography';
import {forYouReasons} from '@/services/for-you-reasons';
import {useIsFocused} from '@react-navigation/native';
import {FlatList,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useEffect,useRef,useState,useMemo,type RefObject} from 'react';
import {router} from 'expo-router';
import {RefreshCw,Compass} from 'lucide-react-native';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Header,StateNotice,Button,QuietAction,Sheet,uiStyles as u} from '@/components/MobileUI';
import {ForYouPage} from '@/components/ForYouPage';
import {api} from '@/services/api';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
export default function ForYou(){return <AuthGate mode="authenticated"><Selections/></AuthGate>;}
function Selections(){
 const owner=useAuthState().profile?.id,focused=useIsFocused(),lock=useRef(false),currentOwner=useRef(owner);currentOwner.current=owner;
 const [vaultFeedback,setVaultFeedback]=useState<{id:string;state:VaultVisualState}>();
 const alive=useRef(true),viewEpoch=useRef(0);useEffect(()=>{alive.current=true;return()=>{alive.current=false;viewEpoch.current++;};},[]);
 const [detailOrigin,setDetailOrigin]=useState<RefObject<View>>();
 const [category,setCategory]=useState<'movie'|'tv'>('movie');
 const [height,setHeight]=useState(0),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Content>(),[reason,setReason]=useState<{item:Content;lines:string[]}>();
 const reasonCycle=useRef(0),client=useQueryClient();
 useEffect(()=>{setNotice('');setSelected(undefined);setReason(undefined);reasonCycle.current=0;},[owner]);
 const freshRead=useRef(false);
 const q=useQuery({queryKey:['for-you',owner,category],enabled:!!owner&&focused,staleTime:10_000,refetchInterval:6*60*60*1000,queryFn:async({signal})=>(await api.get<{items:Content[];refresh_after:string}>('/discovery/for-you',{signal,gaasFresh:freshRead.current,params:{category}})).data});
 const favorites=useQuery({queryKey:['favorites',owner],enabled:!!owner&&focused,staleTime:10_000,queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 const savedIds=useMemo(()=>new Set((favorites.data??[]).filter(item=>item.saved).map(item=>item.id)),[favorites.data]);
 const cinema=useCinematicMotion(),viewScope=useRef('');viewScope.current=`${owner}:${category}:${focused}`;const list=useRef<FlatList<Content>>(null);
 useActionNotice(notice,setNotice,`${viewScope.current}:${selected?.id??''}`);
 useEffect(()=>{viewEpoch.current++;if(!focused)cinema?.cancel();setVaultFeedback(undefined);},[focused,owner,category]);
 async function save(item:Content,origin?:RefObject<View>){if(lock.current)return;const operationScope=viewScope.current,epoch=viewEpoch.current;const applicable=()=>alive.current&&currentOwner.current===owner&&operationScope===viewScope.current&&epoch===viewEpoch.current;lock.current=true;setBusy(true);setVaultFeedback({id:item.id,state:'pending'});
  try{const r=await api.post('/favorites/'+item.id);if(!applicable())return;if(r.data.ok!==true)throw Error();setVaultFeedback({id:item.id,state:'saved'});client.setQueryData<Content[]>(['favorites',owner],rows=>[{...item,saved:true},...(rows??[]).filter(row=>row.id!==item.id)]);
   setNotice('Salvato nel Vault.');void favorites.refetch().catch(()=>{});
  }catch{if(applicable()){setVaultFeedback({id:item.id,state:'error'});setNotice('Conferma non ricevuta: rileggi il Vault prima di riprovare.');}}finally{lock.current=false;if(alive.current)setBusy(false);}}

 const incoming=(q.data?.items??[]).slice(0,15),scopeKey=`${owner}:${category}`;
 const [snapshot,setSnapshot]=useState<{scope:string;items:Content[];unavailable:string[];changed:boolean}>({scope:'',items:[],unavailable:[],changed:false});
 const items=snapshot.scope===scopeKey?snapshot.items:incoming;
 const presented=useMemo(()=>new Set<string>(),[owner,category,q.data?.refresh_after]),[activeId,setActiveId]=useState<string>();
 const viewConfig=useRef({viewAreaCoveragePercentThreshold:55,minimumViewTime:60}).current;
 const viewChanged=useRef(({viewableItems}:{viewableItems:{item:Content;isViewable:boolean}[]})=>{const first=viewableItems.find(x=>x.isViewable);if(first)setActiveId(first.item.id);}).current;
 const activeLive=useRef(activeId);activeLive.current=activeId;
 useEffect(()=>{setActiveId(undefined);},[owner,category,focused]);
 useEffect(()=>{if(!q.data)return;const next=q.data.items.slice(0,15);setSnapshot(previous=>previous.scope!==scopeKey||!activeLive.current?{scope:scopeKey,items:next,unavailable:[],changed:false}:{scope:scopeKey,...stableForYou(previous.items,next)});},[q.data,scopeKey]);
 function applyRecommendations(next:Content[]){setSnapshot({scope:scopeKey,items:next.slice(0,15),unavailable:[],changed:false});setActiveId(next[0]?.id);list.current?.scrollToOffset({offset:0,animated:false});}
 async function refresh(){const operationScope=viewScope.current;freshRead.current=true;let result;try{result=await q.refetch();}finally{freshRead.current=false;}if(operationScope===viewScope.current&&result.data)applyRecommendations(result.data.items);}

 return <SafeAreaView edges={['top','left','right']} style={u.screen}><View style={{flex:1,minHeight:0,width:'100%',maxWidth:560,alignSelf:'center'}}>
 <View style={{paddingHorizontal:20,paddingTop:12,paddingBottom:8}}><Header title="Per te" action={<QuietAction label={snapshot.scope===scopeKey&&snapshot.changed?"Mostra aggiornate":"Aggiorna proposte"} compact onPress={()=>{if(snapshot.scope===scopeKey&&snapshot.changed&&q.data)applyRecommendations(q.data.items);else void refresh();}} icon={snapshot.scope===scopeKey&&snapshot.changed?undefined:<RefreshCw size={20} color={v.colors.muted}/>}/>}/><CategorySwitch category={category} onCategory={setCategory}/></View>

 {favorites.isError&&<View style={{paddingHorizontal:20}}><Text accessibilityRole="alert" style={u.muted}>Salvataggi non verificati.</Text><QuietAction compact label="Verifica salvataggi" onPress={()=>void favorites.refetch()}/></View>}
 {q.isLoading&&<StateNotice loading message="Preparo la tua selezione…"/>}{q.isError&&<StateNotice message="Non riesco a leggere le proposte." onRetry={()=>void q.refetch()}/>}
 <View style={{flex:1,minHeight:0}} onLayout={e=>setHeight(Math.round(e.nativeEvent.layout.height))}>{notice&&<View pointerEvents="none" style={{position:'absolute',top:56,left:16,right:16,zIndex:20,padding:10,borderRadius:12,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.border}}><ActionFeedback message={notice}/></View>}{height>0&&items.length>0&&<FlatList ref={list} key={owner+':'+category} viewabilityConfig={viewConfig} onViewableItemsChanged={viewChanged} data={items} keyExtractor={item=>item.id} showsVerticalScrollIndicator={false} initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3} extraData={{height,busy,savedIds,activeId,focused}} renderItem={({item,index})=><ForYouPage saveState={vaultFeedback?.id===item.id?vaultFeedback.state:'idle'} available={!snapshot.unavailable.includes(item.id)} active={focused&&(items.some(row=>row.id===activeId)?activeId:items[0]?.id)===item.id} presented={presented} item={item} index={index} total={items.length} height={height} busy={busy} saved={savedIds.has(item.id)} onOpen={origin=>{setDetailOrigin(origin);setSelected(item);}} onReason={()=>setReason({item,lines:forYouReasons(item,reasonCycle.current++)})} onSave={origin=>void save(item,origin)}/>}
 ListFooterComponent={<View style={{height,minHeight:320,padding:28,justifyContent:'center',alignItems:'center',gap:18}}><Compass size={44} color={v.colors.accent}/><Text style={[u.title,{textAlign:'center'}]}>Finita la selezione. Non la serata.</Text><Text style={[u.muted,{textAlign:'center'}]}>Hai esplorato i {items.length} titoli di questa selezione.</Text><Button primary label="Continua in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}/>}</View>
 {q.data&&!items.length&&<View style={{padding:20,gap:16}}><StateNotice message="Nessuna proposta con questi criteri."/><Button label="Cambia direzione in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}
 {selected&&<DiscoverDetails saveState={vaultFeedback?.id===selected.id?vaultFeedback.state:'idle'} item={selected} origin={detailOrigin} onSave={()=>void save(selected)} saved={savedIds.has(selected.id)} busy={busy} onClose={()=>setSelected(undefined)}>{notice&&<Text accessibilityRole="alert" style={u.body}>{notice}</Text>}</DiscoverDetails>}
 {reason&&<Sheet title="Perché per me?" onClose={()=>setReason(undefined)}><Text style={u.heading}>{reason.item.title}</Text>{reason.lines.map((line,index)=><Text key={index} style={u.body}>{line}</Text>)}</Sheet>}
 </View></SafeAreaView>;
}
