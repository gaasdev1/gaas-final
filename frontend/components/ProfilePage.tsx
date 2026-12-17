import {type ReactNode,useState} from 'react';
import {View,useWindowDimensions} from 'react-native';
import {SafeAreaView,useSafeAreaInsets} from 'react-native-safe-area-context';
import Animated,{useSharedValue,useAnimatedScrollHandler,useAnimatedStyle,type SharedValue} from 'react-native-reanimated';
import {useReducedMotion} from './Motion';
import {profileHeaderGeometry,collapseProgress,type ProfileHeaderGeometry} from '@/services/profile-motion';
import {visual as v} from '@/config/visual';

export type ProfileHeaderMotion={offset:SharedValue<number>;geometry:ProfileHeaderGeometry};
export function ProfilePage({name,resume=false,header,children}:{name:string;resume?:boolean;header:(motion?:ProfileHeaderMotion)=>ReactNode;children:ReactNode}){
 const window=useWindowDimensions(),insets=useSafeAreaInsets(),[width,setWidth]=useState(window.width-insets.left-insets.right),reduced=useReducedMotion();
 const offset=useSharedValue(0),geometry=profileHeaderGeometry(width,window.fontScale,name,resume);
 const collapses=!reduced&&window.fontScale<=1.3;
 const onScroll=useAnimatedScrollHandler(event=>{offset.value=Math.max(0,event.contentOffset.y);});
 const headerStyle=useAnimatedStyle(()=>({height:geometry.expanded-collapseProgress(offset.value,geometry.distance)*geometry.distance}));
 return <SafeAreaView testID="profile-live-fix" edges={['top','left','right']} style={{flex:1,minHeight:0,backgroundColor:v.colors.background}} onLayout={event=>setWidth(event.nativeEvent.layout.width-insets.left-insets.right)}>
  <Animated.ScrollView testID="profile-scroll" style={{flex:1,minHeight:0}} scrollEventThrottle={16} onScroll={collapses?onScroll:undefined} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:24}}>
   {collapses?<View style={{height:geometry.expanded}}/>:<View style={{width:'100%',maxWidth:620,alignSelf:'center'}}>{header()}</View>}
   <View style={{width:'100%',maxWidth:620,alignSelf:'center',paddingHorizontal:20,paddingTop:12,gap:24}}>{children}</View>
  </Animated.ScrollView>
  {collapses&&<Animated.View testID="profile-header" pointerEvents="box-none" style={[{position:'absolute',top:insets.top,width:geometry.width,maxWidth:620,alignSelf:'center',overflow:'hidden',zIndex:2,backgroundColor:v.colors.background},headerStyle]}>{header({offset,geometry})}</Animated.View>}
 </SafeAreaView>;
}
