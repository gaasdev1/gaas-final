import {View} from 'react-native';
import {Text} from './Typography';
import type {Content} from '@/types/content';
import {visual as v} from '@/config/visual';
import {compatibilityPresentation} from '@/services/compatibility-label';
export function CompatibilityBadge({item}:{item:Content}){
 const display=compatibilityPresentation(item);if(!display)return null;
 return <View accessibilityRole="text" accessibilityLabel={display.label} style={{gap:4,alignItems:'center'}}><Text style={{fontFamily:v.font,color:v.colors.accent,fontSize:18,lineHeight:24,fontWeight:'700'}}>{display.label}</Text>{display.limited&&<Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:13}}>Dati ancora limitati</Text>}</View>;
}
