import {useEffect,useRef,useState,type ReactNode} from 'react';
import {StyleSheet,View,useWindowDimensions,type LayoutRectangle} from 'react-native';
import Animated,{cancelAnimation,Easing,interpolateColor,useAnimatedStyle,useSharedValue,withTiming} from 'react-native-reanimated';
import {LinearGradient} from 'expo-linear-gradient';
import {CheckCircle2,Film,SlidersHorizontal,Sparkles,Tv,X} from 'lucide-react-native';
import {visual as v} from '@/config/visual';
import {BrandIcon} from './brand/BrandIcon';
import {Wordmark} from './brand/Wordmark';
import {MotionPressable,useReducedMotion} from './Motion';
import {Text} from './Typography';
import {AnimatedText} from './AnimatedTypography';
import type {VaultCategory} from '@/services/vault-categories';

export type VaultView='matches'|'unwatched'|'watched';
type Category=VaultCategory|'all';
export const vaultViews=[{key:'matches',label:'Match'},{key:'unwatched',label:'Da guardare'},{key:'watched',label:'Guardati'}] as const;
type Option<K extends string>={key:K;label:string;icon?:(color:string)=>ReactNode;count?:number};
const transition={duration:270,easing:Easing.out(Easing.cubic)};

function SegmentLabel({active,label,count,showIcon,icon,fallback}:{active:boolean;label:string;count?:number;showIcon:boolean;icon?:Option<string>['icon'];fallback:boolean}){
 const reduced=useReducedMotion(),progress=useSharedValue(Number(active&&!fallback));
 useEffect(()=>{
  const next=Number(active&&!fallback);
  progress.value=reduced?next:withTiming(next,transition);
  return()=>cancelAnimation(progress);
 },[active,fallback,progress,reduced]);
 const color=useAnimatedStyle(()=>({color:interpolateColor(progress.value,[0,1],[v.colors.text,v.colors.onAccent])}));
 const textColor=active&&!fallback?v.colors.onAccent:v.colors.text;
 return <>{showIcon&&icon?.(textColor)}<Animated.View style={{flexShrink:1}}>
  <AnimatedText style={[s.segmentLabel,color]}>{label}</AnimatedText>
  </Animated.View>{count!==undefined&&<View style={[s.count,active&&!fallback&&s.countActive]}>
   <Text style={[s.countText,active&&!fallback&&s.countTextActive]}>{count}</Text>
  </View>}</>;
}

export function VaultSegment<K extends string>({label,active,options,onChange,testID,compact=false}:{label:string;active:K;options:readonly Option<K>[];onChange:(value:K)=>void;testID?:string;compact?:boolean}){
 const reduced=useReducedMotion(),{width,fontScale}=useWindowDimensions();
 const [layouts,setLayouts]=useState<Partial<Record<K,LayoutRectangle>>>({});
 const x=useSharedValue(0),pillWidth=useSharedValue(0),previous=useRef<K>();
 const selected=layouts[active],wrap=fontScale>1.3;
 useEffect(()=>{
  if(!selected)return;
  const animate=previous.current!==undefined&&previous.current!==active&&!reduced&&!wrap;
  x.value=animate?withTiming(selected.x,transition):selected.x;
  pillWidth.value=animate?withTiming(selected.width,transition):selected.width;
  previous.current=active;
  return()=>{cancelAnimation(x);cancelAnimation(pillWidth);};
 },[active,pillWidth,reduced,selected,wrap,x]);
 const style=useAnimatedStyle(()=>({width:pillWidth.value,transform:[{translateX:x.value}]}));
 const hasIndicator=!!selected&&!wrap;
 return <View testID={testID} accessibilityRole="tablist" accessibilityLabel={label} style={[s.segment,compact&&s.compact,wrap&&s.wrap]}>
  {hasIndicator&&<Animated.View testID={testID&&testID+'-indicator'} pointerEvents="none" aria-hidden style={[s.indicator,style]}/>}
  {options.map(option=>{
   const selected=option.key===active,showCount=!compact&&!wrap&&width>=390;
   return <MotionPressable key={option.key} accessibilityRole="tab" accessibilityState={{selected}} aria-selected={selected}
    accessibilityLabel={option.label+(option.count===undefined?'':', '+option.count+(option.count===1?' titolo':' titoli'))}
    onLayout={event=>{const next=event.nativeEvent.layout;setLayouts(old=>old[option.key]?.x===next.x&&old[option.key]?.width===next.width?old:{...old,[option.key]:next});}}
    onPress={()=>onChange(option.key)} style={[s.tab,wrap&&s.wrapTab,selected&&!hasIndicator&&s.fallback]} contentStyle={s.tabContent}>
    <SegmentLabel active={selected} label={option.label} count={showCount?option.count:undefined}
     showIcon={width>=360&&!wrap&&!showCount} icon={option.icon} fallback={!hasIndicator}/>
   </MotionPressable>;
  })}
 </View>;
}

const sectionIcons={
 matches:(color:string)=><Sparkles size={16} color={color} aria-hidden/>,
 unwatched:(color:string)=><BrandIcon name="vault" size={16} color={color}/>,
 watched:(color:string)=><CheckCircle2 size={16} color={color} aria-hidden/>,
};
export function VaultHeader({view,onView,counts,category,categoryOptions,onCategory,onFilter,status}:{view:VaultView;onView:(view:VaultView)=>void;
 counts:Partial<Record<VaultView,number>>;category:Category;categoryOptions:readonly {key:Category;label:string}[];
 onCategory:(category:Category)=>void;onFilter:()=>void;status?:ReactNode}){
 const type=categoryOptions.find(item=>item.key===category);
 const activeFilter=view==='watched'&&category!=='all';
 return <View style={s.header}>
  <LinearGradient pointerEvents="none" colors={['#212B15','#0D1212',v.colors.background]} start={{x:0.1,y:0}} end={{x:0.8,y:1}} style={s.light}/>
  <View style={s.brandRow}>
   <Wordmark width={82}/>
   {view==='watched'&&<MotionPressable accessibilityRole="button" accessibilityLabel={activeFilter?'Filtra Guardati, un filtro attivo':'Filtra Guardati'}
    onPress={onFilter} style={[s.filter,activeFilter&&s.filterActive]}><SlidersHorizontal size={20} strokeWidth={1.7} color={activeFilter?v.colors.accent:v.colors.text}/>
    {activeFilter&&<View pointerEvents="none" aria-hidden style={s.dot}/>}
   </MotionPressable>}
  </View>
  <Text accessibilityRole="header" style={s.title}>Vault</Text>
  <VaultSegment testID="vault-segment" label="Sezioni del Vault" active={view} onChange={onView}
   options={vaultViews.map(option=>({...option,count:counts[option.key],icon:sectionIcons[option.key]}))}/>
  {view==='watched'&&<VaultSegment compact label="Categoria dei Guardati" active={category} onChange={onCategory}
   options={categoryOptions.filter(option=>option.key==='all'||option.key==='movie'||option.key==='tv').map(option=>({...option,
    icon:option.key==='movie'?(color:string)=><Film size={14} color={color}/>:option.key==='tv'?(color:string)=><Tv size={14} color={color}/>:undefined}))}/>}
  {activeFilter&&type&&<MotionPressable accessibilityRole="button" accessibilityLabel={'Rimuovi filtro '+type.label}
    onPress={()=>onCategory('all')} style={s.activeFilter} contentStyle={s.filterChip}>
   <Text style={s.activeLabel}>{type.label}</Text><X size={14} color={v.colors.accent} aria-hidden/>
  </MotionPressable>}
  {status}
 </View>;
}

const s=StyleSheet.create({
 header:{gap:14,paddingTop:6,marginBottom:5},
 light:{position:'absolute',top:-20,left:-16,right:-16,height:215,borderBottomLeftRadius:40,borderBottomRightRadius:40},
 brandRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44},
 filter:{width:44,height:44,borderRadius:22,justifyContent:'center',backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder},
 filterActive:{borderColor:'#6C7E38'},
 dot:{width:6,height:6,position:'absolute',top:-6,right:-6,borderRadius:3,backgroundColor:v.colors.accent},
 title:{color:v.colors.text,fontSize:35,lineHeight:42,fontWeight:'700'},
 segment:{flexDirection:'row',alignItems:'center',padding:3,gap:2,borderRadius:26,backgroundColor:v.colors.surface,borderWidth:1,borderColor:v.colors.subtleBorder},
 compact:{alignSelf:'flex-start',maxWidth:'100%',backgroundColor:'#101416'},
 wrap:{flexWrap:'wrap',borderRadius:18},
 indicator:{position:'absolute',left:0,top:3,bottom:3,borderRadius:24,backgroundColor:v.colors.accent,borderWidth:1,borderColor:'#DBF489'},
 tab:{flexGrow:1,flexShrink:1,minWidth:44,minHeight:44,borderRadius:24,justifyContent:'center'},
 wrapTab:{flexShrink:0,minWidth:90},
 tabContent:{minHeight:44,flexDirection:'row',gap:5,paddingHorizontal:7,paddingVertical:7},
 fallback:{backgroundColor:'#273317',borderColor:'#52633A',borderWidth:1},
 segmentLabel:{fontFamily:v.font,color:v.colors.text,fontSize:12,lineHeight:17,fontWeight:'700',textAlign:'center'},
 count:{minWidth:18,minHeight:18,paddingHorizontal:4,alignItems:'center',justifyContent:'center',borderRadius:9,backgroundColor:v.colors.raised},
 countActive:{backgroundColor:'#18230A'},
 countText:{color:v.colors.muted,fontSize:10,lineHeight:15,fontWeight:'700'},
 countTextActive:{color:v.colors.accent},
 activeFilter:{alignSelf:'flex-start',minHeight:44,justifyContent:'center',backgroundColor:'#202A18',borderRadius:23,borderWidth:1,borderColor:'#47562D'},
 filterChip:{paddingHorizontal:11,gap:6},
 activeLabel:{color:v.colors.accent,fontSize:13,fontWeight:'700'},
});
