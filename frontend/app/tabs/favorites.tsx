import {useIsFocused} from '@react-navigation/native';
import {useFocusEffect} from 'expo-router';
import {useCallback,useRef,useState} from 'react';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {ScrollView,View,Text,Pressable,StyleSheet,ActivityIndicator,useWindowDimensions} from 'react-native';
import {useQuery} from '@tanstack/react-query';
import {api} from '@/services/api';
import {newRequestId} from '@/services/discovery';
import {DiscoverDetails} from '@/components/DiscoverCard';
import {Page,Header,Button,Chip,StateNotice,LibraryPoster,uiStyles as u} from '@/components/MobileUI';
import type {Content} from '@/types/content';
import {theme as t} from '@/config/theme';
export default function Vault(){return <AuthGate mode="authenticated"><Saved/></AuthGate>;}
function Saved(){
 const {width,fontScale}=useWindowDimensions();const [selected,setSelected]=useState<string>();
 const focused=useIsFocused(),owner=useAuthState().profile?.id;const [view,setView]=useState<'unwatched'|'watched'>('unwatched'),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);const lock=useRef(false);
 const q=useQuery({queryKey:['favorites',owner],enabled:!!owner&&focused,queryFn:async({signal})=>(await api.get<Content[]>('/favorites',{signal})).data});
 useFocusEffect(useCallback(()=>{void q.refetch();},[owner]));
 async function update(item:Content,judgment?:'watched_liked'|'watched_disliked'){
  if(lock.current)return;lock.current=true;setBusy(true);
  try{const r=judgment?await api.post('/swipes',{content_id:item.id,swipe_type:'right',decision_kind:judgment,request_id:newRequestId(),expected_version:item.decision_version??0}):await api.put('/favorites/'+item.id+'/watched',{watched:true});
   if(judgment?r.data.interaction_saved!==true:r.data.ok!==true)throw Error();setNotice(judgment?'Giudizio aggiornato.':'Segnato come guardato. Puoi aggiungere un giudizio.');await q.refetch();
  }catch{setNotice('Conferma non ricevuta: rileggi lo stato prima di riprovare.');}finally{lock.current=false;setBusy(false);}
 }
 const items=(q.data??[]).filter(i=>!!i.watched===(view==='watched'));
 const current=q.data?.find(i=>i.id===selected);
 return <Page><Header title="Vault"/><View style={u.wrap}>{(['unwatched','watched'] as const).map(v=><Chip key={v} label={v==='watched'?'Guardati':'Da guardare'} selected={view===v} onPress={()=>setView(v)}/>)}</View>
 {notice?<Text accessibilityRole="alert" style={u.body}>{notice}</Text>:null}
 {q.isLoading&&<StateNotice loading message="Carico i tuoi titoli…"/>}{q.isError&&<StateNotice message="Non riesco a leggere il Vault." onRetry={()=>void q.refetch()}/>}{!q.isLoading&&!q.isError&&!items.length&&<StateNotice message={view==='watched'?'Qui ritrovi i titoli guardati che hai salvato.':'Salva un titolo da Scopri o Per te: lo ritroverai qui.'}/>}
 <View style={[u.wrap,{alignItems:'stretch'}]}>{items.map(item=><View key={item.id} style={{width:fontScale>1.3?'100%':width>=740?'30.8%':'48%'}}><LibraryPoster item={item} onOpen={()=>setSelected(item.id)} status={!item.watched?'Da guardare':item.decision_kind==='watched_liked'?'Apprezzato':item.decision_kind==='watched_disliked'?'Non apprezzato':'Guardato · senza giudizio'}/></View>)}</View>
 {current&&<DiscoverDetails item={current} onClose={()=>setSelected(undefined)}><View style={{gap:10}}>{!current.watched?<Button label="Già guardato" disabled={busy} onPress={()=>void update(current)}/>:<><Text style={u.heading}>Il tuo giudizio</Text><Text style={u.muted}>{current.decision_kind==='watched_liked'?'Apprezzato':current.decision_kind==='watched_disliked'?'Non apprezzato':'Nessun giudizio espresso'}</Text><View style={u.wrap}>{(['watched_liked','watched_disliked'] as const).map(k=><Button key={k} label={k==='watched_liked'?'Apprezzato':'Non apprezzato'} disabled={busy} onPress={()=>void update(current,k)}/>)}</View></>}{notice&&<Text accessibilityRole="alert" style={u.body}>{notice}</Text>}</View></DiscoverDetails>}
 </Page>;
}
