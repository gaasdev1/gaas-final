import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {CompatibilityBadge} from './CompatibilityBadge';
import {View,useWindowDimensions} from 'react-native';
import {MotionPressable} from './Motion';
import {Text} from './Typography';
import {Poster,QuietAction,uiStyles as s} from './MobileUI';
import {matchCaption} from '@/services/match-explanation';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
export function MatchAlternative({saveState='idle',item,reason,disabled,canChoose,onOpen,onSave,onChoose,onReason}:{saveState?:VaultVisualState;item:Content;reason:string;disabled:boolean;canChoose:boolean;onOpen:()=>void;onSave:()=>void;onChoose:()=>void;onReason:()=>void}){
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const {fontScale}=useWindowDimensions();
 return <View testID="match-alternative" style={{gap:12,padding:16,borderRadius:22,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.raised}}>
  <MotionPressable accessibilityRole="button" accessibilityLabel={'Dettagli di '+item.title} onPress={onOpen} style={{minHeight:44,flexDirection:'row',gap:16,alignItems:'flex-start'}}><Poster item={item} width={fontScale>1.3?72:92}/><View style={{flex:1,minWidth:0,gap:7}}><Text style={[s.heading,{fontSize:18,lineHeight:24}]}>{item.title}</Text><Text style={s.muted}>{[item.release_year,item.content_type==='tv'?'Serie TV':'Film',duration?duration+' min'+(item.content_type==='tv'?'/ep.':''):null].filter(Boolean).join(' · ')}</Text><Text style={[s.body,{fontSize:14,lineHeight:21}]}>{matchCaption(item,reason)}</Text><CompatibilityBadge quiet item={item}/></View></MotionPressable>
  <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}><MotionPressable accessibilityRole="button" accessibilityLabel={'Salva nel Vault: '+item.title} disabled={disabled||saveState==='pending'||saveState==='saved'} accessibilityState={{disabled:disabled||saveState==='pending'||saveState==='saved',busy:saveState==='pending'}} onPress={onSave} style={{minHeight:48,paddingHorizontal:14,borderRadius:24,backgroundColor:v.colors.raised,flexDirection:'row',alignItems:'center',gap:8,opacity:disabled?.45:1}}><VaultSeal state={saveState} size={20}/><Text style={s.label}>{saveState==='pending'?'Salvataggio…':saveState==='saved'?'Nel Vault':'Salva'}</Text></MotionPressable><QuietAction compact label="Perché per me?" onPress={onReason}/>{canChoose&&<MotionPressable accessibilityRole="button" accessibilityLabel={'Scegli '+item.title} disabled={disabled} accessibilityState={{disabled}} onPress={onChoose} style={{minHeight:48,paddingHorizontal:16,paddingVertical:10,borderRadius:24,borderWidth:1,borderColor:v.colors.border,justifyContent:'center',opacity:disabled?.45:1}}><Text style={s.label}>Scegli</Text></MotionPressable>}</View>
 </View>;
}
