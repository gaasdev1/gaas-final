import {useSyncExternalStore,type ReactNode} from 'react';
export const AuthGate=({children}:{children:ReactNode})=><>{children}</>;
let state={status:'ready',revision:0,profile:{id:'MOTION_FIXTURE_ONLY_'+(new URLSearchParams(window.location.search).get('run')??'baseline'),username:'Il tuo cinema',onboarding_completed:false}};
const subscribers=new Set<()=>void>();export const fixtureAuthState=()=>state;
export const completeFixtureOnboarding=()=>{state={...state,profile:{...state.profile,onboarding_completed:true}};subscribers.forEach(f=>f());};
export const resetFixtureOnboarding=()=>{state={...state,profile:{...state.profile,onboarding_completed:false}};subscribers.forEach(f=>f());};
export const useAuthState=()=>useSyncExternalStore(f=>{subscribers.add(f);return()=>subscribers.delete(f);},fixtureAuthState,fixtureAuthState);
