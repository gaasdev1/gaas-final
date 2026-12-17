import type {VaultVisualState} from '@/components/brand/VaultSeal';
import {ActionFeedback,useActionNotice} from '@/components/ActionFeedback';
import {stableForYou} from '@/services/for-you-snapshot';
import {measureMotionRect,useCinematicMotion} from '@/components/CinematicMotion';
import {CategorySwitch} from '@/components/CategorySwitch';
import {Text} from '@/components/Typography';
import {forYouCaption,forYouReasons} from '@/services/for-you-reasons';
import {useIsFocused} from '@react-navigation/native';
import {FlatList,ScrollView,StyleSheet,View} from 'react-native';
import Animated,{cancelAnimation,useAnimatedScrollHandler,useAnimatedStyle,useSharedValue,withTiming} from 'react-native-reanimated';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {useEffect,useRef,useState,useMemo,type RefObject} from 'react';
import {router} from 'expo-router';
import {ChevronLeft,ChevronRight,RefreshCw,Compass} from 'lucide-react-native';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {StateNotice,Button,QuietAction,Sheet,uiStyles as u} from '@/components/MobileUI';
import {ForYouPage,ForYouProgress} from '@/components/ForYouPage';
import {MotionPressable,MotionTransition,useReducedMotion} from '@/components/Motion';
import {Wordmark} from '@/components/brand/Wordmark';
import {api} from '@/services/api';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';

type Slide={key:string;content?:Content};
const endSlide:Slide={key:'end'};

export default function ForYou(){return <AuthGate mode="authenticated"><Selections/></AuthGate>;}
function Selections(){
 const owner=useAuthState().profile?.id,focused=useIsFocused(),lock=useRef(false),currentOwner=useRef(owner);currentOwner.current=owner;
 const [vaultFeedback,setVaultFeedback]=useState<{id:string;state:VaultVisualState}>();
 const alive=useRef(true),viewEpoch=useRef(0);useEffect(()=>{alive.current=true;return()=>{alive.current=false;viewEpoch.current++;};},[]);
 const [detailOrigin,setDetailOrigin]=useState<RefObject<View>>();
 const [category,setCategory]=useState<'movie'|'tv'>('movie');
 const [{width,height},setViewport]=useState({width:0,height:0});
 const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Content>(),[reason,setReason]=useState<{item:Content;lines:string[]}>();
 const reasonCycle=useRef(0),client=useQueryClient();
 useEffect(()=>{setNotice('');setSelected(undefined);setReason(undefined);reasonCycle.current=0;},[owner]);
 const freshRead=useRef(false);
 const q=useQuery({queryKey:['for-you',owner,category],enabled:!!owner&&focused,staleTime:10_000,refetchInterval:6*60*60*1000,queryFn:async({signal})=>(await api.get<{items:Content[];refresh_after:string}>('/discovery/for-you',{signal,gaasFresh:freshRead.current,params:{category}})).data});
 const favorites=useQuery({queryKey:['favorites',owner],enabled:!!owner&&focused,staleTime:10_000,queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 const savedIds=useMemo(()=>new Set((favorites.data??[]).filter(item=>item.saved).map(item=>item.id)),[favorites.data]);
 const cinema=useCinematicMotion(),viewScope=useRef('');viewScope.current=`${owner}:${category}:${focused}`;const list=useRef<FlatList<Slide>>(null);
 useActionNotice(notice,setNotice,`${viewScope.current}:${selected?.id??''}`);
 useEffect(()=>{viewEpoch.current++;if(!focused)cinema?.cancel();setVaultFeedback(undefined);},[focused,owner,category]);
 async function save(item:Content,origin?:RefObject<View>){if(lock.current)return;const operationScope=viewScope.current,epoch=viewEpoch.current;const applicable=()=>alive.current&&currentOwner.current===owner&&operationScope===viewScope.current&&epoch===viewEpoch.current;lock.current=true;setBusy(true);setVaultFeedback({id:item.id,state:'pending'});
  try{const r=await api.post('/favorites/'+item.id);if(!applicable())return;if(r.data.ok!==true)throw Error();setVaultFeedback({id:item.id,state:'saved'});client.setQueryData<Content[]>(['favorites',owner],rows=>[{...item,saved:true},...(rows??[]).filter(row=>row.id!==item.id)]);
   setNotice('Salvato nel Vault.');void favorites.refetch().catch(()=>{});
  }catch{if(applicable()){setVaultFeedback({id:item.id,state:'error'});setNotice('Conferma non ricevuta: rileggi il Vault prima di riprovare.');}}finally{lock.current=false;if(alive.current)setBusy(false);}}

 const incoming=(q.data?.items??[]).slice(0,15),scopeKey=`${owner}:${category}`;
 const [snapshot,setSnapshot]=useState<{scope:string;items:Content[];unavailable:string[];changed:boolean}>({scope:'',items:[],unavailable:[],changed:false});
 const items=snapshot.scope===scopeKey?snapshot.items:incoming;
 const slides=useMemo<Slide[]>(()=>items.length?[...items.map(content=>({key:content.id,content})),endSlide]:[],[items]);
 const [activeId,setActiveId]=useState<string>();
 const [presentation,setPresentation]=useState(0);
 const viewConfig=useRef({itemVisiblePercentThreshold:55,minimumViewTime:60}).current;
 const viewChanged=useRef(({viewableItems}:{viewableItems:{item:Slide;isViewable:boolean}[]})=>{const first=viewableItems.find(x=>x.isViewable);if(first)setActiveId(first.item.key);}).current;
 const activeLive=useRef(activeId);activeLive.current=activeId;
 useEffect(()=>{setActiveId(undefined);},[owner,category]);
 useEffect(()=>{if(!q.data)return;const next=q.data.items.slice(0,15);setSnapshot(previous=>previous.scope!==scopeKey||!activeLive.current?{scope:scopeKey,items:next,unavailable:[],changed:false}:{scope:scopeKey,...stableForYou(previous.items,next)});},[q.data,scopeKey]);
 function applyRecommendations(next:Content[]){if(items.some((item,index)=>item.id!==next[index]?.id)||items.length!==next.length||activeIndex!==0)setPresentation(value=>value+1);setSnapshot({scope:scopeKey,items:next.slice(0,15),unavailable:[],changed:false});setActiveId(next[0]?.id);list.current?.scrollToOffset({offset:0,animated:false});}
 async function refresh(){const operationScope=viewScope.current;freshRead.current=true;let result;try{result=await q.refetch();}finally{freshRead.current=false;}if(operationScope===viewScope.current&&result.data)applyRecommendations(result.data.items);}

 const activeIndex=Math.max(0,slides.findIndex(slide=>slide.key===activeId));
 const changed=snapshot.scope===scopeKey&&snapshot.changed;
 const unavailable=snapshot.scope===scopeKey?snapshot.unavailable:[];
 const reduced=useReducedMotion(),offset=useSharedValue(0),rotation=useSharedValue(0);
 const onScroll=useAnimatedScrollHandler(event=>{offset.value=event.contentOffset.x;});
 const refreshIcon=useAnimatedStyle(()=>({transform:[{rotate:`${rotation.value}deg`}]}));
 useEffect(()=>{offset.value=0;},[owner,category,offset]);
 const previousWidth=useRef(0);
 useEffect(()=>{
  const resized=previousWidth.current!==width;previousWidth.current=width;
  if(!width||!resized||activeIndex===0)return;
  const frame=requestAnimationFrame(()=>list.current?.scrollToOffset({offset:activeIndex*width,animated:false}));
  return()=>cancelAnimationFrame(frame);
 },[width]);
 useEffect(()=>{
  if(reduced||!focused){cancelAnimation(rotation);rotation.value=0;}
  return()=>cancelAnimation(rotation);
 },[focused,reduced,rotation]);
 const showUpdated=()=>{
  if(!reduced){cancelAnimation(rotation);rotation.value=0;rotation.value=withTiming(360,{duration:360});}
  if(changed&&q.data)applyRecommendations(q.data.items);else void refresh();
 };
 const moveTo=(index:number)=>list.current?.scrollToOffset({offset:index*width,animated:!reduced});

 return <SafeAreaView edges={['top','left','right']} style={s.screen}><View style={s.shell}>
 <View style={s.header}>
  <Wordmark width={74} ink={v.colors.text} accent={v.colors.accent}/>
  <View style={s.headingRow}>
   <Text accessibilityRole="header" style={s.heading}>Per te</Text>
   <MotionPressable accessibilityRole="button" accessibilityLabel={changed?'Mostra aggiornate':'Aggiorna proposte'}
    accessibilityState={{busy:q.isFetching}} onPress={showUpdated} style={s.refresh} contentStyle={s.refreshContent}>
    <Animated.View style={refreshIcon}><RefreshCw size={18} color={v.colors.accent} strokeWidth={v.icon.stroke}/></Animated.View>
    <Text style={s.refreshLabel}>{changed?'Mostra aggiornate':'Aggiorna proposte'}</Text>
   </MotionPressable>
  </View>
  <CategorySwitch category={category} onCategory={setCategory}/>
 </View>

 {favorites.isError&&<View style={{paddingHorizontal:20}}><Text accessibilityRole="alert" style={u.muted}>Salvataggi non verificati.</Text><QuietAction compact label="Verifica salvataggi" onPress={()=>void favorites.refetch()}/></View>}
 {q.isLoading&&<StateNotice loading message="Preparo la tua selezione…"/>}{q.isError&&<StateNotice message="Non riesco a leggere le proposte." onRetry={()=>void q.refetch()}/>}
 <MotionTransition testID="for-you-viewport" changeKey={slides.length?scopeKey+':'+presentation:'empty:'+scopeKey}
  enabled={focused&&slides.length>0} style={s.carousel} onLayout={event=>{
  const next=event.nativeEvent.layout;
  setViewport(current=>current.width===next.width&&current.height===next.height?current:{width:next.width,height:next.height});
 }}>
 {notice&&<View pointerEvents="none" style={s.feedback}><ActionFeedback message={notice}/></View>}
 {width>0&&height>0&&slides.length>0&&<Animated.FlatList ref={list} key={scopeKey} testID="for-you-carousel"
  horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16}
  viewabilityConfig={viewConfig} onViewableItemsChanged={viewChanged}
  data={slides} keyExtractor={slide=>slide.key}
  getItemLayout={(_,index)=>({length:width,offset:index*width,index})}
  initialNumToRender={2} maxToRenderPerBatch={2} windowSize={3} extraData={{width,height,busy,savedIds,activeId,focused,vaultFeedback,unavailable}}
  renderItem={({item:slide,index})=>{
   const item=slide.content,isActive=focused&&activeIndex===index;
   return <ScrollView style={{width,height,flexGrow:0}} showsVerticalScrollIndicator={false}
    accessibilityElementsHidden={!isActive} importantForAccessibility={isActive?'auto':'no-hide-descendants'} aria-hidden={!isActive}
    keyboardShouldPersistTaps="handled">
    {item?<ForYouPage saveState={vaultFeedback?.id===item.id?vaultFeedback.state:'idle'} available={!unavailable.includes(item.id)}
     active={isActive} item={item} previous={items[index-1]} next={items[index+1]} offset={offset} index={index} height={height} pageWidth={width}
     update={changed||unavailable.length?{onPress:showUpdated}:undefined}
     busy={busy} saved={savedIds.has(item.id)} onOpen={origin=>{setDetailOrigin(origin);setSelected(item);}}
     onReason={()=>setReason({item,lines:forYouReasons(item,reasonCycle.current++)})} onSave={origin=>void save(item,origin)}/>
     :<View style={[s.end,{minHeight:height}]}>
       <Compass size={44} color={v.colors.accent}/>
       <Text style={[u.title,s.center]}>Finita la selezione. Non la serata.</Text>
       <Text style={[u.muted,s.center]}>Hai esplorato i {items.length} titoli di questa selezione.</Text>
       <Button primary label="Continua in Scopri" disabled={!isActive} onPress={()=>router.push('/tabs/feed')}/>
      </View>}
   </ScrollView>;
  }}/>}</MotionTransition>
 {items.length>0&&<View style={s.controls}>
  <MotionPressable accessibilityRole="button" accessibilityLabel="Proposta precedente" disabled={activeIndex===0} onPress={()=>moveTo(activeIndex-1)} style={s.arrow}>
   <ChevronLeft size={22} color={activeIndex===0?v.colors.muted:v.colors.text}/>
  </MotionPressable>
  <ForYouProgress index={Math.min(activeIndex,items.length-1)} total={items.length}/>
  <MotionPressable accessibilityRole="button" accessibilityLabel={activeIndex>=items.length-1?'Fine selezione':'Proposta successiva'} disabled={activeIndex>=items.length} onPress={()=>moveTo(activeIndex+1)} style={s.arrow}>
   <ChevronRight size={22} color={activeIndex>=items.length?v.colors.muted:v.colors.text}/>
  </MotionPressable>
 </View>}
 {q.data&&!items.length&&<View style={{padding:20,gap:16}}><StateNotice message="Nessuna proposta con questi criteri."/><Button label="Cambia direzione in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}
 {selected&&<DiscoverDetails saveState={vaultFeedback?.id===selected.id?vaultFeedback.state:'idle'} item={selected} origin={detailOrigin} onSave={()=>void save(selected)} saved={savedIds.has(selected.id)} busy={busy} onClose={()=>setSelected(undefined)}>{notice&&<Text accessibilityRole="alert" style={u.body}>{notice}</Text>}</DiscoverDetails>}
 {reason&&<Sheet title="Perché per me?" onClose={()=>setReason(undefined)}>
  <Text style={u.heading}>{reason.item.title}</Text>
  <Text style={u.muted}>{forYouCaption(reason.item)}</Text>
  {reason.lines.map((line,index)=><Text key={index} style={u.body}>{line}</Text>)}
 </Sheet>}
 </View></SafeAreaView>;
}

const s=StyleSheet.create({
 screen:{flex:1,minHeight:0,backgroundColor:v.colors.background},
 shell:{flex:1,minHeight:0,width:'100%',maxWidth:500,alignSelf:'center'},
 header:{flexShrink:0,paddingHorizontal:18,paddingTop:8,paddingBottom:3,gap:3},
 headingRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',columnGap:8},
 heading:{fontFamily:v.font,fontSize:32,lineHeight:39,fontWeight:'700',color:v.colors.text},
 refresh:{minHeight:44,maxWidth:'100%',justifyContent:'center',borderRadius:24},
 refreshContent:{gap:6,justifyContent:'flex-end'},
 refreshLabel:{fontFamily:v.font,fontSize:13,fontWeight:'700',color:v.colors.text,flexShrink:1},
 carousel:{flex:1,minHeight:0},
 end:{padding:28,justifyContent:'center',alignItems:'center',gap:18},
 center:{textAlign:'center'},
 controls:{flexDirection:'row',justifyContent:'center',alignItems:'center',gap:12},
 arrow:{width:44,height:44,justifyContent:'center',borderRadius:22},
 feedback:{position:'absolute',top:8,left:16,right:16,zIndex:20,padding:10,borderRadius:12,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.border},
});
