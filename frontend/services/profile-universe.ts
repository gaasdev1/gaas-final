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
 const available=Math.max(1,width),large=fontScale>1.4;
 type Orb=TasteBubble&{x:number;y:number;width:number;height:number;capsule:boolean;order:number};
 const placed:Orb[]=[],circles:Orb[]=[];let bottom=0;
 // Finite circle packing: tangent candidates, collision rejection, compact bounds.
 // Studied d3-hierarchy pack/siblings.js (ISC); own bounded-width placement,
 // no force simulation, dependency, random score or change to evidence sizes.
 const flush=()=>{
  if(!circles.length)return;
  const cluster:Orb[]=[];
  for(const item of circles){
   const r=item.width/2,candidates:{x:number;y:number}[]=[{x:available/2,y:r+4}];
   for(const a of cluster){
    const ar=a.width/2,ax=a.x+ar,ay=a.y+ar;
    // A finite angular sweep also covers single-circle and narrow viewports.
    for(let angle=0;angle<24;angle++){const t=angle*Math.PI/12;candidates.push({x:ax+Math.cos(t)*(ar+r+14),y:ay+Math.sin(t)*(ar+r+14)});}
    for(const b of cluster){
     if(a===b)continue;
     const br=b.width/2,bx=b.x+br,by=b.y+br,dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy),ra=ar+r+14,rb=br+r+14;
     if(!d||d>ra+rb||d<Math.abs(ra-rb))continue;
     const along=(ra*ra-rb*rb+d*d)/(2*d),h=Math.sqrt(Math.max(0,ra*ra-along*along));
     for(const side of [-1,1])candidates.push({x:ax+along*dx/d+side*h*dy/d,y:ay+along*dy/d-side*h*dx/d});
    }
   }
   const floor=cluster.reduce((max,a)=>Math.max(max,a.y+a.height),4);
   candidates.push({x:available/2,y:floor+14+r});
   const valid=candidates.filter(p=>p.x>=r&&p.x<=available-r&&p.y>=r+4&&cluster.every(a=>Math.hypot(p.x-a.x-a.width/2,p.y-a.y-a.height/2)>=r+a.width/2+13.99));
   valid.sort((a,b)=>(Math.max(floor,a.y+r)+Math.abs(a.x-available/2)*.14)-(Math.max(floor,b.y+r)+Math.abs(b.x-available/2)*.14));
   const p=valid[0];item.x=p.x-r;item.y=p.y-r;cluster.push(item);
  }
  // Centre the finite cluster without changing radii or introducing overlaps.
  const left=Math.min(...cluster.map(a=>a.x)),right=Math.max(...cluster.map(a=>a.x+a.width)),offset=(available-right-left)/2;
  for(const item of cluster){item.x+=offset;item.y+=bottom;placed.push(item);}
  bottom=Math.max(...cluster.map(a=>a.y+a.height))+18;circles.length=0;
 };
 for(const [order,bubble] of bubbles.entries()){
  const circle=Math.min(available,bubble.support>1?136:112);
  const circleLines=Math.ceil(bubble.label.length/Math.max(1,Math.floor((circle-28)/(8.7*fontScale))));
  const capsule=large||circleLines*21*fontScale+58>circle;
  const size=capsule?available:circle;
  const lines=Math.ceil(bubble.label.length/Math.max(1,Math.floor((available-58)/(8.7*fontScale))));
  const height=capsule?Math.max(88,28+lines*21*fontScale):size;
  const item:Orb={...bubble,x:0,y:0,width:size,height,capsule,order};
  if(capsule){flush();item.y=bottom;placed.push(item);bottom+=height+18;}else circles.push(item);
 }
 flush();return {items:placed,height:Math.max(0,bottom-14)};
}
