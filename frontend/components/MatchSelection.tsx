import {compatibilityDetails} from '@/services/compatibility-label';
import {CompatibilityBadge} from './CompatibilityBadge';
import {matchTiming} from '@/services/diagnostics';
import {Text} from '@/components/Typography';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PresentationPop} from './PresentationPop';
import {View} from 'react-native';
import {Bookmark,CheckCircle2} from 'lucide-react-native';
import {TitleTile,Button,QuietAction,uiStyles as s} from './MobileUI';
import {CinematicPoster,CinemaGroup,SkipMatchReveal,useMatchCinema,MatchDeparture} from './MatchCinema';
import type {MotionRect} from '@/services/cinematic-motion';
import {uniqueGenres,genreLabel} from '@/services/genres';
import {summarizeOffers} from '@/config/platforms';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import {PremiumMatchReveal} from './PremiumMatchReveal';
import {useMatchArtworks} from './useMatchPoster';
import {MatchAlternative} from './MatchAlternative';
export function MatchSelection({traceKey,items,departure,chosenId,busy,canChoose,onChoose,onOpen,onSave,onReason,onRevealComplete,reveal:animateReveal=true}:{traceKey?:string;departure?:{item:Content;from:MotionRect};reveal?:boolean;onRevealComplete?:()=>void;items:{item:Content;reason:string}[];chosenId?:string|null;busy:boolean;canChoose:boolean;onChoose:(item:Content)=>void;onOpen:(item:Content)=>void;onSave:(item:Content)=>void;onReason:(reason:string)=>void}){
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
 {chosen&&<PresentationPop event={confirmation}><View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:10,padding:14,borderRadius:16,backgroundColor:'#222B18'}}><CheckCircle2 size={24} color={v.colors.accent}/><View style={{flex:1,gap:2}}><Text style={[s.label,{color:v.colors.accent}]}>Scelta confermata</Text><Text style={s.muted}>{chosen.item.title}</Text></View></View></PresentationPop>}
 <SkipMatchReveal cinema={cinema}/>
 {first&&<View style={{alignItems:'center',gap:16}}>
 <PresentationPop event={confirmation} style={{width:'100%'}}><CinematicPoster item={first.item} cinema={cinema} onTarget={measurePoster}/></PresentationPop>
 <CinemaGroup cinema={cinema} kind="heading" visible={cinema.stage>=1} style={{alignItems:'center',gap:8}}><Text style={{fontFamily:v.font,fontSize:12,lineHeight:18,color:v.colors.accent,letterSpacing:3}}>{first.item.content_type==='tv'?'LA TUA PROSSIMA SERIE':'IL TUO PROSSIMO FILM'}</Text><Text style={[s.title,{textAlign:'center',maxWidth:520,fontSize:30,lineHeight:36,fontWeight:'700'}]}>{first.item.title}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="metadata" visible={cinema.stage>=2} style={{alignItems:'center',gap:4}}><Text style={s.muted}>{[first.item.release_year,first.item.content_type==='tv'?'Serie TV':'Film',duration?duration+' min'+(first.item.content_type==='tv'?'/ep.':''):null].filter(Boolean).join(' · ')}</Text><Text style={s.muted}>{uniqueGenres(first.item.genres).slice(0,3).map(genreLabel).join(' · ')}</Text><Text style={[s.muted,{textAlign:'center'}]}>{summarizeOffers(first.item.availability??[],[],(first.item.availability??[]).map(offer=>offer.provider_id))}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="reason" visible={cinema.stage>=3}><CompatibilityBadge item={first.item}/><Text numberOfLines={3} style={[s.body,{textAlign:'center',maxWidth:520}]}>{first.reason}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="actions" visible={cinema.stage>=4} style={{width:'100%',maxWidth:440,gap:8}}>{canChoose&&<Button primary disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(first.item))}/>}<View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',flexWrap:'wrap',gap:8}}><QuietAction label="Perché per me?" onPress={()=>act(()=>onReason(compatibilityDetails(first.item,first.reason)))}/><QuietAction label="Salva nel Vault" disabled={busy} onPress={()=>act(()=>onSave(first.item))} icon={<Bookmark size={22} color={v.colors.text}/>}/><QuietAction label="Dettagli" onPress={()=>act(()=>onOpen(first.item))}/></View></CinemaGroup></View>}
 <CinemaGroup cinema={cinema} kind="alternatives" visible={cinema.stage>=5} style={{gap:8}}>{items.length>1&&<Text accessibilityRole="header" style={s.heading}>Alternative</Text>}{items.filter(x=>x.item.id!==first?.item.id).map(({item,reason})=><MatchAlternative key={item.id} item={item} reason={reason} canChoose={canChoose} disabled={busy} onOpen={()=>act(()=>onOpen(item))} onSave={()=>act(()=>onSave(item))} onChoose={()=>act(()=>onChoose(item))} onReason={()=>act(()=>onReason(compatibilityDetails(item,reason)))}/>)}</CinemaGroup>
 {!items.length&&<Text style={s.muted}>Nessuna proposta con questi criteri.</Text>}</View>;
}
