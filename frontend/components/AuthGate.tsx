import {visual as brand} from '@/config/visual';
import {Text} from '@/components/Typography';
import { useSyncExternalStore, type ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { authSession } from '@/services/api';

export function useAuthState() {
  return useSyncExternalStore(authSession.subscribe, authSession.getState, authSession.getState);
}

export function AuthGate({ mode, children }: { mode: 'guest' | 'authenticated' | 'onboarding'; children: ReactNode }) {
  const state = useAuthState();
  if (state.status === 'loading' || state.status === 'error') return (
    <View style={styles.screen}>
      {state.status === 'loading' ? <><ActivityIndicator color={brand.colors.accent} /><Text style={styles.title}>Recupero del tuo accesso…</Text></> : <>
        <Text style={styles.title}>Non riesco a caricare il tuo profilo</Text>
        <Text style={styles.text}>{state.message}</Text>
        <Pressable accessibilityRole="button" style={styles.button} onPress={() => { void authSession.retry(); }}><Text>Riprova</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => { void authSession.logout(); }}><Text style={styles.text}>Esci da questa sessione</Text></Pressable>
      </>}
    </View>
  );
  if (state.status === 'signedOut') return mode === 'guest' ? <>{children}</> : <Redirect href="/login" />;
  if (!state.profile?.onboarding_completed) return mode === 'onboarding' ? <>{children}</> : <Redirect href="/onboarding" />;
  return mode === 'authenticated' ? <>{children}</> : <Redirect href="/tabs/feed" />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18, padding: 24, backgroundColor: brand.colors.background },
  title: { color: brand.colors.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  text: { color: brand.colors.muted, textAlign: 'center', lineHeight: 22 },
  button: { backgroundColor: brand.colors.accent, padding: 16, borderRadius: 20 }
});
