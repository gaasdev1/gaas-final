import {useSyncExternalStore} from 'react';
import {AppState} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {useReducedMotion,useMotionPreferenceReady} from '../Motion';
const subscribe=(changed:()=>void)=>{const listener=AppState?.addEventListener('change',changed);return()=>listener?.remove();};
const foreground=()=>AppState?.currentState==='active';
// Reuse the app's live Reduce Motion subscription. Background/tab changes stop
// loops immediately and never touch the request driving the visual state.
export function useBrandMotion(requested=true){
 const focused=useIsFocused(),reduced=useReducedMotion(),ready=useMotionPreferenceReady();
 const active=useSyncExternalStore(subscribe,foreground,()=>false);
 return requested&&focused&&active&&ready&&!reduced;
}
