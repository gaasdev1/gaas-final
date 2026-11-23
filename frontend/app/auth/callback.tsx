import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { authApi, authSession } from '@/services/api';
import { authMessage, type AuthSession } from '@/services/session-manager';
import { errorStatus } from '@/services/session-manager';
import { InvalidAuthLink, validateAuthCallback } from '@/services/auth-callback';

export default function AuthCallback() {
  const recoverySession = useRef<AuthSession>();
  const [phase, setPhase] = useState<'loading' | 'recovery' | 'message'>('loading');
  const [message, setMessage] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    let active = true;
    void (async () => {
      try {
        let url: string | null;
        if (Platform.OS === 'web') {
          url = window.location.href;
          window.history.replaceState(null, '', '/auth/callback');
        } else url = await Linking.getInitialURL();
        if (!url) throw new InvalidAuthLink();
        const { kind, session } = await validateAuthCallback(url, authApi);
        if (!active) return;
        if (kind === 'recovery') {
          if (active) { recoverySession.current = session; setPhase('recovery'); }
        }
        else {
          await authSession.accept(session);
          if (active) router.replace(authSession.getState().profile?.onboarding_completed ? '/tabs/feed' : '/onboarding');
        }
      } catch (error) { if (active) {
        const invalid = error instanceof InvalidAuthLink || [400, 401, 403].includes(errorStatus(error) || 0);
        setMessage(invalid ? 'Il link non è valido, è scaduto oppure è già stato utilizzato. Richiedi un nuovo link da Accedi.' : 'Non riesco a verificare il link. Controlla la connessione; il cambio password non è stato avviato. Torna ad Accedi per richiedere un nuovo link.');
        setPhase('message');
      } }
    })();
    return () => { active = false; mounted.current = false; recoverySession.current = undefined; };
  }, []);

  async function savePassword() {
    if (busy.current || !recoverySession.current) return;
    if (password.length < 8 || password !== confirmation) { setMessage('Le password devono coincidere e avere almeno 8 caratteri.'); return; }
    busy.current = true; setSaving(true); setMessage('');
    const revision = authSession.revision;
    try {
      const result = await authApi.post('/auth/password', { password }, { headers: { Authorization: `Bearer ${recoverySession.current.access_token}` } });
      if (result.data?.ok !== true) throw new Error('Password update not confirmed');
      if (!mounted.current || revision !== authSession.revision) return;
      recoverySession.current = undefined; setPassword(''); setConfirmation('');
      await authSession.expire('Password aggiornata. Accedi con la nuova password.');
      router.replace('/login');
    } catch (error) { if (mounted.current && revision === authSession.revision) setMessage(authMessage(error)); }
    finally { busy.current = false; if (mounted.current) setSaving(false); }
  }

  return <View style={styles.screen}>
    <Text style={styles.title}>{phase === 'recovery' ? 'Scegli una nuova password' : 'Ritorno a GAAS'}</Text>
    {phase === 'loading' && <ActivityIndicator color="#D6FF3F" />}
    {message ? <Text accessibilityRole="alert" style={styles.text}>{message}</Text> : null}
    {phase === 'recovery' && <>
      <TextInput accessibilityLabel="Nuova password" placeholder="Nuova password" placeholderTextColor="#9AA0AC" secureTextEntry value={password} onChangeText={setPassword} editable={!saving} style={styles.input} />
      <TextInput accessibilityLabel="Conferma password" placeholder="Conferma password" placeholderTextColor="#9AA0AC" secureTextEntry value={confirmation} onChangeText={setConfirmation} editable={!saving} style={styles.input} />
      <Pressable accessibilityRole="button" disabled={saving} style={styles.button} onPress={() => { void savePassword(); }}><Text>{saving ? 'Attendi…' : 'Salva nuova password'}</Text></Pressable>
    </>}
    <Pressable accessibilityRole="button" onPress={() => router.replace('/login')}><Text style={styles.text}>Torna ad Accedi</Text></Pressable>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F1115', justifyContent: 'center', padding: 24, gap: 18 },
  title: { color: '#F5F5F5', fontSize: 28, fontWeight: '800' }, text: { color: '#B8BCC6', lineHeight: 23 },
  input: { color: '#F5F5F5', backgroundColor: '#1D222B', padding: 16, borderRadius: 16 },
  button: { backgroundColor: '#D6FF3F', padding: 16, borderRadius: 20, alignItems: 'center' }
});
