import {onboardingWeights} from '@/config/categories';
import type {AuthState} from './session-manager';
import {claimPresentation} from './presentation-events';
export type OnboardingReceipt={owner:string;revision:number;categories:string[];genres:string[];startSearch?:boolean};
export const firstChatDraftKey=(owner:string)=>'gaas_chat_draft:'+owner;
export function onboardingPayload(categories:string[],genres:string[],platforms:string[]){return {platform_ids:platforms,favorite_genres:genres,disliked_genres:[],favorite_titles:[],preferred_moods:[],category_weights:onboardingWeights(categories)};}
export function confirmedOnboarding(receipt:OnboardingReceipt|undefined,state:AuthState){return !!receipt&&state.status==='ready'&&receipt.owner===state.profile?.id&&receipt.revision===state.revision&&state.profile.onboarding_completed===true;}
export async function claimOnboardingIntro(storage:{getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<unknown>},owner:string|undefined,isCurrent:()=>boolean){
 if(!owner)return false;
 try{return await claimPresentation(storage,`gaas_onboarding_intro_v1:${owner}`,isCurrent);}catch{return false;}
}
