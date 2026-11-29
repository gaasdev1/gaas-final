import {recordUIEvent} from './diagnostics';
import {useEffect,useRef} from 'react';
import {AppState,Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {SearchJourney} from './search-journey';
export function useSearchJourney(owner:string|undefined,search:string|undefined,focused:boolean,ready:boolean,presented:boolean){
 const current=useRef<SearchJourney>(),visible=useRef(focused),stages=useRef({ready,presented});visible.current=focused;stages.current={ready,presented};
 const markPresented=(clock:SearchJourney)=>{void clock.mark('presented').then(changed=>{if(changed){const sample=clock.snapshot();recordUIEvent('search_journey',{total_ms:sample.totalMs,active_ms:sample.activeAtPresentation??0,interaction_count:sample.interactions});}}).catch(()=>{});};
 useEffect(()=>{let active=true;current.current=undefined;if(!owner||!search)return;
  const isVisible=()=>visible.current&&(Platform.OS==='web'?typeof document!=='undefined'&&!document.hidden:AppState.currentState==='active');
  void SearchJourney.open(AsyncStorage,owner,search).then(clock=>{if(active){current.current=clock;void clock.tick(isVisible()).catch(()=>{});if(stages.current.ready)void clock.mark('received').catch(()=>{});if(stages.current.presented)markPresented(clock);}}).catch(()=>{});
  const update=()=>{void current.current?.tick(isVisible()).catch(()=>{});};const interval=setInterval(update,1000),listener=AppState.addEventListener('change',update);
  if(Platform.OS==='web')document.addEventListener('visibilitychange',update);
  return()=>{active=false;clearInterval(interval);listener.remove();if(Platform.OS==='web')document.removeEventListener('visibilitychange',update);void current.current?.tick(false).catch(()=>{});current.current=undefined;};
 },[owner,search]);
 useEffect(()=>{if(ready)void current.current?.mark('received').catch(()=>{});if(presented&&current.current)markPresented(current.current);},[ready,presented,search]);
 return {interaction:()=>{void current.current?.interaction().catch(()=>{});}};
}
