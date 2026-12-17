// Actual Scopri route + navigation. This is not a real authenticated account.
import {useEffect,useState} from 'react';
import {AppRegistry,View,Pressable} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Text} from '../components/Typography';
import Feed from '../app/tabs/feed';
import Onboarding from '../app/onboarding';
import Profile from '../app/tabs/profile';
import Vault from '../app/tabs/favorites';
import ForYou from '../app/tabs/search';
import {NavigationBar} from '../components/NavigationBar';
import {setFixtureTextScale} from './motion-fixtures/native';
import {TonightNavigation} from '../components/TonightEntry';
import {fixture,firstUse,tonightFixture} from './match-result-browser-mocks';
const client=new QueryClient();
const forYouFixture=new URLSearchParams(location.search).has('perTe');
function Harness(){const [section,setSection]=useState(firstUse?'onboarding':forYouFixture?'search':'feed'),[run,setRun]=useState(0),[large,setLarge]=useState(false),[missing,setMissing]=useState(false),[long,setLong]=useState(false),[fresh,setFresh]=useState(false),[hideNav,setHideNav]=useState(false);
 useEffect(()=>{
  if(!firstUse)return;
  const advance=()=>{if(location.hash==='#feed')setSection('feed');};
  window.addEventListener('hashchange',advance);
  return()=>window.removeEventListener('hashchange',advance);
 },[]);
 const button=(label:string,onPress:()=>void)=><Pressable accessibilityRole="button" onPress={onPress} style={{padding:8,minHeight:44,justifyContent:'center',backgroundColor:'#191C22',borderRadius:10}}><Text style={{color:'#F4F3EF',fontSize:12}}>{label}</Text></Pressable>;
 return <SafeAreaProvider><QueryClientProvider client={client}><TonightNavigation.Provider value={setHideNav}><View style={{flex:1,backgroundColor:'#08090B'}}><View testID="fixture-controls" style={{padding:8,gap:4,display:tonightFixture?'none':'flex'}}><Text style={{color:'#9298A3',fontSize:11}}>TEST ISOLATO · nessuna scrittura reale</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{button('Testo grande',()=>{setLarge(!large);setFixtureTextScale(large?1:1.6);})}{button('Titolo lungo',()=>{fixture.configure('long',!long);setLong(!long);setRun(n=>n+1);void client.invalidateQueries({queryKey:['for-you']});})}{button('Poster assente',()=>{fixture.configure('missing',!missing);setMissing(!missing);setRun(n=>n+1);void client.invalidateQueries({queryKey:['for-you']});})}{forYouFixture?button('Simula aggiornamento',()=>{fixture.advanceForYou();void client.invalidateQueries({queryKey:['for-you']});}):button(fresh?'Ripristina Match storico':'Prova nuovo Match',()=>{fixture.configure('fresh',!fresh);setFresh(!fresh);setRun(n=>n+1);})}</View></View>{section==='onboarding'?<Onboarding/>:section==='profile'?<Profile/>:section==='favorites'?<Vault/>:section==='search'?<ForYou/>:<Feed key={run}/>}{section!=='onboarding'&&!(section==='feed'&&hideNav)&&<NavigationBar active={section} onSelect={setSection}/>}</View></TonightNavigation.Provider></QueryClientProvider></SafeAreaProvider>;
}
AppRegistry.registerComponent('MatchResultQA',()=>Harness);AppRegistry.runApplication('MatchResultQA',{rootTag:document.getElementById('root')});
