import {useRef,useMemo,useLayoutEffect,useEffect,type ReactElement} from 'react';
import {FlatList,View} from 'react-native';
import Animated,{useSharedValue,useAnimatedStyle,withTiming,withSpring,cancelAnimation,type SharedValue} from 'react-native-reanimated';
import {useReducedMotion} from './Motion';
import {VaultPoster} from './VaultPoster';
import type {Content} from '@/types/content';
import {vaultIdentity,vaultSpring,clampVaultOffset,planVaultTransition,type VaultPlan as Plan,type VaultMemory as Memory,type VaultRect} from '@/services/vault-motion';
function Ghost({item,rect,origin,active,reduced,largeText}:{item:Content;rect:VaultRect;origin:VaultRect;active:SharedValue<number>;reduced:boolean;largeText:boolean}){
 const progress=useSharedValue(0);
 useEffect(()=>{progress.value=withTiming(1,{duration:180});return()=>cancelAnimation(progress);},[]);
 const style=useAnimatedStyle(()=>({opacity:!active.value||reduced?0:1-progress.value,transform:[{scale:1-.06*progress.value}]}));
 return <Animated.View testID="vault-exiting-card" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
  style={[{position:'absolute',left:rect.x-origin.x,top:rect.y-origin.y,width:rect.width},style]}>
  <VaultPoster item={item} width={rect.width} largeText={largeText}/>
 </Animated.View>;
}
function Tile({item,width,plan,active,reduced,onOpen,onRect,onRemove,onManage,removeBusy,isCurrent,featured,largeText}:{item:Content;width:number;plan:Plan;active:SharedValue<number>;reduced:boolean;onOpen:()=>void;onRect:(id:string,rect:VaultRect,offset:()=>{x:number;y:number})=>void;onRemove:(id:string)=>void;onManage?:()=>void;removeBusy?:boolean;isCurrent:()=>boolean;featured:boolean;largeText:boolean}){
 const ref=useRef<View>(null),id=vaultIdentity(item),x=useSharedValue(0),y=useSharedValue(0),scale=useSharedValue(1),opacity=useSharedValue(plan.changed&&!plan.oldIds.has(id)?.15:1),generation=useRef(0),applied=useRef('');
 const measure=()=>{const token=++generation.current;ref.current?.measureInWindow((left,top,w,h)=>{
  if(token!==generation.current||!isCurrent()||!w||!h)return;const rect={x:left,y:top,width:w,height:h};onRect(id,rect,()=>({x:active.value&&!reduced?x.value:0,y:active.value&&!reduced?y.value:0}));
  if(applied.current===plan.signature)return;applied.current=plan.signature;
  cancelAnimation(x);cancelAnimation(y);cancelAnimation(scale);cancelAnimation(opacity);
  if(!plan.changed||reduced||!active.value||Date.now()-plan.started>420){x.value=0;y.value=0;scale.value=1;opacity.value=1;return;}
  const previous=plan.previous.get(id);
  if(previous){x.value=previous.x-left;y.value=previous.y-top;opacity.value=1;scale.value=1;x.value=withSpring(0,vaultSpring);y.value=withSpring(0,vaultSpring);}
  else if(!plan.oldIds.has(id)){opacity.value=.15;scale.value=.94;opacity.value=withTiming(1,{duration:180});scale.value=withSpring(1,vaultSpring);}
  else {x.value=0;y.value=0;scale.value=1;opacity.value=1;}
 });};
 useLayoutEffect(()=>{measure();return()=>{generation.current++;cancelAnimation(x);cancelAnimation(y);cancelAnimation(scale);cancelAnimation(opacity);};},[plan.signature,reduced]);
 useEffect(()=>()=>onRemove(id),[id]);
 const style=useAnimatedStyle(()=>({opacity:!active.value||reduced?1:opacity.value,transform:[{translateX:!active.value||reduced?0:x.value},{translateY:!active.value||reduced?0:y.value},{scale:!active.value||reduced?1:scale.value}]}));
 return <View ref={ref} collapsable={false} onLayout={measure} style={{width}}>
  <Animated.View testID="vault-library-card" style={style}>
   <VaultPoster item={item} width={width} featured={featured} largeText={largeText} onOpen={onOpen} onManage={onManage} busy={removeBusy}/>
  </Animated.View>
 </View>;
}
export function VaultCollection({items,owner,view,ready,focused,columns,tileWidth,largeText,modalOpen,header,empty,onOpen,onManage,removeBusy}:{items:Content[];owner:string;view:string;ready:boolean;focused:boolean;columns:number;tileWidth:number;largeText:boolean;modalOpen:boolean;header:ReactElement;empty:ReactElement|null;onOpen:(item:Content)=>void;onManage?:(item:Content)=>void;removeBusy?:boolean}){
 const reduced=useReducedMotion(),root=useRef<View>(null),list=useRef<FlatList<Content>>(null),active=useSharedValue(0),viewport=useRef<VaultRect>({x:0,y:0,width:0,height:0}),offset=useRef(0),contentHeight=useRef(0),openedOffset=useRef(0),wasOpen=useRef(false);
 const readers=useRef(new Map<string,()=>{x:number;y:number}>());
 const memory=useRef<Memory>({owner,signature:'',ready:false,items:[],rects:new Map()});
 const signature=owner+'|'+view+'|'+columns+'|'+items.map(vaultIdentity).join(',');
 const featured=items.find(item=>item.match_chosen)?.match_session_id;
 const plan=useMemo<Plan>(()=>planVaultTransition(memory.current,items,owner,signature,ready,focused,viewport.current,new Map([...readers.current].map(([id,read])=>[id,read()]))),[signature]);
 const current=useRef(plan);current.current=plan;
 useLayoutEffect(()=>{if(memory.current.owner!==owner){memory.current.rects.clear();offset.current=0;}memory.current={owner,signature,ready,items,rects:memory.current.rects};active.value=focused&&!reduced&&plan.changed?1:0;},[signature,ready]);
 useEffect(()=>{if(reduced||!focused){active.value=0;plan.suppressed=true;}},[reduced,focused,plan.signature]);
 useEffect(()=>{const closing=wasOpen.current&&!modalOpen;if(modalOpen&&!wasOpen.current)openedOffset.current=offset.current;wasOpen.current=modalOpen;if(!closing||!focused)return;const frame=requestAnimationFrame(()=>{const target=clampVaultOffset(openedOffset.current,contentHeight.current,viewport.current.height);list.current?.scrollToOffset({offset:target,animated:false});});return()=>cancelAnimationFrame(frame);},[modalOpen,focused]);
 // Store positions in scroll coordinates. Translate only when planning a change.
 const record=(id:string,rect:VaultRect,read:()=>{x:number;y:number})=>{
  memory.current.rects.set(id,{...rect,y:rect.y+offset.current});
  readers.current.set(id,()=>{const delta=read();return {x:delta.x,y:delta.y-offset.current};});
 };
 const remove=(id:string)=>{memory.current.rects.delete(id);readers.current.delete(id);};
 const updateViewport=()=>root.current?.measureInWindow((x,y,width,height)=>{viewport.current={x,y,width,height};clamp();});
 const clamp=()=>{const next=clampVaultOffset(offset.current,contentHeight.current,viewport.current.height);if(next!==offset.current){active.value=0;offset.current=next;list.current?.scrollToOffset({offset:next,animated:false});}};
 return <View ref={root} collapsable={false} testID="vault-collection" onLayout={()=>{updateViewport();}} style={{flex:1,minHeight:0}}>
 <FlatList ref={list} testID="vault-list" key={columns} data={items} keyExtractor={vaultIdentity} numColumns={columns} initialNumToRender={6} maxToRenderPerBatch={6} windowSize={3} scrollEnabled={!modalOpen} showsVerticalScrollIndicator={false} scrollEventThrottle={16} onScrollBeginDrag={()=>{active.value=0;}} onScroll={event=>{const next=event.nativeEvent.contentOffset.y,delta=offset.current-next;offset.current=next;if(Math.abs(delta)>.5)active.value=0;}} onContentSizeChange={(_,height)=>{contentHeight.current=height;clamp();}} contentContainerStyle={{paddingHorizontal:14,paddingTop:8,paddingBottom:22,gap:11}} columnWrapperStyle={columns>1?{gap:10}:undefined} ListHeaderComponent={header} ListEmptyComponent={empty} renderItem={({item})=><Tile largeText={largeText} featured={!!featured&&item.match_session_id===featured} item={item} width={tileWidth} plan={plan} active={active} reduced={reduced} onOpen={()=>{openedOffset.current=offset.current;onOpen(item);}} onManage={onManage?()=>onManage(item):undefined} removeBusy={removeBusy} onRect={record} onRemove={remove} isCurrent={()=>current.current===plan}/>}/>
 {plan.changed&&!plan.suppressed&&!reduced&&focused&&plan.exits.map(({item,rect})=><Ghost largeText={largeText} key={vaultIdentity(item)} item={item} rect={rect} origin={viewport.current} active={active} reduced={reduced}/>)}
 </View>;
}
