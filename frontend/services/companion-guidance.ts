import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSyncExternalStore} from 'react';

const key='gaas_companion_guidance_v1';
const listeners=new Set<()=>void>();
let enabled=true,loaded=false,edited=false;

function publish(value:boolean){
 if(enabled===value)return;
 enabled=value;
 listeners.forEach(listener=>listener());
}

function subscribe(listener:()=>void){
 listeners.add(listener);
 if(!loaded){
  loaded=true;
  void AsyncStorage.getItem(key).then(value=>{if(!edited&&value==='off')publish(false);}).catch(()=>{});
 }
 return ()=>{listeners.delete(listener);};
}

export function useCompanionGuidance(){
 return useSyncExternalStore(subscribe,()=>enabled,()=>true);
}

export function setCompanionGuidance(value:boolean){
 edited=true;
 publish(value);
 void AsyncStorage.setItem(key,value?'on':'off').catch(()=>{});
}
