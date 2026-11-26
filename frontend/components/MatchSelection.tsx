import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {PresentationPop} from './PresentationPop';
import {Text,View} from 'react-native';
import {Bookmark,CheckCircle2} from 'lucide-react-native';
import {TitleTile,Button,QuietAction,uiStyles as s} from './MobileUI';
import {CinematicPoster,CinemaGroup,SkipMatchReveal,useMatchCinema,MatchDeparture} from './MatchCinema';
import type {MotionRect} from '@/services/cinematic-motion';
import {uniqueGenres,genreLabel} from '@/services/genres';
import {summarizeOffers} from '@/config/platforms';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
import {PremiumMatchReveal} from './PremiumMatchReveal';
export function MatchSelection({items,departure,chosenId,busy,canChoose,onChoose,onOpen,onSave,onReason,onRevealComplete,reveal:animateReveal=true}:{departure?:{item:Content;from:MotionRect};reveal?:boolean;onRevealComplete?:()=>void;items:{item:Content;reason:string}[];chosenId?:string|null;busy:boolean;canChoose:boolean;onChoose:(item:Content)=>void;onOpen:(item:Content)=>void;onSave:(item:Content)=>void;onReason:(reason:string)=>void}){
 const first=items.find(x=>x.item.id===chosenId)??items[0],chosen=items.find(x=>x.item.id===chosenId);
 const cinema=useMatchCinema(animateReveal&&!chosenId&&!!first);
 const reported=useRef(false);useEffect(()=>{if(animateReveal&&cinema.completed&&!chosenId&&first&&!reported.current){reported.current=true;onRevealComplete?.();}},[animateReveal,cinema.completed,chosenId,first?.item.id,onRevealComplete]);
 const root=useRef<View>(null),[origin,setOrigin]=useState<{x:number;y:number}>();
 useLayoutEffect(()=>{let active=true;if(departure)root.current?.measureInWindow((x,y)=>{if(active)setOrigin({x,y});});return()=>{active=false;};},[departure]);
 const previous=useRef(chosenId),[confirmation,setConfirmation]=useState(0);
 useEffect(()=>{if(chosenId&&!previous.current)setConfirmation(n=>n+1);previous.current=chosenId;},[chosenId]);
 const act=(callback:()=>void)=>{cinema.settle();callback();};
 const duration=first?.item.content_type==='tv'?first.item.episode_runtime_minutes:first?.item.runtime_minutes;
 return <View ref={root} collapsable={false} testID="match-selection" style={{gap:24,width:'100%',maxWidth:520,alignSelf:'center'}}>
 {first&&cinema.playing&&!chosenId&&<PremiumMatchReveal item={first.item} cinema={cinema}/>}
 {departure&&origin&&<MatchDeparture {...departure} origin={origin} cinema={cinema}/>}
 {chosen&&<PresentationPop event={confirmation}><View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:10,padding:14,borderRadius:16,backgroundColor:'#222B18'}}><CheckCircle2 size={24} color={v.colors.accent}/><View style={{flex:1,gap:2}}><Text style={[s.label,{color:v.colors.accent}]}>Scelta confermata</Text><Text style={s.muted}>{chosen.item.title}</Text></View></View></PresentationPop>}
 <SkipMatchReveal cinema={cinema}/>
 {first&&<View style={{alignItems:'center',gap:16}}>
 <PresentationPop event={confirmation} style={{width:'100%'}}><CinematicPoster item={first.item} cinema={cinema}/></PresentationPop>
 <CinemaGroup cinema={cinema} kind="heading" visible={cinema.stage>=1} style={{alignItems:'center',gap:8}}><Text style={{fontFamily:v.font,fontSize:12,lineHeight:18,color:v.colors.accent,letterSpacing:3}}>{first.item.content_type==='tv'?'LA TUA PROSSIMA SERIE':'IL TUO PROSSIMO FILM'}</Text><Text style={[s.title,{textAlign:'center',maxWidth:520,fontSize:30,lineHeight:36,fontWeight:'700'}]}>{first.item.title}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="metadata" visible={cinema.stage>=2} style={{alignItems:'center',gap:4}}><Text style={s.muted}>{[first.item.release_year,first.item.content_type==='tv'?'Serie TV':'Film',duration?duration+' min'+(first.item.content_type==='tv'?'/ep.':''):null].filter(Boolean).join(' · ')}</Text><Text style={s.muted}>{uniqueGenres(first.item.genres).slice(0,3).map(genreLabel).join(' · ')}</Text><Text style={[s.muted,{textAlign:'center'}]}>{summarizeOffers(first.item.availability??[],[],(first.item.availability??[]).map(offer=>offer.provider_id))}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="reason" visible={cinema.stage>=3}><Text numberOfLines={3} style={[s.body,{textAlign:'center',maxWidth:520}]}>{first.reason}</Text></CinemaGroup>
 <CinemaGroup cinema={cinema} kind="actions" visible={cinema.stage>=4} style={{width:'100%',maxWidth:440,gap:8}}>{canChoose&&<Button primary disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(first.item))}/>}<View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',flexWrap:'wrap',gap:8}}><QuietAction label="Perché per me?" onPress={()=>act(()=>onReason(first.reason))}/><QuietAction label="Salva nel Vault" disabled={busy} onPress={()=>act(()=>onSave(first.item))} icon={<Bookmark size={22} color={v.colors.text}/>}/><QuietAction label="Dettagli" onPress={()=>act(()=>onOpen(first.item))}/></View></CinemaGroup></View>}
 <CinemaGroup cinema={cinema} kind="alternatives" visible={cinema.stage>=5} style={{gap:16}}>{items.length>1&&<Text style={[s.label,{color:v.colors.muted,letterSpacing:2}]}>UN'ALTRA POSSIBILITÀ</Text>}{items.filter(x=>x.item.id!==first?.item.id).map(({item,reason},index)=><View key={item.id} style={chosenId===item.id?{borderLeftWidth:3,borderColor:v.colors.accent,paddingLeft:12}:undefined}><TitleTile item={item} status={chosenId===item.id?'Scelta confermata':'Alternativa '+(index+1)} reason={reason} onOpen={()=>act(()=>onOpen(item))} onSave={()=>act(()=>onSave(item))} disabled={busy}>{canChoose&&<Button disabled={busy} label="Scelgo questo titolo" onPress={()=>act(()=>onChoose(item))}/>}<QuietAction label="Perché per me?" onPress={()=>act(()=>onReason(reason))}/></TitleTile></View>)}</CinemaGroup>
 {!items.length&&<Text style={s.muted}>Nessuna proposta con questi criteri.</Text>}</View>;
}
