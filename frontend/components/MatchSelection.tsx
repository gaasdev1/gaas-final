import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {LinearGradient} from 'expo-linear-gradient';
import {CompatibilityBadge} from './CompatibilityBadge';
import {matchTiming} from '@/services/diagnostics';
import {Text} from '@/components/Typography';
import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PresentationPop} from './PresentationPop';
import {StyleSheet,View} from 'react-native';
import {ArrowRight,CheckCircle2,Info,Sparkles} from 'lucide-react-native';
import {Button,QuietAction,uiStyles as s} from './MobileUI';
import {MotionPressable} from './Motion';
import {CinematicPoster,CinemaGroup,SkipMatchReveal,useMatchCinema,MatchDeparture} from './MatchCinema';
import type {MotionRect} from '@/services/cinematic-motion';
import {uniqueGenres,genreLabel} from '@/services/genres';
import {availabilitySummary} from '@/config/platforms';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import {PremiumMatchReveal} from './PremiumMatchReveal';
import {useMatchArtworks} from './useMatchPoster';
import {MatchAlternative} from './MatchAlternative';
export function MatchSelection({vaultFeedback,traceKey,items,departure,chosenId,exploratory=false,busy,canChoose,onChoose,onOpen,onSave,onReason,onRevealComplete,reveal:animateReveal=true}:{vaultFeedback?:{id:string;state:VaultVisualState};traceKey?:string;departure?:{item:Content;from:MotionRect};reveal?:boolean;onRevealComplete?:()=>void;items:{item:Content;reason:string}[];chosenId?:string|null;exploratory?:boolean;busy:boolean;canChoose:boolean;onChoose:(item:Content)=>void;onOpen:(item:Content)=>void;onSave:(item:Content)=>void;onReason:(item:Content)=>void}){
 const chosen=items.find(x=>x.item.id===chosenId),first=chosen??items[0];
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
 const isSeries=first?.item.content_type==='tv';
 const duration=isSeries?first?.item.episode_runtime_minutes:first?.item.runtime_minutes;
 const saveState=vaultFeedback?.id===first?.item.id?vaultFeedback?.state:'idle';
 const saveDisabled=busy||saveState==='pending'||saveState==='saved';
 const alternatives=items.filter(({item})=>item.id!==first?.item.id);

 return <View ref={root} collapsable={false} testID="match-selection" style={styles.selection}>
  {first&&(cinema.playing||cinema.preparing)&&!chosenId&&<PremiumMatchReveal item={first.item} candidates={items.map(x=>x.item)} cinema={cinema} target={posterTarget} posterAvailable={posterState.available} candidateIds={posterState.candidateIds} actions={canChoose?<Button primary disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(first.item))}/>:undefined}/>}
  {departure&&origin&&<MatchDeparture {...departure} origin={origin} cinema={cinema}/>}
  <SkipMatchReveal cinema={cinema}/>
  {first&&<View style={styles.feature}>
   <LinearGradient pointerEvents="none" colors={['#263119','#151E1D',v.colors.surface]} locations={[0,.46,.96]}
    start={{x:0,y:0}} end={{x:0,y:1}} style={styles.light}/>
   <PresentationPop event={confirmation} style={styles.artwork}><CinematicPoster item={first.item} cinema={cinema} onTarget={measurePoster}/></PresentationPop>
   <View style={styles.featureBody}>
    <CinemaGroup cinema={cinema} kind="heading" visible={cinema.stage>=1} style={styles.heading}>
     <View accessibilityLiveRegion={chosen?'polite':'none'} style={styles.kicker}>
      {chosen?<CheckCircle2 size={16} color={v.colors.accent} aria-hidden/>:<Sparkles size={16} color={v.colors.accent} aria-hidden/>}
      <Text accessibilityLabel={chosen?'Scelta confermata':undefined} style={styles.kickerText}>
       {chosen?'La tua scelta':exploratory?'Da esplorare':'Il tuo Match'}
      </Text>
     </View>
     <Text accessibilityRole="header" style={styles.title}>{first.item.title}</Text>
    </CinemaGroup>
    <CinemaGroup cinema={cinema} kind="metadata" visible={cinema.stage>=2} style={styles.metadata}>
     <Text style={s.muted}>{[first.item.release_year,isSeries?'Serie TV':'Film',duration?duration+' min'+(isSeries?'/ep.':''):null,...uniqueGenres(first.item.genres).slice(0,2).map(genreLabel)].filter(Boolean).join(' · ')}</Text>
     <Text style={styles.small}>{availabilitySummary(first.item)}</Text>
    </CinemaGroup>
    <CinemaGroup cinema={cinema} kind="reason" visible={cinema.stage>=3} style={styles.reason}>
     <CompatibilityBadge quiet item={first.item}/>
     {!!first.reason&&<Text style={styles.reasonText}>{first.reason}</Text>}
    </CinemaGroup>
    <CinemaGroup cinema={cinema} kind="actions" visible={cinema.stage>=4} style={styles.actions}>
     {canChoose?<Button primary disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(first.item))}
      icon={<ArrowRight size={18} color={v.colors.onAccent} aria-hidden/>}/>:<Button label={isSeries?'Dettagli della serie':'Dettagli del film'}
      onPress={()=>act(()=>onOpen(first.item))} icon={<Info size={18} color={v.colors.text} aria-hidden/>}/>}
     <View style={styles.tools}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={saveState==='error'?'Controlla nel Vault':'Salva nel Vault'} disabled={saveDisabled}
       accessibilityState={{disabled:saveDisabled,busy:saveState==='pending'}} onPress={()=>act(()=>onSave(first.item))} style={styles.save}>
       <VaultSeal state={saveState} size={20}/>
       <Text style={s.label}>{saveState==='pending'?'Salvataggio…':saveState==='saved'?'Nel Vault':saveState==='error'?'Controlla nel Vault':'Salva nel Vault'}</Text>
      </MotionPressable>
      {canChoose&&<QuietAction label="Dettagli" onPress={()=>act(()=>onOpen(first.item))}/>}
      <QuietAction label="Perché per me?" onPress={()=>act(()=>onReason(first.item))}/>
     </View>
    </CinemaGroup>
   </View>
  </View>}
  {!!alternatives.length&&<CinemaGroup cinema={cinema} kind="alternatives" visible={cinema.stage>=5} style={styles.alternatives}>
   <Text accessibilityRole="header" style={s.heading}>Se vuoi un piano B</Text>
   {alternatives.map(({item,reason})=><MatchAlternative saveState={vaultFeedback?.id===item.id?vaultFeedback.state:'idle'}
    key={item.id} item={item} reason={reason} canChoose={canChoose} disabled={busy} onOpen={()=>act(()=>onOpen(item))}
    onSave={()=>act(()=>onSave(item))} onChoose={()=>act(()=>onChoose(item))} onReason={()=>act(()=>onReason(item))}/>)}
  </CinemaGroup>}
 </View>;
}

const styles=StyleSheet.create({
 selection:{gap:18,width:'100%',alignSelf:'center'},
 feature:{backgroundColor:v.colors.surface,borderRadius:24,borderWidth:1,borderColor:v.colors.subtleBorder,overflow:'hidden'},
 light:{position:'absolute',top:0,left:0,right:0,height:420},
 artwork:{width:'100%'},
 featureBody:{paddingHorizontal:16,paddingTop:0,paddingBottom:10,gap:9},
 heading:{gap:3},
 kicker:{flexDirection:'row',alignItems:'center',gap:7},
 kickerText:{color:v.colors.accent,fontSize:13,lineHeight:19,fontWeight:'700'},
 title:{color:v.colors.text,fontSize:29,lineHeight:35,fontWeight:'700'},
 metadata:{gap:3},
 small:{color:v.colors.muted,fontSize:13,lineHeight:19},
 reason:{alignItems:'flex-start',gap:4,paddingLeft:11,marginVertical:3,borderLeftWidth:1,borderLeftColor:v.colors.reflection},
 reasonText:{color:v.colors.text,fontSize:14,lineHeight:20},
 actions:{gap:3},
 tools:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',columnGap:4},
 save:{minHeight:44,paddingHorizontal:7,paddingVertical:5,justifyContent:'center',maxWidth:'100%'},
 alternatives:{gap:9},
});
