import {resultAvailable} from './guided-state';
import type {GuidedSession} from './guided';
// Presentation only: no new ranking, threshold, decision or chosen state.
// Old claims were written before the scene could start. They aren't completion receipts.
export const matchRevealKey=(owner:string,session:GuidedSession)=>`gaas_match_cinema_completed_v1:${owner}:${session.id}:${session.feed_revision}`;
type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>};
export async function prepareMatchPresentation(storage:Storage,key:string,active:()=>boolean){
 let seen=false;try{seen=!!await storage.getItem(key);}catch{}
 return active()?{reveal:!seen}:undefined;
}
export async function completeMatchPresentation(storage:Storage,key:string){
 try{await storage.setItem(key,'shown');return true;}catch{return false;}
}
export function canPresentMatch(session:GuidedSession|undefined,revision:number|undefined){
 return resultAvailable(session,revision)&&session?.status==='READY'&&session.result_kind!=='exploratory'&&!session.chosen_content_id;
}
