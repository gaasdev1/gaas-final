import featured from '../../backend/app/config/featured-platforms.json';
import type {Content} from '@/types/content';
export {featured};
export type PlatformChoice={id:string;name:string;catalog_id?:number|null;tmdb_id?:number|null;display_name?:string;featured_key?:string|null;aliases?:string[];region?:string;verified_offer_count?:number;verified_modes?:string[]};
export const platformName=(p:PlatformChoice)=>p.display_name??p.name;
export function platformGroups(platforms:PlatformChoice[],selected:string[],region:string){
 const main=platforms.filter(p=>p.featured_key&&p.region===region&&(p.verified_offer_count??0)>0)
  .sort((a,b)=>featured.findIndex(f=>f.key===a.featured_key)-featured.findIndex(f=>f.key===b.featured_key));
 const ids=new Set(main.map(p=>p.id));
 const other=platforms.filter(p=>!ids.has(p.id));
 const missing=selected.filter(id=>!platforms.some(p=>p.id===id)).map((id,i)=>({id,name:`Servizio salvato ${i+1}`,verified_offer_count:0,region}));
 return {main,other:[...other,...missing]};
}
export const togglePlatform=(ids:string[],id:string)=>ids.includes(id)?ids.filter(value=>value!==id):[...ids,id];
const offerMode:Record<string,string>={flatrate:'abbonamento',free:'gratis',ads:'con pubblicità',rent:'noleggio',buy:'acquisto'};
export function summarizeOffers(offers:NonNullable<Content['availability']>,platforms:PlatformChoice[],selected:string[]=[],modes:string[]=[],region?:string){
 const relevant=offers.filter(o=>(!region||o.region===region)&&(!modes.length||modes.includes(o.mode)));
 if(!relevant.length)return offers.length?'Altre opzioni nel dettaglio':'Disponibilità da verificare';
 const matched=selected.length?relevant.filter(o=>selected.includes(o.provider_id)):relevant.filter(o=>platforms.some(p=>p.id===o.provider_id&&p.featured_key));
 if(!matched.length)return 'Altre opzioni nel dettaglio';
 const first=matched[0],provider=platforms.find(p=>p.id===first.provider_id);
 return `${provider?platformName(provider):first.name} · ${offerMode[first.mode]??first.mode}`;
}
