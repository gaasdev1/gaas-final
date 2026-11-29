import {CompatibilityBadge} from './CompatibilityBadge';
import {View,Pressable} from 'react-native';
import {Bookmark} from 'lucide-react-native';
import {Text} from './Typography';
import {Poster,QuietAction,uiStyles as s} from './MobileUI';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
export function MatchAlternative({item,reason,disabled,canChoose,onOpen,onSave,onChoose,onReason}:{item:Content;reason:string;disabled:boolean;canChoose:boolean;onOpen:()=>void;onSave:()=>void;onChoose:()=>void;onReason:()=>void}){
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 return <View testID="match-alternative" style={{gap:8,paddingVertical:12,borderBottomWidth:1,borderBottomColor:v.colors.border}}>
  <View style={{flexDirection:'row',alignItems:'flex-start',gap:8}}><Pressable accessibilityRole="button" accessibilityLabel={'Dettagli di '+item.title} onPress={onOpen} style={{flex:1,minWidth:0,flexDirection:'row',gap:12,alignItems:'flex-start'}}><Poster item={item} width={72}/><View style={{flex:1,minWidth:0,gap:6}}><Text numberOfLines={3} style={s.label}>{item.title}</Text><Text style={s.muted}>{[item.release_year,item.content_type==='tv'?'Serie TV':'Film',duration?duration+' min'+(item.content_type==='tv'?'/ep.':''):null].filter(Boolean).join(' · ')}</Text><CompatibilityBadge item={item}/><Text numberOfLines={2} style={s.muted}>{reason}</Text></View></Pressable><QuietAction label={'Salva nel Vault: '+item.title} disabled={disabled} onPress={onSave} icon={<Bookmark size={21} color={v.colors.text}/>}/></View>
  <View style={{flexDirection:'row',justifyContent:'flex-end',alignItems:'center',gap:8,flexWrap:'wrap'}}><QuietAction compact label="Perché per me?" onPress={onReason}/>{canChoose&&<Pressable accessibilityRole="button" accessibilityLabel={'Scegli '+item.title} disabled={disabled} accessibilityState={{disabled}} onPress={onChoose} style={{minHeight:48,paddingHorizontal:16,paddingVertical:10,borderRadius:12,backgroundColor:v.colors.raised,justifyContent:'center',opacity:disabled?.45:1}}><Text style={s.label}>Scegli</Text></Pressable>}</View>
 </View>;
}
