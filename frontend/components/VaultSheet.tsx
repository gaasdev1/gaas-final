import {useEffect,useMemo,useRef,type ReactNode} from 'react';
import {Modal,View,Pressable,PanResponder,KeyboardAvoidingView,Platform,useWindowDimensions} from 'react-native';
import Animated,{useAnimatedStyle,withTiming,withSpring,cancelAnimation,useSharedValue,runOnJS,type SharedValue} from 'react-native-reanimated';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useIsFocused} from '@react-navigation/native';
import {X} from 'lucide-react-native';
import {MotionTransition,useReducedMotion} from './Motion';
import {vaultSheetFrame,vaultSheetDismiss,vaultSheetSpring} from '@/services/vault-motion';
import {visual as v} from '@/config/visual';
export function VaultDepth({progress,open,children}:{progress:SharedValue<number>;open:boolean;children:ReactNode}){
 const reduced=useReducedMotion(),style=useAnimatedStyle(()=>{const f=vaultSheetFrame(progress.value,0,reduced);return {transform:[{scale:f.scale}],borderRadius:f.radius};});
 return <Animated.View testID="vault-depth" pointerEvents={open?'none':'auto'} accessibilityElementsHidden={open} importantForAccessibility={open?'no-hide-descendants':'auto'} aria-hidden={open} style={[{flex:1,minHeight:0,overflow:'hidden'},style]}>{children}</Animated.View>;
}
export function VaultSheet({progress,onClose,children,variant='detail'}:{progress:SharedValue<number>;onClose:()=>void;children:ReactNode|((dismiss:()=>void)=>ReactNode);variant?:'detail'|'filters'|'actions'}){
 const reduced=useReducedMotion(),focused=useIsFocused(),insets=useSafeAreaInsets(),{height}=useWindowDimensions(),drag=useSharedValue(0),closing=useRef(false),closed=useRef(false),callback=useRef(onClose);callback.current=onClose;
 const finish=()=>{if(closed.current)return;closed.current=true;callback.current();};
 const close=()=>{if(closing.current)return;closing.current=true;cancelAnimation(progress);cancelAnimation(drag);if(reduced){drag.value=0;progress.value=0;finish();return;}drag.value=withTiming(0,{duration:240});progress.value=withTiming(0,{duration:240},done=>{if(done)runOnJS(finish)();});};
 const closeNow=useRef(close);closeNow.current=close;
 useEffect(()=>{progress.value=reduced?1:withTiming(1,{duration:350});return()=>{cancelAnimation(progress);cancelAnimation(drag);progress.value=0;};},[]);
 useEffect(()=>{if(reduced){cancelAnimation(progress);cancelAnimation(drag);drag.value=0;if(closing.current){progress.value=0;finish();}else progress.value=1;}},[reduced]);
 useEffect(()=>{if(!focused){cancelAnimation(progress);progress.value=0;finish();}},[focused]);
 const gesture=useMemo(()=>PanResponder.create({onStartShouldSetPanResponder:()=>!closing.current,onMoveShouldSetPanResponderCapture:(_,g)=>!closing.current&&g.dy>8&&g.dy>Math.abs(g.dx)*1.4,onMoveShouldSetPanResponder:(_,g)=>!closing.current&&g.dy>8&&g.dy>Math.abs(g.dx)*1.4,onPanResponderTerminationRequest:()=>true,onPanResponderMove:(_,g)=>{drag.value=Math.max(0,g.dy);},onPanResponderRelease:(_,g)=>{if(vaultSheetDismiss(g.dy,g.vy))closeNow.current();else drag.value=reduced?0:withSpring(0,vaultSheetSpring);},onPanResponderTerminate:()=>{drag.value=reduced?0:withSpring(0,vaultSheetSpring);}}),[reduced]);
 const sheet=useAnimatedStyle(()=>({transform:[{translateY:reduced?0:(1-progress.value)*height+drag.value}]}));
 const backdrop=useAnimatedStyle(()=>({opacity:vaultSheetFrame(progress.value,0,reduced).overlay}));
 const body=useAnimatedStyle(()=>({transform:[{translateY:reduced?0:(1-progress.value)*10}]}));
 return <Modal visible transparent animationType="none" onRequestClose={close}>
 <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1,justifyContent:'flex-end',paddingTop:Math.max(12,insets.top)}}>
  <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,left:0,right:0,bottom:0,backgroundColor:'#000'},backdrop]}/>
  <Pressable testID="vault-sheet-backdrop" accessible={false} focusable={false} tabIndex={-1} aria-hidden onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
  <Animated.View testID="vault-sheet" accessibilityViewIsModal style={[{width:'100%',maxWidth:640,alignSelf:'center',maxHeight:height-Math.max(12,insets.top),flexShrink:1,minHeight:0,borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:variant==='detail'?v.colors.background:'#12161A',borderWidth:1,borderColor:variant==='detail'?'#343942':'#53603E',paddingBottom:Math.max(10,insets.bottom)},sheet]}>
   <View style={{minHeight:54,justifyContent:'center',alignItems:'flex-end',paddingHorizontal:10}}>
    <View testID="vault-sheet-grip" {...gesture.panHandlers} aria-hidden
     style={{position:'absolute',top:0,bottom:0,left:'30%',right:'30%',alignItems:'center',justifyContent:'center',...(Platform.OS==='web'?{touchAction:'none' as const}:{})}}>
     <View pointerEvents="none" style={{width:36,height:4,borderRadius:2,backgroundColor:v.colors.subtleBorder}}/>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel="Chiudi scheda Vault" onPress={close}
     style={{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center',backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder}}>
     <X size={21} color={v.colors.text}/>
    </Pressable>
   </View>
   <Animated.View style={[{flexShrink:1,minHeight:0},body]}>
    <MotionTransition changeKey={variant} enabled={focused} style={{flexShrink:1,minHeight:0}}>
     {typeof children==='function'?children(close):children}
    </MotionTransition>
   </Animated.View>
  </Animated.View>
 </KeyboardAvoidingView></Modal>;
}
