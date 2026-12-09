// Actual Scopri route + navigation. This is not a real authenticated account.
import {useState} from 'react';
import {AppRegistry,View,Pressable} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Text} from '../components/Typography';
import Feed from '../app/tabs/feed';
import Profile from '../app/tabs/profile';
import Vault from '../app/tabs/favorites';
import {NavigationBar} from '../components/NavigationBar';
import {setFixtureTextScale} from './motion-fixtures/native';
import {fixture} from './match-result-browser-mocks';
const client=new QueryClient();
function Harness(){const [section,setSection]=useState('feed'),[run,setRun]=useState(0),[large,setLarge]=useState(false),[missing,setMissing]=useState(false),[long,setLong]=useState(false),[fresh,setFresh]=useState(false);
 const button=(label:string,onPress:()=>void)=><Pressable accessibilityRole="button" onPress={onPress} style={{padding:8,minHeight:44,justifyContent:'center',backgroundColor:'#191C22',borderRadius:10}}><Text style={{color:'#F4F3EF',fontSize:12}}>{label}</Text></Pressable>;
 return <SafeAreaProvider><QueryClientProvider client={client}><View style={{flex:1,backgroundColor:'#08090B'}}><View style={{padding:8,gap:4}}><Text style={{color:'#9298A3',fontSize:11}}>TEST ISOLATO · nessuna scrittura reale</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{button('Testo grande',()=>{setLarge(!large);setFixtureTextScale(large?1:1.6);})}{button('Titolo lungo',()=>{fixture.configure('long',!long);setLong(!long);setRun(n=>n+1);})}{button('Poster assente',()=>{fixture.configure('missing',!missing);setMissing(!missing);setRun(n=>n+1);})}{button(fresh?'Ripristina Match storico':'Prova nuovo Match',()=>{fixture.configure('fresh',!fresh);setFresh(!fresh);setRun(n=>n+1);})}</View></View>{section==='profile'?<Profile/>:section==='favorites'?<Vault/>:<Feed key={run}/>}<NavigationBar active={section} onSelect={key=>setSection(key==='profile'||key==='favorites'?key:'feed')}/></View></QueryClientProvider></SafeAreaProvider>;
}
AppRegistry.registerComponent('MatchResultQA',()=>Harness);AppRegistry.runApplication('MatchResultQA',{rootTag:document.getElementById('root')});
