import {visual as brand} from '@/config/visual';
import {Text,TextInput} from '@/components/Typography';
import {Wordmark} from '@/components/brand/Wordmark';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Mail, Sparkles } from 'lucide-react-native';
import { authApi, authSession } from '@/services/api';
import { authMessage } from '@/services/session-manager';
import { AuthGate, useAuthState } from '@/components/AuthGate';

export default function Login() { return <AuthGate mode="guest"><LoginForm /></AuthGate>; }

function LoginForm() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'login' | 'register'>(params.mode === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recoveryNotice, setRecoveryNotice] = useState('');
  const busy = useRef(false);
  const mounted = useRef(true);
  const auth = useAuthState();
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function submit() {
    if (busy.current) return;
    setError(''); setNotice(''); setRecoveryNotice(''); authSession.clearMessage();
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) { setError('Inserisci un indirizzo email valido e la password.'); return; }
    if (mode === 'register' && (password.length < 8 || username.trim().length < 3)) { setError('Scegli un nome utente di almeno 3 caratteri e una password di almeno 8 caratteri.'); return; }
    busy.current = true; setLoading(true);
    const revision = authSession.revision;
    try {
      const { data } = await authApi.post(mode === 'login' ? '/auth/login' : '/auth/register', mode === 'login'
        ? { email: email.trim(), password } : { email: email.trim(), password, username: username.trim() });
      if (revision !== authSession.revision || !mounted.current) return;
      if (mode === 'register' && data.requires_email_confirmation) {
        setNotice('Controlla la tua email e conferma l’indirizzo. Poi torna qui e premi Accedi. Se l’account esiste già, puoi accedere senza registrarti di nuovo.');
        setPassword('');
      } else await authSession.accept(mode === 'register' ? data.session : data);
    } catch (failure) {
      if (mounted.current && revision === authSession.revision) setError(authMessage(failure));
    } finally {
      busy.current = false;
      if (mounted.current) setLoading(false);
    }
  }

  async function recoverPassword() {
    if (busy.current) return;
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Inserisci prima il tuo indirizzo email.'); return; }
    busy.current = true; setLoading(true); setError(''); authSession.clearMessage();
    try {
      const response = await authApi.post('/auth/recover', { email: email.trim() });
      if (response.data?.ok !== true) throw new Error('Recovery not confirmed');
      if (mounted.current) setRecoveryNotice('Se l’indirizzo è associato a un account, riceverai le istruzioni. Apri il link nella mail; non condividerlo.');
    } catch (failure) { if (mounted.current) setError(authMessage(failure)); }
    finally { busy.current = false; if (mounted.current) setLoading(false); }
  }

  function switchMode(next: 'login' | 'register') { if (!busy.current) { setMode(next); setError(''); setNotice(''); setRecoveryNotice(''); authSession.clearMessage(); } }
  return (
    <View style={styles.screen}>
      <View style={styles.glow} />
      <View style={styles.shell}>
        <View style={styles.top}><View style={styles.logoMark}><Sparkles color={brand.colors.accent} size={18} /></View><Wordmark width={48} ink={brand.colors.text} accent={brand.colors.accent}/></View>
        <View style={styles.hero}>
          <Text style={styles.title}>{notice ? 'Conferma la tua email.' : mode === 'login' ? 'Bentornato.' : 'Crea il tuo account.'}</Text>
          <Text style={styles.copy}>{mode === 'login' ? 'Il divano ti aspettava. Accedi con email e password.' : 'Nessun esame di cinema. Usa un’email che controlli: potrebbe servirne la conferma.'}</Text>
        </View>
        <View style={styles.panel}>
          <View style={styles.authButton}><Mail color={brand.colors.accent} size={17} /><Text style={styles.authText}>{mode === 'login' ? 'Accesso con email' : 'Registrazione con email'}</Text></View>
          {auth.message && mode === 'login' && !notice && !error ? <Text accessibilityRole="alert" style={styles.copy}>{auth.message}</Text> : null}
          {error ? <Text accessibilityRole="alert" style={{ color: '#FFB8B8', lineHeight: 22 }}>{error}</Text> : null}
          {notice ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{notice}</Text> : null}
          {recoveryNotice ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{recoveryNotice}</Text> : null}
          {!notice && mode === 'register' && <TextInput accessibilityLabel="Nome utente" style={styles.input} value={username} onChangeText={setUsername} autoCapitalize="none" placeholder="Nome utente" placeholderTextColor={brand.colors.muted} editable={!loading} maxLength={60} />}
          {!notice && <>
          <TextInput accessibilityLabel="Email" style={styles.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email" placeholderTextColor={brand.colors.muted} editable={!loading} autoComplete="email" />
          <TextInput accessibilityLabel="Password" style={styles.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="Password" placeholderTextColor={brand.colors.muted} editable={!loading} onSubmitEditing={() => { void submit(); }} />
          <Pressable accessibilityRole="button" accessibilityLabel={mode === 'login' ? 'Accedi' : 'Crea account'} style={styles.primary} onPress={() => { void submit(); }} disabled={loading}>
            {loading ? <><ActivityIndicator color={brand.colors.background} /><Text>Attendi…</Text></> : <Text style={styles.primaryText}>{mode === 'login' ? 'Accedi' : 'Crea account'}</Text>}
          </Pressable>
          </>}
          {mode === 'login' && <Pressable accessibilityRole="button" disabled={loading} onPress={() => { void recoverPassword(); }}><Text style={styles.secondaryText}>Password dimenticata?</Text></Pressable>}
          <Pressable accessibilityRole="button" style={styles.secondary} onPress={() => switchMode(mode === 'login' ? 'register' : 'login')} disabled={loading}>
            <Text style={styles.secondaryText}>{notice ? 'Ho confermato l’email: accedi' : mode === 'login' ? 'Non hai un account? Registrati' : 'Hai già un account? Accedi'}</Text>
          </Pressable>
        </View>
        <Text style={styles.footer}>Le credenziali vengono verificate tramite Supabase Auth.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.colors.background, padding: 22, justifyContent: 'center', overflow: 'hidden' },
  glow: { position: 'absolute', top: -120, right: -120, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(214,255,63,0.08)' },
  shell: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 22 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoMark: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(214,255,63,0.10)', borderWidth: 1, borderColor: 'rgba(214,255,63,0.22)' },
  logo: { color: brand.colors.text, fontSize: 16, fontWeight: '900' },
  hero: { gap: 10 },
  title: { color: brand.colors.text, fontSize: 40, lineHeight: 44, fontWeight: '900', letterSpacing: 0 },
  copy: { color: brand.colors.muted, fontSize: 15, lineHeight: 22, fontWeight: '700' },
  panel: { gap: 10, padding: 12, borderRadius: 22, backgroundColor: 'rgba(24,28,36,0.76)', borderWidth: 1, borderColor: brand.colors.border },
  authButton: { minHeight: 54, borderRadius: 27, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(29,34,43,0.72)', borderWidth: 1, borderColor: brand.colors.border },
  authButtonActive: { borderColor: 'rgba(214,255,63,0.24)' },
  authIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,17,21,0.66)' },
  googleText: { color: brand.colors.text, fontSize: 16, fontWeight: '900' },
  authText: { color: brand.colors.text, fontSize: 14, fontWeight: '900' },
  emailBox: { gap: 9, paddingTop: 4 },
  input: { color: brand.colors.text, height: 52, borderRadius: 16, paddingHorizontal: 15, backgroundColor: brand.colors.raised, borderWidth: 1, borderColor: brand.colors.border, fontWeight: '800' },
  primary: { height: 54, borderRadius: 27, backgroundColor: brand.colors.accent, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: brand.colors.background, fontWeight: '900', fontSize: 15 },
  secondary: { height: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: brand.colors.text, fontWeight: '900' },
  footer: { color: brand.colors.muted, fontSize: 12, lineHeight: 17, textAlign: 'center', fontWeight: '700' }
});
