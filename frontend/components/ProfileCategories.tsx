import {AnimatedText} from '@/components/AnimatedTypography';
import {Text} from '@/components/Typography';
import {useEffect,useRef,useState} from 'react';
import {Pressable,View,useWindowDimensions} from 'react-native';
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
import {ProfileEdge} from './ProfileEdge';

const icons={movie:Film,tv:Tv,anime:Sparkles,manga:LibraryBig,book:BookOpen,game:Gamepad2};
// Presentation of coming categories only. Activation still comes from the beta contract.
export const profileCategories=[['movie','Film'],['tv','Serie TV'],['anime','Anime'],['manga','Manga'],['book','Libri'],['game','Videogiochi']].map(([key,label])=>({key,label:betaCategories.find(c=>c.key===key)?.label??label,enabled:betaCategories.some(c=>c.key===key&&c.enabled)}));
export function CategoryPill({category,selected,disabled=false,onPress,profile=false}:{category:typeof profileCategories[number];selected:boolean;disabled?:boolean;onPress:()=>void;profile?:boolean}){
 const reduced=useReducedMotion(),progress=useSharedValue(selected?1:0),scale=useSharedValue(1);
 const [pressed,setPressed]=useState(false);
 useEffect(()=>{progress.value=reduced?(selected?1:0):withTiming(selected?1:0,{duration:240});return()=>cancelAnimation(progress);},[selected,reduced]);
 useEffect(()=>{if(reduced){cancelAnimation(scale);scale.value=1;}return()=>cancelAnimation(scale);},[reduced]);
 const accent=category.key==='tv'?'#8CD4FF':v.colors.accent;
 const style=useAnimatedStyle(()=>({backgroundColor:interpolateColor(progress.value,[0,1],[v.colors.surface,category.key==='tv'?'#152D42':'#232F17']),borderColor:interpolateColor(progress.value,[0,1],[v.colors.border,accent]),transform:[{scale:scale.value}]}));
 const label=useAnimatedStyle(()=>({color:interpolateColor(progress.value,[0,1],[v.colors.muted,accent])}));
 const tick=useAnimatedStyle(()=>({width:(profile?15:20)*progress.value,opacity:progress.value,transform:[{scale:.5+.5*progress.value}]}));
 const Icon=icons[category.key as keyof typeof icons];
 return <Animated.View style={[{borderRadius:25,borderWidth:1,opacity:category.enabled?1:.74,maxWidth:'100%'},style]}>
  {profile&&category.enabled&&selected&&<ProfileEdge accent={accent} radius={24} pressed={pressed}/>}
  <Pressable accessibilityRole="button" accessibilityLabel={category.label+(category.enabled?'':', In arrivo')} accessibilityState={{selected,disabled:disabled||!category.enabled}} aria-pressed={selected} disabled={disabled||!category.enabled} onPress={onPress}
   onPressIn={()=>{if(profile)setPressed(true);scale.value=reduced?1:withTiming(.95,{duration:76});}}
   onPressOut={()=>{if(profile)setPressed(false);scale.value=reduced?1:withSpring(1,{damping:20,stiffness:220,mass:1});}}
   style={{minHeight:46,paddingHorizontal:profile?8:14,paddingVertical:7,flexDirection:'row',alignItems:'center',gap:profile?5:8,flexWrap:profile?'nowrap':'wrap'}}>
   <Icon size={17} strokeWidth={1.8} color={category.enabled&&selected?accent:v.colors.muted}/>
   <View style={profile?{flex:1,minWidth:0,gap:1}:{flexShrink:1}}>
    <AnimatedText style={[s.label,profile&&{fontSize:13,lineHeight:17},label]}>{category.label}</AnimatedText>
    {!category.enabled&&<Text style={[s.muted,{fontSize:profile?10:11,lineHeight:14}]}>In arrivo</Text>}
   </View>
   {category.enabled&&<Animated.View style={[{overflow:'hidden'},tick]}><Check size={profile?15:17} color={accent}/></Animated.View>}
  </Pressable>
 </Animated.View>;
}
export function ProfileCategories({data,owner,onRefresh}:{data:ProfileSummary;owner?:string;onRefresh:()=>Promise<unknown>}){
 const {fontScale}=useWindowDimensions();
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
 return <Section title="Cosa ti piace esplorare"><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{profileCategories.map(category=><View key={category.key} style={{flexBasis:fontScale>1.3?'100%':'29%',minWidth:fontScale>1.3?undefined:102,flexGrow:1}}><CategoryPill profile category={category} selected={draft.includes(category.key as 'movie'|'tv')} disabled={busy||stale} onPress={()=>{dirty.current=true;setError('');setDraft(values=>values.includes(category.key as 'movie'|'tv')?values.filter(x=>x!==category.key):[...values,category.key as 'movie'|'tv']);}}/></View>)}</View>
  {changed&&<View style={{flexDirection:'row',gap:10,alignItems:'center',flexWrap:'wrap'}}><Button primary label={busy?'Salvo…':'Salva preferenze'} disabled={busy||stale} onPress={()=>void save()}/><QuietAction label="Annulla" disabled={busy} onPress={reset}/></View>}
  {error&&<Text accessibilityRole="alert" style={s.body}>{error}</Text>}
  {stale&&<QuietAction label="Rileggi preferenze salvate" disabled={busy} onPress={reset}/>}
 </Section>;
}
