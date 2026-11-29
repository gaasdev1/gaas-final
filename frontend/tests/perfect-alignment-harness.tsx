// Exact production scene + production MatchSelection lifecycle. No API or Auth.
import {useRef,useState} from 'react';
import {AppRegistry,View,Text,Pressable,ScrollView,AccessibilityInfo} from 'react-native';
import {useSharedValue} from 'react-native-reanimated';
import {cinematic} from '../services/cinematic-motion';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {PerfectAlignmentScene} from '../components/PremiumMatchReveal';
import {MatchSelection} from '../components/MatchSelection';
import {FontProvider} from '../components/FontProvider';
import {Button} from '../components/MobileUI';
import {setFixtureTextScale} from './motion-fixtures/native';
import {items as original} from './motion-fixtures/data';
const items=original.slice(0,3).map((item,i)=>({...item,image_url:`http://localhost:8093/poster-${i}.svg`}));
let reduced=false;const listeners=new Set<(value:boolean)=>void>();
AccessibilityInfo.isReduceMotionEnabled=async()=>reduced;
AccessibilityInfo.addEventListener=((_:string,fn:(value:boolean)=>void)=>{listeners.add(fn);return {remove:()=>listeners.delete(fn)};}) as unknown as typeof AccessibilityInfo.addEventListener;
function Harness(){
 const run=useRef(0),elapsed=useSharedValue(0),[pose,setPose]=useState(0),[live,setLive]=useState(false),[epoch,setEpoch]=useState(0),[large,setLarge]=useState(false),[missing,setMissing]=useState(false),[solo,setSolo]=useState(false),[long,setLong]=useState(false),[quiet,setQuiet]=useState(false),[chosen,setChosen]=useState<string>(),[status,setStatus]=useState(''),[fps,setFps]=useState('');
 const sample=(solo?items.slice(0,1):items).map((item,i)=>({...item,title:long&&i===0?'Un titolo molto lungo: il viaggio attraverso tutte le nostre possibilità':item.title,image_url:missing?undefined:item.image_url}));
 function play(){const sampleRun=++run.current;setChosen(undefined);setStatus('');setFps('');setLive(true);setEpoch(n=>n+1);const frames:number[]=[];let last=performance.now(),start=last;function frame(now:number){if(sampleRun!==run.current)return;frames.push(now-last);last=now;if(now-start<cinematic.revealDuration+cinematic.revealHold+200)requestAnimationFrame(frame);else {const values=frames.slice(1).sort((a,b)=>a-b);setFps(JSON.stringify({frames:values.length,p50_ms:values[Math.floor(values.length*.5)],p95_ms:values[Math.floor(values.length*.95)],max_ms:values.at(-1)}));}}requestAnimationFrame(frame);}
 const control=(label:string,action:()=>void)=><Pressable key={label} accessibilityRole="button" onPress={action} style={{padding:8,minHeight:44,justifyContent:'center',borderWidth:1,borderColor:'#30343B',borderRadius:8}}><Text style={{color:'#F4F3EF',fontSize:12}}>{label}</Text></Pressable>;
 return <SafeAreaProvider><View style={{flex:1,backgroundColor:'#08090B'}}><View style={{padding:8,gap:4}}><Text style={{color:'#D5FF3F',fontSize:11}}>TEST ISOLATO · NESSUNA API · posa {pose} ms</Text><ScrollView horizontal contentContainerStyle={{gap:8}}>{[0,450,700,750,900,1100,1225,1350,1600,1800].map(ms=>control(ms+' ms',()=>{setLive(false);setPose(ms);elapsed.value=ms;}))}{control('Riproduci 4400 ms',play)}{control('Immagine assente',()=>setMissing(x=>!x))}{control('Una proposta',()=>setSolo(x=>!x))}{control('Titolo lungo',()=>setLong(x=>!x))}{control('Testo grande',()=>{setLarge(x=>!x);setFixtureTextScale(large?1:2);})}{control('Movimento ridotto',()=>{reduced=!reduced;setQuiet(reduced);listeners.forEach(fn=>fn(reduced));})}</ScrollView><Text testID="alignment-status" numberOfLines={4} style={{height:56,lineHeight:14,color:'#9298A3',fontSize:11}}>{status} {fps} {quiet?'ridotto':''}</Text></View>
 <View style={{flex:1,minHeight:0}}>{live?<ScrollView contentContainerStyle={{padding:16}}><MatchSelection key={epoch} items={sample.map(item=>({item,reason:'Motivazione sintetica riservata al collaudo.'}))} chosenId={chosen} busy={false} canChoose={!chosen} onChoose={item=>{setChosen(item.id);setStatus('Scelta esplicita simulata');}} onOpen={()=>setStatus('Dettagli richiesti')} onSave={()=>setStatus('Salvataggio richiesto (nessuna API)')} onReason={()=>setStatus('Motivazione richiesta')} onRevealComplete={()=>setStatus('Reveal completato una volta')}/></ScrollView>:<PerfectAlignmentScene item={sample[0]} candidates={sample} posterAvailable={!missing} candidateIds={new Set(sample.map(i=>i.id))} cinema={{elapsed,exit:{value:0} as any,skipped:false,reduced:false,playing:true,preparing:false,stage:pose>=1600?4:pose>=1350?1:0,completed:false,settle:()=>{elapsed.value=1800;setPose(1800);}}} actions={<Button primary label="Scelgo questo titolo" onPress={()=>setStatus('Scelta esplicita simulata')}/>}/>}</View>
 </View></SafeAreaProvider>;
}
AppRegistry.registerComponent('PerfectAlignmentQA',()=>()=> <FontProvider><Harness/></FontProvider>);
AppRegistry.runApplication('PerfectAlignmentQA',{rootTag:document.getElementById('root')});
