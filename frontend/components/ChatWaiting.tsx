import {useEffect,useRef} from 'react';
import {Animated,View,type ViewProps} from 'react-native';
import {visual as v} from '@/config/visual';
import {Text} from './Typography';
import {PlayRelay} from './brand/PlayRelay';

export function ChatMessageEntry({enabled,children,style,...props}:ViewProps&{enabled:boolean}){
 const progress=useRef(new Animated.Value(enabled?0:1)).current;
 useEffect(()=>{progress.stopAnimation();if(!enabled){progress.setValue(1);return;}const animation=Animated.timing(progress,{toValue:1,duration:150,useNativeDriver:true});animation.start();return()=>animation.stop();},[enabled,progress]);
 // Text is opaque on its first layout; animation never gates message visibility.
 return <Animated.View {...props} style={[style,{transform:[{translateY:progress.interpolate({inputRange:[0,1],outputRange:[6,0]})},{scale:progress.interpolate({inputRange:[0,1],outputRange:[.985,1]})}]}]}>{children}</Animated.View>;
}

export function ChatWaiting({motion,label,useMark=true}:{motion:boolean;label:string;useMark?:boolean}){
 return <View accessibilityLiveRegion="polite" style={{flexDirection:'row',alignItems:'center',gap:8,padding:4}}>{useMark&&<View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><PlayRelay pending motion={motion} size={10} label={label}/></View>}<Text style={{fontFamily:v.font,color:v.colors.muted,fontSize:14,lineHeight:21}}>{label}</Text></View>;
}
