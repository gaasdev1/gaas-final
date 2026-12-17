import type {Content} from '@/types/content';
import type {DiscoveryIntent} from './discovery';
import {genreKeys,genreLabel,uniqueGenres} from './genres';

function matchEvidence(card:Content){
 const support=card.affinity?.support;
 if(card.affinity?.compatibility?.version!=='compatibility-v2'||support?.supported!==true)return;
 const total=support.external_positive_titles,historical=support.historical_positive_titles;
 if(!Number.isSafeInteger(total)||total<2||typeof historical!=='number'||!Number.isSafeInteger(historical)||historical<0||historical>total)return;
 return {current:total-historical,historical};
}

function matchingGenres(card:Content,intent:DiscoveryIntent){
 const requested=new Set(intent.genres.flatMap(genreKeys));
 return uniqueGenres(card.genres.filter(g=>genreKeys(g).some(key=>requested.has(key)))).map(genreLabel);
}

// Short caption grounded in this result's evidence. Older results can lack counts.
export function matchCaption(card:Content,fallback:string){
 const evidence=matchEvidence(card);
 if(evidence?.current&&evidence.historical)return 'I tuoi interessi di adesso confermano un’affinità già emersa.';
 if(evidence?.current)return 'Segue i titoli che ti hanno incuriosito in questa ricerca.';
 if(evidence?.historical)return 'Parte da titoli affini ai gusti che hai già mostrato.';
 const index=card.affinity?.compatibility;
 if(index?.version==='compatibility-v2'){
  const copy:Record<string,string>={request:'In linea con la tua ricerca.',declared:'Incontra i generi che preferisci.',watched:'In sintonia con i tuoi giudizi.',session:'Riprende titoli che ti hanno incuriosito.',saved:'Vicino ai titoli che hai salvato.'};
  const positive=(index.components??[]).filter(c=>c.known&&Number.isFinite(c.points)&&c.points>0&&copy[c.source]).sort((a,b)=>b.points-a.points);
  if(positive.length)return copy[positive[0].source];
 }
 return fallback.split(' · ')[0]?.trim()||'Esplora i dettagli di questa proposta.';
}

export function matchEvidenceDetails(card:Content,intent?:DiscoveryIntent){
 const evidence=matchEvidence(card);
 if(!evidence)return;
 const lines:string[]=[];
 if(intent){
  const genres=matchingGenres(card,intent),year=card.release_year;
  const inPeriod=year&&(intent.min_year!=null||intent.max_year!=null)&&
    (intent.min_year==null||year>=intent.min_year)&&(intent.max_year==null||year<=intent.max_year);
  if(genres.length)lines.push(`${genres.join(', ')}, come nella tua richiesta.`);
  if(inPeriod)lines.push(`È del ${year}, entro gli anni che hai scelto.`);
 }
 const {current,historical}=evidence;
 if(current)lines.push(current===1?'In questa ricerca hai indicato interesse per 1 titolo affine.':`In questa ricerca hai indicato interesse per ${current} titoli affini.`);
 if(historical)lines.push(historical===1?'Tra gli altri interessi e giudizi positivi c’è 1 titolo affine.':`Tra gli altri interessi e giudizi positivi ci sono ${historical} titoli affini.`);
 return lines;
}

// Presentation only: never changes scores, eligibility or stored explanations.
export function matchExplanation(card:Content,intent?:DiscoveryIntent){
 if(card.affinity?.compatibility?.version==='compatibility-v2')return card.affinity.compatibility.reasons.join(' · ');
 const facts:string[]=[];
 if(intent){
  const matching=matchingGenres(card,intent);
  if(matching.length)facts.push(matching.join(', ')+': tra i generi che cerchi.');
  const minutes=card.content_type==='tv'?card.episode_runtime_minutes:card.runtime_minutes;
  if(minutes&&intent.max_minutes&&minutes<=intent.max_minutes)facts.push(`${minutes} min${card.content_type==='tv'?' per episodio':''}, entro il limite di ${intent.max_minutes}.`);
 }
 if(card.affinity?.contributions?.some(part=>part.source==='direct_interest'&&part.value>0))facts.push('Hai indicato interesse per questo titolo.');
 return facts.length?facts.join(' '):(card.affinity?.reasons??['Proposta conforme ai criteri']).join(' · ');
}


// Only facts confirmed by this card and evidence attached by the backend.
export function proposalReasons(card:Content,intent?:DiscoveryIntent){
 const facts:string[]=[];
 if(intent){
  const genres=matchingGenres(card,intent);
  const year=card.release_year;
  const minutes=card.content_type==='tv'?card.episode_runtime_minutes:card.runtime_minutes;
  const rating=card.audience_rating;
  if(genres.length)facts.push(genres.slice(0,2).join(' e '));
  if(year&&Number.isInteger(year)&&(intent.min_year!=null||intent.max_year!=null)&&
     (intent.min_year==null||year>=intent.min_year)&&(intent.max_year==null||year<=intent.max_year))facts.push(String(year));
  if(minutes&&intent.max_minutes&&minutes<=intent.max_minutes)facts.push(minutes+' min'+(card.content_type==='tv'?' a episodio':''));
  if(rating!=null&&Number.isFinite(rating)&&rating>=0&&rating<=10&&intent.min_public_rating!=null&&rating>=intent.min_public_rating)
   facts.push('voto del pubblico '+String(rating).replace('.',',')+'/10');
 }
 const lines=facts.length?[facts.join(' · ')+' — in linea con la tua ricerca.']:[];
 const evidence=matchEvidence(card);
 const compatibility=card.affinity?.compatibility;
 const positive=(compatibility?.version==='compatibility-v2'?compatibility.components??[]:[])
  .filter(e=>e.known&&Number.isFinite(e.points)&&e.points>0);
 const reflects=(source:string)=>positive.some(e=>e.source===source);
 if(card.affinity?.contributions?.some(e=>e.source==='direct_interest'&&e.value>0))
  lines.push('Hai indicato interesse per questo titolo.');
 else if(evidence?.current&&reflects('session'))lines.push(evidence.current===1
  ?'Somiglia a un titolo che ti ha incuriosito in questa ricerca.'
  :'Somiglia a '+evidence.current+' titoli che ti hanno incuriosito in questa ricerca.');
 else if(reflects('watched'))lines.push('Somiglia a titoli che hai apprezzato dopo averli visti.');
 else if(reflects('saved'))lines.push('Somiglia a titoli che hai salvato nel Vault.');
 else if(reflects('declared'))lines.push('Include generi che hai aggiunto ai tuoi gusti.');
 else if(reflects('session'))lines.push('Somiglia a titoli per cui hai espresso interesse.');
 return lines;
}
