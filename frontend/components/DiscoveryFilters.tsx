import {useEffect,useState,type ReactNode} from 'react';
import {ActivityIndicator,KeyboardAvoidingView,Platform,ScrollView,StyleSheet,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ArrowRight,CalendarRange,Check,Clapperboard,Film,MonitorPlay,SlidersHorizontal,Sparkles,Tv,X} from 'lucide-react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {filterDraft,platformFilter} from '@/services/tonight';
import {catalogFilterError,catalogFilterOverrides} from '@/services/catalog-filters';
import {genreOptions,genreSelected,toggleGenre,uniqueGenres,genresOverlap} from '@/services/genres';
import {genreLabel,visual as v} from '@/config/visual';
import {CatalogFilterControls} from './CatalogFilterControls';
import {Text,TextInput} from './Typography';
import {PlatformSelector} from './PlatformSelector';
import {MotionEntry,MotionPressable} from './Motion';
import type {DiscoveryConfig,DiscoveryIntent} from '@/services/discovery';

const moods=['leggero','teso','emotivo','riflessivo','energico'];
const modes={flatrate:'Abbonamento',free:'Gratis',ads:'Con pubblicit\u00e0',rent:'Noleggio',buy:'Acquisto'};
const categories=[{key:'movie',label:'Film',Icon:Film},{key:'tv',label:'Serie TV',Icon:Tv}] as const;
const blue='#8BCFFF',violet='#C4A5FC';
const toggle=(values:string[],key:string)=>values.includes(key)?values.filter(value=>value!==key):[...values,key];

export function intentSummary(intent:DiscoveryIntent,platforms:{id:string;name:string}[]=[])  {

  return [intent.category==='movie'?'Film':'Serie TV',...intent.moods,intent.min_public_rating!=null?`Voto pubblico ≥ ${intent.min_public_rating}/10`:'',intent.max_minutes?`max ${intent.max_minutes} min${intent.category==='tv'?' / episodio':''}`:'',intent.min_year||intent.max_year?`Anni ${intent.min_year??'qualsiasi'}–${intent.max_year??'oggi'}`:'',uniqueGenres(intent.genres).map(genreLabel).join(', '),intent.exclude_genres.length?'Escludi: '+uniqueGenres(intent.exclude_genres).map(genreLabel).join(', '):'',intent.platform_required?'Su '+(intent.platform_ids.map(id=>platforms.find(p=>p.id===id)?.name).filter(Boolean).join(', ')||'piattaforme selezionate'):'Qualsiasi piattaforma',intent.personalization==='explore'?'Fuori dai gusti abituali':'',intent.languages.map(code=>({ko:'Lingua coreana',ja:'Lingua giapponese',it:'Lingua italiana',en:'Lingua inglese'}[code]||'Lingua '+code)).join(', '),intent.popularity==='less_known'?'Meno conosciuti':''].filter(Boolean).join(' · ');

}

function FilterSection({icon,title,children}:{icon:ReactNode;title:string;children:ReactNode}){
 return <View style={s.section}>
  <View style={s.sectionHeading}><View style={s.sectionIcon}>{icon}</View><Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text></View>
  {children}
 </View>;
}

export function DiscoveryFilters({intent,config,busy,closeDisabled,notice,onClose,onApply,onReset,onHelp,onRecover}:{
 intent:DiscoveryIntent;config:DiscoveryConfig;busy:boolean;closeDisabled:boolean;notice?:string;
 onClose:()=>void;onApply:(value:DiscoveryIntent)=>Promise<boolean>;onReset?:()=>Promise<boolean>;
 onHelp?:()=>void;onRecover?:()=>void;
}){
 const {width,height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const [draft,setDraft]=useState(()=>filterDraft(intent)),[minutes,setMinutes]=useState(intent.max_minutes?.toString()||''),[error,setError]=useState('');

 useEffect(()=>{setDraft(filterDraft(intent));setMinutes(intent.max_minutes?.toString()||'');setError('');},[intent]);

 const patch=(values:Partial<DiscoveryIntent>)=>setDraft(current=>({...current,...values}));
 const wide=width>=700;
 const gap=wide?16:0;
 const sheetHeight=Math.min(800,height-Math.max(insets.top,12)-gap);

 function choices(options:{key:string;label:string;aliases?:string[]}[],selected:string[],change:(values:string[])=>void,exclude=false){
  return <View style={s.wrap}>{options.map(option=>{
   const active=option.aliases?genreSelected(selected,option.key):selected.includes(option.key);
   const accent=exclude?v.colors.discard:v.colors.accent;
   return <MotionPressable key={option.key} accessibilityRole="button" accessibilityState={{selected:active,disabled:busy}} disabled={busy}
     onPress={()=>change(option.aliases?toggleGenre(selected,option.key):toggle(selected,option.key))}
     style={[s.chip,active&&[s.chipSelected,exclude&&s.chipExcluded]]} contentStyle={s.chipContent}>
     {active&&<Check size={14} color={accent} aria-hidden/>}
     <Text style={[s.chipLabel,active&&{color:accent}]}>{option.label}</Text>
    </MotionPressable>;
  })}</View>;
 }

 async function apply(){
  const problem=catalogFilterError(draft);
  if(problem){setError(problem);return;}
  const value=minutes?Number(minutes):null;
  if(value!==null&&(!Number.isInteger(value)||value<5||value>360)){setError('La durata deve essere tra 5 e 360 minuti.');return;}
  if(genresOverlap(draft.genres,draft.exclude_genres)){setError('Un genere è incluso e anche escluso: rivedi le selezioni.');return;}
  if(draft.platform_ids.length&&!draft.availability_modes.length){setError('Scegli una modalità di disponibilità.');return;}
  setError('');
  await onApply({...draft,...platformFilter(draft.platform_ids,draft.availability_modes),max_minutes:value,
   catalog_filter_overrides:catalogFilterOverrides(draft.catalog_filter_overrides)});
 }

 const genres=genreOptions(config.vocabulary,[...draft.genres,...draft.exclude_genres],[draft.category]);
 return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={[s.backdrop,{paddingTop:Math.max(insets.top,12),paddingBottom:gap}]}>
  <MotionEntry kind="panel" duration={290} testID="discover-filter-sheet" accessibilityViewIsModal
    style={[s.sheet,{height:sheetHeight},wide&&s.desktop]}>
   <View style={s.header}>
    <LinearGradient pointerEvents="none" colors={['#263214','#131913',v.colors.surface]} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFillObject}/>
    <View style={s.headerIcon}><SlidersHorizontal size={22} strokeWidth={1.7} color={v.colors.accent}/></View>
    <Text accessibilityRole="header" style={s.title}>Filtri della ricerca</Text>
    <MotionPressable accessibilityRole="button" accessibilityLabel="Chiudi filtri" disabled={closeDisabled} onPress={onClose} style={s.close}>
     <X size={21} color={v.colors.text}/>
    </MotionPressable>
   </View>
   <ScrollView testID="discover-filter-scroll" style={s.scroll} contentContainerStyle={[s.body,wide&&s.bodyWide]}
     keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
    <View accessibilityLabel="Tipo di contenuto" style={[s.segment,fontScale>1.3&&s.largeSegment]}>
     {categories.map(({key,label,Icon})=>{
      const active=key===draft.category;
      return <MotionPressable key={key} accessibilityRole="button" accessibilityState={{selected:active,disabled:busy}} disabled={busy}
       onPress={()=>patch({category:key})} style={[s.segmentItem,active&&s.segmentSelected]} contentStyle={s.chipContent}>
       <Icon size={18} strokeWidth={1.7} color={active?v.colors.accent:v.colors.muted} aria-hidden/>
       <Text style={[s.chipLabel,active&&{color:v.colors.accent}]}>{label}</Text>
      </MotionPressable>;
     })}
    </View>
    <FilterSection title="Dove vuoi guardarlo?" icon={<MonitorPlay size={19} color={blue} strokeWidth={1.7}/>}>
     <Text style={s.caption}>{config.region==='IT'?'Offerte per l’Italia':'Territorio '+config.region}</Text>
     <PlatformSelector showEmptyHint={false} platforms={config.vocabulary.platforms} selected={draft.platform_ids} region={config.region} disabled={busy}
      onChange={ids=>setDraft(current=>({...current,...platformFilter(ids,current.availability_modes)}))}/>
     <Text style={s.caption}>{draft.platform_ids.length?'Solo titoli con un’offerta verificata su almeno una piattaforma selezionata.':'Qualsiasi piattaforma. Selezionane una per filtrare.'}</Text>
     {!!draft.platform_ids.length&&choices(Object.entries(modes).map(([key,label])=>({key,label})),draft.availability_modes,availability_modes=>patch({availability_modes}))}
    </FilterSection>
    <FilterSection title="Genere e atmosfera" icon={<Clapperboard size={19} color={violet} strokeWidth={1.7}/>}>
     <Text style={s.label}>Generi richiesti: almeno uno</Text>
     {choices(genres,draft.genres,genres=>patch({genres}))}
     <Text style={s.label}>Generi da escludere</Text>
     {choices(genres,draft.exclude_genres,exclude_genres=>patch({exclude_genres}),true)}
     <Text style={s.label}>Mood <Text style={s.caption}>· orienta le proposte</Text></Text>
     {choices(moods.map(key=>({key,label:key[0].toUpperCase()+key.slice(1)})),draft.moods,moods=>patch({moods}))}
    </FilterSection>
    <FilterSection title="Durata, anno e voto" icon={<CalendarRange size={19} color={v.colors.accent} strokeWidth={1.7}/>}>
     <Text style={s.label}>{draft.category==='tv'?'Durata massima per episodio':'Durata massima del Film'}</Text>
     <TextInput accessibilityLabel="Durata massima" keyboardType="number-pad" value={minutes} onChangeText={setMinutes}
      placeholder="Qualsiasi durata" placeholderTextColor={v.colors.muted} editable={!busy} style={s.input}/>
     <CatalogFilterControls value={draft} onChange={patch} disabled={busy}/>
    </FilterSection>
    <View style={s.secondaryActions}>
     {choices([{key:'less_known',label:'Meno conosciuti'}],draft.popularity==='less_known'?['less_known']:[],
      selected=>patch({popularity:selected.length?'less_known':'any'}))}
     {onReset&&<MotionPressable accessibilityRole="button" disabled={busy} onPress={()=>void onReset()} style={s.quiet}>
       <Sparkles size={16} color={v.colors.muted}/><Text style={s.quietText}>Nuova ricerca — conserva le preferenze</Text>
     </MotionPressable>}
     {onHelp&&<MotionPressable accessibilityRole="button" disabled={closeDisabled} onPress={onHelp} style={s.quiet}>
       <Text style={s.quietText}>Aiuto sulle azioni</Text>
     </MotionPressable>}
    </View>
   </ScrollView>
   <View testID="discover-filter-footer" style={[s.footer,{paddingBottom:Math.max(12,wide?12:insets.bottom)}]}>
    {(error||notice)&&<Text accessibilityRole="alert" style={s.error}>{error||notice}</Text>}
    {onRecover&&<MotionPressable accessibilityRole="button" disabled={closeDisabled} onPress={onRecover} style={s.quiet}>
      <Text style={s.quietText}>Rileggi lo stato</Text>
    </MotionPressable>}
    <MotionPressable accessibilityRole="button" accessibilityState={{disabled:busy,busy:closeDisabled}} disabled={busy}
      onPress={()=>void apply()} style={[s.apply,busy&&s.disabled]} contentStyle={s.applyContent}>
     <Text style={s.applyLabel}>{busy?'Attendi…':'Applica al Feed'}</Text>
     {closeDisabled?<ActivityIndicator color={v.colors.onAccent}/>:<ArrowRight size={19} color={v.colors.onAccent}/>}
    </MotionPressable>
   </View>
  </MotionEntry>
 </KeyboardAvoidingView>;
}

const s=StyleSheet.create({
 backdrop:{flex:1,backgroundColor:'rgba(0,0,0,.76)',justifyContent:'flex-end',alignItems:'center'},
 sheet:{width:'100%',maxWidth:620,maxHeight:'100%',minHeight:0,flexShrink:1,borderTopLeftRadius:24,borderTopRightRadius:24,borderWidth:1,
  borderColor:v.colors.subtleBorder,backgroundColor:v.colors.background,overflow:'hidden'},
 desktop:{borderRadius:24},
 header:{minHeight:66,paddingHorizontal:16,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:11,borderBottomWidth:1,borderBottomColor:'#39452B'},
 headerIcon:{width:38,height:38,borderRadius:14,backgroundColor:'#273317',borderWidth:1,borderColor:'#48542C',alignItems:'center',justifyContent:'center'},
 title:{flex:1,minWidth:0,color:v.colors.text,fontSize:21,lineHeight:28,fontWeight:'700'},
 close:{width:44,height:44,borderRadius:22,justifyContent:'center',backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder},
 scroll:{flex:1,minHeight:0},
 body:{padding:14,paddingBottom:16,gap:12},
 bodyWide:{paddingHorizontal:20},
 segment:{flexDirection:'row',gap:6,padding:4,backgroundColor:v.colors.surface,borderRadius:18,borderWidth:1,borderColor:v.colors.subtleBorder},
 largeSegment:{flexWrap:'wrap'},
 segmentItem:{flex:1,minWidth:104,minHeight:44,borderRadius:14,justifyContent:'center',borderWidth:1,borderColor:'transparent'},
 segmentSelected:{backgroundColor:'#202A18',borderColor:'#566838'},
 section:{padding:13,gap:10,backgroundColor:v.colors.surface,borderRadius:19,borderWidth:1,borderColor:'#252930'},
 sectionHeading:{flexDirection:'row',alignItems:'center',gap:9},
 sectionIcon:{width:32,height:32,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:v.colors.raised},
 sectionTitle:{color:v.colors.text,fontSize:17,lineHeight:23,fontWeight:'700',flex:1},
 wrap:{flexDirection:'row',flexWrap:'wrap',gap:6},
 chip:{minHeight:44,maxWidth:'100%',borderRadius:22,backgroundColor:v.colors.raised,borderWidth:1,borderColor:v.colors.subtleBorder,justifyContent:'center'},
 chipContent:{paddingHorizontal:10,paddingVertical:8,gap:5},
 chipSelected:{backgroundColor:'#202A18',borderColor:'#566838'},
 chipExcluded:{backgroundColor:'#302227',borderColor:'#885E69'},
 chipLabel:{color:v.colors.text,fontSize:13,lineHeight:18,fontWeight:'700',flexShrink:1},
 label:{color:v.colors.text,fontSize:14,lineHeight:20,fontWeight:'700'},
 caption:{color:v.colors.muted,fontSize:13,lineHeight:19,fontWeight:'400'},
 input:{color:v.colors.text,minHeight:44,paddingHorizontal:11,paddingVertical:8,backgroundColor:v.colors.raised,borderWidth:1,borderColor:v.colors.subtleBorder,borderRadius:12},
 secondaryActions:{gap:4,paddingHorizontal:4},
 quiet:{minHeight:44,alignSelf:'flex-start',justifyContent:'center'},
 quietText:{color:v.colors.muted,fontSize:13,flexShrink:1},
 footer:{paddingHorizontal:14,paddingTop:10,gap:8,borderTopWidth:1,borderTopColor:'#30372A',backgroundColor:v.colors.surface},
 error:{color:v.colors.discard,fontSize:14,lineHeight:20},
 apply:{minHeight:48,borderRadius:24,justifyContent:'center',backgroundColor:v.colors.accent},
 applyContent:{gap:12,paddingHorizontal:14,paddingVertical:8},
 applyLabel:{color:v.colors.onAccent,fontSize:15,lineHeight:21,fontWeight:'700',flexShrink:1},
 disabled:{opacity:.56},
});
