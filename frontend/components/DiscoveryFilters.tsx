import {CatalogFilterControls} from './CatalogFilterControls';
import {catalogFilterError,catalogFilterOverrides} from '@/services/catalog-filters';
import {Text,TextInput} from '@/components/Typography';
import {genreOptions,genreSelected,toggleGenre,uniqueGenres,genresOverlap} from '@/services/genres';
import {PlatformSelector} from './PlatformSelector';
import {genreLabel,visual as v} from '@/config/visual';
import {uiStyles} from '@/components/MobileUI';
import {theme as ui} from '@/config/theme';
import { useEffect,useState } from 'react';

import { Pressable,StyleSheet,View } from 'react-native';

import type { DiscoveryConfig,DiscoveryIntent } from '@/services/discovery';



const moods=['leggero','teso','emotivo','riflessivo','energico'];

const modes:Record<string,string>={flatrate:'Abbonamento',free:'Gratis',ads:'Con pubblicità',rent:'Noleggio',buy:'Acquisto'};

const toggle=(list:string[],value:string)=>list.includes(value)?list.filter(v=>v!==value):[...list,value];

export function intentSummary(intent:DiscoveryIntent,platforms:{id:string;name:string}[]=[])  {

  return [intent.category==='movie'?'Film':'Serie TV',...intent.moods,intent.min_public_rating!=null?`Voto pubblico ≥ ${intent.min_public_rating}/10`:'',intent.max_minutes?`max ${intent.max_minutes} min${intent.category==='tv'?' / episodio':''}`:'',intent.min_year||intent.max_year?`Anni ${intent.min_year??'qualsiasi'}–${intent.max_year??'oggi'}`:'',uniqueGenres(intent.genres).map(genreLabel).join(', '),intent.exclude_genres.length?'Escludi: '+uniqueGenres(intent.exclude_genres).map(genreLabel).join(', '):'',intent.platform_required?'Su '+(intent.platform_ids.map(id=>platforms.find(p=>p.id===id)?.name).filter(Boolean).join(', ')||'piattaforme selezionate'):'Qualsiasi piattaforma',intent.personalization==='explore'?'Fuori dai gusti abituali':'',intent.languages.map(code=>({ko:'Lingua coreana',ja:'Lingua giapponese',it:'Lingua italiana',en:'Lingua inglese'}[code]||'Lingua '+code)).join(', '),intent.popularity==='less_known'?'Meno conosciuti':''].filter(Boolean).join(' · ');

}

export function DiscoveryFilters({intent,config,busy,onApply,onReset}:{intent:DiscoveryIntent;config:DiscoveryConfig;busy:boolean;onApply:(value:DiscoveryIntent)=>Promise<boolean>;onReset:()=>Promise<boolean>}) {

  const [draft,setDraft]=useState(intent);const [minutes,setMinutes]=useState(intent.max_minutes?.toString()||'');const [error,setError]=useState('');

  useEffect(()=>{setDraft(intent);setMinutes(intent.max_minutes?.toString()||'');setError('');},[intent]);

  const patch=(values:Partial<DiscoveryIntent>)=>setDraft(current=>({...current,...values}));

  function choices(values:{key:string;label:string;aliases?:string[]}[],selected:string[],change:(values:string[])=>void) {return <View style={s.wrap}>{values.map(entry=><Pressable accessibilityRole="button" accessibilityState={{selected:(entry.aliases?genreSelected(selected,entry.key):selected.includes(entry.key)),disabled:busy}} key={entry.key} disabled={busy} onPress={()=>change(entry.aliases?toggleGenre(selected,entry.key):toggle(selected,entry.key))} style={[s.chip,(entry.aliases?genreSelected(selected,entry.key):selected.includes(entry.key))&&s.selected]}><Text style={s.text}>{entry.label}</Text></Pressable>)}</View>;}

  async function apply() {const problem=catalogFilterError(draft);if(problem){setError(problem);return;}const value=minutes?Number(minutes):null;if(value!==null&&(!Number.isInteger(value)||value<5||value>360)){setError('La durata deve essere tra 5 e 360 minuti.');return;}if(genresOverlap(draft.genres,draft.exclude_genres)){setError('Un genere è incluso e anche escluso: rivedi le selezioni.');return;}if(draft.platform_required&&!draft.platform_ids.length){setError('Scegli una piattaforma o rimuovi il vincolo obbligatorio.');return;}if(!draft.availability_modes.length){setError('Scegli una modalità di disponibilità.');return;}setError('');await onApply({...draft,max_minutes:value,catalog_filter_overrides:catalogFilterOverrides(draft.catalog_filter_overrides)});}

  return <View style={s.panel}>

    <Text style={s.title}>Filtri della ricerca</Text><Text style={s.muted}>{config.region==='IT'?'Offerte per l’Italia':'Territorio '+config.region}. Il mood orienta i generi: è una stima, non una classificazione emotiva certa.</Text>

    {choices([{key:'movie',label:'Film'},{key:'tv',label:'Serie TV'}],[draft.category],values=>patch({category:(values.find(v=>v!==draft.category)||draft.category) as 'movie'|'tv'}))}

    <Text style={s.text}>Mood, preferenza flessibile</Text>{choices(moods.map(key=>({key,label:key})),draft.moods,moods=>patch({moods}))}

    <Text style={s.text}>Generi richiesti: almeno uno</Text>{choices(genreOptions(config.vocabulary,[...draft.genres,...draft.exclude_genres],[draft.category]),draft.genres,genres=>patch({genres}))}

    <Text style={s.text}>Generi da escludere</Text>{choices(genreOptions(config.vocabulary,[...draft.genres,...draft.exclude_genres],[draft.category]),draft.exclude_genres,exclude_genres=>patch({exclude_genres}))}

    <Text style={s.text}>{draft.category==='tv'?'Durata massima per episodio':'Durata massima del Film'} — minuti, vuoto = qualsiasi</Text>

    <TextInput accessibilityLabel="Durata massima" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} editable={!busy} style={s.input}/>

    <CatalogFilterControls value={draft} onChange={patch} disabled={busy}/>
    <Text style={s.text}>Le tue piattaforme</Text><PlatformSelector platforms={config.vocabulary.platforms} selected={draft.platform_ids} region={config.region} disabled={busy} onChange={platform_ids=>patch({platform_ids,...(!platform_ids.length?{platform_required:false}:{})})}/>

    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>patch({platform_required:!draft.platform_required})} style={s.chip}><Text style={s.text}>{draft.platform_required?'✓ Solo piattaforme selezionate':'Piattaforme come preferenza flessibile'}</Text></Pressable>

    {choices(Object.entries(modes).map(([key,label])=>({key,label})),draft.availability_modes,availability_modes=>patch({availability_modes}))}

    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>patch({popularity:draft.popularity==='less_known'?'any':'less_known'})} style={s.chip}><Text style={s.text}>{draft.popularity==='less_known'?'✓ Meno conosciuti':'Esplora anche meno conosciuti'}</Text></Pressable>

    {error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}

    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{void apply();}} style={s.primary}><Text style={{fontSize:16,color:ui.colors.onAccent}}>{busy?'Attendi…':'Applica al Feed'}</Text></Pressable>

    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{void onReset();}}><Text style={s.text}>Nuova ricerca — conserva le preferenze</Text></Pressable>

  </View>;

}

const s=StyleSheet.create({panel:{gap:12,padding:16},wrap:uiStyles.wrap,chip:{minHeight:48,padding:12,borderRadius:12,backgroundColor:v.colors.raised,borderWidth:1,borderColor:v.colors.border},selected:{borderColor:v.colors.accent},text:uiStyles.body,muted:uiStyles.muted,title:uiStyles.heading,input:{fontFamily:v.font,color:v.colors.text,backgroundColor:v.colors.raised,padding:12,borderRadius:12,minHeight:48},primary:{backgroundColor:v.colors.accent,minHeight:48,padding:14,borderRadius:12,alignItems:'center'},error:{...uiStyles.body,color:v.colors.discard}});
