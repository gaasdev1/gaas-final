import Svg,{Circle,Path,Rect,Ellipse,G} from 'react-native-svg';
import {View} from 'react-native';
export const avatars=[{id:'astronaut',name:'Astronauta',color:'#CADDF5'},{id:'detective',name:'Investigatore',color:'#D9B78A'},{id:'robot',name:'Robot',color:'#A5DCCB'},{id:'dragon',name:'Drago',color:'#BAA5E9'},{id:'explorer',name:'Esploratore',color:'#DFBE83'},{id:'popcorn',name:'Popcorn',color:'#F3DCA6'}] as const;
export type AvatarId=typeof avatars[number]['id'];
export const avatarId=(value?:string|null):AvatarId=>avatars.find(a=>'gaas-avatar:'+a.id===value)?.id??'astronaut';
// Six original lightweight vector characters. Shared proportions, distinct silhouettes.
export function CharacterAvatar({id,size=88}:{id:AvatarId;size?:number}){
 const color=avatars.find(a=>a.id===id)!.color;
 return <View accessible accessibilityLabel={avatars.find(a=>a.id===id)!.name} style={{width:size,height:size}}><Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
 <Rect x="2" y="2" width="96" height="96" rx="32" fill="#20282D"/>
 <Ellipse cx="50" cy="89" rx="30" ry="5" fill="#11171C"/>
 {id==='astronaut'?<G><Path d="M20 82Q22 64 50 64Q78 64 80 82" fill={color}/><Circle cx="50" cy="43" r="31" fill={color}/><Rect x="24" y="23" width="52" height="40" rx="20" fill="#233C50"/><Path d="M34 30Q42 24 53 27" fill="none" stroke="#ECF9FF" strokeWidth="4" strokeLinecap="round"/><Rect x="39" y="72" width="22" height="12" rx="4" fill="#D6FF44"/></G>:
 id==='detective'?<G><Path d="M19 86L29 65H71L81 86" fill="#8F7457"/><Path d="M34 67L50 85L66 67" fill="#E6CEAC"/><Rect x="29" y="30" width="42" height="43" rx="19" fill={color}/><Path d="M15 36H85L71 25L65 12H36L30 25Z" fill="#AD9275"/><Path d="M30 26H71" stroke="#352D31" strokeWidth="7"/></G>:
 id==='robot'?<G><Rect x="24" y="23" width="52" height="48" rx="15" fill={color}/><Rect x="31" y="35" width="38" height="22" rx="8" fill="#1F3F3A"/><Path d="M50 22V13" stroke={color} strokeWidth="5"/><Circle cx="50" cy="11" r="5" fill="#D6FF44"/><Rect x="31" y="74" width="38" height="13" rx="6" fill={color}/><Path d="M18 38V57M82 38V57" stroke={color} strokeWidth="8" strokeLinecap="round"/><Path d="M43 63H57" stroke="#3E7770" strokeWidth="3"/></G>:
 id==='dragon'?<G><Path d="M23 37L18 14L39 27M63 27L82 14L77 40" fill="#D6FF44"/><Path d="M24 37Q24 20 50 23Q80 24 78 52L87 66L72 78Q48 91 28 73Z" fill={color}/><Ellipse cx="52" cy="63" rx="24" ry="15" fill="#DBC9F5"/><Path d="M39 79L31 88H73L65 79" fill={color}/><Circle cx="66" cy="61" r="2" fill="#342C44"/></G>:
 id==='explorer'?<G><Path d="M22 85Q27 65 50 65Q75 65 80 85" fill="#789F82"/><Rect x="28" y="31" width="44" height="42" rx="20" fill="#E6BD8B"/><Path d="M14 38Q10 29 29 28Q31 10 51 10Q72 11 73 29Q91 29 86 38Z" fill={color}/><Path d="M30 28H71" stroke="#667D60" strokeWidth="6"/><Path d="M36 74L51 87L62 74" fill="#EAC561"/></G>:
 <G><Path d="M24 45H77L70 87H31Z" fill="#E9D8AB"/><Path d="M32 47L37 86M49 47V86M67 47L61 86" stroke="#CB6262" strokeWidth="8"/><Circle cx="28" cy="37" r="12" fill={color}/><Circle cx="43" cy="25" r="14" fill="#FFF0C8"/><Circle cx="62" cy="27" r="14" fill={color}/><Circle cx="75" cy="39" r="12" fill="#FFF0C8"/><Circle cx="49" cy="41" r="15" fill="#FFF0C8"/></G>}
 {id!=='astronaut'&&<G fill="#15252C"><Circle cx="40" cy={id==='popcorn'?59:47} r="3"/><Circle cx="60" cy={id==='popcorn'?59:47} r="3"/></G>}
 <Path d={id==='astronaut'?'M43 49Q50 54 57 49':id==='popcorn'?'M43 69Q50 75 57 69':'M44 58Q50 63 56 58'} fill="none" stroke={id==='astronaut'?'#D6FF44':'#263B3E'} strokeWidth="3" strokeLinecap="round"/>
 </Svg></View>;
}
