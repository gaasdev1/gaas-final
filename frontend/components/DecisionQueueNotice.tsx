import {Text} from '@/components/Typography';
import {decisionCopy} from '@/services/sync-copy';
import {useRef,useState} from 'react';
import {View} from 'react-native';
import {visual as v} from '@/config/visual';
import {decisionQueue,useDecisionQueue} from '@/services/decision-sync';
import {Button,QuietAction,uiStyles as s} from '@/components/MobileUI';

export function DecisionQueueActivity({owner,sessionId,onReview}:{owner?:string;sessionId?:string;onReview?:(id:string)=>void}){
 const state=useDecisionQueue();
 const [busy,setBusy]=useState(false),[limit,setLimit]=useState(12),[error,setError]=useState('');
 const lock=useRef(false);
 async function run(action:()=>Promise<unknown>){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError('');
  try{await action();}catch{setError('Controllo non riuscito. Riprova.');}
  finally{lock.current=false;setBusy(false);}
 }
 if(!owner||state.account!==owner)return <Text style={s.muted}>Scelte non ancora disponibili.</Text>;
 return <View style={{gap:12}}>
  {state.loading&&<Text style={s.muted}>Carico le scelte…</Text>}
  {state.error&&<Text accessibilityRole="alert" style={s.muted}>{state.error}</Text>}
  {error&&<Text accessibilityRole="alert" style={s.muted}>{error}</Text>}
  {!state.loading&&!state.error&&!state.records.length&&!state.history.length&&<Text style={s.body}>Nessuna scelta da controllare.</Text>}
  {state.records.length>0&&<><Text accessibilityRole="header" style={s.heading}>In corso o da verificare</Text>
   <QuietAction compact label={busy?'Controllo in corso…':'Controlla le conferme'} disabled={busy} onPress={()=>void run(()=>decisionQueue.reconcile())}/>
   {state.records.map(record=>{
    const check=state.receiptChecks[record.request_id];
    return <View key={record.request_id} style={{gap:6,paddingVertical:8,borderTopWidth:1,borderTopColor:v.colors.border}}>
     <Text style={s.body}>{record.title}</Text>
     <Text style={s.muted}>{record.phase==='sending'?'Invio in corso…':decisionCopy(record)}</Text>
     {check?.status===404&&record.phase==='uncertain'&&<Text style={s.muted}>La conferma non è ancora disponibile. La scelta potrebbe essere già salvata.</Text>}
     {(check?.status===401||check?.status===403)&&<Text style={s.muted}>Accedi di nuovo per controllare questa scelta.</Text>}
     {check&&check.status!==404&&check.status!==401&&check.status!==403&&<Text style={s.muted}>La verifica è temporaneamente indisponibile. Riprova tra poco.</Text>}
     {record.phase==='uncertain'&&<Button label="Verifica e riprova la stessa scelta" disabled={busy} onPress={()=>void run(()=>decisionQueue.retry(record.request_id))}/>}
    </View>;
   })}
  </>}
  {state.history.length>0&&<><Text accessibilityRole="header" style={s.heading}>Scelte archiviate</Text>
   {state.history.slice(-limit).reverse().map(record=>{
    const check=state.receiptChecks[record.request_id];
    return <View key={record.request_id} style={{gap:6,paddingVertical:8,borderTopWidth:1,borderTopColor:v.colors.border}}>
     <Text style={s.body}>{record.title}</Text>
     <Text style={s.muted}>{decisionCopy(record)}</Text>
     {check&&<Text style={s.muted}>{check.status===404?'Ricevuta assente all’ultimo controllo.':'Impossibile leggere la ricevuta.'}</Text>}
     <QuietAction compact label="Controlla ricevuta" disabled={busy} onPress={()=>void run(()=>decisionQueue.verifyArchived(record.request_id))}/>
     {onReview&&record.session_id===sessionId&&<QuietAction compact label="Rivedi la card" disabled={busy} onPress={()=>onReview(record.content_id)}/>}
    </View>;
   })}
   {state.history.length>limit&&<QuietAction compact label="Mostra altre" onPress={()=>setLimit(n=>n+12)}/>}
  </>}
 </View>;
}
