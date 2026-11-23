import {useState,type ReactNode} from 'react';
import {Text,View,Pressable} from 'react-native';
import {CircleAlert} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {decisionQueue,useDecisionQueue} from '@/services/decision-sync';
import {Button,QuietAction,Sheet,uiStyles as s} from '@/components/MobileUI';
import type {GuidedSession} from '@/services/guided';
export function DecisionQueueNotice({onRestore,compact=false,session,revision,onReadSession,status}:{onRestore:(id:string)=>void;compact?:boolean;session?:GuidedSession;revision?:number;onReadSession?:()=>Promise<unknown>;status?:ReactNode}){
 const state=useDecisionQueue(),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[diagnostics,setDiagnostics]=useState(false);
 const phases={queued:0,sending:0,uncertain:0,rejected:0};state.records.forEach(r=>phases[r.phase]++);
 if(!state.records.length&&!state.error&&!open&&!state.reconciledCount&&!status)return null;
 const problem=!!state.error||phases.uncertain>0||phases.rejected>0||state.records.length>=24;
 if(!problem&&!status&&!open)return null;
 async function verify(){if(busy)return;setBusy(true);try{await decisionQueue.reconcile();await onReadSession?.();}finally{setBusy(false);}}
 return <View style={{paddingHorizontal:16,gap:4}}><View style={[s.row,{justifyContent:'flex-end',flexWrap:'wrap'}]}>{status}{problem&&<Pressable accessibilityRole="button" accessibilityLabel="Salvataggi da verificare. Apri sincronizzazione" accessibilityHint="Mostra gli esiti incerti e le operazioni disponibili" onPress={()=>setOpen(true)} style={{minWidth:48,minHeight:48,alignItems:'center',justifyContent:'center'}}><CircleAlert size={22} color={v.colors.discard}/></Pressable>}</View>
 {(state.error||state.records.length>=24)&&<Text accessibilityRole="alert" style={s.muted}>Completa la sincronizzazione prima di continuare. Apri l’avviso per verificare.</Text>}
 {open&&<Sheet title="Sincronizzazione" onClose={()=>setOpen(false)}><Text style={s.body}>{phases.uncertain?'Alcune scelte potrebbero essere già salvate. Verifica le conferme prima di riprovare.':'Le scelte restano conservate sul dispositivo finché il server non le conferma.'}</Text><Text style={s.muted}>In attesa: {phases.queued} · In invio: {phases.sending} · Esito incerto: {phases.uncertain} · Rifiutate: {phases.rejected}</Text><Text style={s.muted}>Riconciliate con ricevuta in questa apertura: {state.reconciledCount}</Text>
 {state.error&&<Text accessibilityRole="alert" style={s.muted}>{state.error}</Text>}
 <Button label={busy?'Verifico…':'Verifica salvataggi'} disabled={busy} onPress={()=>void verify()}/>
 {diagnostics&&session&&<Text selectable style={s.muted}>Sessione {session.id} · {session.status} · revisione {session.feed_revision}/{revision} · {session.decision_count} decisioni confermate · {session.final_items.length} proposte disponibili · verifica criteri {session.readiness?.ready?'pronta':'non pronta'}</Text>}
 <QuietAction compact label={diagnostics?"Nascondi informazioni tecniche":"Informazioni tecniche"} onPress={()=>setDiagnostics(x=>!x)}/>
 {state.records.map(record=>{const check=state.receiptChecks[record.request_id];return <View key={record.request_id} style={{gap:8,paddingVertical:8,borderTopWidth:1,borderTopColor:'#303843'}}><Text style={s.body}>{record.title}</Text>{session&&record.session_id!==session.id&&<Text style={s.muted}>Questa scelta non appartiene alla ricerca attuale. Non è stata reinviata.</Text>}<Text style={s.muted}>{record.message??'In attesa di invio.'}</Text>{diagnostics&&<Text selectable style={s.muted}>Richiesta {record.request_id} · {record.phase}{'\n'}Sessione richiesta: {record.session_id}{'\n'}Creata: {record.created_at??'data non registrata dalla versione precedente'}{'\n'}Ultima lettura: {check?`${check.status===200?'HTTP 200':check.status} · ${check.checked_at}`:'non disponibile in questa apertura'}</Text>}{check?.status===404&&<Text style={s.muted}>La ricevuta non è ancora disponibile. Questo non dimostra che la scelta non sia stata salvata.</Text>}{(check?.status===401||check?.status===403)&&<Text style={s.muted}>Accesso non confermato dal server. Ripristina l’accesso prima di riprovare.</Text>}{record.phase==='uncertain'&&<><Text style={s.muted}>Se riprovi, viene riutilizzata la richiesta originale. Non viene creata una nuova decisione.</Text><Button label="Riprova il salvataggio" disabled={busy} onPress={()=>void decisionQueue.retry(record.request_id).catch(()=>{})}/></>}{record.phase==='rejected'&&<Button label="Rivedi questa card" disabled={busy} onPress={()=>void decisionQueue.restoreRejected(record.request_id).then(id=>{if(id)onRestore(id);})}/>}</View>;})}
 </Sheet>}
 </View>;
}
