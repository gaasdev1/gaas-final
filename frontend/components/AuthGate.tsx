import { useSyncExternalStore, type ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { authSession } from '@/services/api';

export function useAuthState() {
  return useSyncExternalStore(authSession.subscribe, authSession.getState, authSession.getState);
}

export function AuthGate({ mode, children }: { mode: 'guest' | 'authenticated' | 'onboarding'; children: ReactNode }) {
  const state = useAuthState();
  if (state.status === 'loading' || state.status === 'error') return (
    <View style={styles.screen}>
      {state.status === 'loading' ? <><ActivityIndicator color="#D6FF3F" /><Text style={styles.title}>Recupero del tuo accesso…</Text></> : <>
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
  screen: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18, padding: 24, backgroundColor: '#0F1115' },
  title: { color: '#F5F5F5', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  text: { color: '#B8BCC6', textAlign: 'center', lineHeight: 22 },
  button: { backgroundColor: '#D6FF3F', padding: 16, borderRadius: 20 }
});
