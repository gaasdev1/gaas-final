import {View} from 'react-native';
import {useEffect,type Dispatch,type SetStateAction} from 'react';
import {Text} from './Typography';
import {visual as v} from '@/config/visual';
import {isConfirmedActionNotice} from '@/services/action-notice';
export const isTransientFeedNotice=(message:string)=>message==='Ricerca aggiornata'||isConfirmedActionNotice(message);
export function useTransientFeedNotice(message:string,setMessage:Dispatch<SetStateAction<string>>){useEffect(()=>{if(!isTransientFeedNotice(message))return;const timer=setTimeout(()=>setMessage(current=>current===message?'':current),3000);return()=>clearTimeout(timer);},[message,setMessage]);}
// Anchored in poster artwork, outside document flow; never covers title/actions.
export function FeedConfirmation({message}:{message:string}){return <View testID="feed-confirmation" pointerEvents="none" accessibilityRole="text" accessibilityLiveRegion="polite" style={{position:'absolute',top:12,right:12,zIndex:3,maxWidth:'80%',paddingHorizontal:10,paddingVertical:7,borderRadius:12,borderWidth:1,borderColor:v.colors.border,backgroundColor:'rgba(8,9,11,.94)'}}><Text numberOfLines={2} style={{fontFamily:v.font,color:v.colors.text,fontSize:13,lineHeight:18}}>{message}</Text></View>;}
