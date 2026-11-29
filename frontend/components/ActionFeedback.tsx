import {useEffect,type Dispatch,type SetStateAction} from 'react';
import {View} from 'react-native';
import {Check} from 'lucide-react-native';
import {Text} from './Typography';
import {MotionEntry} from './Motion';
import {visual as v} from '@/config/visual';
import {isConfirmedActionNotice} from '@/services/action-notice';
export function useActionNotice(message:string,setMessage:Dispatch<SetStateAction<string>>,scope:string){
 useEffect(()=>{setMessage('');},[scope]);
 useEffect(()=>{if(!isConfirmedActionNotice(message))return;const timer=setTimeout(()=>setMessage(current=>current===message?'':current),2600);return()=>clearTimeout(timer);},[message,setMessage]);
}
export function ActionFeedback({message}:{message:string}){
 const confirmed=isConfirmedActionNotice(message);
 return <MotionEntry key={message} enabled={confirmed} duration={260}><View accessibilityRole={confirmed?'text':'alert'} accessibilityLiveRegion="polite" style={{flexDirection:'row',gap:8,alignItems:'center'}}>{confirmed&&<Check size={20} color={v.colors.accent}/>}<Text style={{fontFamily:v.font,color:v.colors.text,fontSize:14,lineHeight:21,flexShrink:1}}>{message}</Text></View></MotionEntry>;
}
