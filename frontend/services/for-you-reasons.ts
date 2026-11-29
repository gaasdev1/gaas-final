import type {Content} from '@/types/content';
import {genreLabel} from './genres';
export function forYouCaption(item:Content){
 if(item.selection_group==='popular')return 'Popolare nel catalogo.';
 const parts=item.affinity?.contributions??[],positive=(source:string)=>parts.some(p=>p.source===source&&p.value>0);
 const genre=item.genres?.[0]?genreLabel(item.genres[0]).toLocaleLowerCase('it-IT'):undefined;
 const forms:Record<string,[string,string]>={commedia:['Una commedia','vicina'],dramma:['Un dramma','vicino'],azione:['Un film d’azione','vicino'],animazione:['Un film d’animazione','vicino'],fantascienza:['Un film di fantascienza','vicino'],crime:['Un crime','vicino']};
 const form=genre?forms[genre]:undefined;
 if(positive('direct_interest'))return 'Un titolo che ti interessa ancora.';
 if(positive('watched'))return form?`${form[0]} ${form[1]} a ciò che hai apprezzato.`:'Vicino a ciò che hai apprezzato.';
 if(positive('declared'))return form?`${form[0]} ${form[1]} ai tuoi gusti.`:'Vicino ai tuoi gusti.';
 if(parts.some(p=>p.source.startsWith('session_')&&p.value>0))return 'Vicino agli interessi di questa ricerca.';
 return item.selection_label||'Da esplorare nel catalogo.';
}
// Technical reasons remain available only on explicit request.
export function forYouReasons(item:Content){return [...new Set([...(item.affinity?.reasons??[]),item.selection_label].filter((value):value is string=>!!value))];}
