import type {Content} from '@/types/content';
import type {DiscoveryIntent} from './discovery';
import {genreKeys,genreLabel,uniqueGenres} from './genres';

// Presentation only: never changes scores, eligibility or stored explanations.
export function matchExplanation(card:Content,intent?:DiscoveryIntent){
 if(card.affinity?.compatibility?.version==='compatibility-v2')return card.affinity.compatibility.reasons.join(' · ');
 const facts:string[]=[];
 if(intent){
  const requested=new Set(intent.genres.flatMap(genreKeys));
  const matching=uniqueGenres(card.genres.filter(g=>genreKeys(g).some(key=>requested.has(key))));
  if(matching.length)facts.push(matching.map(genreLabel).join(', ')+': tra i generi che cerchi.');
  const minutes=card.content_type==='tv'?card.episode_runtime_minutes:card.runtime_minutes;
  if(minutes&&intent.max_minutes&&minutes<=intent.max_minutes)facts.push(`${minutes} min${card.content_type==='tv'?' per episodio':''}, entro il limite di ${intent.max_minutes}.`);
 }
 if(card.affinity?.contributions?.some(part=>part.source==='direct_interest'&&part.value>0))facts.push('Hai indicato interesse per questo titolo.');
 return facts.length?facts.join(' '):(card.affinity?.reasons??['Proposta conforme ai criteri']).join(' · ');
}
