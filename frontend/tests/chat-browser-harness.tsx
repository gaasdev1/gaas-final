import {diagnosticSnapshot} from '../services/diagnostics';
// Real Chat component and discovery hook; synthetic transport stays in tests.
import {useState,useEffect} from 'react';
import {AppRegistry,View,Pressable} from 'react-native';
import {Text} from '../components/Typography';
import {DiscoveryChat} from '../components/DiscoveryChat';
import {useDiscovery} from '../services/discovery';
import {shouldReturnToCards} from '../services/chat-presentation';
import {fixture} from './chat-browser-api';
import {setFixtureTextScale} from './motion-fixtures/native';
import {setFixtureFocused} from './motion-fixtures/focus';
function Harness(){
 const [localMs,setLocalMs]=useState<number>();useEffect(()=>{const timer=setInterval(()=>{const last=diagnosticSnapshot().filter(e=>e.event==='chat_local_visible').at(-1);if(last)setLocalMs(Number(last.duration_ms));},50);return()=>clearInterval(timer);},[]);
 useEffect(()=>{if(new URLSearchParams(location.search).has('large'))setFixtureTextScale(1.55);},[]);
 const discovery=useDiscovery(),[draft,setDraft]=useState(''),[open,setOpen]=useState(true),[result,setResult]=useState('');
 async function send(){const outcome=await discovery.chat(draft,undefined,[],{focus:'independent',onLocal:()=>setDraft('')});if(!new URLSearchParams(location.search).has('keep')&&shouldReturnToCards(outcome,{current:true,revision:discovery.currentRevision()})){setResult('Card aggiornate · revisione confermata');setOpen(false);}}
 return <View style={{flex:1,backgroundColor:'#08090B',padding:20,gap:16}}><Text style={{color:'#D5FF3F'}}>TEST ISOLATO · NESSUNA API REALE</Text><Text accessibilityLabel="Tempo bolla locale" style={{color:'#F4F3EF'}}>Bolla locale: {localMs===undefined?'non misurata':localMs+' ms'}</Text><Text style={{color:'#F4F3EF'}}>{result||'Nessuna nuova ricerca confermata'}</Text><Pressable accessibilityRole="button" onPress={()=>setOpen(true)}><Text style={{color:'#D5FF3F'}}>Apri Chat di prova</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>{fixture.fail=!fixture.fail;setResult(fixture.fail?'Timeout simulato attivo':'Successo simulato attivo');}}><Text style={{color:'#D5FF3F'}}>Cambia risposta simulata</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>setFixtureFocused(false)}><Text style={{color:'#D5FF3F'}}>Simula uscita dal focus</Text></Pressable><DiscoveryChat open={open} onClose={()=>setOpen(false)} draft={draft} onDraft={setDraft} onSend={()=>void send()} discovery={discovery}/></View>;
}
AppRegistry.registerComponent('ChatBrowserHarness',()=>Harness);
AppRegistry.runApplication('ChatBrowserHarness',{rootTag:document.getElementById('root')});
