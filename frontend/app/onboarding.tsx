import {genreOptions,genreSelected,toggleGenre,type GenreOption} from '@/services/genres';
import {PlatformSelector} from '@/components/PlatformSelector';
import type {PlatformChoice} from '@/config/platforms';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, Bot, Sparkles } from 'lucide-react-native';
import { api, authSession } from '@/services/api';
import { authMessage } from '@/services/session-manager';
import { AuthGate } from '@/components/AuthGate';
import { activeCategories, betaCategories, onboardingWeights } from '@/config/categories';

export default function Onboarding() { return <AuthGate mode="onboarding"><OnboardingForm /></AuthGate>; }

function OnboardingForm() {
  const [selectedCategories,setSelectedCategories]=useState<string[]>(activeCategories.map(entry=>entry.key));
  const [genres,setGenres]=useState<GenreOption[]>([]);const [favoriteGenres,setFavoriteGenres]=useState<string[]>([]);
  const [platforms,setPlatforms]=useState<PlatformChoice[]>([]),[selectedPlatforms,setSelectedPlatforms]=useState<string[]>([]);
  const [saving,setSaving]=useState(false);const [error,setError]=useState('');const busy=useRef(false);
  useEffect(()=>{let active=true;void api.get('/discovery/config').then(response=>{if(active){setGenres(genreOptions(response.data.vocabulary??{genres:[]}));setPlatforms(response.data.vocabulary?.platforms??[]);}}).catch(()=>{});return()=>{active=false;};},[]);
  const toggle=(value:string,list:string[],setter:(items:string[])=>void)=>setter(list.includes(value)?list.filter(item=>item!==value):[...list,value]);
  async function finish(){
    if(busy.current)return;if(!selectedCategories.length){setError('Scegli almeno Film o Serie TV.');return;}
    busy.current=true;setSaving(true);setError('');const revision=authSession.revision;
    try{
      const response=await api.post('/onboarding',{platform_ids:selectedPlatforms,favorite_genres:favoriteGenres,disliked_genres:[],favorite_titles:[],preferred_moods:[],category_weights:onboardingWeights(selectedCategories)});
      if(response.data?.ok!==true)throw new Error('Missing onboarding confirmation');
      const profile=await authSession.reloadProfile();
      if(revision===authSession.revision&&!profile?.onboarding_completed)throw new Error('Onboarding not confirmed');
    }catch(failure){if(revision===authSession.revision)setError(authMessage(failure));}
    finally{busy.current=false;if(revision===authSession.revision)setSaving(false);}
  }
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content}><View style={styles.shell}>
    <Pressable accessibilityRole="button" disabled={saving} onPress={()=>{void authSession.logout();}}><Text style={styles.copy}>Esci</Text></Pressable>
    <View style={styles.hero}><Text style={styles.kicker}>Le tue preferenze, senza interrogatorio</Text><Text style={styles.title}>Da cosa vuoi iniziare?</Text><Text style={styles.copy}>Film e Serie TV sono disponibili. I generi sono facoltativi: potrai modificarli nel Profilo. Il mood di stasera si sceglie dopo, nella ricerca.</Text></View>
    {error?<Text accessibilityRole="alert" style={{color:'#FFB8B8'}}>{error}</Text>:null}
    <View style={styles.questionBlock}><Text style={styles.question}>Categorie</Text><View style={styles.wrap}>
      {betaCategories.map(entry=><Pressable key={entry.key} accessibilityRole="button" accessibilityLabel={entry.enabled?entry.label:`${entry.label}: In arrivo`} accessibilityState={{disabled:!entry.enabled,selected:selectedCategories.includes(entry.key)}} disabled={!entry.enabled||saving} onPress={()=>toggle(entry.key,selectedCategories,setSelectedCategories)} style={[styles.chip,selectedCategories.includes(entry.key)&&styles.chipActive,!entry.enabled&&{opacity:0.5}]}><Text style={[styles.chipText,selectedCategories.includes(entry.key)&&styles.chipTextActive]}>{entry.label}{entry.enabled?'':' · In arrivo'}</Text></Pressable>)}
    </View></View>
    <View style={styles.questionBlock}><Text style={styles.question}>Generi che ti piacciono — facoltativi</Text><View style={styles.wrap}>{genres.filter(genre=>!genre.categories?.length||genre.categories.some(category=>selectedCategories.includes(category))||genreSelected(favoriteGenres,genre.key)).map(genre=><Pressable key={genre.key} accessibilityRole="button" accessibilityState={{selected:genreSelected(favoriteGenres,genre.key)}} disabled={saving} onPress={()=>setFavoriteGenres(toggleGenre(favoriteGenres,genre.key))} style={[styles.chip,genreSelected(favoriteGenres,genre.key)&&styles.chipActive]}><Text style={[styles.chipText,genreSelected(favoriteGenres,genre.key)&&styles.chipTextActive]}>{genre.label}</Text></Pressable>)}</View></View>
    <View style={styles.questionBlock}><Text style={styles.question}>Le tue piattaforme — facoltative</Text><PlatformSelector platforms={platforms} selected={selectedPlatforms} onChange={setSelectedPlatforms} disabled={saving}/></View>
    <Pressable accessibilityRole="button" disabled={saving} style={styles.primary} onPress={()=>{void finish();}}>{saving?<ActivityIndicator color="#0F1115"/>:<Text style={styles.primaryText}>Inizia a esplorare</Text>}</Pressable>
  </View></ScrollView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0F1115' },
  ambient: { position: 'absolute', top: -80, left: 0, right: 0, height: 260 },
  content: { padding: 18, paddingTop: 34, paddingBottom: 44 },
  shell: { width: '100%', maxWidth: 500, alignSelf: 'center', gap: 16 },
  hero: { gap: 10, paddingBottom: 4 },
  kicker: { color: '#7D8491', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  title: { color: '#F5F5F5', fontSize: 42, lineHeight: 46, fontWeight: '900', letterSpacing: 0 },
  copy: { color: '#B8BCC6', fontSize: 15, lineHeight: 22, fontWeight: '700' },
  chat: { gap: 10, padding: 12, borderRadius: 22, backgroundColor: 'rgba(24,28,36,0.72)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  aiBubble: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '92%', padding: 12, borderRadius: 18, backgroundColor: 'rgba(29,34,43,0.86)' },
  botMark: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(214,255,63,0.10)' },
  aiText: { color: '#F5F5F5', fontSize: 14, lineHeight: 20, fontWeight: '900' },
  intentInput: { minHeight: 86, color: '#F5F5F5', fontSize: 16, lineHeight: 22, fontWeight: '800', borderRadius: 18, padding: 14, backgroundColor: '#141820', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  intentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  intentChip: { borderRadius: 999, paddingHorizontal: 11, paddingVertical: 8, backgroundColor: 'rgba(232,230,223,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  intentChipText: { color: '#B8BCC6', fontSize: 12, fontWeight: '900' },
  questionBlock: { gap: 9 },
  question: { color: '#F5F5F5', fontSize: 15, fontWeight: '900' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 10, paddingHorizontal: 13, borderRadius: 999, backgroundColor: '#181C24', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  chipActive: { backgroundColor: '#D6FF3F', borderColor: '#D6FF3F' },
  chipText: { color: '#B8BCC6', fontWeight: '900', fontSize: 12 },
  chipTextActive: { color: '#0F1115' },
  summaryBox: { gap: 6, padding: 14, borderRadius: 18, backgroundColor: 'rgba(29,34,43,0.62)', borderWidth: 1, borderColor: 'rgba(214,255,63,0.14)' },
  summaryKicker: { color: '#7D8491', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  summaryText: { color: '#F5F5F5', fontSize: 16, lineHeight: 22, fontWeight: '900' },
  summaryMeta: { color: '#D6FF3F', fontSize: 12, lineHeight: 18, fontWeight: '900' },
  primary: { minHeight: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9, backgroundColor: '#D6FF3F', marginTop: 4 },
  primaryText: { color: '#0F1115', fontWeight: '900', fontSize: 15 },
  buildScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: '#0F1115' },
  buildGlow: { position: 'absolute', width: 360, height: 360, borderRadius: 180, backgroundColor: 'rgba(214,255,63,0.10)' },
  buildPanel: { width: '100%', maxWidth: 400, alignItems: 'center', gap: 12, padding: 24, borderRadius: 24, backgroundColor: 'rgba(24,28,36,0.82)', borderWidth: 1, borderColor: 'rgba(214,255,63,0.18)' },
  buildTitle: { color: '#F5F5F5', fontSize: 34, lineHeight: 38, fontWeight: '900', textAlign: 'center' },
  buildCopy: { color: '#B8BCC6', fontSize: 15, lineHeight: 21, fontWeight: '800', textAlign: 'center' }
});
