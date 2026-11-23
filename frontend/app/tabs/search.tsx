import {useIsFocused} from '@react-navigation/native';
import {ScrollView,View,Text,Pressable,StyleSheet,ActivityIndicator,useWindowDimensions} from 'react-native';
import {useQuery} from '@tanstack/react-query';
import {useState,useRef} from 'react';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Page,Header,StateNotice,TitleTile,EditorialHero,Button,uiStyles as u} from '@/components/MobileUI';
import {api} from '@/services/api';
import type {Content} from '@/types/content';
import {theme as t} from '@/config/theme';
export default function ForYou(){return <AuthGate mode="authenticated"><Selections/></AuthGate>;}
function Selections(){
 const {width,fontScale}=useWindowDimensions();
 const owner=useAuthState().profile?.id,focused=useIsFocused(),lock=useRef(false);const [notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Content>();
 const q=useQuery({queryKey:['for-you',owner],enabled:!!owner&&focused,staleTime:300000,queryFn:async({signal})=>(await api.get<{items:Content[]}>('/discovery/for-you',{signal})).data});
 async function save(item:Content){if(lock.current)return;lock.current=true;setBusy(true);try{const r=await api.post('/favorites/'+item.id);if(r.data.ok!==true)throw Error();setNotice('Salvato nel Vault.');}catch{setNotice('Conferma non ricevuta: rileggi il Vault prima di riprovare.');}finally{lock.current=false;setBusy(false);}}
 return <Page><Header title="Per te"/>{notice?<Text accessibilityRole="alert" style={u.body}>{notice}</Text>:null}
 {q.isLoading&&<StateNotice loading message="Preparo la tua selezione…"/>}{q.isError&&<StateNotice message="Non riesco a leggere le proposte." onRetry={()=>void q.refetch()}/>}
 <View style={[u.wrap,{alignItems:'stretch'}]}>{q.data?.items.map((item,index)=><View key={item.id} style={{width:index===0||width<740||fontScale>1.3?'100%':'48%'}}>{index===0?<EditorialHero item={item} reason={item.affinity?.reasons.join(' · ')} onOpen={()=>setSelected(item)} onSave={()=>void save(item)} disabled={busy}/>:<TitleTile item={item} reason={item.affinity?.reasons.join(' · ')} onOpen={()=>setSelected(item)} onSave={()=>void save(item)} disabled={busy}/>}</View>)}</View>
 {q.data&&!q.data.items.length&&<StateNotice message="Nessuna proposta con questi criteri. Puoi rivedere le esclusioni nel Profilo o cambiare direzione in Scopri."/>}
 {selected&&<DiscoverDetails item={selected} onClose={()=>setSelected(undefined)}><Text style={u.body}>{selected.affinity?.reasons.join(' · ')}</Text><Button label="Salva nel Vault" disabled={busy} onPress={()=>void save(selected)}/>{notice&&<Text accessibilityRole="alert" style={u.body}>{notice}</Text>}</DiscoverDetails>}
 </Page>;
}
