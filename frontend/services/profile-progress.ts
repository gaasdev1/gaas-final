import type {ProfileSummary} from './profile-data';
const count=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?Math.floor(value):undefined;
export function profileProgress(data:ProfileSummary){
 const saved=count(data.vault?.saved),watchedLiked=count(data.activity?.watched_liked),watchedDisliked=count(data.activity?.watched_disliked),unrated=count(data.activity?.watched_unrated),choices=count(data.confirmed_choices);
 const judged=watchedLiked===undefined||watchedDisliked===undefined?undefined:watchedLiked+watchedDisliked;
 const watched=judged===undefined||unrated===undefined?undefined:judged+unrated;
 const goals=[{id:'choice',title:'Prima scelta',value:choices,target:1,definition:'Almeno una scelta confermata in una sessione.'},{id:'collection',title:'La tua raccolta',value:saved,target:5,definition:'Cinque titoli attualmente presenti nel Vault.'},{id:'taste',title:'Gusti più chiari',value:judged,target:5,definition:'Cinque contenuti con un giudizio corrente: apprezzato o non apprezzato.'}];
 return {saved,watched,choices,judged,goals,earned:goals.filter(g=>g.value!==undefined&&g.value>=g.target),next:goals.find(g=>g.value!==undefined&&g.value<g.target)};
}
