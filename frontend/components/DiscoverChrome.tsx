import {ChatCompanion} from './brand/ChatCompanion';
import {Text} from '@/components/Typography';
import {View,StyleSheet,useWindowDimensions} from 'react-native';
import {Film,HelpCircle,Send,SlidersHorizontal,Sparkles,Ticket,Tv} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {Wordmark} from './brand/Wordmark';
import {MotionPressable} from './Motion';

const categories=[{key:'movie',label:'Film',Icon:Film},{key:'tv',label:'Serie TV',Icon:Tv}] as const;

export function DiscoverHeader({category,onCategory,onHelp,onConfigure,overlay}:{category:string;onCategory:(category:'movie'|'tv')=>void;onHelp:()=>void;onConfigure?:()=>void;overlay?:boolean}){
 const {width}=useWindowDimensions();
 const FilterIcon=onConfigure?SlidersHorizontal:HelpCircle;
 return <View testID="discover-header" style={[s.header,overlay&&s.overlayHeader]}>
  <View pointerEvents="none" style={s.headerSide}><Wordmark width={width<360?48:57} ink={v.colors.text} accent={v.colors.accent}/></View>
  <View accessibilityRole="tablist" accessibilityLabel="Tipo di contenuto" style={s.categories}>
   {categories.map(({key,label,Icon})=>{
    const selected=category===key;
    return <MotionPressable key={key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected}} aria-selected={selected}
     onPress={()=>onCategory(key)} style={s.headerTouch}>
     <View style={[s.headerIcon,selected&&s.selectedIcon]}><Icon size={17} strokeWidth={1.7} color={selected?v.colors.accent:'#B0B7C0'}/></View>
    </MotionPressable>;
   })}
  </View>
  <View style={[s.headerSide,s.trailing]}>
   <MotionPressable accessibilityRole="button" accessibilityLabel={onConfigure?'Modifica i criteri della ricerca':'Aiuto sulle azioni'}
    onPress={onConfigure??onHelp} style={s.headerTouch}>
    <View style={[s.headerIcon,s.filter]}><FilterIcon size={17} strokeWidth={1.7} color={v.colors.text}/></View>
   </MotionPressable>
  </View>
 </View>;
}
export function ChatInvitation({onPress,question,note,match,companion=false}:{onPress:()=>void;question?:string;note?:string;companion?:boolean;match?:{onPress:()=>void;chosen:boolean;disabled:boolean}}){
 return <View testID="discover-chat-row" style={s.row}>
  <MotionPressable accessibilityRole="button" accessibilityLabel="Che ci guardiamo? Apri la chat con GAAS" accessibilityHint={[note,question].filter(Boolean).join(' ')} onPress={onPress}
   style={[s.button,s.chat]} contentStyle={s.chatContent}>
   {companion?<ChatCompanion expression="neutral" size={32} compact staticOnly/>:<Sparkles size={20} strokeWidth={1.7} color={v.colors.accent}/>}
   <View style={s.chatCopy}>
    <Text style={s.label}>Che ci guardiamo?</Text>
    {(question||note)&&<Text numberOfLines={1} style={s.question}>{question||note}</Text>}
   </View>
   <View style={s.send}><Send size={15} strokeWidth={2} color={v.colors.onAccent}/></View>
  </MotionPressable>
  {match&&<MotionPressable
   accessibilityRole="button"
   accessibilityLabel={match.chosen?'Rivedi la tua scelta':'Apri il Match disponibile'}
   accessibilityHint="Torna al risultato del Match"
   accessibilityState={{disabled:match.disabled}}
   disabled={match.disabled}
   onPress={match.onPress}
   style={[s.button,s.match,match.disabled&&s.disabled]}
  >
   <Ticket size={20} strokeWidth={v.icon.stroke} color={match.disabled?v.colors.muted:v.colors.text}/>
  </MotionPressable>}
 </View>;
}
const s=StyleSheet.create({
 header:{flexDirection:'row',alignItems:'center',paddingHorizontal:15,paddingVertical:3},
 overlayHeader:{paddingHorizontal:12},
 headerSide:{flex:1,minWidth:0},
 trailing:{alignItems:'flex-end'},
 categories:{flexDirection:'row',alignItems:'center'},
 headerTouch:{width:44,height:44,borderRadius:22,justifyContent:'center'},
 headerIcon:{width:33,height:31,borderRadius:16,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:'rgba(244,243,239,.13)',backgroundColor:'rgba(8,9,11,.64)'},
 selectedIcon:{borderColor:'rgba(213,255,63,.42)',backgroundColor:'rgba(26,35,18,.84)'},
 row:{flexDirection:'row',alignItems:'center',gap:8},
 button:{minWidth:44,minHeight:44,borderRadius:26,borderWidth:1,borderColor:v.colors.border,backgroundColor:v.colors.surface,justifyContent:'center'},
 filter:{width:31,borderColor:'rgba(244,243,239,.19)'},
 chat:{flex:1,minWidth:0,minHeight:54,borderColor:'#424A30',backgroundColor:'#111416'},
 chatContent:{paddingLeft:14,paddingRight:8,paddingVertical:7,justifyContent:'flex-start',gap:10},
 send:{width:31,height:31,borderRadius:16,backgroundColor:v.colors.accent,alignItems:'center',justifyContent:'center'},
 chatCopy:{flex:1,minWidth:0},
 label:{fontFamily:v.font,fontSize:14,lineHeight:20,fontWeight:'700',color:v.colors.text},
 question:{fontFamily:v.font,fontSize:12,lineHeight:17,color:v.colors.muted},
 match:{width:48,height:48,flexShrink:0},
 disabled:{opacity:.5},
});
