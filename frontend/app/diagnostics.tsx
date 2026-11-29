import {visual as brand} from '@/config/visual';
import {Text,TextInput} from '@/components/Typography';
// Local opt-in diagnostic only. Never reads or exports credentials.
import {useState,useRef} from 'react';
import {View,Pressable,ScrollView} from 'react-native';
import {Redirect} from 'expo-router';
import {AuthGate,useAuthState} from '@/components/AuthGate';
import {api,authSession} from '@/services/api';
import {newRequestId} from '@/services/discovery';
const enabled=process.env.EXPO_PUBLIC_GAAS_DIAGNOSTICS==='1';
export default function Diagnostic(){return enabled?<AuthGate mode="authenticated"><Probe/></AuthGate>:<Redirect href="/tabs/feed"/>;}
function stats(values:number[]){const sorted=[...values].sort((a,b)=>a-b);return{n:sorted.length,p50:Math.round(sorted[Math.floor(sorted.length/2)]),p95:Math.round(sorted[Math.ceil(sorted.length*.95)-1])};}
function Probe(){const [status,setStatus]=useState('Benchmark: sole letture. I controlli di osservazione e duplicato si attivano soltanto dai pulsanti dedicati. Nessuna chiamata AI.');const lock=useRef(false);const auth=useAuthState();const [interests,setInterests]=useState<any[]>([]);const [selected,setSelected]=useState<any>();const [confirmed,setConfirmed]=useState(false);const [uncertain,setUncertain]=useState(false);const requestId=useRef(newRequestId());
 const [sessionToRead,setSessionToRead]=useState(''),[choiceRead,setChoiceRead]=useState('');
 async function readChoice(){if(!/^[a-f0-9-]{36}$/i.test(sessionToRead)||lock.current)return;lock.current=true;const owner=auth.profile?.id,epoch=authSession.revision;
  try{const result=(await api.get('/sessions/'+sessionToRead)).data;if(owner!==authSession.getState().profile?.id||epoch!==authSession.revision)return;
   const chosen=result.final_items?.find((item:any)=>item.id===result.chosen_content_id);
   if(result.status!=='CHOSEN'||!chosen?.title)throw Error('Scelta confermata non disponibile');
   setChoiceRead('Scelta riletta: '+chosen.title+' · '+result.decision_count+' decisioni confermate');
  }catch{setChoiceRead('Non riesco a rileggere questa scelta per l’account autenticato.');}finally{lock.current=false;}
 }
 async function loadInterests(){setInterests((await api.get('/swipes')).data.filter((d:any)=>d.decision_kind==='interested').slice(0,5));}
 async function observe(){if(!selected||lock.current)return;lock.current=true;try{const response=await api.post('/interaction',{content_id:selected.content_id,interaction_type:'LONG_VIEW'});if(response.data.ok!==true)throw Error('Conferma assente');setStatus('LONG_VIEW accolta: non equivale a una decisione né a un aggiornamento del gusto.');}catch{setStatus('Osservazione non confermata. Nessun reinvio automatico.');}finally{lock.current=false;}}
 async function repeat(){if(!selected||lock.current||uncertain)return;lock.current=true;try{const r=(await api.post('/swipes',{content_id:selected.content_id,swipe_type:'right',decision_kind:'interested',expected_version:selected.decision_version,request_id:requestId.current})).data;if(r.interaction_saved!==true)throw Error('Conferma assente');setConfirmed(true);setStatus('Richiesta confermata. Duplicata: '+String(r.duplicate)+'; gusto aggiornato: '+String(r.taste_updated));}catch{setUncertain(true);setStatus('Esito incerto. Rileggi la ricevuta prima di qualsiasi reinvio.');}finally{lock.current=false;}}
 async function receipt(){try{const r=(await api.get('/swipes/requests/'+requestId.current)).data;if(r.interaction_saved===true){setUncertain(false);setConfirmed(true);setStatus('Ricevuta autenticata presente. Gusto aggiornato: '+String(r.taste_updated));}}catch{setStatus('Ricevuta non disponibile. Nessun reinvio automatico.');}}
 async function run(){if(lock.current)return;lock.current=true;const owner=auth.profile?.id,epoch=authSession.revision;
 const current=()=>owner===authSession.getState().profile?.id&&epoch===authSession.revision;
 try{const initial=(await api.get('/discovery/bootstrap')).data;const revision=initial.state.feed_revision;
 for(const route of ['/profile','/profile/taste','/discovery/bootstrap','/discovery/feed']){
  const elapsed:number[]=[],phases:Record<string,number[]>={};const queries:number[]=[];
  for(let i=0;i<20;i++){if(!current())throw Error('Account cambiato: prova interrotta.');setStatus(route+' — '+(i+1)+'/20');const start=performance.now();
   const response=await api.get(route,{params:route==='/discovery/feed'?{revision,offset:0,limit:20}:undefined});if(!current())throw Error('Account cambiato');
   if(route==='/discovery/bootstrap'&&response.data.state.feed_revision!==revision)throw Error('Ricerca cambiata: campione non confrontabile.');
   elapsed.push(performance.now()-start);queries.push(Number(response.headers['x-gaas-query-count']));
   for(const metric of String(response.headers['server-timing']??'').split(',')){const match=/^([a-z_]+);dur=([\d.]+)/.exec(metric);if(match)(phases[match[1]]??=[]).push(Number(match[2]));}
  }
  console.info('GAAS_CONSOLIDATION_BENCH '+JSON.stringify({route,build:'consolidation-20261118',mode:__DEV__?'development':'production',concurrency:1,total:stats(elapsed),queries:stats(queries),phases:Object.fromEntries(Object.entries(phases).map(([key,values])=>[key,stats(values)]))}));
 }
 setStatus('Misura completata: 20 letture per endpoint. Nessuna scrittura decisionale.');
 }catch(error:any){setStatus('Misura interrotta: '+(error?.response?.status??error?.message??'errore'));}finally{lock.current=false;}}
 return <ScrollView style={{flex:1,backgroundColor:brand.colors.background}} contentContainerStyle={{padding:24,gap:16}}><Text style={{color:'#F3F5F7',fontSize:24}}>Diagnostica locale</Text><Text style={{color:'#F3F5F7',fontSize:16}}>{status}</Text><TextInput accessibilityLabel="Sessione da rileggere" value={sessionToRead} onChangeText={setSessionToRead} style={{color:'#F3F5F7',padding:12,borderWidth:1,borderColor:'#777'}}/><Pressable accessibilityRole="button" onPress={()=>void readChoice()}><Text style={{color:brand.colors.accent}}>Rileggi scelta esistente</Text></Pressable>{!!choiceRead&&<Text style={{color:'#F3F5F7'}}>{choiceRead}</Text>}<Pressable accessibilityRole="button" style={{backgroundColor:brand.colors.accent,padding:16}} onPress={()=>void run()}><Text>Misura letture autenticate</Text></Pressable><View style={{gap:12}}><Text style={{color:'#F3F5F7',fontSize:20}}>Controllo reale LONG_VIEW e richiesta identica</Text><Text style={{color:'#BEC6D2'}}>Solo account dedicato. L’osservazione non è salvata come gusto. La decisione ripete un interesse già registrato, con lo stesso ID solo dopo conferma certa.</Text><Pressable accessibilityRole="button" onPress={()=>void loadInterests()}><Text style={{color:brand.colors.accent}}>Carica interessi esistenti per il controllo</Text></Pressable>{interests.map(entry=><Pressable accessibilityRole="button" key={entry.content_id} onPress={()=>{if(uncertain)return;setSelected(entry);setConfirmed(false);requestId.current=newRequestId();}}><Text style={{color:'#F3F5F7'}}>Seleziona {entry.title}</Text></Pressable>)}{selected&&<><Text style={{color:'#F3F5F7'}}>Contenuto: {selected.title}</Text><Pressable accessibilityRole="button" onPress={()=>void observe()}><Text style={{color:brand.colors.accent}}>Invia sola osservazione LONG_VIEW</Text></Pressable><Pressable accessibilityRole="button" disabled={uncertain} onPress={()=>void repeat()}><Text style={{color:brand.colors.accent}}>Conferma interesse già presente</Text></Pressable><Pressable accessibilityRole="button" disabled={!confirmed||uncertain} onPress={()=>void repeat()}><Text style={{color:brand.colors.accent}}>Ripeti la stessa richiesta confermata</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>void receipt()}><Text style={{color:brand.colors.accent}}>Rileggi ricevuta autenticata</Text></Pressable></>}</View></ScrollView>;
}
