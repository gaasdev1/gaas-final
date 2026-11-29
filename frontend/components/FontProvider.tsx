import {useEffect,useState,type ReactNode} from 'react';
import {loadAsync,FontDisplay} from 'expo-font';
import {FontFaces} from './Typography';
import {visual as v} from '@/config/visual';

const sources={
 [v.fonts.regular]:require('../assets/fonts/Manrope-Regular.ttf'),
 [v.fonts.medium]:require('../assets/fonts/Manrope-Medium.ttf'),
 [v.fonts.bold]:require('../assets/fonts/Manrope-Bold.ttf'),
 [v.fonts.match]:require('../assets/fonts/SpaceGrotesk-Bold.ttf'),
};
export function FontProvider({children}:{children:ReactNode}){
 const [faces,setFaces]=useState<ReadonlySet<string>>(new Set());
 useEffect(()=>{let active=true;for(const [name,asset] of Object.entries(sources)){
  void loadAsync(name,{uri:asset,display:FontDisplay.SWAP}).then(()=>{if(active)setFaces(previous=>new Set([...previous,name]));}).catch(()=>{/* Readable system fallback; no authentication/startup gate or automatic retry. */});
 }return()=>{active=false;};},[]);
 return <FontFaces.Provider value={faces}>{children}</FontFaces.Provider>;
}
