import {Text} from '@/components/Typography';
import {useEffect,useMemo,useState} from 'react';
import {View,Pressable,StyleSheet,useWindowDimensions} from 'react-native';
import {Drama,Laugh,Rocket,Swords,Heart,Ghost,Compass,Search,Music,Clapperboard,Sparkles,Users,History} from 'lucide-react-native';
import type {ProfileSummary} from '@/services/profile-data';
import {tasteBubbles} from '@/services/profile-universe';
import {visual as v} from '@/config/visual';
import {Section,Sheet,QuietAction,uiStyles as s} from './MobileUI';
import {MotionEntry} from './Motion';

const genreStyle=(id:string)=>{
 if(/drama/.test(id))return {Icon:Drama,color:'#BEA5FA'};
 if(/comedy/.test(id))return {Icon:Laugh,color:'#E8BD7C'};
 if(/science|sci_fi/.test(id))return {Icon:Rocket,color:'#8FB9ED'};
 if(/action|war/.test(id))return {Icon:Swords,color:'#E8BD7C'};
 if(/romance/.test(id))return {Icon:Heart,color:'#E6A0AE'};
 if(/horror|thriller/.test(id))return {Icon:Ghost,color:'#B7A5DD'};
 if(/adventure/.test(id))return {Icon:Compass,color:'#80C8BE'};
 if(/mystery|crime/.test(id))return {Icon:Search,color:'#8FB9ED'};
 if(/music/.test(id))return {Icon:Music,color:'#E6A0AE'};
 if(/family|famiglia/.test(id))return {Icon:Users,color:'#78D5A9'};
 if(/history/.test(id))return {Icon:History,color:'#E8BD7C'};
 if(/anim|fantasy/.test(id))return {Icon:Sparkles,color:'#78DDE1'};
 return {Icon:Clapperboard,color:'#8FB9ED'};
};
export function TasteIdentity({data,owner}:{data:ProfileSummary;owner?:string}){
 const {fontScale}=useWindowDimensions(),[all,setAll]=useState(false),[detail,setDetail]=useState<{label:string;explanation:string}>();
 const tastes=useMemo(()=>tasteBubbles(data),[data]);
 useEffect(()=>{setDetail(undefined);setAll(false);},[owner]);
 return <><Section title="I tuoi gusti" action={tastes.length>6?<QuietAction compact label={all?'Mostra meno':`Altri gusti (${tastes.length-6})`} onPress={()=>setAll(x=>!x)}/>:undefined}>
 {!tastes.length?<Text style={s.muted}>Scegli i tuoi gusti o valuta i titoli guardati.</Text>:<View testID="taste-icon-grid" style={taste.grid}>
  {(all?tastes:tastes.slice(0,6)).map((item,index)=>{
   const {Icon,color}=genreStyle(item.id);
   return <MotionEntry key={`${owner??''}:${item.id}`} kind="poster" initialScale={.8} duration={390} delay={Math.min(index,5)*48}
    style={[taste.cell,{flexBasis:fontScale>1.3?'100%':'auto'}]}>
    <Pressable accessibilityRole="button" accessibilityLabel={item.label+'. Scopri il criterio'} onPress={()=>setDetail(item)}
     style={({pressed})=>[taste.chip,{borderColor:item.support>1?color+'56':v.colors.border},pressed&&{backgroundColor:color+'22'}]}>
     <View style={[taste.icon,{backgroundColor:color+'17'}]}><Icon size={17} strokeWidth={1.8} color={color}/></View>
     <Text style={taste.label}>{item.label}</Text>
    </Pressable>
   </MotionEntry>;
  })}
 </View>}
 </Section>{detail&&<Sheet title={detail.label} onClose={()=>setDetail(undefined)}><Text style={s.body}>{detail.explanation}</Text></Sheet>}</>;
}
const taste=StyleSheet.create({
 grid:{flexDirection:'row',flexWrap:'wrap',gap:8},
 cell:{flexGrow:1,flexShrink:0,maxWidth:'100%'},
 chip:{minHeight:46,flexDirection:'row',gap:5,alignItems:'center',paddingHorizontal:7,paddingVertical:5,borderRadius:25,borderWidth:1,backgroundColor:v.colors.surface},
 icon:{width:22,height:22,borderRadius:11,alignItems:'center',justifyContent:'center'},
 label:{flexShrink:1,minWidth:0,fontFamily:v.font,color:v.colors.text,fontSize:12,lineHeight:17,fontWeight:'700'},
});
