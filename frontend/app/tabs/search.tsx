import {useIsFocused} from '@react-navigation/native';
import {FlatList,View,Text,useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useQuery} from '@tanstack/react-query';
import {useEffect,useRef,useState,useMemo} from 'react';
import {router} from 'expo-router';
import {ArrowDown,Compass} from 'lucide-react-native';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Header,StateNotice,Button,Sheet,uiStyles as u} from '@/components/MobileUI';
import {ForYouPage} from '@/components/ForYouPage';
import {api} from '@/services/api';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
export default function ForYou(){return <AuthGate mode="authenticated"><Selections/></AuthGate>;}
function Selections(){
 const {fontScale}=useWindowDimensions(),owner=useAuthState().profile?.id,focused=useIsFocused(),lock=useRef(false),currentOwner=useRef(owner);currentOwner.current=owner;
 const [height,setHeight]=useState(0),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Content>(),[reason,setReason]=useState<Content>(),[saved,setSaved]=useState<string[]>([]);
 useEffect(()=>{setNotice('');setSaved([]);setSelected(undefined);setReason(undefined);},[owner]);
 const q=useQuery({queryKey:['for-you',owner],enabled:!!owner&&focused,staleTime:300000,queryFn:async({signal})=>(await api.get<{items:Content[]}>('/discovery/for-you',{signal})).data});
 async function save(item:Content){if(lock.current)return;lock.current=true;setBusy(true);try{const r=await api.post('/favorites/'+item.id);if(currentOwner.current!==owner)return;if(r.data.ok!==true)throw Error();setSaved(ids=>ids.includes(item.id)?ids:[...ids,item.id]);setNotice('Salvato nel Vault.');}catch{if(currentOwner.current===owner)setNotice('Conferma non ricevuta: rileggi il Vault prima di riprovare.');}finally{lock.current=false;setBusy(false);}}
 const items=(q.data?.items??[]).slice(0,5);
 const presented=useMemo(()=>new Set<string>(),[owner]),[activeId,setActiveId]=useState<string>();
 const viewConfig=useRef({viewAreaCoveragePercentThreshold:55,minimumViewTime:60}).current;
 const viewChanged=useRef(({viewableItems}:{viewableItems:{item:Content;isViewable:boolean}[]})=>{const first=viewableItems.find(x=>x.isViewable);if(first)setActiveId(first.item.id);}).current;
 useEffect(()=>{setActiveId(undefined);},[owner]);
 return <SafeAreaView edges={['top','left','right']} style={u.screen}><View style={{flex:1,minHeight:0,width:'100%',maxWidth:560,alignSelf:'center'}}>
 <View style={{paddingHorizontal:20,paddingTop:12,paddingBottom:8}}><Header title="Per te" action={<ArrowDown size={20} color={v.colors.accent}/>}/></View>
 {notice?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[u.muted,{paddingHorizontal:20,paddingBottom:8}]}>{notice}</Text>:null}
 {q.isLoading&&<StateNotice loading message="Preparo la tua selezione…"/>}{q.isError&&<StateNotice message="Non riesco a leggere le proposte." onRetry={()=>void q.refetch()}/>}
 <View style={{flex:1,minHeight:0}} onLayout={e=>setHeight(Math.round(e.nativeEvent.layout.height))}>{height>0&&items.length>0&&<FlatList key={owner} viewabilityConfig={viewConfig} onViewableItemsChanged={viewChanged} pagingEnabled={fontScale<=1.3} data={items} keyExtractor={item=>item.id} showsVerticalScrollIndicator={false} snapToInterval={fontScale>1.3?undefined:height} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum={fontScale<=1.3} initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3} extraData={{height,fontScale,busy,saved,activeId,focused}} getItemLayout={fontScale>1.3?undefined:(_,index)=>({length:height,offset:height*index,index})} renderItem={({item,index})=><ForYouPage active={focused&&(items.some(row=>row.id===activeId)?activeId:items[0]?.id)===item.id} presented={presented} item={item} index={index} total={items.length} height={height} busy={busy} saved={saved.includes(item.id)} onOpen={()=>setSelected(item)} onReason={()=>setReason(item)} onSave={()=>void save(item)}/>}
 ListFooterComponent={<View style={{height,minHeight:320,padding:28,justifyContent:'center',alignItems:'center',gap:18}}><Compass size={44} color={v.colors.accent}/><Text style={[u.title,{textAlign:'center'}]}>Una nuova direzione?</Text><Text style={[u.muted,{textAlign:'center'}]}>Hai esplorato i {items.length} titoli di questa selezione.</Text><Button primary label="Continua in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}/>}</View>
 {q.data&&!items.length&&<View style={{padding:20,gap:16}}><StateNotice message="Nessuna proposta con questi criteri."/><Button label="Cambia direzione in Scopri" onPress={()=>router.push('/tabs/feed')}/></View>}
 {selected&&<DiscoverDetails item={selected} onClose={()=>setSelected(undefined)}><Text style={u.body}>{selected.affinity?.reasons.join(' · ')}</Text><Button label={saved.includes(selected.id)?'Salvato nel Vault':'Salva nel Vault'} disabled={busy||saved.includes(selected.id)} onPress={()=>void save(selected)}/>{notice&&<Text accessibilityRole="alert" style={u.body}>{notice}</Text>}</DiscoverDetails>}
 {reason&&<Sheet title="Perché per me?" onClose={()=>setReason(undefined)}><Text style={u.heading}>{reason.title}</Text><Text style={u.body}>{reason.affinity?.reasons.join(' · ')||'Non è disponibile una motivazione per questo titolo.'}</Text></Sheet>}
 </View></SafeAreaView>;
}
