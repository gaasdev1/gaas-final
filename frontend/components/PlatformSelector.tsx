import {Text} from '@/components/Typography';
import {MotionChoice} from './MotionChoice';
import {useState} from 'react';
import {View} from 'react-native';
import {Chip,QuietAction,uiStyles as s} from './MobileUI';
import {PlatformLogo} from './PlatformLogo';
import {featured,platformGroups,platformName,togglePlatform,type PlatformChoice} from '@/config/platforms';
export function PlatformSelector({platforms,selected,onChange,disabled=false,animated=false,showEmptyHint=true,region=platforms[0]?.region??'IT'}:{platforms:PlatformChoice[];selected:string[];onChange:(ids:string[])=>void;disabled?:boolean;animated?:boolean;showEmptyHint?:boolean;region?:string}){
 const [expanded,setExpanded]=useState(false);const {main,other}=platformGroups(platforms,selected,region);
 const render=(p:PlatformChoice)=>{
  const Option=animated?MotionChoice:Chip;
  const label=platformName(p);
  return <View key={p.id} style={{maxWidth:'100%',gap:2}}>
   <Option label={label} icon={<PlatformLogo name={label} url={p.logo_url} size={24}/>} selected={selected.includes(p.id)} disabled={disabled} onPress={()=>onChange(togglePlatform(selected,p.id))}/>
   {(p.verified_offer_count??0)===0&&<Text style={s.muted}>Nessuna offerta verificata per {region}</Text>}
  </View>;
 };
 const unavailable=featured.filter(p=>!platforms.some(row=>row.featured_key===p.key));
 return <View style={{gap:8}}><View style={s.wrap}>{main.map(render)}</View>{!expanded&&other.some(p=>selected.includes(p.id))&&<><Text style={s.muted}>Altre opzioni selezionate</Text><View style={s.wrap}>{other.filter(p=>selected.includes(p.id)).map(render)}</View></>}
 {(other.length>0||unavailable.length>0)&&<QuietAction disabled={disabled} compact label={expanded?'Mostra meno':'Altre opzioni'} onPress={()=>setExpanded(x=>!x)}/>}
 {expanded&&<><Text style={s.muted}>Canali, store e altri servizi</Text><View style={s.wrap}>{other.map(render)}</View>{unavailable.map(p=><Text key={p.key} style={s.muted}>{p.label} · Nessuna offerta verificata per {region}</Text>)}</>}
 {showEmptyHint&&!selected.length&&<Text style={s.muted}>Nessuna selezione: qualsiasi piattaforma.</Text>}</View>;
}
