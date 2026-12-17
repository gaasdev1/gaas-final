// Isolated visual prototype. This entry has no account, discovery hook or transport.
import {useEffect,useState} from 'react';
import {AppRegistry,ScrollView,StyleSheet,View} from 'react-native';
import {ChatCompanion} from '../components/brand/ChatCompanion';
import {MotionPressable} from '../components/Motion';
import {Text} from '../components/Typography';
import {type CompanionExpression,companionTiming} from '../services/companion-expression';

const states:readonly [CompanionExpression,string][]=[
 ['greeting','Saluto'],['neutral','Neutro'],['typing','Attenzione'],['waiting','Attesa'],
 ['response','Risposta'],['suggestions','Proposte'],['empty','Nessun risultato'],['error','Errore'],['uncertain','Da verificare'],
];

function Prototype(){
 const [expression,setExpression]=useState<CompanionExpression>('greeting');
 const [replay,setReplay]=useState(0);
 const [active,setActive]=useState(true),[staticOnly,setStatic]=useState(false),[missing,setMissing]=useState(false),[compact,setCompact]=useState(false);
 useEffect(()=>{
  if(expression!=='greeting')return;
  const timer=setTimeout(()=>setExpression('neutral'),companionTiming.greeting+60);
  return ()=>clearTimeout(timer);
 },[expression,replay]);
 const control=(name:string,onPress:()=>void,selected:boolean)=><MotionPressable key={name} onPress={onPress}
  accessibilityRole="button" accessibilityState={{selected}} style={[s.control,selected&&s.selected]}><Text style={s.label}>{name}</Text></MotionPressable>;
 return <ScrollView contentContainerStyle={s.page}>
  <View style={s.shell}>
   <Text accessibilityRole="header" style={s.title}>Mascotte GAAS</Text>
   <View style={s.stage}>
    <ChatCompanion key={replay} expression={expression} active={active} size={compact?54:233} compact={compact} staticOnly={staticOnly} simulateMissing={missing}/>
   </View>
   <View style={s.controls}>{states.map(([state,name])=>control(name,()=>{setExpression(state);if(state==='greeting')setReplay(value=>value+1);},expression===state))}</View>
   <View style={s.controls}>
    {control('Sospendi movimenti',()=>setActive(value=>!value),!active)}
    {control('Statico',()=>setStatic(value=>!value),staticOnly)}
    {control('Asset assente',()=>setMissing(value=>!value),missing)}
    {control('Modalità compatta',()=>setCompact(value=>!value),compact)}
   </View>
  </View>
 </ScrollView>;
}
const s=StyleSheet.create({
 page:{flexGrow:1,backgroundColor:'#08090B',padding:20,alignItems:'center',justifyContent:'center'},
 shell:{width:'100%',maxWidth:540,gap:16},
 title:{fontSize:27,fontWeight:'700',color:'#F4F3EF'},
 stage:{minHeight:240,width:'100%',backgroundColor:'#101613',borderRadius:24,borderWidth:1,borderColor:'#30343B',alignItems:'center',justifyContent:'center',padding:10},
 controls:{flexDirection:'row',flexWrap:'wrap',gap:6},
 control:{backgroundColor:'#191C22',minHeight:44,borderRadius:18,justifyContent:'center',paddingHorizontal:12,paddingVertical:6,borderWidth:1,borderColor:'#30343B'},
 selected:{borderColor:'#D5FF3F'},
 label:{color:'#F4F3EF',fontSize:14,fontWeight:'700'},
});
AppRegistry.registerComponent('GAASCompanionPrototype',()=>Prototype);
AppRegistry.runApplication('GAASCompanionPrototype',{rootTag:document.getElementById('root')});
