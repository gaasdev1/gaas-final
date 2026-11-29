import {setFixtureReducedMotion} from './motion-fixtures/reduced-accessibility';
// Standalone UI fixture: no Auth, API, model or application data.
import {useRef,useState} from 'react';
import {AppRegistry,View,Image,Pressable,ScrollView} from 'react-native';
import {Text} from '../components/Typography';
import {FontProvider} from '../components/FontProvider';
import {ContentDetails} from '../components/ContentDetails';
import {CinematicMotionProvider,ConsumptionMotionTarget,useCinematicMotion,measureMotionRect} from '../components/CinematicMotion';
import {RatingBadge} from '../components/RatingBadge';
import {Button} from '../components/MobileUI';
import {confirmedRating} from '../services/confirmed-rating';
import {setFixtureTextScale} from './motion-fixtures/native';
import {Eye} from 'lucide-react-native';
import type {Content} from '../types/content';
const base:Content={id:'TEST_CONTENT_ONLY',title:'Una storia molto lunga da ritrovare',description:('Trama sintetica di collaudo. Nessun dato reale. ').repeat(18),content_type:'movie',genres:['Drama','Comedy'],image_url:'http://localhost:8095/poster.svg',release_year:2025,runtime_minutes:108,rating:0,popularity:10,tags:[],moods:[],source:'fixture',external_id:'TEST'};
function Scene(){
 const [item,setItem]=useState(base),[detail,setDetail]=useState(false),[large,setLarge]=useState(false),[reduced,setReduced]=useState(false),[failure,setFailure]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),origin=useRef<View>(null),lock=useRef(false),motion=useCinematicMotion();
 async function rate(kind:'watched_liked'|'watched_disliked'){
  if(lock.current)return;lock.current=true;setBusy(true);const rect=measureMotionRect(origin);
  try{await confirmedRating(()=>new Promise((resolve,reject)=>setTimeout(()=>failure?reject(Error('TEST timeout')):resolve({data:{interaction_saved:true}}),300)));setItem({...item,watched:true,decision_kind:kind});setNotice(kind==='watched_liked'?'Apprezzato confermato (simulato)':'Non apprezzato confermato (simulato)');motion?.collect(item.image_url,await rect,kind);}
  catch{setNotice('Esito incerto simulato. Nessun reinvio automatico.');}finally{lock.current=false;setBusy(false);}
 }
 return <View style={{flex:1,backgroundColor:'#08090B',padding:12}}><Text style={{color:'#9298A3',fontSize:12}}>TEST ISOLATO · NESSUNA SCRITTURA REALE</Text><ScrollView contentContainerStyle={{alignItems:'center',gap:12,paddingBottom:16}}><View ref={origin} collapsable={false} style={{width:'90%',maxWidth:320,aspectRatio:2/3,overflow:'hidden',borderRadius:22}}><Pressable accessibilityRole="button" accessibilityLabel="Apri dettaglio di prova" onPress={()=>setDetail(true)} style={{flex:1}}><Image source={{uri:item.image_url}} resizeMode="contain" style={{width:'100%',height:'100%'}}/><RatingBadge item={item}/></Pressable></View><View style={{flexDirection:'row',gap:12,flexWrap:'wrap'}}><Button label="Prova Apprezzato" disabled={busy} onPress={()=>void rate('watched_liked')}/><Button label="Prova Non apprezzato" disabled={busy} onPress={()=>void rate('watched_disliked')}/></View><Text accessibilityLiveRegion="polite" style={{color:'#F4F3EF'}}>{notice}</Text><View style={{flexDirection:'row',gap:12,flexWrap:'wrap'}}><Button label={reduced?'Movimento: ridotto':'Movimento ridotto'} onPress={()=>{setFixtureReducedMotion(!reduced);setReduced(!reduced);}}/><Button label="Testo ingrandito" onPress={()=>{setFixtureTextScale(large?1:1.6);setLarge(!large);}}/><Button label={failure?'Esito: timeout':'Esito: confermato'} onPress={()=>setFailure(!failure)}/><Button label="Immagine mancante" onPress={()=>setItem({...item,image_url:undefined})}/></View></ScrollView><View style={{alignItems:'center',padding:12}}><ConsumptionMotionTarget><Eye color="#F4F3EF" size={28}/></ConsumptionMotionTarget><Text style={{color:'#9298A3'}}>Guardato · non è un salvataggio</Text></View>{detail&&<ContentDetails item={item} origin={origin} onClose={()=>setDetail(false)}/>}</View>;
}
function Harness(){return <FontProvider><CinematicMotionProvider><Scene/></CinematicMotionProvider></FontProvider>;}
AppRegistry.registerComponent('CinematicContentQA',()=>Harness);AppRegistry.runApplication('CinematicContentQA',{rootTag:document.getElementById('root')});
