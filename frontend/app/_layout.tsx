import {analyticsPreferences,betaAnalytics} from '@/services/beta-analytics-runtime';
import {receiveNativeAuthLink} from '@/services/native-auth-link';
import {visual} from '@/config/visual';
import {controlMotionCSS} from '@/config/control-motion';
import {FontProvider} from '@/components/FontProvider';
import {subscribeUserData,resetUserDataSignals} from '@/services/user-data';
import 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider,focusManager } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState,Platform,Linking } from 'react-native';
import { authSession } from '@/services/api';
import { useAuthState } from '@/components/AuthGate';
import {decisionQueue} from '@/services/decision-sync';

const queryClient = new QueryClient({ defaultOptions: { queries: {
  retry: (count, error: any) => error?.response?.status !== 401 && count < 1
} } });

export default function RootLayout() {
  useEffect(()=>{if(Platform.OS==='web')return;const listener=Linking.addEventListener('url',({url})=>receiveNativeAuthLink(url));return()=>listener.remove();},[]);
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const sheet=document.createElement('style');sheet.textContent=controlMotionCSS+'html,body,input,textarea,button{font-family:'+visual.font+'}[role="button"]:focus-visible,[role="tab"]:focus-visible,a:focus-visible,input:focus-visible,textarea:focus-visible{outline:3px solid '+visual.colors.accent+'!important;outline-offset:3px!important}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}';document.head.appendChild(sheet);return()=>sheet.remove();
  },[]);
  const state = useAuthState();
  useEffect(()=>{void analyticsPreferences.setOwner(state.status==='ready'?state.profile?.id:undefined).catch(()=>{});},[state.status,state.profile?.id]);
  useEffect(()=>()=>betaAnalytics.stop(),[]);
  useEffect(()=>{void decisionQueue.setAccount(state.status==='ready'?state.profile?.id:undefined);},[state.status,state.profile?.id]);
  useEffect(()=>subscribeUserData(resources=>{
    if(resources.has('profile'))void queryClient.invalidateQueries({queryKey:['profile-summary'],refetchType:'none'});
    if(resources.has('match-history'))void queryClient.invalidateQueries({queryKey:['match-history'],refetchType:'none'});
    if(resources.has('favorites'))void queryClient.invalidateQueries({queryKey:['favorites'],refetchType:'none'});
    if(resources.has('for-you'))void queryClient.invalidateQueries({queryKey:['for-you'],refetchType:'active'});
  }),[]);
  useEffect(() => {
    let revision = authSession.revision;
    const off = authSession.subscribe(() => {
      if (revision !== authSession.revision) {
        revision = authSession.revision;
        void queryClient.cancelQueries();
        queryClient.clear();resetUserDataSignals();
      }
    });
    void authSession.initialize();
    const foreground = AppState.addEventListener('change', status => {
      focusManager.setFocused(status==='active');
      if (status === 'active' && authSession.getState().status === 'ready') {void authSession.token().catch(() => {});void decisionQueue.reconcile();}
    });
    return () => { off(); foreground.remove(); };
  }, []);
  useEffect(() => {
    const expires = state.session?.expires_at;
    if (state.status !== 'ready' || !expires || !state.session?.refresh_token) return;
    const timer = setTimeout(() => { void authSession.refresh().catch(() => {}); }, Math.min(2147483647, Math.max(1000, expires * 1000 - Date.now() - 30000)));
    return () => clearTimeout(timer);
  }, [state.status, state.session]);
  return (
    <FontProvider><QueryClientProvider client={queryClient}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: visual.colors.background } }} />
    </QueryClientProvider></FontProvider>
  );
}
