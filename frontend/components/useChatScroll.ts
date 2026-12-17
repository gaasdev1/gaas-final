import {useCallback,useEffect,useRef,useState} from 'react';
import {type NativeScrollEvent,type NativeSyntheticEvent,ScrollView} from 'react-native';
import {useReducedMotion} from './Motion';
import {nearChatBottom} from '@/services/chat-presentation';

export function useChatScroll(open:boolean,scope:string|undefined,tail?:{key:string;role:'user'|'assistant';local?:unknown}){
 const reduced=useReducedMotion();
 const messages=useRef<ScrollView>(null);
 const following=useRef(true);
 const lastKey=useRef<string>();
 const frame=useRef<number>();
 const [unread,setUnread]=useState(false);

 const schedule=useCallback(()=>{
  if(!open||!following.current||frame.current!==undefined)return;
  frame.current=requestAnimationFrame(()=>{
   frame.current=undefined;
   if(following.current)messages.current?.scrollToEnd({animated:false});
  });
 },[open]);

 const follow=useCallback(()=>{
  following.current=true;
  setUnread(false);
  schedule();
 },[schedule]);

 const jumpToLatest=useCallback(()=>{
  following.current=true;
  setUnread(false);
  messages.current?.scrollToEnd({animated:!reduced});
 },[reduced]);

 useEffect(()=>{
  following.current=true;
  lastKey.current=undefined;
  setUnread(false);
  return ()=>{
   if(frame.current!==undefined)cancelAnimationFrame(frame.current);
   frame.current=undefined;
  };
 },[open,scope]);

 useEffect(()=>{
  if(!open||!tail?.key||lastKey.current===tail.key)return;
  const previous=lastKey.current;
  lastKey.current=tail.key;
  if(tail.role==='user'&&tail.local){follow();return;}
  if(following.current)schedule();
  else if(previous&&tail.role==='assistant')setUnread(true);
 },[open,scope,tail?.key,tail?.role,!!tail?.local,follow,schedule]);

 const onScroll=useCallback(({nativeEvent:{contentOffset,layoutMeasurement,contentSize}}:NativeSyntheticEvent<NativeScrollEvent>)=>{
  following.current=nearChatBottom(contentOffset.y,layoutMeasurement.height,contentSize.height);
  if(following.current)setUnread(false);
 },[]);

 return {messages,unread,follow,jumpToLatest,onScroll,onContentLayout:schedule};
}
