import {useEffect,useRef} from 'react';
import {Animated,View,type StyleProp,type ViewStyle} from 'react-native';
import {Sparkles} from 'lucide-react-native';
import {useIsFocused} from '@react-navigation/native';
import {useReducedMotion} from './Motion';
export function PresentationPop({event,children,active=true,style}:{event:number;children:React.ReactNode;active?:boolean;style?:StyleProp<ViewStyle>}){
 const reduced=useReducedMotion(),focused=useIsFocused(),progress=useRef(new Animated.Value(1)).current,played=useRef(0);
 useEffect(()=>{progress.stopAnimation();if(!event||!active||!focused||played.current===event){progress.setValue(1);return;}played.current=event;if(reduced){progress.setValue(1);return;}progress.setValue(0);const a=Animated.sequence([Animated.timing(progress,{toValue:1.08,duration:180,useNativeDriver:true}),Animated.spring(progress,{toValue:1,damping:16,stiffness:220,mass:.7,useNativeDriver:true})]);a.start();return()=>a.stop();},[event,reduced,active,focused,progress]);
 return <View style={[{position:'relative'},style]}><Animated.View style={{transform:[{scale:progress.interpolate({inputRange:[0,1,1.08],outputRange:[.92,1,1.025]})}]}}>{children}</Animated.View>{event>0&&!reduced&&<Animated.View pointerEvents="none" accessibilityElementsHidden style={{position:'absolute',right:8,top:8,opacity:progress.interpolate({inputRange:[0,.6,1,1.08],outputRange:[0,1,0,0]})}}><Sparkles color="#D6FF44" size={22}/></Animated.View>}</View>;
}
