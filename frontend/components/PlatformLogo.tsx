import {useState} from 'react';
import {Image,View} from 'react-native';
import {Text} from './Typography';
import {visual as v} from '@/config/visual';
import {posterSource} from '@/services/poster-source';

export function PlatformLogo({name,url,size=40}:{name:string;url?:string|null;size?:number}){
 const [failed,setFailed]=useState<string>();
 const source=url&&/^https:\/\//i.test(url)?posterSource(url,size):undefined;
 const initials=name.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]??'').join('').toLocaleUpperCase('it-IT');
 return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
  style={{width:size,height:size,borderRadius:Math.round(size*.22),overflow:'hidden',alignItems:'center',justifyContent:'center',backgroundColor:v.colors.raised}}>
  {source&&source!==failed?<Image testID="platform-logo" source={{uri:source}} resizeMode="contain" onError={()=>setFailed(source)} style={{width:size,height:size}}/>
   :<Text allowFontScaling={false} style={{fontFamily:v.font,color:v.colors.muted,fontSize:Math.round(size*.34),fontWeight:'700'}}>{initials||'?'}</Text>}
 </View>;
}
