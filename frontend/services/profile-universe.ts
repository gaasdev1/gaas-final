import type {ProfileSummary} from './profile-data';
import {genreId,genreKeys,genreLabel,uniqueGenres,genresOverlap} from './genres';
export type TasteBubble={id:string;label:string;support:number;explanation:string};
export function tasteBubbles(data:ProfileSummary):TasteBubble[]{
 const prefs=data.effective_preferences??data.declared_preferences,declared=uniqueGenres(prefs?.favorite_genres??[]);
 const positive=Object.entries(data.derived_taste?.positive_genres??{}).filter(([,weight])=>Number.isFinite(weight)&&weight>0).map(([genre])=>genre);
 const forbidden=[...(prefs?.avoid_genres??[]),...(prefs?.blocked_genres??[])];
 const earned=data.taste_identities??[];
 return uniqueGenres([...declared,...positive]).filter(genre=>!genresOverlap([genre],forbidden)).map(genre=>{
  const named=declared.some(g=>genreId(g)===genreId(genre));
  const learned=positive.some(g=>genreKeys(g).some(key=>genreKeys(genre).includes(key)));
  const identity=earned.find(x=>genreKeys(x.genre).some(key=>genreKeys(genre).includes(key)));
  const sources=[named?'Lo hai scelto tra i tuoi generi preferiti.':'',learned?'I tuoi giudizi attuali danno un segnale positivo a questo genere.':'',identity?`${identity.count} titoli distinti apprezzati, su ${identity.known_positive_total} con genere noto.`:''].filter(Boolean);
  return {id:genreId(genre),label:genreLabel(genre),support:Number(named)+Number(learned),explanation:sources.join(' ')};
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
export function bubbleLayout(bubbles:TasteBubble[],width:number,fontScale=1){
 const available=Math.max(200,width),large=fontScale>1.4;
 const rows:{items:{bubble:TasteBubble;size:number;height:number;capsule:boolean}[];width:number;height:number;full:boolean}[]=[];
 for(const bubble of bubbles){
  const circle=Math.min(available,bubble.support>1?136:112);
  const circleLines=Math.ceil(bubble.label.length/Math.max(1,Math.floor((circle-28)/(8.7*fontScale))));
  const capsule=large||circleLines*21*fontScale+58>circle;
  const size=capsule?available:circle;
  const lines=Math.ceil(bubble.label.length/Math.max(1,Math.floor((available-58)/(8.7*fontScale))));
  const height=capsule?Math.max(88,28+lines*21*fontScale):size;
  let row=rows.at(-1);
  if(!row||capsule||row.full||row.width+14+size>available){row={items:[],width:0,height:0,full:capsule};rows.push(row);}
  row.width+=(row.items.length?14:0)+size;row.height=Math.max(row.height,capsule?height:size+8);row.items.push({bubble,size,height,capsule});
 }
 let y=0,order=0;
 const placed=rows.flatMap((row,rowIndex)=>{
  let x=(available-row.width)/2;
  const result=row.items.map(({bubble,size,height,capsule},index)=>{const position={...bubble,x,y:y+(capsule?0:(row.height-size)/2+(index%2?3:-3)),width:size,height,capsule,order:order++};x+=size+14;return position;});
  y+=row.height+14;return result;
 });
 return {items:placed,height:Math.max(0,y-14)};
}
