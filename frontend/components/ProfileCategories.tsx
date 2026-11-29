import {AnimatedText} from '@/components/AnimatedTypography';
import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import {Pressable,View} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,interpolateColor,cancelAnimation} from 'react-native-reanimated';
import {Film,Tv,Sparkles,BookOpen,LibraryBig,Gamepad2,Check} from 'lucide-react-native';
import {betaCategories} from '@/config/categories';
import {api} from '@/services/api';
import {discoveryError,type Preferences} from '@/services/discovery';
import type {ProfileSummary} from '@/services/profile-data';
import {categoryPreferences,sameCategories,saveProfileCategories} from '@/services/profile-categories';
import {visual as v} from '@/config/visual';
import {useReducedMotion} from './Motion';
import {Section,Button,QuietAction,uiStyles as s} from './MobileUI';

const icons={movie:Film,tv:Tv,anime:Sparkles,manga:LibraryBig,book:BookOpen,game:Gamepad2};
// Presentation of coming categories only. Activation still comes from the beta contract.
export const profileCategories=[['movie','Film'],['tv','Serie TV'],['anime','Anime'],['manga','Manga'],['book','Libri'],['game','Videogiochi']].map(([key,label])=>({key,label:betaCategories.find(c=>c.key===key)?.label??label,enabled:betaCategories.some(c=>c.key===key&&c.enabled)}));
export function CategoryPill({category,selected,disabled=false,onPress}:{category:typeof profileCategories[number];selected:boolean;disabled?:boolean;onPress:()=>void}){
 const reduced=useReducedMotion(),progress=useSharedValue(selected?1:0),scale=useSharedValue(1);
 useEffect(()=>{progress.value=reduced?(selected?1:0):withTiming(selected?1:0,{duration:210});return()=>cancelAnimation(progress);},[selected,reduced]);
 useEffect(()=>{if(reduced){cancelAnimation(scale);scale.value=1;}return()=>cancelAnimation(scale);},[reduced]);
 const accent=category.key==='tv'?'#BED8F2':v.colors.accent;
 const style=useAnimatedStyle(()=>({backgroundColor:interpolateColor(progress.value,[0,1],[v.colors.surface,category.key==='tv'?'#253447':'#2E391D']),borderColor:interpolateColor(progress.value,[0,1],[v.colors.border,accent]),transform:[{scale:scale.value}]}));
 const label=useAnimatedStyle(()=>({color:interpolateColor(progress.value,[0,1],[v.colors.muted,accent])}));
 const tick=useAnimatedStyle(()=>({width:20*progress.value,opacity:progress.value,transform:[{scale:.5+.5*progress.value}]}));
 const Icon=icons[category.key as keyof typeof icons];
 return <Animated.View style={[{borderRadius:28,borderWidth:1,opacity:category.enabled?1:.5,maxWidth:'100%'},style]}>
  <Pressable accessibilityRole="button" accessibilityLabel={category.label+(category.enabled?'':', In arrivo')} accessibilityState={{selected,disabled:disabled||!category.enabled}} aria-pressed={selected} disabled={disabled||!category.enabled} onPress={onPress} onPressIn={()=>{scale.value=reduced?1:withTiming(.95,{duration:80});}} onPressOut={()=>{scale.value=reduced?1:withSpring(1,{damping:18,stiffness:220});}} style={{minHeight:48,paddingHorizontal:14,paddingVertical:10,flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
   <Icon size={19} strokeWidth={1.8} color={category.enabled&&selected?accent:v.colors.muted}/>
   <AnimatedText style={[s.label,{flexShrink:1},label]}>{category.label}</AnimatedText>
   {category.enabled?<Animated.View style={[{overflow:'hidden'},tick]}><Check size={17} color={accent}/></Animated.View>:<Text style={[s.muted,{fontSize:11}]}>In arrivo</Text>}
  </Pressable>
 </Animated.View>;
}
export function ProfileCategories({data,owner,onRefresh}:{data:ProfileSummary;owner?:string;onRefresh:()=>Promise<unknown>}){
 const [draft,setDraft]=useState<Preferences['categories']>(data.declared_preferences.categories),[busy,setBusy]=useState(false),[error,setError]=useState(''),[stale,setStale]=useState(false);
 const dirty=useRef(false),lock=useRef(false),snapshot=useRef(data.declared_preferences),revision=useRef(data.preferences_revision),actor=useRef(owner),alive=useRef(true);actor.current=owner;
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{if(!dirty.current){snapshot.current=data.declared_preferences;revision.current=data.preferences_revision;setDraft(data.declared_preferences.categories);}else if(data.preferences_revision!==revision.current)setStale(true);},[data.preferences_revision,owner]);
 const changed=!sameCategories(draft,snapshot.current.categories);
 function reset(){dirty.current=false;snapshot.current=data.declared_preferences;revision.current=data.preferences_revision;setDraft(data.declared_preferences.categories);setError('');setStale(false);}
 async function save(){
  if(lock.current||stale)return;let payload:Preferences;
  try{payload=categoryPreferences(snapshot.current,draft);}catch{setError('Scegli almeno Film o Serie TV.');return;}
  lock.current=true;setBusy(true);setError('');
  try{const saved=await saveProfileCategories(api,payload,draft,revision.current);
   if(!alive.current||actor.current!==owner)return;
   dirty.current=false;snapshot.current=saved;setDraft(saved.categories);await onRefresh();
  }catch(failure:any){if(alive.current&&actor.current===owner){if(failure?.response?.data?.detail?.code==='stale_preferences')setStale(true);setError(discoveryError(failure));}}
  finally{lock.current=false;if(alive.current&&actor.current===owner)setBusy(false);}
 }
 return <Section title="Cosa ti piace esplorare"><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{profileCategories.map(category=><CategoryPill key={category.key} category={category} selected={draft.includes(category.key as 'movie'|'tv')} disabled={busy||stale} onPress={()=>{dirty.current=true;setError('');setDraft(values=>values.includes(category.key as 'movie'|'tv')?values.filter(x=>x!==category.key):[...values,category.key as 'movie'|'tv']);}}/>)}</View>
  {changed&&<View style={{flexDirection:'row',gap:10,alignItems:'center',flexWrap:'wrap'}}><Button primary label={busy?'Salvo…':'Salva preferenze'} disabled={busy||stale} onPress={()=>void save()}/><QuietAction label="Annulla" disabled={busy} onPress={reset}/></View>}
  {error&&<Text accessibilityRole="alert" style={s.body}>{error}</Text>}
  {stale&&<QuietAction label="Rileggi preferenze salvate" disabled={busy} onPress={reset}/>}
 </Section>;
}
