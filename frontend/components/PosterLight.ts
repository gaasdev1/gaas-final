import {StyleSheet} from 'react-native';
import {visual as v} from '@/config/visual';

export const posterRadius=24;

export const posterLight=StyleSheet.create({
 rim:{
  ...StyleSheet.absoluteFillObject,
  borderRadius:posterRadius,
  borderWidth:1.25,
  borderColor:v.colors.accent,
  borderTopColor:'#E0E4CC',
  borderLeftColor:'#B9C39D',
  borderRightColor:'#CADF88',
 },
 halo:{
  ...StyleSheet.absoluteFillObject,
  borderRadius:posterRadius,
  shadowColor:v.colors.accent,
  shadowOpacity:.5,
  shadowRadius:14,
  shadowOffset:{width:0,height:1},
  backgroundColor:v.colors.surface,
 },
});
