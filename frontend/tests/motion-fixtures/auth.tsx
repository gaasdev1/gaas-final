import type {ReactNode} from 'react';
export const AuthGate=({children}:{children:ReactNode})=><>{children}</>;
export const useAuthState=()=>({profile:{id:'MOTION_FIXTURE_ONLY_'+(new URLSearchParams(window.location.search).get('run')??'baseline'),username:'Il tuo cinema'}});
