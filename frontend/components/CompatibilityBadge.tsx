import {View} from 'react-native';
import {Text} from './Typography';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
import {compatibilityPresentation} from '@/services/compatibility-label';
export function CompatibilityBadge({item,quiet=false}:{item:Content;quiet?:boolean}){
 const display=compatibilityPresentation(item);if(!display)return null;
 return <View accessibilityRole="text" accessibilityLabel={display.label} style={{gap:4,alignItems:quiet?'flex-start':'center'}}><Text style={{fontFamily:v.font,color:quiet?v.colors.muted:v.colors.accent,fontSize:quiet?13:18,lineHeight:quiet?18:24,fontWeight:quiet?'500':'700'}}>{display.label}</Text>{display.limited&&<Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:13}}>Dati ancora limitati</Text>}</View>;
}
