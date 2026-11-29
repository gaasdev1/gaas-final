import {matchPosterSource} from '@/services/poster-source';
import {useEffect,useState} from 'react';
import {prepareMatchPoster,type PosterStatus} from '@/services/match-poster';
import type {Content} from '@/types/content';

export function useMatchPoster(scope:string,uri:string|undefined,enabled:boolean){
 const key=scope+'|'+(uri??''),[state,setState]=useState<{key:string;status:PosterStatus}>();
 useEffect(()=>{let current=true;if(enabled)void prepareMatchPoster(matchPosterSource(uri)).then(status=>{if(current)setState({key,status});});return()=>{current=false;};},[key,enabled]);
 return {prepared:!enabled||state?.key===key,available:state?.key===key&&state.status==='ready'};
}

// Freeze all three image outcomes before the same finite reveal. A slow secondary
// poster cannot pop into the fan midway or extend the preparation budget.
export function useMatchArtworks(items:Content[],enabled:boolean){
 const sample=items.slice(0,3),key=JSON.stringify(sample.map(i=>[i.id,i.image_url]));
 const [state,setState]=useState<{key:string;ids:ReadonlySet<string>}>();
 useEffect(()=>{let active=true;if(enabled)void Promise.all(sample.map(async item=>({id:item.id,status:await prepareMatchPoster(matchPosterSource(item.image_url))}))).then(results=>{if(active)setState({key,ids:new Set(results.filter(r=>r.status==='ready').map(r=>r.id))});});return()=>{active=false;};},[key,enabled]);
 const current=state?.key===key?state:undefined;
 return {prepared:!enabled||!!current,available:!!sample[0]&&!!current?.ids.has(sample[0].id),candidateIds:current?.ids};
}
