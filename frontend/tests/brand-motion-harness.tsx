import {setFixtureFocused} from './motion-fixtures/focus';
// Isolated visual QA entry: simulated states only, no Auth, API or persisted data.
import {useEffect,useState} from 'react';
import {AccessibilityInfo,AppRegistry,Pressable,ScrollView,Text,View} from 'react-native';
import {cancelAnimation,useSharedValue,withTiming,Easing} from 'react-native-reanimated';
import {MatchWordmark} from '@/components/brand/MatchWordmark';
import {PlayRelay} from '@/components/brand/PlayRelay';
import {VaultSeal,type VaultVisualState} from '@/components/brand/VaultSeal';
import {visual as v} from '@/config/visual';
let reduced=false;const listeners=new Set<(value:boolean)=>void>();
AccessibilityInfo.isReduceMotionEnabled=async()=>reduced;
AccessibilityInfo.addEventListener=((_:string,fn:(value:boolean)=>void)=>{listeners.add(fn);return {remove:()=>listeners.delete(fn)};}) as unknown as typeof AccessibilityInfo.addEventListener;
function Button({label,onPress}:{label:string;onPress:()=>void}){return <Pressable accessibilityRole="button" onPress={onPress} style={{padding:12,borderRadius:12,backgroundColor:v.colors.raised,minHeight:44,justifyContent:'center'}}><Text style={{color:v.colors.text}}>{label}</Text></Pressable>;}
function Harness(){
 const [pending,setPending]=useState(true),[confirmed,setConfirmed]=useState(false),[vault,setVault]=useState<VaultVisualState>('idle'),[quiet,setQuiet]=useState(false),[focused,setFocused]=useState(true),clock=useSharedValue(0);
 useEffect(()=>()=>cancelAnimation(clock),[clock]);
 const replay=()=>{setConfirmed(true);cancelAnimation(clock);clock.value=0;clock.value=withTiming(1800,{duration:3000,easing:Easing.linear});};
 return <ScrollView style={{flex:1,backgroundColor:v.colors.background}} contentContainerStyle={{padding:24,gap:20,width:'100%',maxWidth:620,alignSelf:'center'}}>
  <Text accessibilityRole="header" style={{fontSize:24,fontWeight:'700',color:v.colors.text}}>GAAS · animazioni V11</Text>
  <Text style={{color:v.colors.muted}}>Prova isolata · stati simulati · nessuna scrittura</Text>
  <View style={{padding:20,gap:20,borderRadius:20,backgroundColor:v.colors.surface}}><Text style={{color:v.colors.text}}>Attesa Chat e caricamento</Text><View style={{height:32,justifyContent:'center'}}><PlayRelay pending={pending} size={20}/></View><Button label={pending?'Termina attesa':'Avvia attesa'} onPress={()=>setPending(x=>!x)}/></View>
  <View style={{padding:20,gap:20,borderRadius:20,backgroundColor:v.colors.surface}}><Text style={{color:v.colors.text}}>Match · Play → conferma → a</Text><View style={{height:70,justifyContent:'center'}}><MatchWordmark confirmed={confirmed} clock={clock} clockScale={3000/1800} width={220}/></View><Button label="Riproduci Match" onPress={replay}/><Button label="Salta al risultato" onPress={()=>{setConfirmed(true);cancelAnimation(clock);clock.value=1800;}}/></View>
  <View style={{padding:20,gap:20,borderRadius:20,backgroundColor:v.colors.surface}}><Text style={{color:v.colors.text}}>Vault · {vault}</Text><VaultSeal state={vault} size={48}/><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{(['idle','pending','saved','error'] as VaultVisualState[]).map(state=><Button key={state} label={state} onPress={()=>setVault(state)}/>)}</View></View>
  <Button label={focused?'Esci dalla scena':'Torna nella scena'} onPress={()=>{setFocused(!focused);setFixtureFocused(!focused);}}/>
  <Button label={quiet?'Riattiva movimento':'Riduci movimento'} onPress={()=>{reduced=!reduced;setQuiet(reduced);listeners.forEach(fn=>fn(reduced));}}/>
 </ScrollView>;
}
AppRegistry.registerComponent('BrandMotionV11',()=>Harness);
AppRegistry.runApplication('BrandMotionV11',{rootTag:document.getElementById('root')});
