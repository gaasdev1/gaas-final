import {useMemo,useRef,useState} from 'react';
import {View,Pressable,PanResponder,StyleSheet} from 'react-native';
import {Text,TextInput} from './Typography';
import {visual as v} from '@/config/visual';
import {catalogFilterError,type CatalogFilters} from '@/services/catalog-filters';

function Slider({label,min,max,step,value,onChange,disabled=false,lower=min,upper=max}:{label:string;min:number;max:number;step:number;value:number;onChange:(n:number)=>void;disabled?:boolean;lower?:number;upper?:number}){
 const live=useRef({value,onChange,disabled,lower,upper});live.current={value,onChange,disabled,lower,upper};
 const [width,setWidth]=useState(1),start=useRef(value);
 const update=(n:number)=>{const x=live.current;if(!x.disabled)x.onChange(Math.max(x.lower,Math.min(x.upper,Math.round(n/step)*step)));};
 const pan=useMemo(()=>PanResponder.create({onStartShouldSetPanResponder:()=>!live.current.disabled,onMoveShouldSetPanResponder:(_,g)=>!live.current.disabled&&Math.abs(g.dx)>Math.abs(g.dy),onPanResponderGrant:()=>{start.current=live.current.value;update(start.current);},onPanResponderMove:(_,g)=>update(start.current+g.dx/Math.max(1,width)*(max-min))}),[width,min,max,step]);
 const keyProps:any={'aria-valuemin':lower,'aria-valuemax':upper,'aria-valuenow':value,'aria-valuetext':String(value),onKeyDown:(event:any)=>{const key=event.nativeEvent?.key??event.key;const next=key==='Home'?lower:key==='End'?upper:key==='ArrowRight'||key==='ArrowUp'?value+step:key==='ArrowLeft'||key==='ArrowDown'?value-step:undefined;if(next!==undefined){event.preventDefault?.();update(next);}}};
 return <View style={s.rail} onLayout={e=>setWidth(e.nativeEvent.layout.width)} pointerEvents="box-none"><View pointerEvents="none" style={s.line}/><View {...pan.panHandlers} {...keyProps} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{min:lower,max:upper,now:value,text:String(value)}} accessibilityState={{disabled}} accessibilityActions={[{name:'increment'},{name:'decrement'}]} onAccessibilityAction={e=>update(value+(e.nativeEvent.actionName==='increment'?step:-step))} focusable style={[s.thumb,{left:Math.max(0,Math.min(100,(value-min)/(max-min)*100))+'%' as any}]}><View style={s.dot}/></View></View>;
}

export function CatalogFilterControls({value,onChange,disabled=false}:{value:CatalogFilters;onChange:(v:CatalogFilters)=>void;disabled?:boolean}){
 const min=Number.isFinite(value.min_year)?value.min_year!:1900,max=Number.isFinite(value.max_year)?value.max_year!:2100;
 const patch=(v:CatalogFilters)=>onChange({...value,...v});const error=catalogFilterError(value);
 return <View style={s.section}>
  <Text style={s.title}>Anno di uscita</Text>
  <View style={s.dual}><Slider label="Anno minimo" min={1900} max={2100} step={1} value={min} upper={Math.max(1900,Math.min(2100,max))} disabled={disabled} onChange={min_year=>patch({min_year})}/><View style={StyleSheet.absoluteFill} pointerEvents="box-none"><Slider label="Anno massimo" min={1900} max={2100} step={1} value={max} lower={Math.max(1900,Math.min(2100,min))} disabled={disabled} onChange={max_year=>patch({max_year})}/></View></View>
  <View style={s.fields}>{(['min_year','max_year'] as const).map((key,i)=><View key={key} style={{flex:1,gap:4}}><Text style={s.caption}>{i?'Massimo':'Minimo'}</Text><TextInput accessibilityLabel={i?'Anno massimo: campo':'Anno minimo: campo'} keyboardType="number-pad" value={value[key]==null?'':String(value[key])} placeholder="Qualsiasi" placeholderTextColor={v.colors.muted} editable={!disabled} onChangeText={text=>patch({[key]:text===''?null:Number(text)})} style={s.input}/></View>)}</View>
  <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>patch({min_year:null,max_year:null})} style={s.reset}><Text style={s.link}>Qualsiasi anno</Text></Pressable>
  <Text style={s.title}>Voto minimo del pubblico</Text><Text accessibilityLiveRegion="polite" style={s.caption}>{value.min_public_rating==null?'Nessuna soglia':value.min_public_rating.toFixed(1)+' / 10'}</Text>
  <Slider label="Voto minimo del pubblico" min={0} max={10} step={.5} value={Number.isFinite(value.min_public_rating)?value.min_public_rating!:0} disabled={disabled} onChange={min_public_rating=>patch({min_public_rating})}/>
  <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>patch({min_public_rating:null})} style={s.reset}><Text style={s.link}>Nessuna soglia</Text></Pressable>
  <Text style={s.caption}>Fonte voto: TMDB, scala 0–10. È il voto del pubblico, non la compatibilità GAAS. Con una soglia attiva, anche 0, i titoli senza voto verificabile sono esclusi.</Text>
  {!!error&&<Text accessibilityRole="alert" style={[s.caption,{color:v.colors.discard}]}>{error}</Text>}
 </View>;
}
const s=StyleSheet.create({section:{gap:8},title:{fontFamily:v.font,fontSize:16,color:v.colors.text,fontWeight:'700'},caption:{fontFamily:v.font,fontSize:13,lineHeight:19,color:v.colors.muted},fields:{flexDirection:'row',gap:12},input:{fontFamily:v.font,color:v.colors.text,minHeight:44,padding:10,borderWidth:1,borderColor:v.colors.border,borderRadius:10,backgroundColor:v.colors.raised},dual:{height:44},rail:{height:44,marginHorizontal:22,justifyContent:'center'},line:{height:3,backgroundColor:v.colors.border,borderRadius:2},thumb:{position:'absolute',width:44,height:44,marginLeft:-22,alignItems:'center',justifyContent:'center'},dot:{width:22,height:22,borderRadius:11,backgroundColor:v.colors.accent,borderWidth:2,borderColor:v.colors.background},reset:{minHeight:40,justifyContent:'center',alignSelf:'flex-start'},link:{fontFamily:v.font,fontSize:13,color:v.colors.accent}});
