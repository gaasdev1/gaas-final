import {useEffect,useRef} from 'react';
import {Animated,View,type ViewProps} from 'react-native';
import {visual as v} from '@/config/visual';
import {Text} from './Typography';

export function ChatMessageEntry({enabled,children,style,...props}:ViewProps&{enabled:boolean}){
 const progress=useRef(new Animated.Value(enabled?0:1)).current;
 useEffect(()=>{progress.stopAnimation();if(!enabled){progress.setValue(1);return;}const animation=Animated.timing(progress,{toValue:1,duration:150,useNativeDriver:true});animation.start();return()=>animation.stop();},[enabled,progress]);
 // Text is opaque on its first layout; animation never gates message visibility.
 return <Animated.View {...props} style={[style,{transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[6,0]})},{scale:progress.interpolate({inputRange:[0,1],outputRange:[.985,1]})}]}]}>{children}</Animated.View>;
}

export function ChatWaiting({motion,label}:{motion:boolean;label:string}){
 const progress=useRef(new Animated.Value(0)).current;
 useEffect(()=>{if(!motion)return;const loop=Animated.loop(Animated.timing(progress,{toValue:1,duration:900,useNativeDriver:true}));loop.start();return()=>{loop.stop();progress.stopAnimation();};},[motion,progress]);
 return <View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:8,padding:4}}><View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{flexDirection:'row',gap:4}}>{[0,1,2].map(dot=><Animated.View key={'dot-'+dot} style={{width:5,height:5,borderRadius:3,backgroundColor:v.colors.muted,opacity:motion?progress.interpolate({inputRange:[0,.33,.66,1],outputRange:dot===0?[1,.35,.35,1]:dot===1?[.35,1,.35,.35]:[.35,.35,1,.35]}):.7}}/>)}</View><Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:14,lineHeight:21}}>{label}</Text></View>;
}
