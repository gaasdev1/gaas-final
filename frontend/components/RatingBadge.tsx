import {useState} from 'react';
import {View,Pressable,Platform} from 'react-native';
import {ThumbsUp,ThumbsDown,Eye,Minus} from 'lucide-react-native';
import {Text} from './Typography';
import {visual as v} from '@/config/visual';
import type {Content} from '@/types/content';

// Informational only: a touch cannot invoke any rating or collection mutation.
export function RatingBadge({item}:{item:Content}){
 const [hint,setHint]=useState(false);if(!item.watched)return null;
 const liked=item.decision_kind==='watched_liked',disliked=item.decision_kind==='watched_disliked';
 const label=liked?'Apprezzato':disliked?'Non apprezzato':'Guardato senza giudizio',Icon=liked?ThumbsUp:disliked?ThumbsDown:Eye,color=liked?v.colors.accent:disliked?v.colors.discard:v.colors.text;
 return <View style={{position:'absolute',right:8,top:8,zIndex:3}}><Pressable accessibilityRole="text" accessibilityLabel={label} focusable={Platform.OS==='web'} onPress={event=>event.stopPropagation()} onHoverIn={()=>setHint(true)} onHoverOut={()=>setHint(false)} onFocus={()=>setHint(true)} onBlur={()=>setHint(false)} style={{minWidth:30,minHeight:30,padding:6,borderRadius:liked||disliked?15:7,borderWidth:1,borderStyle:liked||disliked?'solid':'dashed',borderColor:color,backgroundColor:'rgba(8,9,11,.94)',alignItems:'center',justifyContent:'center'}}><Icon size={17} color={color}/>{!liked&&!disliked&&<Minus size={10} color={color} style={{position:'absolute',bottom:1,right:1}}/>}</Pressable>{hint&&<View pointerEvents="none" style={{position:'absolute',top:'100%',right:0,marginTop:5,minWidth:140,padding:8,borderRadius:8,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.border}}><Text style={{fontFamily:v.font,color:v.colors.text,fontSize:12,lineHeight:17}}>{label}</Text></View>}</View>;
}
