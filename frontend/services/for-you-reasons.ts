import type {Content} from '@/types/content';
import type {DiscoveryIntent} from './discovery';
import {genreKeys,genreLabel,uniqueGenres} from './genres';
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
const phrasing={
 interest:['Gli avevi messo un cuore. Eccolo di nuovo sotto i riflettori.','Ti aveva incuriosito quando è passato in Scopri.','L’avevi adocchiato: gli abbiamo riservato un altro passaggio.'],
 watched:['Ha qualcosa in comune con titoli che hai apprezzato dopo averli visti.','Riprende alcuni segnali dai tuoi giudizi positivi. Il replay del film, invece, è facoltativo.','I tuoi giudizi positivi ci hanno portato qui: condivide alcuni tratti con quei titoli.'],
 declared:['Tra i suoi generi ce n’è almeno uno che hai scelto nel Profilo.','Uno dei generi che hai indicato fa parte del cast.','Ritrovi almeno un genere tra quelli che hai segnato come preferiti.'],
 session:['Ha qualcosa in comune con i titoli che ti hanno incuriosito in questa ricerca.','Ci siamo orientati sui tuoi interessi di questa ricerca. Il casting l’hai iniziato tu.','Segue una pista che hai già aperto con i tuoi interessi in Scopri.'],
 saved:['Condivide alcuni tratti con titoli che hai salvato.','Ha qualche punto in comune con la tua raccolta. Il Vault ha buon fiuto.','La tua raccolta ci ha dato un indizio: alcuni titoli salvati hanno caratteristiche simili.'],
 popular:['È entrato nella selezione per la sua popolarità nel catalogo.','È uno dei titoli popolari della selezione. Cerchietto sul calendario facoltativo.','Qui per la sua popolarità nel catalogo: una delle proposte di scoperta.'],
 exploratory:['È una proposta di scoperta. Ti lasciamo il provino finale.','Un titolo da esplorare, con i dettagli qui sotto per farti un’idea.','Qui andiamo in esplorazione. Per decidere, partiamo da ciò che sappiamo del titolo.'],
};

/** Rephrase confirmed signals and catalog facts. The rotation never invents evidence. */
export function forYouReasons(item:Content,variant=0,intent?:DiscoveryIntent){
 const compatibility=item.affinity?.compatibility;
 const positive=(source:string)=>compatibility?.version==='compatibility-v2'
  ?compatibility.components?.some(c=>c.source===source&&c.known&&c.points>0)??false
  :item.affinity?.contributions?.some(c=>c.source===source&&c.value>0)??false;
 const tv=item.content_type==='tv',minutes=tv?item.episode_runtime_minutes:item.runtime_minutes;
 const genres=uniqueGenres(item.genres??[]);
 const requested=new Set((intent?.genres??[]).flatMap(genreKeys));
 const matching=genres.filter(g=>genreKeys(g).some(key=>requested.has(key)));
 const facts=[genres.slice(0,3).map(genreLabel).join(' · '),item.release_year,minutes&&`${minutes} min${tv?' a episodio':''}`].filter(Boolean).join(' · ');
 const cycle=(choices:string[])=>choices[variant%choices.length];
 const lines:string[]=[];
 if(matching.length){
  const overlap=matching.map(genreLabel).join(', ');
  lines.push(cycle([`Avevi chiesto ${overlap}: anche questo titolo rientra nella ricerca.`,`${overlap}, come avevi chiesto. Siamo rimasti in tema.`,`Nei tuoi criteri c’è ${overlap}. Lo ritrovi anche qui.`]));
 }
 if(minutes&&intent?.max_minutes&&minutes<=intent.max_minutes)lines.push(`${minutes} min${tv?' a episodio':''}, entro i ${intent.max_minutes} che hai indicato.`);
 if(positive('direct_interest'))lines.push(cycle(phrasing.interest));
 else if(item.selection_group==='popular')lines.push(cycle(phrasing.popular));
 else if(positive('watched'))lines.push(cycle(phrasing.watched));
 else if(positive('declared'))lines.push(cycle(phrasing.declared));
 else if(positive('saved'))lines.push(cycle(phrasing.saved));
 else if(positive('session')||['genres','keywords','duration','language','year'].some(dimension=>positive('session_'+dimension)))lines.push(cycle(phrasing.session));
 if(!lines.length)lines.push(cycle(phrasing.exploratory));
 if(facts)lines.push(facts);
 return lines;
}
