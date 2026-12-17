// Entire Scopri route, real useDiscovery/controls; isolated account and transport.
import {useState} from 'react';
import {AppRegistry,View,Pressable} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {Text} from '../components/Typography';
import Feed from '../app/tabs/feed';
import {NavigationBar} from '../components/NavigationBar';
import {fixture} from './pagination-browser-mocks';
const client=new QueryClient();
function Harness(){const [,refresh]=useState(0);const action=(title:string,fn:()=>void)=><Pressable accessibilityRole="button" onPress={()=>{fn();refresh(x=>x+1);}} style={{padding:8,backgroundColor:'#30343B',borderRadius:8}}><Text style={{color:'#F4F3EF'}}>{title}</Text></Pressable>;
 return <SafeAreaProvider><QueryClientProvider client={client}><View style={{flex:1,backgroundColor:'#08090B'}}><View style={{padding:6,gap:4}}><Text style={{color:'#F4F3EF'}}>TEST ISOLATO · nessuna scrittura reale</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{action('Nascondi card nel test',()=>fixture.consume())}{action('Simula errore',()=>fixture.reject?.())}{action('Consegna pagina',()=>fixture.resolve?.())}</View><Text style={{color:'#9298A3'}}>Cursori richiesti: {fixture.calls.join(', ')}</Text></View><Feed/><NavigationBar active="feed" onSelect={()=>{}}/></View></QueryClientProvider></SafeAreaProvider>;
}
AppRegistry.registerComponent('PaginationQA',()=>Harness);AppRegistry.runApplication('PaginationQA',{rootTag:document.getElementById('root')});
