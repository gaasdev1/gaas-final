import {Text} from '@/components/Typography';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {visual as v} from '@/config/visual';
import {claimPresentation} from '@/services/presentation-events';
import {useMotionPreferenceReady} from './Motion';
import {PresentationPop} from './PresentationPop';
export const readySignalKey=(owner:string,session:string,revision:number)=>`gaas_ready_reveal_v1:${owner}:${session}:${revision}`;
export function ReadySignal({owner,session,revision,active=true,children}:{owner:string;session:string;revision:number;active?:boolean;children:ReactNode}){
 const ready=useMotionPreferenceReady(),focused=useIsFocused(),[event,setEvent]=useState(0),scope=useRef('');
 const key=readySignalKey(owner,session,revision);scope.current=key;
 useEffect(()=>{let mounted=true;if(!ready||!active||!focused||!owner)return;
  void claimPresentation(AsyncStorage,key,()=>mounted&&scope.current===key).then(claimed=>{if(claimed&&mounted)setEvent(n=>n+1);}).catch(()=>{});
  return()=>{mounted=false;};
 },[key,ready,active,focused,owner]);
 return <PresentationPop active={active&&focused} event={event}><View style={{gap:2,paddingHorizontal:8,paddingVertical:6,borderRadius:18,borderWidth:1,borderColor:'#53682A',backgroundColor:'#202918'}}><Text accessibilityLiveRegion="polite" style={{fontFamily:v.font,color:v.colors.accent,fontSize:12,lineHeight:18,textAlign:'center'}}>Le tue proposte sono pronte</Text>{children}</View></PresentationPop>;
}
