// Isolated browser fixture only: does not emulate physical iPhone safe areas.
import {View} from 'react-native';
import type {ReactNode} from 'react';
export {View as SafeAreaView} from 'react-native';
export const SafeAreaProvider=({children}:{children:ReactNode})=><View style={{flex:1,minHeight:0}}>{children}</View>;
export const useSafeAreaInsets=()=>({top:0,right:0,bottom:0,left:0});
