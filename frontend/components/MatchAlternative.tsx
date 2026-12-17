import {VaultSeal,type VaultVisualState} from './brand/VaultSeal';
import {CompatibilityBadge} from './CompatibilityBadge';
import {StyleSheet,View,useWindowDimensions} from 'react-native';
import {ChevronRight} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {Text} from './Typography';
import {Poster,QuietAction,uiStyles as s} from './MobileUI';
import {availabilitySummary} from '@/config/platforms';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';
export function MatchAlternative({saveState='idle',item,reason,disabled,canChoose,onOpen,onSave,onChoose,onReason}:{saveState?:VaultVisualState;item:Content;reason:string;disabled:boolean;canChoose:boolean;onOpen:()=>void;onSave:()=>void;onChoose:()=>void;onReason:()=>void}){
 const duration=item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes;
 const {fontScale}=useWindowDimensions();
 const saveDisabled=disabled||saveState==='pending'||saveState==='saved';
 return <View testID="match-alternative" style={styles.card}>
  <MotionPressable accessibilityRole="button" accessibilityLabel={'Dettagli di '+item.title} onPress={onOpen}
   contentStyle={styles.summary}>
   <Poster item={item} width={fontScale>1.3?54:68}/>
   <View style={styles.info}>
    <Text style={styles.title}>{item.title}</Text>
    <Text style={s.muted}>{[item.release_year,item.content_type==='tv'?'Serie TV':'Film',duration?duration+' min'+(item.content_type==='tv'?'/ep.':''):null].filter(Boolean).join(' · ')}</Text>
    <Text style={styles.copy}>{availabilitySummary(item)}</Text>
    <CompatibilityBadge quiet item={item}/>
    {!!reason&&<Text numberOfLines={2} style={styles.copy}>{reason}</Text>}
   </View>
   <ChevronRight size={17} color={v.colors.muted} aria-hidden/>
  </MotionPressable>
  <View style={styles.actions}>
   <MotionPressable accessibilityRole="button" accessibilityLabel={(saveState==='error'?'Controlla nel Vault: ':'Salva nel Vault: ')+item.title} disabled={saveDisabled}
    accessibilityState={{disabled:saveDisabled,busy:saveState==='pending'}} onPress={onSave} style={styles.action}>
    <VaultSeal state={saveState} size={19}/>
    <Text style={s.label}>{saveState==='pending'?'Salvataggio…':saveState==='saved'?'Nel Vault':saveState==='error'?'Controlla':'Salva'}</Text>
   </MotionPressable>
   <QuietAction compact label="Perché per me?" onPress={onReason}/>
   {canChoose&&<MotionPressable accessibilityRole="button" accessibilityLabel={'Scegli '+item.title} disabled={disabled}
    accessibilityState={{disabled}} onPress={onChoose} style={[styles.action,styles.choose,disabled&&styles.disabled]}>
    <Text style={s.label}>Scegli</Text>
   </MotionPressable>}
  </View>
 </View>;
}

const styles=StyleSheet.create({
 card:{gap:6,paddingHorizontal:12,paddingTop:12,paddingBottom:4,borderRadius:18,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder},
 summary:{gap:10,alignItems:'flex-start',justifyContent:'flex-start'},
 info:{flex:1,minWidth:0,gap:3},
 title:{color:v.colors.text,fontSize:17,lineHeight:22,fontWeight:'700'},
 copy:{color:v.colors.muted,fontSize:13,lineHeight:18},
 actions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',columnGap:4,borderTopWidth:1,borderTopColor:v.colors.raised},
 action:{minWidth:44,minHeight:44,paddingHorizontal:8,paddingVertical:6,justifyContent:'center',maxWidth:'100%'},
 choose:{marginLeft:'auto'},
 disabled:{opacity:.45},
});
