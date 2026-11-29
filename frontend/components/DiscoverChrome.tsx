import {Text} from '@/components/Typography';
import {View,Pressable,useWindowDimensions} from 'react-native';
import {HelpCircle,MessageCircle,SlidersHorizontal} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {CategorySwitch} from './CategorySwitch';
export function DiscoverHeader({category,onCategory,onHelp,onConfigure}:{category:string;onCategory:(category:'movie'|'tv')=>void;onHelp:()=>void;onConfigure?:()=>void}){
 const {fontScale}=useWindowDimensions(),expanded=fontScale>1.15;
 const selector=<CategorySwitch category={category} onCategory={onCategory}/>;
 const Icon=onConfigure?SlidersHorizontal:HelpCircle;
 return <View style={{paddingHorizontal:12,paddingTop:4,paddingBottom:8,gap:8}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
  <Text accessibilityLabel="GAAS" style={{fontFamily:v.font,color:v.colors.text,fontSize:24,fontWeight:'700',letterSpacing:-.5}}>GAAS<Text style={{color:v.colors.accent}}>.</Text></Text>
  {!expanded&&selector}
  <Pressable accessibilityRole="button" accessibilityLabel={onConfigure?'Modifica i criteri della ricerca':'Aiuto sulle azioni'} onPress={onConfigure??onHelp} style={{minWidth:44,minHeight:48,alignItems:'center',justifyContent:'center'}}><Icon size={v.icon.size} strokeWidth={v.icon.stroke} color={v.colors.muted}/></Pressable>
 </View>{expanded&&selector}</View>;
}
export function ChatInvitation({onPress,refine=false,question}:{onPress:()=>void;refine?:boolean;question?:string}){return <View style={{paddingHorizontal:16,paddingVertical:6,backgroundColor:v.colors.background}}><Pressable accessibilityRole="button" accessibilityLabel="Parla con GAAS" onPress={onPress} style={{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10}}><MessageCircle size={22} color={v.colors.accent}/><Text style={{fontFamily:v.font,fontSize:15,lineHeight:22,color:v.colors.text,flexShrink:1}}>{question??'Che cosa ti va stasera?'}</Text></Pressable></View>;}
