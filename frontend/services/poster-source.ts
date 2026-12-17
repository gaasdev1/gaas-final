import {PixelRatio,Image} from 'react-native';
import {catalogImages} from '@/config/catalog-images';
import {coverSourceWidth} from './discovery-layout';
// Transform only the exact configured image origin/path. Other providers stay intact.
export function posterSource(uri:string|undefined,width:number,density=PixelRatio?.get?.()??1,kind:'poster'|'backdrop'='poster'){
 if(!uri)return undefined;
 try{const source=new URL(uri),base=new URL(catalogImages.secure_base_url);
  if(source.origin!==base.origin||!source.pathname.startsWith(base.pathname)||source.search||source.hash)return uri;
  const parts=source.pathname.slice(base.pathname.length).split('/'),sizes=kind==='poster'?catalogImages.poster_sizes:catalogImages.backdrop_sizes;
  if(parts.length!==2||!sizes.some(size=>size===parts[0])||!parts[1])return uri;
  const target=Math.max(1,width)*Math.max(1,Math.min(3,density));
  const numeric=sizes.filter(size=>/^w\d+$/.test(size)).map(size=>Number(size.slice(1))).sort((a,b)=>a-b);
  const size=numeric.find(value=>value>=target);
  return base.href+(size?'w'+size:'original')+'/'+parts[1];
 }catch{return uri;}
}
export const matchPosterSource=(uri:string|undefined)=>posterSource(uri,360,Math.min(2,PixelRatio?.get?.()??1));
// A 780px portrait supplies up to 1170px of artwork without requesting the unbounded original.
export function discoveryPosterSource(uri:string|undefined,width:number,height:number,density=PixelRatio?.get?.()??1){
 const displayWidth=coverSourceWidth(width,height,2/3);
 return posterSource(uri,Math.min(780,displayWidth*Math.min(2,Math.max(1,density))),1);
}
const primed=new Set<string>();
export function primePosters(uris:(string|undefined)[]){for(const uri of [...new Set(uris.filter((x):x is string=>!!x))].slice(0,2)){
 if(primed.has(uri))continue;if(primed.size>=24)primed.delete(primed.values().next().value!);primed.add(uri);
 void Image.prefetch(uri).catch(()=>{primed.delete(uri);});
}}
