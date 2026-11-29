import {createContext,forwardRef,useContext} from 'react';
import {Text as NativeText,TextInput as NativeInput,StyleSheet,type TextProps,type TextInputProps,type TextStyle} from 'react-native';
import {visual as v} from '@/config/visual';
import {textFace} from '@/config/typography';

export const FontFaces=createContext<ReadonlySet<string>>(new Set());
function useFace(style:TextProps['style']){
 const loaded=useContext(FontFaces),flat=StyleSheet.flatten(style)??{},face=textFace(flat.fontWeight,flat.fontFamily===v.fonts.match);
 return {fontFamily:loaded.has(face.family)?face.family:v.font,fontWeight:loaded.has(face.family)?'400':face.weight} as TextStyle;
}
// Keep native accessibility, scaling, selection, refs and input behaviour intact.
export const Text=forwardRef<NativeText,TextProps>(function Text({style,...props},ref){const face=useFace(style);return <NativeText ref={ref} {...props} style={[style,face]}/>;});
export const TextInput=forwardRef<NativeInput,TextInputProps>(function TextInput({style,...props},ref){const face=useFace(style);return <NativeInput ref={ref} {...props} style={[style,face]}/>;});
