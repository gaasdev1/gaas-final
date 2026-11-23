import {useState,type ReactNode} from 'react';
import {View,Text,Pressable,Platform} from 'react-native';
import {X,Heart,Bookmark,Eye} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
function Action({label,hint,disabled,onPress,children,size=48,background='transparent'}:{label:string;hint:string;disabled:boolean;onPress:()=>void;children:ReactNode;size?:number;background?:string}){
 const [hover,setHover]=useState(false),[focus,setFocus]=useState(false);
 return <View style={{alignItems:'center'}}><Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} onHoverIn={()=>setHover(true)} onHoverOut={()=>setHover(false)} onFocus={()=>setFocus(true)} onBlur={()=>setFocus(false)} style={{width:size,height:size,borderRadius:size/2,backgroundColor:background,alignItems:'center',justifyContent:'center',opacity:disabled?.5:1,borderWidth:2,borderColor:focus?v.colors.accent:'transparent'}}>{children}</Pressable>{Platform.OS==='web'&&(hover||focus)&&<View pointerEvents="none" style={{position:'absolute',bottom:size+8,minWidth:100,maxWidth:180,padding:8,borderRadius:8,backgroundColor:v.colors.raised,zIndex:10}}><Text style={{fontFamily:v.font,fontSize:14,color:v.colors.text,textAlign:'center'}}>{hint}</Text></View>}</View>;
}
export function DecisionActions({disabled,onDiscard,onInterest,onSave,onWatched}:{disabled:boolean;onDiscard:()=>void;onInterest:()=>void;onSave:()=>void;onWatched:()=>void}){return <View style={{paddingHorizontal:16,paddingTop:6,paddingBottom:4,backgroundColor:v.colors.background}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:18}}>
 <Action label="Scarta per questa ricerca" hint="Scarta" disabled={disabled} onPress={onDiscard} size={54} background={v.colors.surface}><X size={25} color={v.colors.discard}/></Action>
 <Action label="Mi interessa guardarlo" hint="Mi interessa" disabled={disabled} onPress={onInterest} size={64} background={v.colors.accent}><Heart size={27} color={v.colors.onAccent}/></Action>
 <Action label="Salva nel Vault" hint="Salva nel Vault" disabled={disabled} onPress={onSave}><Bookmark size={22} color={v.colors.text}/></Action>
 <Action label="Già visto: esprimi un giudizio" hint="Già visto" disabled={disabled} onPress={onWatched}><Eye size={22} color={v.colors.text}/></Action>
 </View></View>;}
