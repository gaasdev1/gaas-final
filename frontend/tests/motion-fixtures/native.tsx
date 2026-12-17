// Test-only large-text adapter. Ordinary exports never resolve this module.
import {forwardRef,useSyncExternalStore} from 'react';
// @ts-ignore react-native-web is JS; production components keep React Native types.
import * as Base from 'react-native-web';
// @ts-ignore JS re-export confined to the interactive fixture.
export {AccessibilityInfo,Alert,Animated,Appearance,AppRegistry,AppState,BackHandler,Clipboard,Dimensions,Easing,I18nManager,Keyboard,InteractionManager,LayoutAnimation,Linking,NativeEventEmitter,NativeModules,PanResponder,PixelRatio,Platform,Share,StyleSheet,UIManager,Vibration,ActivityIndicator,Button,CheckBox,FlatList,Image,ImageBackground,KeyboardAvoidingView,Modal,Picker,Pressable,ProgressBar,RefreshControl,SafeAreaView,ScrollView,SectionList,StatusBar,Switch,TextInput,Touchable,TouchableHighlight,TouchableNativeFeedback,TouchableOpacity,TouchableWithoutFeedback,View,VirtualizedList,YellowBox,LogBox,DeviceEventEmitter,useColorScheme,useLocaleContext,findNodeHandle,processColor,unstable_createElement} from 'react-native-web';
let scale=1;const listeners=new Set<()=>void>();
export const setFixtureTextScale=(next:number)=>{scale=next;listeners.forEach(fn=>fn());};
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);};
export function useWindowDimensions(){const dimensions=Base.useWindowDimensions(),fontScale=useSyncExternalStore(subscribe,()=>scale,()=>1);return {...dimensions,fontScale};}
export default useWindowDimensions;
export const Text=forwardRef<any,any>((props,ref)=>{const fontScale=useSyncExternalStore(subscribe,()=>scale,()=>1),style=Base.StyleSheet.flatten(props.style)??{};return <Base.Text {...props} ref={ref} style={[props.style,fontScale===1?undefined:{fontSize:(typeof style.fontSize==='number'?style.fontSize:14)*fontScale,...(typeof style.lineHeight==='number'?{lineHeight:style.lineHeight*fontScale}:{})}]}/>;});
