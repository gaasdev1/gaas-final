import type {ReactNode} from 'react';
import {ScrollView,StyleSheet,View} from 'react-native';
import {Check,ChevronRight,Clapperboard,Eye,Film,SlidersHorizontal,Trash2,Tv} from 'lucide-react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {visual as v} from '@/config/visual';
import type {VaultCategory} from '@/services/vault-categories';
import {Text} from './Typography';
import {MotionEntry,MotionPressable} from './Motion';

type Category=VaultCategory|'all';
export function VaultFilterPanel({options,value,onChange,resultCount,onApply}:{
 options:readonly {key:Category;label:string}[];value:Category;onChange:(value:Category)=>void;resultCount?:number;onApply:()=>void;
}){
 return <View testID="vault-filter-sheet" style={s.filterPanel}>
  <ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}} contentContainerStyle={s.scroll}>
   <MotionEntry kind="content" duration={260} style={s.heading}>
    <View style={s.headingIcon}><SlidersHorizontal size={20} color={v.colors.accent}/></View>
    <Text accessibilityRole="header" style={s.headingText}>Filtra Guardati</Text>
   </MotionEntry>
   <MotionEntry delay={40} duration={260} style={s.section}>
    <Text style={s.title}>Categoria</Text>
    <View style={s.options}>{options.map(option=>{
     const selected=value===option.key,iconColor=selected?v.colors.accent:v.colors.muted;
     return <MotionPressable key={option.key} accessibilityRole="button" accessibilityState={{selected}} aria-pressed={selected}
      onPress={()=>onChange(option.key)} style={[s.option,selected&&s.optionActive]} contentStyle={s.optionContent}>
      {option.key==='movie'?<Film size={15} color={iconColor}/>:option.key==='tv'?<Tv size={15} color={iconColor}/>:selected?<Check size={15} color={iconColor}/>:null}
      <Text style={[s.optionLabel,selected&&{color:v.colors.accent}]}>{option.label}</Text>
     </MotionPressable>;
    })}</View>
   </MotionEntry>
  </ScrollView>
  <MotionEntry delay={80} duration={240} style={s.footer}>
   {resultCount!==undefined&&<Text accessibilityLiveRegion="polite" style={s.count}>{resultCount} {resultCount===1?'titolo':'titoli'}</Text>}
   <View style={s.footerActions}>
    <MotionPressable accessibilityRole="button" disabled={value==='all'} onPress={()=>onChange('all')} style={[s.reset,value==='all'&&s.disabled]}>
     <Text style={s.optionLabel}>Azzera</Text>
    </MotionPressable>
    <MotionPressable accessibilityRole="button" onPress={onApply} style={s.apply}>
     <Text style={s.applyLabel}>Applica filtri</Text>
    </MotionPressable>
   </View>
  </MotionEntry>
 </View>;
}

export function VaultActions({title,notice,onDetails,onWatch,onJudgment,onRemove,removeLabel,removeHint,busy}:{
 title:string;notice?:string;onDetails:()=>void;onWatch?:()=>void;onJudgment?:()=>void;onRemove:()=>void;removeLabel:string;removeHint?:string;busy:boolean;
}){
 return <ScrollView testID="vault-actions" style={{flexShrink:1}} contentContainerStyle={s.scroll}>
  <View style={s.menuTitle}><LinearGradient pointerEvents="none" colors={['#263214',v.colors.surface]} style={StyleSheet.absoluteFillObject}/>
   <Clapperboard size={20} color={v.colors.accent}/><Text accessibilityRole="header" style={s.menuHeading}>{title}</Text>
  </View>
  <Action icon={<Film size={18} color="#8BCFFF"/>} label="Apri dettagli" onPress={onDetails}/>
  {onWatch&&<Action icon={<Eye size={18} color={v.colors.accent}/>} label="Segna come guardato" onPress={onWatch} disabled={busy}/>}
  {onJudgment&&<Action icon={<Eye size={18} color="#C4A5FC"/>} label="Modifica il giudizio" onPress={onJudgment} disabled={busy}/>}
  {!!notice&&<Text accessibilityLiveRegion="polite" style={s.count}>{notice}</Text>}
  <Action icon={<Trash2 size={17} color={v.colors.discard}/>} label={removeLabel} hint={removeHint} onPress={onRemove} disabled={busy} destructive/>
 </ScrollView>;
}

function Action({icon,label,hint,onPress,disabled,destructive}:{icon:ReactNode;label:string;hint?:string;onPress:()=>void;disabled?:boolean;destructive?:boolean}){
 return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} disabled={disabled}
  onPress={onPress} style={[s.action,disabled&&s.disabled]} contentStyle={s.actionContent}>
  <View style={s.actionIcon}>{icon}</View><View style={s.copy}>
   <Text style={[s.actionText,destructive&&{color:v.colors.discard}]}>{label}</Text>
   {!!hint&&<Text style={s.count}>{hint}</Text>}
  </View><ChevronRight size={17} color={v.colors.muted} aria-hidden/>
 </MotionPressable>;
}

const s=StyleSheet.create({
 filterPanel:{flexShrink:1,minHeight:0},
 scroll:{paddingHorizontal:15,paddingBottom:14,gap:12},
 heading:{flexDirection:'row',alignItems:'center',gap:10},
 headingIcon:{height:38,width:38,borderRadius:13,backgroundColor:'#273317',borderWidth:1,borderColor:'#48542C',alignItems:'center',justifyContent:'center'},
 headingText:{flex:1,color:v.colors.text,fontSize:21,lineHeight:28,fontWeight:'700'},
 section:{padding:12,borderRadius:17,borderWidth:1,borderColor:v.colors.subtleBorder,backgroundColor:v.colors.surface,gap:8},
 title:{color:v.colors.text,fontSize:15,lineHeight:20,fontWeight:'700'},
 options:{flexDirection:'row',flexWrap:'wrap',gap:6},
 option:{minHeight:44,maxWidth:'100%',borderRadius:22,justifyContent:'center',borderWidth:1,borderColor:v.colors.subtleBorder,backgroundColor:v.colors.raised},
 optionActive:{borderColor:'#637343',backgroundColor:'#202A18'},
 optionContent:{paddingHorizontal:10,gap:6},
 optionLabel:{color:v.colors.text,fontSize:13,lineHeight:18,fontWeight:'700',flexShrink:1},
 footer:{padding:14,paddingTop:9,gap:6,borderTopWidth:1,borderTopColor:'#30372A'},
 count:{color:v.colors.muted,fontSize:12,lineHeight:18},
 footerActions:{flexDirection:'row',flexWrap:'wrap',gap:8},
 reset:{minHeight:46,minWidth:74,paddingHorizontal:11,justifyContent:'center',borderRadius:23,backgroundColor:v.colors.raised},
 apply:{flexGrow:1,minHeight:46,paddingHorizontal:14,justifyContent:'center',borderRadius:23,backgroundColor:v.colors.accent},
 applyLabel:{color:v.colors.onAccent,fontSize:14,fontWeight:'700',flexShrink:1},
 menuTitle:{overflow:'hidden',flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:16,borderWidth:1,borderColor:'#445333'},
 menuHeading:{flex:1,color:v.colors.text,fontSize:18,lineHeight:25,fontWeight:'700'},
 action:{minHeight:50,justifyContent:'center',borderRadius:14,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder},
 actionContent:{paddingHorizontal:10,paddingVertical:8,justifyContent:'flex-start',gap:9},
 actionIcon:{height:30,width:30,borderRadius:10,backgroundColor:v.colors.raised,alignItems:'center',justifyContent:'center'},
 copy:{flex:1,minWidth:0,gap:2},
 actionText:{color:v.colors.text,fontSize:14,lineHeight:20,fontWeight:'700'},
 disabled:{opacity:.48},
});
