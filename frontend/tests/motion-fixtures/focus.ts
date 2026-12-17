import {useSyncExternalStore} from 'react';
let focused=true;const listeners=new Set<()=>void>();
export const setFixtureFocused=(value:boolean)=>{focused=value;listeners.forEach(fn=>fn());};
export const useIsFocused=()=>useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>focused,()=>false);
