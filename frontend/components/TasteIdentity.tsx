import {Text} from '@/components/Typography';
import {useEffect,useMemo,useState} from 'react';
import {View,Pressable,useWindowDimensions} from 'react-native';
import {Drama,Laugh,Rocket,Swords,Heart,Ghost,Compass,Search,Music,Clapperboard,Sparkles,Users,History} from 'lucide-react-native';
import type {ProfileSummary} from '@/services/profile-data';
import {tasteBubbles} from '@/services/profile-universe';
import {visual as v} from '@/config/visual';
import {Section,Sheet,QuietAction,uiStyles as s} from './MobileUI';

const genreStyle=(id:string)=>{
 if(/drama/.test(id))return {Icon:Drama,color:'#B7A5DD'};
 if(/comedy/.test(id))return {Icon:Laugh,color:'#E8BD7C'};
 if(/science|sci_fi/.test(id))return {Icon:Rocket,color:'#8FB9ED'};
 if(/action|war/.test(id))return {Icon:Swords,color:'#E8BD7C'};
 if(/romance/.test(id))return {Icon:Heart,color:'#E6A0AE'};
 if(/horror|thriller/.test(id))return {Icon:Ghost,color:'#B7A5DD'};
 if(/adventure/.test(id))return {Icon:Compass,color:'#80C8BE'};
 if(/mystery|crime/.test(id))return {Icon:Search,color:'#8FB9ED'};
 if(/music/.test(id))return {Icon:Music,color:'#E6A0AE'};
 if(/family|famiglia/.test(id))return {Icon:Users,color:'#80C8BE'};
 if(/history/.test(id))return {Icon:History,color:'#E8BD7C'};
 if(/anim|fantasy/.test(id))return {Icon:Sparkles,color:'#80C8BE'};
 return {Icon:Clapperboard,color:'#8FB9ED'};
};
export function TasteIdentity({data,owner}:{data:ProfileSummary;owner?:string}){
 const {fontScale}=useWindowDimensions(),[all,setAll]=useState(false),[detail,setDetail]=useState<{label:string;explanation:string}>();
 const tastes=useMemo(()=>tasteBubbles(data),[data]);
 useEffect(()=>{setDetail(undefined);setAll(false);},[owner]);
 return <><Section title="I tuoi gusti. Senza processo." action={tastes.length>6?<QuietAction compact label={all?'Mostra meno':`Altri gusti (${tastes.length-6})`} onPress={()=>setAll(x=>!x)}/>:undefined}>
 {!tastes.length?<Text style={s.muted}>Scegli i tuoi gusti o valuta i titoli guardati.</Text>:<View testID="taste-icon-grid" style={{flexDirection:'row',flexWrap:'wrap',columnGap:16,rowGap:4}}>{(all?tastes:tastes.slice(0,6)).map(item=>{const {Icon,color}=genreStyle(item.id);return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label+'. Scopri il criterio'} onPress={()=>setDetail(item)} style={{flexBasis:fontScale>1.3?'100%':'45%',flexGrow:1,minHeight:56,paddingVertical:8,flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:36,height:36,borderRadius:12,backgroundColor:color+'14',alignItems:'center',justifyContent:'center'}}><Icon size={22} strokeWidth={1.8} color={color}/></View><Text style={[s.label,{flex:1,fontSize:16,lineHeight:23}]}>{item.label}</Text></Pressable>;})}</View>}
 </Section>{detail&&<Sheet title={detail.label} onClose={()=>setDetail(undefined)}><Text style={s.body}>{detail.explanation}</Text></Sheet>}</>;
}
