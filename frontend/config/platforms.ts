import featured from '../../backend/app/config/featured-platforms.json';
import type {Content} from '@/types/content';
export {featured};
export type PlatformChoice={id:string;name:string;logo_url?:string|null;catalog_id?:number|null;display_name?:string;featured_key?:string|null;aliases?:string[];region?:string;verified_offer_count?:number;verified_modes?:string[]};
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
const offerModes={flatrate:'Abbonamento',free:'Gratis',ads:'Con pubblicità',rent:'Noleggio',buy:'Acquisto'};
export function offerModeLabel(mode:string){return Object.prototype.hasOwnProperty.call(offerModes,mode)?offerModes[mode as keyof typeof offerModes]:undefined;}
type Offer=NonNullable<Content['availability']>[number];

const primeVideo='https://www.primevideo.com/-/it/storefront/subscription/default';
const appleTv='https://tv.apple.com/it';
// Use service entrances here. The catalog URL may contain a title or a third-party redirect.
const serviceHomes=new Map<string,string>([
 ['amazon prime video',primeVideo],
 ['amazon prime video with ads',primeVideo],
 ['amazon video',primeVideo],
 ['prime video',primeVideo],
 ['apple tv',appleTv],
 ['apple tv+',appleTv],
 ['apple tv store',appleTv],
 ['arte','https://www.arte.tv/it/'],
 ['artiflix','https://artiflix.com/'],
 ['artify','https://artify.tn/'],
 ['bloodstream','https://home.bloodstreamtv.com/'],
 ['cg tv streaming','https://streaming.cgtv.it/'],
 ['chili','https://it.chili.com/'],
 ['crunchyroll','https://www.crunchyroll.com/it/'],
 ['cultpix','https://www.cultpix.com/'],
 ['disney plus','https://www.disneyplus.com/it-it'],
 ['disney+','https://www.disneyplus.com/it-it'],
 ['filmzie','https://filmzie.com/'],
 ['hbo max','https://www.hbomax.com/it/it'],
 ['hoichoi','https://hoichoi.tv/'],
 ['kocowa','https://www.kocowa.com/en_us/main'],
 ['laf feltrinelli media collection','https://www.primevideo.com/-/it_IT/channel/df10be31-2494-4bb7-bf5c-619f2dbbe450'],
 ['mediaset infinity','https://mediasetinfinity.mediaset.it/'],
 ['movieme','https://www.movieme.co/'],
 ['mubi','https://mubi.com/it'],
 ['mymovies one','https://www.mymovies.it/one/'],
 ['netflix','https://www.netflix.com/it/'],
 ['nexo plus','https://www.nexostudios.it/ondemand/'],
 ['now tv','https://www.nowtv.it/'],
 ['paramount plus','https://www.paramountplus.com/it/'],
 ['paramount+','https://www.paramountplus.com/it/'],
 ['plex','https://www.plex.tv/it/watch-free/'],
 ['rai play','https://www.raiplay.it/'],
 ['raiplay','https://www.raiplay.it/'],
 ['rakuten tv','https://www.rakuten.tv/it'],
 ['shahid vip','https://shahid.mbc.net/'],
 ['sky go','https://www.sky.it/tv/sky-go'],
 ['sun nxt','https://www.sunnxt.com/'],
 ['timvision','https://www.timvision.it/'],
]);

function platformHome(name:string){
 const service=name.trim().toLowerCase();
 if(service.endsWith(' amazon channel'))return primeVideo;
 if(service.endsWith(' apple tv channel'))return appleTv;
 return serviceHomes.get(service);
}
function visibleOffer(offer:Offer){
 return offer.catalog_id!==2285&&offer.catalog_id!==2785;
}

export function platformOffers(offers:Offer[]){
 const byProvider=new Map<string,{id:string;name:string;logo?:string|null;home?:string;modes:Set<string>}>();
 for(const offer of offers){
  const mode=offerModeLabel(offer.mode);
  if(!mode||!visibleOffer(offer))continue;
  const id=offer.provider_id||offer.name;
  const row=byProvider.get(id)??{id,name:offer.name,logo:offer.logo_url,home:platformHome(offer.name),modes:new Set<string>()};
  row.modes.add(mode);
  row.logo??=offer.logo_url;
  byProvider.set(id,row);
 }
 return Array.from(byProvider.values(),({modes,...provider})=>({...provider,modes:Object.values(offerModes).filter(mode=>modes.has(mode))}));
}
export function summarizeOffers(offers:Offer[],platforms:PlatformChoice[],selected:string[]=[],modes:string[]=[],region?:string){
 const visible=offers.filter(visibleOffer);
 const relevant=visible.filter(o=>(!region||o.region===region)&&(!modes.length||modes.includes(o.mode)));
 if(!relevant.length)return visible.length?'Altre opzioni nel dettaglio':'La piattaforma fa la misteriosa.';
 const matched=selected.length?relevant.filter(o=>selected.includes(o.provider_id)):relevant.filter(o=>platforms.some(p=>p.id===o.provider_id&&p.featured_key));
 if(!matched.length)return 'Altre opzioni nel dettaglio';
 const first=matched[0],provider=platforms.find(p=>p.id===first.provider_id);
 return `${provider?platformName(provider):first.name} · ${offerModeLabel(first.mode)?.toLowerCase()??first.mode}`;
}
