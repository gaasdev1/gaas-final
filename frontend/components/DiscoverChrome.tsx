import {Text} from '@/components/Typography';
import {View,Pressable,StyleSheet,useWindowDimensions} from 'react-native';
import {ChevronRight,HelpCircle,MessageCircle,SlidersHorizontal,Ticket} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {CategorySwitch} from './CategorySwitch';
import {Wordmark} from './brand/Wordmark';
import {MotionPressable} from './Motion';
export function DiscoverHeader({category,onCategory,onHelp,onConfigure}:{category:string;onCategory:(category:'movie'|'tv')=>void;onHelp:()=>void;onConfigure?:()=>void}){
 const {fontScale,width}=useWindowDimensions(),expanded=fontScale>1.15;
 const rail=width<360?64:78;
 const selector=<CategorySwitch category={category} onCategory={onCategory}/>;
 const Icon=onConfigure?SlidersHorizontal:HelpCircle;
 return <View style={{paddingHorizontal:12,paddingTop:4,paddingBottom:6,gap:6}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
  <View style={{width:rail}}><Wordmark width={rail} ink={v.colors.text} accent={v.colors.accent}/></View>
  {!expanded&&<View style={{flex:1,minWidth:0,alignItems:'center'}}>{selector}</View>}
  <View style={{width:rail,alignItems:'flex-end'}}><Pressable accessibilityRole="button" accessibilityLabel={onConfigure?'Modifica i criteri della ricerca':'Aiuto sulle azioni'} onPress={onConfigure??onHelp} style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}><Icon size={v.icon.size} strokeWidth={v.icon.stroke} color={v.colors.muted}/></Pressable></View>
 </View>{expanded&&selector}</View>;
}
export function ChatInvitation({onPress,question,match}:{onPress:()=>void;question?:string;match?:{onPress:()=>void;chosen:boolean;disabled:boolean}}){
 return <View testID="discover-chat-row" style={s.row}>
  <MotionPressable accessibilityRole="button" accessibilityLabel="Che ci guardiamo? Apri la chat con GAAS" accessibilityHint={question} onPress={onPress}
   style={[s.button,s.chat]} contentStyle={s.chatContent}>
   <MessageCircle size={22} strokeWidth={v.icon.stroke} color={v.colors.accent}/>
   <View style={s.chatCopy}>
    <Text style={s.label}>Che ci guardiamo?</Text>
    {question&&<Text style={s.question}>{question}</Text>}
   </View>
   <ChevronRight size={18} color={v.colors.accent}/>
  </MotionPressable>
  {match&&<MotionPressable
   accessibilityRole="button"
   accessibilityLabel={match.chosen?'Rivedi la tua scelta':'Apri il Match disponibile'}
   accessibilityState={{disabled:match.disabled}}
   disabled={match.disabled}
   onPress={match.onPress}
   style={[s.button,s.match,match.disabled&&s.disabled]}
  >
   <Ticket size={22} strokeWidth={v.icon.stroke} color={match.chosen?v.colors.muted:v.colors.text}/>
  </MotionPressable>}
 </View>;
}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:8},
 button:{minWidth:44,minHeight:44,borderRadius:26,borderWidth:1,borderColor:v.colors.border,backgroundColor:v.colors.surface,justifyContent:'center'},
 chat:{flex:1,minWidth:0,minHeight:54,borderColor:v.colors.accent},
 chatContent:{paddingHorizontal:14,paddingVertical:7,justifyContent:'flex-start'},
 chatCopy:{flex:1,minWidth:0},
 label:{fontFamily:v.font,fontSize:14,lineHeight:20,fontWeight:'700',color:v.colors.text},
 question:{fontFamily:v.font,fontSize:12,lineHeight:17,color:v.colors.muted},
 match:{width:48,height:48,flexShrink:0},
 disabled:{opacity:.5},
});
