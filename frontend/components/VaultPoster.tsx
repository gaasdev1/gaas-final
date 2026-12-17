import {useState} from 'react';
import {Image,StyleSheet,View} from 'react-native';
import {Check,Eye,Film,Heart,MoreHorizontal,Sparkles,ThumbsDown,X} from 'lucide-react-native';
import {LinearGradient} from 'expo-linear-gradient';
import {Text} from './Typography';
import {BrandIcon} from './brand/BrandIcon';
import {MotionPressable} from './Motion';
import {ProfileEdge} from './ProfileEdge';
import {visual as v} from '@/config/visual';
import {posterSource} from '@/services/poster-source';
import {vaultStatus} from '@/services/vault-motion';
import type {Content} from '@/types/content';

export function VaultPoster({item,width,featured=false,largeText=false,onOpen,onManage,busy}:{
 item:Content;width:number;featured?:boolean;largeText?:boolean;onOpen?:()=>void;onManage?:()=>void;busy?:boolean;
}){
 const source=posterSource(item.image_url,width);
 const [failedSource,setFailedSource]=useState<string>(),[focused,setFocused]=useState(false);
 const status=vaultStatus(item);
 const liked=item.watched&&item.decision_kind==='watched_liked';
 const disliked=item.watched&&item.decision_kind==='watched_disliked';
 const accent=item.match_chosen||liked?v.colors.accent:disliked?v.colors.discard:v.colors.text;
 const isMatch=!!item.match_session_id;
 const label=isMatch?(item.match_chosen?'Scelto':'Proposto'):undefined;
 const date=item.match_date&&Number.isFinite(Date.parse(item.match_date))?new Intl.DateTimeFormat('it-IT',{dateStyle:'short'}).format(new Date(item.match_date)):undefined;
 const facts=[item.release_year,item.content_type==='tv'?'Serie TV':undefined].filter(Boolean).join(' · ');
 const artwork=<>
  <View style={s.art}>
   {source&&source!==failedSource
    ?<Image source={{uri:source}} accessibilityIgnoresInvertColors resizeMode="cover" onError={()=>setFailedSource(source)} style={[StyleSheet.absoluteFillObject,{width:'100%',height:'100%'}]}/>
    :<View pointerEvents="none" style={s.placeholder}><Film size={26} strokeWidth={1.5} color={v.colors.muted} aria-hidden/></View>}
   {!largeText&&<LinearGradient pointerEvents="none" colors={['transparent','rgba(8,9,11,.84)',v.colors.background]}
    locations={[0,.62,1]} style={s.shade}/>}
  </View>
  <View pointerEvents="none" style={[s.copy,!largeText&&s.overlayCopy]}>
   {!!label&&<Text style={[s.matchLabel,{color:accent}]}>{label}</Text>}
   <Text numberOfLines={largeText?undefined:3} style={s.title}>{item.title}</Text>
   {!!facts&&<Text numberOfLines={largeText?undefined:1} style={s.facts}>{facts}</Text>}
   {!!date&&largeText&&<Text style={s.facts}>{date}</Text>}
  </View>
 </>;
 return <View style={s.card}>
  {onOpen?<MotionPressable accessibilityRole="button" accessibilityLabel={item.title+', '+status+'. Apri dettagli'} onPress={onOpen}
   onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} pressScale={.98} contentStyle={s.openContent}
   style={s.open}>{artwork}</MotionPressable>:<View>{artwork}</View>}
  <View pointerEvents="none" accessible accessibilityRole="text" accessibilityLabel={status} style={s.badge}>
   {item.match_session_id?(item.match_chosen?<Check color={accent} size={16}/>:<Sparkles color={accent} size={16}/>)
    :liked?<Heart color={accent} fill={accent} size={16}/>:disliked?<ThumbsDown color={accent} size={15}/>
    :item.watched?<Eye color={accent} size={16}/>:<BrandIcon name="vault" color={accent} size={16}/>}
  </View>
  {onManage&&<MotionPressable accessibilityRole="button" accessibilityLabel={isMatch?'Togli '+item.title+' dai Match':'Azioni per '+item.title}
   disabled={busy} onPress={onManage} style={s.menu}>
    {isMatch?<X size={20} color={v.colors.text} aria-hidden/>:<MoreHorizontal size={21} color={v.colors.text} aria-hidden/>}
  </MotionPressable>}
  {(featured||focused)&&<ProfileEdge radius={16} pressed={focused}/>}
 </View>;
}

const s=StyleSheet.create({
 card:{backgroundColor:v.colors.surface,borderRadius:16,overflow:'hidden',borderWidth:1,
  borderColor:'#343942',borderTopColor:'#4D535A',position:'relative'},
 art:{width:'100%',aspectRatio:2/3,backgroundColor:'#1A2228',overflow:'hidden'},
 open:{borderRadius:15},
 openContent:{width:'100%',minWidth:0,gap:0,flexDirection:'column',alignItems:'stretch',justifyContent:'flex-start'},
 shade:{position:'absolute',top:'29%',left:0,right:0,bottom:0},
 placeholder:{flex:1,alignItems:'center',justifyContent:'center',paddingBottom:15},
 copy:{gap:2,paddingHorizontal:9,paddingBottom:9,paddingTop:6,backgroundColor:v.colors.surface},
 overlayCopy:{position:'absolute',left:0,right:0,bottom:0,backgroundColor:'transparent'},
 title:{color:v.colors.text,fontSize:13,lineHeight:17,fontWeight:'700'},
 facts:{color:'#BFC6CE',fontSize:10,lineHeight:14},
 matchLabel:{fontSize:10,lineHeight:14,fontWeight:'700'},
 badge:{position:'absolute',top:7,left:6,width:28,height:28,borderRadius:14,backgroundColor:'rgba(8,9,11,.94)',
  borderWidth:1,borderColor:'#48504E',alignItems:'center',justifyContent:'center'},
 menu:{position:'absolute',top:2,right:2,width:44,height:44,borderRadius:22,justifyContent:'center',
  backgroundColor:'rgba(8,9,11,.93)',borderWidth:1,borderColor:'#48504E'},
});
