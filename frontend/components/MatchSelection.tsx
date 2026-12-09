import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {matchCaption} from '@/services/match-explanation';
import {LinearGradient} from 'expo-linear-gradient';
import {CompatibilityBadge} from './CompatibilityBadge';
import {matchTiming} from '@/services/diagnostics';
import {Text} from '@/components/Typography';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PresentationPop} from './PresentationPop';
import {View} from 'react-native';
import {CheckCircle2,ArrowUpRight} from 'lucide-react-native';
import {Button,QuietAction,uiStyles as s} from './MobileUI';
import {MotionPressable} from './Motion';
import {CinematicPoster,CinemaGroup,SkipMatchReveal,useMatchCinema,MatchDeparture} from './MatchCinema';
import type {MotionRect} from '@/services/cinematic-motion';
import {uniqueGenres,genreLabel} from '@/services/genres';
import {summarizeOffers} from '@/config/platforms';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import {PremiumMatchReveal} from './PremiumMatchReveal';
import {useMatchArtworks} from './useMatchPoster';
import {MatchAlternative} from './MatchAlternative';
export function MatchSelection({vaultFeedback,traceKey,items,departure,chosenId,busy,canChoose,onChoose,onOpen,onSave,onReason,onRevealComplete,reveal:animateReveal=true}:{vaultFeedback?:{id:string;state:VaultVisualState};traceKey?:string;departure?:{item:Content;from:MotionRect};reveal?:boolean;onRevealComplete?:()=>void;items:{item:Content;reason:string}[];chosenId?:string|null;busy:boolean;canChoose:boolean;onChoose:(item:Content)=>void;onOpen:(item:Content)=>void;onSave:(item:Content)=>void;onReason:(item:Content)=>void}){
 const first=items.find(x=>x.item.id===chosenId)??items[0],chosen=items.find(x=>x.item.id===chosenId);
 const revealEnabled=animateReveal&&!chosenId&&!!first,posterState=useMatchArtworks(first?[first.item,...items.filter(x=>x.item.id!==first.item.id).map(x=>x.item)]:[],revealEnabled);
 const cinema=useMatchCinema(revealEnabled,posterState.prepared);
 useEffect(()=>{if(traceKey&&(cinema.playing||cinema.completed))matchTiming.scene(traceKey);},[traceKey,cinema.playing,cinema.completed]);
 useEffect(()=>{if(traceKey&&cinema.completed)matchTiming.completed(traceKey,cinema.reduced?'reduced':cinema.skipped?'skipped':'full');},[traceKey,cinema.completed,cinema.reduced,cinema.skipped]);
 useEffect(()=>{if(traceKey&&cinema.stage>=4&&!busy&&canChoose)matchTiming.actions(traceKey);},[traceKey,cinema.stage,busy,canChoose]);
 const [posterTarget,setPosterTarget]=useState<MotionRect>();
 const measurePoster=useCallback((rect:MotionRect)=>setPosterTarget(old=>old&&Object.keys(rect).every(key=>old[key as keyof MotionRect]===rect[key as keyof MotionRect])?old:rect),[]);
 const reported=useRef(false);useEffect(()=>{if(animateReveal&&cinema.completed&&!chosenId&&first&&!reported.current){reported.current=true;onRevealComplete?.();}},[animateReveal,cinema.completed,chosenId,first?.item.id,onRevealComplete]);
 const root=useRef<View>(null),[origin,setOrigin]=useState<{x:number;y:number}>();
 useLayoutEffect(()=>{let active=true;if(departure)root.current?.measureInWindow((x,y)=>{if(active)setOrigin({x,y});});return()=>{active=false;};},[departure]);
 const previous=useRef(chosenId),[confirmation,setConfirmation]=useState(0);
 useEffect(()=>{if(chosenId&&!previous.current)setConfirmation(n=>n+1);previous.current=chosenId;},[chosenId]);
 const act=(callback:()=>void)=>{cinema.settle();callback();};
 const duration=first?.item.content_type==='tv'?first.item.episode_runtime_minutes:first?.item.runtime_minutes;
 return <View ref={root} collapsable={false} testID="match-selection" style={{gap:24,width:'100%',maxWidth:520,alignSelf:'center'}}>
 {first&&(cinema.playing||cinema.preparing)&&!chosenId&&<PremiumMatchReveal item={first.item} candidates={items.map(x=>x.item)} cinema={cinema} target={posterTarget} posterAvailable={posterState.available} candidateIds={posterState.candidateIds} actions={canChoose?<Button primary disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(first.item))}/>:undefined}/>}
 {departure&&origin&&<MatchDeparture {...departure} origin={origin} cinema={cinema}/>}
 <SkipMatchReveal cinema={cinema}/>
 {first&&<View style={{width:'100%',gap:20,borderRadius:28,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.raised,overflow:'hidden'}}>
 <LinearGradient pointerEvents="none" colors={['#253030',v.colors.surface]} start={{x:0,y:0}} end={{x:1,y:.7}} style={{position:'absolute',top:0,left:0,right:0,height:260}}/>
 <PresentationPop event={confirmation} style={{width:'100%'}}><CinematicPoster item={first.item} cinema={cinema} onTarget={measurePoster}/></PresentationPop>
 <View style={{paddingHorizontal:20,paddingBottom:20,gap:14}}>
 <CinemaGroup cinema={cinema} kind="heading" visible={cinema.stage>=1} style={{gap:8}}><View accessibilityLiveRegion={chosen?'polite':'none'} style={{flexDirection:'row',alignItems:'center',gap:7}}>{chosen&&<CheckCircle2 size={18} color={v.colors.accent}/>}<Text accessibilityLabel={chosen?'Scelta confermata':undefined} style={{fontFamily:v.font,fontSize:12,lineHeight:18,color:chosen?v.colors.accent:v.colors.muted,letterSpacing:1.6}}>{chosen?'LA TUA SCELTA':'IL TELECOMANDO PUÒ RIPOSARE'}</Text></View><Text accessibilityRole="header" style={[s.title,{fontSize:30,lineHeight:36,fontWeight:'700'}]}>{first.item.title}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="metadata" visible={cinema.stage>=2} style={{gap:4}}><Text style={s.muted}>{[first.item.release_year,first.item.content_type==='tv'?'Serie TV':'Film',duration?duration+' min'+(first.item.content_type==='tv'?'/ep.':''):null].filter(Boolean).join(' · ')}</Text>{!!first.item.genres.length&&<Text style={s.muted}>{uniqueGenres(first.item.genres).slice(0,3).map(genreLabel).join(' · ')}</Text>}<Text style={[s.muted,{fontSize:13,lineHeight:19}]}>{summarizeOffers(first.item.availability??[],[],(first.item.availability??[]).map(offer=>offer.provider_id))}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="reason" visible={cinema.stage>=3} style={{gap:6,paddingTop:14,borderTopWidth:1,borderTopColor:v.colors.raised}}><Text style={[s.body,{fontSize:16,lineHeight:24}]}>{matchCaption(first.item,first.reason)}</Text><CompatibilityBadge quiet item={first.item}/></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="actions" visible={cinema.stage>=4} style={{width:'100%',gap:8}}>{canChoose?<Button primary disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(first.item))}/>:<Button primary label={first.item.content_type==='tv'?'Dettagli della serie':'Dettagli del film'} onPress={()=>act(()=>onOpen(first.item))} icon={<ArrowUpRight size={19} color={v.colors.onAccent}/>}/>}<View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8}}><MotionPressable accessibilityRole="button" accessibilityLabel="Salva nel Vault" disabled={busy||vaultFeedback?.id===first.item.id&&['pending','saved'].includes(vaultFeedback.state)} accessibilityState={{disabled:busy||vaultFeedback?.id===first.item.id&&['pending','saved'].includes(vaultFeedback.state),busy:vaultFeedback?.id===first.item.id&&vaultFeedback.state==='pending'}} onPress={()=>act(()=>onSave(first.item))} style={{minHeight:48,paddingHorizontal:14,borderRadius:24,backgroundColor:v.colors.raised,flexDirection:'row',alignItems:'center',gap:8,opacity:busy?.45:1}}><VaultSeal state={vaultFeedback?.id===first.item.id?vaultFeedback.state:'idle'}/><Text style={s.label}>{vaultFeedback?.id===first.item.id&&vaultFeedback.state==='pending'?'Salvataggio…':vaultFeedback?.id===first.item.id&&vaultFeedback.state==='saved'?'Nel Vault':'Salva nel Vault'}</Text></MotionPressable><QuietAction label="Perché per me?" onPress={()=>act(()=>onReason(first.item))}/>{canChoose&&<QuietAction label="Dettagli" onPress={()=>act(()=>onOpen(first.item))}/>}</View></CinemaGroup></View></View>}
 <CinemaGroup cinema={cinema} kind="alternatives" visible={cinema.stage>=5} style={{gap:8}}>{items.length>1&&<Text accessibilityRole="header" style={s.heading}>Alternative. Per sicurezza.</Text>}{items.filter(x=>x.item.id!==first?.item.id).map(({item,reason})=><MatchAlternative saveState={vaultFeedback?.id===item.id?vaultFeedback.state:'idle'} key={item.id} item={item} reason={reason} canChoose={canChoose} disabled={busy} onOpen={()=>act(()=>onOpen(item))} onSave={()=>act(()=>onSave(item))} onChoose={()=>act(()=>onChoose(item))} onReason={()=>act(()=>onReason(item))}/>)}</CinemaGroup>
 {!items.length&&<Text style={s.muted}>Nessuna proposta con questi criteri.</Text>}</View>;
}
