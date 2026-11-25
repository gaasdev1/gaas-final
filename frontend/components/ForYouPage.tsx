import {ImageBackground,View,Text,useWindowDimensions} from 'react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Bookmark,Info,Lightbulb,Check} from 'lucide-react-native';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
import {MotionPressable} from './Motion';
import {uiStyles as s} from './MobileUI';
export function ForYouPage({item,index,total,height,busy,saved,onOpen,onReason,onSave}:{item:Content;index:number;total:number;height:number;busy:boolean;saved:boolean;onOpen:()=>void;onReason:()=>void;onSave:()=>void}){
 const {fontScale}=useWindowDimensions(),expanded=fontScale>1.3;
 return <View style={{height:expanded?undefined:height,minHeight:height,padding:12,paddingTop:0}}><View style={{flex:1,minHeight:expanded?height:0,borderRadius:26,overflow:'hidden',backgroundColor:v.colors.surface}}>
 <ImageBackground accessibilityLabel={'Poster di '+item.title} source={item.banner_url||item.image_url?{uri:item.banner_url||item.image_url}:undefined} resizeMode="cover" style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
 <LinearGradient colors={['rgba(5,8,12,.25)','transparent','rgba(5,8,12,.8)','#080B0F']} locations={[0,.22,.58,1]} style={{flex:1,justifyContent:'space-between',padding:20,gap:40}}>
 <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontFamily:v.font,color:v.colors.text,fontSize:12,letterSpacing:2}}>LA TUA SELEZIONE</Text><Text style={[s.label,{color:v.colors.text}]}>{index+1} / {total}</Text></View>
 <View style={{gap:16,paddingTop:expanded?160:0}}><View style={{width:32,height:3,backgroundColor:v.colors.accent,borderRadius:2}}/><Text numberOfLines={expanded?undefined:3} style={[s.title,{fontSize:30,lineHeight:35,fontWeight:'700'}]}>{item.title}</Text><Text style={[s.muted,{color:'#D4DBE3'}]}>{[item.release_year,item.content_type==='tv'?'Serie TV':'Film',(item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes)?`${item.content_type==='tv'?item.episode_runtime_minutes:item.runtime_minutes} min`:null].filter(Boolean).join(' · ')}</Text>
 <Text numberOfLines={expanded?undefined:2} style={s.body}>{item.affinity?.reasons[0]||'Trama e dettagli nel catalogo.'}</Text>
 <View style={{flexDirection:'row',alignItems:'center',gap:12}}>{[{label:saved?'Salvato: '+item.title:'Salva '+item.title,Icon:saved?Check:Bookmark,action:onSave,disabled:busy||saved,primary:true},{label:'Dettagli di '+item.title,Icon:Info,action:onOpen},{label:'Perché per me: '+item.title,Icon:Lightbulb,action:onReason}].map(({label,Icon,action,disabled,primary})=><MotionPressable key={primary?'save':label} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled:!!disabled}} disabled={disabled} onPress={action} style={{width:52,height:52,justifyContent:'center',borderRadius:26,backgroundColor:primary?v.colors.accent:'rgba(255,255,255,.12)',opacity:busy&&primary?.5:1}}><Icon size={22} color={primary?v.colors.onAccent:v.colors.text}/></MotionPressable>)}</View>
 </View></LinearGradient></View></View>;
}
