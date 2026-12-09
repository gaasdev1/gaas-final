import {useState,useSyncExternalStore} from 'react';
import {Linking} from 'react-native';
import {Text} from './Typography';
import {Button,uiStyles as s} from './MobileUI';
import {analyticsAvailable,analyticsNotice,analyticsPreferences} from '@/services/beta-analytics-runtime';
export function BetaAnalyticsPreference(){
 const enabled=useSyncExternalStore(analyticsPreferences.subscribe,analyticsPreferences.getSnapshot,()=>false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 if(!analyticsAvailable)return null;
 return <><Text style={s.heading}>Raccolta dati beta facoltativa</Text><Text style={s.muted}>Con il tuo consenso raccogliamo eventi di utilizzo, tempi, errori e giudizi, collegati a un identificativo pseudonimo. Non inviamo testo Chat, email o credenziali. Puoi disattivare la raccolta qui; l’app continua a funzionare. I dati già inviati seguono la conservazione e i diritti descritti nell’informativa.</Text><Button label="Leggi l’informativa beta" onPress={()=>void Linking.openURL(analyticsNotice).catch(()=>setError('Informativa non raggiungibile.'))}/><Button label={enabled?'Disattiva raccolta beta':'Acconsento alla raccolta beta'} disabled={busy} onPress={()=>{setBusy(true);setError('');void analyticsPreferences.setConsent(!enabled).catch(()=>setError('Preferenza non salvata. Raccolta disattivata.')).finally(()=>setBusy(false));}}/>{error&&<Text accessibilityRole="alert" style={s.muted}>{error}</Text>}</>;
}
