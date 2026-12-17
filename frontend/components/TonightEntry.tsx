import {createContext} from 'react';
import {ScrollView,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import {ArrowRight,MessageCircle,SlidersHorizontal,Sparkles} from 'lucide-react-native';
import {Wordmark} from './brand/Wordmark';
import {ChatCompanion} from './brand/ChatCompanion';
import {useCompanionGuidance} from '@/services/companion-guidance';
import {chatCompanionEnabled} from '@/services/companion-expression';
import {Text} from './Typography';
import {MotionEntry,MotionPressable} from './Motion';
import {visual as v} from '@/config/visual';

export const TonightNavigation=createContext<(hidden:boolean)=>void>(()=>{});

export function TonightEntry({busy,canStart,chatRecovery,notice,reload,onChat,onFilters,onExplore,onResume}:{
 busy:boolean;canStart:boolean;chatRecovery:boolean;notice?:string;reload?:()=>void;
 onChat:()=>void;onFilters:()=>void;onExplore:()=>void;onResume:()=>void;
}){
 const companion=useCompanionGuidance()&&chatCompanionEnabled;
 return <SafeAreaView testID="tonight-entry" style={s.screen}>
  <LinearGradient pointerEvents="none" colors={['#08090B','#151C0F','#08090B']} locations={[0,.42,1]} style={s.light}/>
  <ScrollView contentContainerStyle={s.viewport}>
   <View style={s.body}>
    <MotionEntry kind="poster" initialScale={.92} duration={430} style={s.brand}><Wordmark width={88}/></MotionEntry>
    <MotionEntry delay={85} duration={420} style={s.hero}>
     {companion&&<ChatCompanion expression="greeting" size={140}/>}
     <Text accessibilityRole="header" style={s.title}>Che guardiamo stasera?</Text>
     {companion&&<Text style={s.quiet}>{chatRecovery?'Hai già un messaggio da verificare. Lo ritrovi in Chat.':'Raccontami che serata hai in mente. Ti aiuto a trovare qualcosa da vedere.'}</Text>}
    </MotionEntry>
    <MotionEntry delay={155} duration={440} style={s.actions}>
     <MotionPressable accessibilityRole="button" disabled={busy||(!canStart&&!chatRecovery)} onPress={onChat} style={[s.primary,!canStart&&!chatRecovery&&s.disabled]} contentStyle={s.control}>
      <MessageCircle size={22} color={v.colors.onAccent}/><Text style={s.primaryText}>{chatRecovery?'Riprendi la Chat':'Dillo a GAAS'}</Text>
      <ArrowRight size={18} color={v.colors.onAccent}/>
     </MotionPressable>
     <MotionPressable accessibilityRole="button" disabled={busy||!canStart} onPress={onFilters} style={[s.secondary,!canStart&&s.disabled]} contentStyle={s.control}>
      <SlidersHorizontal size={20} color={v.colors.accent}/><Text style={s.copy}>Imposta i filtri</Text>
      <ArrowRight size={17} color={v.colors.muted}/>
     </MotionPressable>
     <MotionPressable accessibilityRole="button" disabled={busy||!canStart} onPress={onExplore} style={[s.secondary,!canStart&&s.disabled]} contentStyle={s.control}>
      <Sparkles size={20} color={v.colors.accent}/><Text style={s.copy}>Esplora senza filtri né gusti</Text>
      <ArrowRight size={17} color={v.colors.muted}/>
     </MotionPressable>
     <MotionPressable accessibilityRole="button" disabled={busy} onPress={onResume} style={s.resume}>
      <Text style={s.quiet}>Riprendi la ricerca</Text>
     </MotionPressable>
     {!!notice&&<Text accessibilityLiveRegion="polite" style={s.quiet}>{notice}</Text>}
     {reload&&<MotionPressable accessibilityRole="button" disabled={busy} onPress={reload} style={s.resume}><Text style={s.quiet}>Rileggi lo stato</Text></MotionPressable>}
    </MotionEntry>
   </View>
  </ScrollView>
 </SafeAreaView>;
}

const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:v.colors.background},
 light:{position:'absolute',top:0,left:0,right:0,height:'83%'},
 viewport:{flexGrow:1,justifyContent:'center',paddingHorizontal:22,paddingVertical:20},
 body:{width:'100%',maxWidth:420,alignSelf:'center',gap:14},
 brand:{alignItems:'center'},
 hero:{alignItems:'center',gap:8},
 title:{fontFamily:v.font,color:v.colors.text,fontSize:33,lineHeight:39,textAlign:'center',fontWeight:'700'},
 actions:{gap:10},
 primary:{borderRadius:26,minHeight:52,justifyContent:'center',backgroundColor:v.colors.accent},
 secondary:{borderRadius:24,minHeight:52,justifyContent:'center',backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.border},
 control:{justifyContent:'flex-start',paddingHorizontal:16,paddingVertical:12},
 primaryText:{flex:1,color:v.colors.onAccent,fontSize:16,fontWeight:'700'},
 copy:{flex:1,color:v.colors.text,fontSize:15,fontWeight:'700'},
 quiet:{color:v.colors.muted,fontSize:14,lineHeight:20,textAlign:'center'},
 resume:{minHeight:44,justifyContent:'center'},
 disabled:{opacity:.56},
});
