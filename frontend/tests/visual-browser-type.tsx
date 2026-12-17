// Test-only text magnification, independent of Expo's RN-web import rewriting.
import {forwardRef,createContext} from 'react';
import {StyleSheet} from 'react-native';
// @ts-ignore JS primitives confined to this standalone test entry.
import {Text as RealText,TextInput as RealInput} from 'react-native-web';
import {useWindowDimensions} from './motion-fixtures/native';
import {visual as v} from '../config/visual';
export const FontFaces=createContext<ReadonlySet<string>>(new Set());
function enlarged(style:any,scale:number){const flat=StyleSheet.flatten(style)??{};return [style,scale===1?undefined:{fontSize:(typeof flat.fontSize==='number'?flat.fontSize:14)*scale,...(typeof flat.lineHeight==='number'?{lineHeight:flat.lineHeight*scale}:{})}];}
export const Text=forwardRef<any,any>((props,ref)=>{const {fontScale}=useWindowDimensions();return <RealText {...props} ref={ref} style={[...enlarged(props.style,fontScale),{fontFamily:v.font}]}/>;});
export const TextInput=forwardRef<any,any>((props,ref)=>{const {fontScale}=useWindowDimensions();return <RealInput {...props} ref={ref} style={[...enlarged(props.style,fontScale),{fontFamily:v.font}]}/>;});
