import {visual as brand} from '@/config/visual';
import {Text} from '@/components/Typography';
import {Wordmark} from '@/components/brand/Wordmark';
import { Link } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Sparkles } from 'lucide-react-native';
import { AuthGate } from '@/components/AuthGate';
import { betaCategories } from '@/config/categories';

const examples = [
  'Voglio qualcosa di oscuro ma intelligente.',
  'Mi serve un film che tenga la tensione.',
  'Qualcosa di emotivo ma non deprimente.',
  'Una serie TV di mistero da iniziare.',
  'Un film di spazio e sopravvivenza.'
];

export default function Entry() { return <AuthGate mode="guest"><Splash /></AuthGate>; }

function Splash() {
  const [exampleIndex, setExampleIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(fade, { toValue: 0, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(fade, { toValue: 1, duration: 360, easing: Easing.out(Easing.quad), useNativeDriver: true })
      ]).start();
      setExampleIndex((value) => (value + 1) % examples.length);
    }, 2600);
    return () => clearInterval(interval);
  }, [fade]);

  return (
    <View style={styles.screen}>
      <LinearGradient colors={['rgba(214,255,63,0.10)', 'rgba(15,17,21,0)', 'rgba(15,17,21,0.88)']} style={styles.ambient} />
      <View style={styles.shell}>
        <View style={styles.top}>
          <View style={styles.mark}>
            <Sparkles color={brand.colors.accent} size={17} />
          </View>
          <View>
            <Wordmark width={48} ink={brand.colors.text} accent={brand.colors.accent}/>
            <Text style={styles.kicker}>Film, serie e indecisione</Text>
          </View>
        </View>

        <View style={styles.hero}>
          <Text style={styles.title}>Il film dura due ore.{'\n'}Sceglierlo anche no.</Text>
          <Text style={styles.copy}>
            Tu porta i gusti. Al prossimo Film o Serie TV pensiamo insieme.
          </Text>
          <Animated.View style={[styles.intentBubble, { opacity: fade }]}>
            <Text style={styles.intentLabel}>stasera potresti scrivere</Text>
            <Text style={styles.intentText}>{examples[exampleIndex]}</Text>
          </Animated.View>
        </View>

        <View style={styles.bottom}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {betaCategories.map(entry => <Text key={entry.key} accessibilityLabel={entry.enabled ? entry.label : `${entry.label}: In arrivo`} accessibilityState={{ disabled: !entry.enabled }} style={[styles.promise, !entry.enabled && { opacity: 0.5 }]}>{entry.label}{entry.enabled ? '' : ' · In arrivo'}</Text>)}
          </View>
          <View style={styles.promiseRow}>
            <Text style={styles.promise}>mood</Text>
            <Text style={styles.promiseDot}>/</Text>
            <Text style={styles.promise}>gusto</Text>
            <Text style={styles.promiseDot}>/</Text>
            <Text style={styles.promise}>Top 3</Text>
          </View>
          <Link href="/login?mode=register" asChild>
            <Pressable style={styles.cta}>
              <Text style={styles.ctaText}>Crea il tuo account</Text>
              <ArrowRight color={brand.colors.background} size={18} />
            </Pressable>
          </Link>
          <Link href="/login" asChild>
            <Pressable style={styles.secondary}>
              <Text style={styles.secondaryText}>Ho già un account</Text>
            </Pressable>
          </Link>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: brand.colors.background, overflow: 'hidden' },
  ambient: { position: 'absolute', top: -80, left: -80, right: -80, height: 380 },
  shell: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', justifyContent: 'space-between', padding: 24, paddingTop: 34, paddingBottom: 24 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mark: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(214,255,63,0.10)', borderWidth: 1, borderColor: 'rgba(214,255,63,0.22)' },
  logo: { color: brand.colors.text, fontSize: 16, fontWeight: '900', letterSpacing: 0 },
  kicker: { color: brand.colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  hero: { gap: 18 },
  title: { color: brand.colors.text, fontSize: 54, lineHeight: 58, fontWeight: '900', letterSpacing: 0 },
  copy: { color: brand.colors.muted, fontSize: 16, lineHeight: 24, maxWidth: 430, fontWeight: '700' },
  intentBubble: { gap: 8, padding: 16, borderRadius: 18, backgroundColor: brand.colors.surface, borderWidth: 1, borderColor: brand.colors.border },
  intentLabel: { color: brand.colors.muted, fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  intentText: { color: brand.colors.text, fontSize: 18, lineHeight: 24, fontWeight: '900' },
  bottom: { gap: 12 },
  promiseRow: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', paddingBottom: 3 },
  promise: { color: brand.colors.muted, fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  promiseDot: { color: brand.colors.accent, fontSize: 12, fontWeight: '900' },
  cta: { minHeight: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, backgroundColor: brand.colors.accent, paddingHorizontal: 18 },
  ctaText: { color: brand.colors.background, fontSize: 15, fontWeight: '900', textAlign: 'center' },
  secondary: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: brand.colors.raised, borderWidth: 1, borderColor: brand.colors.border },
  secondaryText: { color: brand.colors.text, fontWeight: '900' }
});
