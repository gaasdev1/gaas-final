import {ActionFeedback,useActionNotice} from '@/components/ActionFeedback';
import {stableForYou} from '@/services/for-you-snapshot';
import {measureMotionRect,useCinematicMotion} from '@/components/CinematicMotion';
import {CategorySwitch} from '@/components/CategorySwitch';
import {Text} from '@/components/Typography';
import {forYouReasons} from '@/services/for-you-reasons';
import {useIsFocused} from '@react-navigation/native';
import {FlatList,View,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQuery} from '@tanstack/react-query';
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
 const {fontScale}=useWindowDimensions(),owner=useAuthState().profile?.id,focused=useIsFocused(),lock=useRef(false),currentOwner=useRef(owner);currentOwner.current=owner;
 const [detailOrigin,setDetailOrigin]=useState<RefObject<View>>();
 const [category,setCategory]=useState<'movie'|'tv'>('movie');
 const [height,setHeight]=useState(0),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Content>(),[reason,setReason]=useState<Content>(),[saved,setSaved]=useState<string[]>([]);
 useEffect(()=>{setNotice('');setSaved([]);setSelected(undefined);setReason(undefined);},[owner]);
 const q=useQuery({queryKey:['for-you',owner,category],enabled:!!owner&&focused,staleTime:0,refetchInterval:6*60*60*1000,queryFn:async({signal})=>(await api.get<{items:Content[];refresh_after:string}>('/discovery/for-you',{signal,params:{category}})).data});
 const favorites=useQuery({queryKey:['favorites',owner],enabled:!!owner&&focused,staleTime:0,queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 const savedIds=useMemo(()=>new Set([...saved,...(favorites.data??[]).map(item=>item.id)]),[saved,favorites.data]);
 const cinema=useCinematicMotion(),viewScope=useRef('');viewScope.current=`${owner}:${category}:${focused}`;const list=useRef<FlatList<Content>>(null);
 useActionNotice(notice,setNotice,`${viewScope.current}:${selected?.id??''}`);
 useEffect(()=>{if(!focused)cinema?.cancel();},[focused,owner]);
 async function save(item:Content,origin?:RefObject<View>){if(lock.current)return;const operationScope=viewScope.current,from=origin?measureMotionRect(origin):Promise.resolve(undefined);lock.current=true;setBusy(true);
  try{const r=await api.post('/favorites/'+item.id);if(currentOwner.current!==owner||operationScope!==viewScope.current)return;if(r.data.ok!==true)throw Error();setSaved(ids=>ids.includes(item.id)?ids:[...ids,item.id]);
   if(r.data.created===true){setNotice('Salvato nel Vault.');let timer:ReturnType<typeof setTimeout>;const rect=await Promise.race([from,new Promise<undefined>(resolve=>{timer=setTimeout(()=>resolve(undefined),120);})]);clearTimeout(timer!);if(operationScope===viewScope.current)cinema?.collect(item.image_url,rect,'vault');}void favorites.refetch().catch(()=>{});
  }catch{if(currentOwner.current===owner&&operationScope===viewScope.current)setNotice('Conferma non ricevuta: rileggi il Vault prima di riprovare.');}finally{lock.current=false;setBusy(false);}}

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
 async function refresh(){const operationScope=viewScope.current,result=await q.refetch();if(operationScope===viewScope.current&&result.data)applyRecommendations(result.data.items);}

 return <SafeAreaView edges={['top','left','right']} style={u.screen}><View style={{flex:1,minHeight:0,width:'100%',maxWidth:560,alignSelf:'center'}}>
 <View style={{paddingHorizontal:20,paddingTop:12,paddingBottom:8}}><Header title="Per te" action={<QuietAction label={snapshot.scope===scopeKey&&snapshot.changed?"Mostra aggiornate":"Aggiorna proposte"} compact onPress={()=>{if(snapshot.scope===scopeKey&&snapshot.changed&&q.data)applyRecommendations(q.data.items);else void refresh();}} icon={snapshot.scope===scopeKey&&snapshot.changed?undefined:<RefreshCw size={20} color={v.colors.muted}/>}/>}/><CategorySwitch category={category} onCategory={setCategory}/></View>

 {favorites.isError&&<View style={{paddingHorizontal:20}}><Text accessibilityRole="alert" style={u.muted}>Salvataggi non verificati.</Text><QuietAction compact label="Verifica salvataggi" onPress={()=>void favorites.refetch()}/></View>}
 {q.isLoading&&<StateNotice loading message="Preparo la tua selezione…"/>}{q.isError&&<StateNotice message="Non riesco a leggere le proposte." onRetry={()=>void q.refetch()}/>}
 <View style={{flex:1,minHeight:0}} onLayout={e=>setHeight(Math.round(e.nativeEvent.layout.height))}>{notice&&<View pointerEvents="none" style={{position:'absolute',top:56,left:16,right:16,zIndex:20,padding:10,borderRadius:12,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.border}}><ActionFeedback message={notice}/></View>}{height>0&&items.length>0&&<FlatList ref={list} key={owner+':'+category} viewabilityConfig={viewConfig} onViewableItemsChanged={viewChanged} pagingEnabled={fontScale<=1.3} data={items} keyExtractor={item=>item.id} showsVerticalScrollIndicator={false} snapToInterval={fontScale>1.3?undefined:height} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum={fontScale<=1.3} initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3} extraData={{height,fontScale,busy,saved,activeId,focused}} getItemLayout={fontScale>1.3?undefined:(_,index)=>({length:height,offset:height*index,index})} renderItem={({item,index})=><ForYouPage available={!snapshot.unavailable.includes(item.id)} active={focused&&(items.some(row=>row.id===activeId)?activeId:items[0]?.id)===item.id} presented={presented} item={item} index={index} total={items.length} height={height} busy={busy} saved={savedIds.has(item.id)} onOpen={origin=>{setDetailOrigin(origin);setSelected(item);}} onReason={()=>setReason(item)} onSave={origin=>void save(item,origin)}/>}
 ListFooterComponent={<View style={{height,minHeight:320,padding:28,justifyContent:'center',alignItems:'center',gap:18}}><Compass size={44} color={v.colors.accent}/><Text style={[u.title,{textAlign:'center'}]}>Una nuova direzione?</Text><Text style={[u.muted,{textAlign:'center'}]}>Hai esplorato i {items.length} titoli di questa selezione.</Text><Button primary label="Continua in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}/>}</View>
 {q.data&&!items.length&&<View style={{padding:20,gap:16}}><StateNotice message="Nessuna proposta con questi criteri."/><Button label="Cambia direzione in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}
 {selected&&<DiscoverDetails item={selected} origin={detailOrigin} onSave={()=>void save(selected)} saved={savedIds.has(selected.id)} busy={busy} onClose={()=>setSelected(undefined)}>{notice&&<Text accessibilityRole="alert" style={u.body}>{notice}</Text>}</DiscoverDetails>}
 {reason&&<Sheet title="Perché per me?" onClose={()=>setReason(undefined)}><Text style={u.heading}>{reason.title}</Text><Text style={u.body}>{forYouReasons(reason).join(' · ')||'Non è disponibile una motivazione per questo titolo.'}</Text></Sheet>}
 </View></SafeAreaView>;
}
