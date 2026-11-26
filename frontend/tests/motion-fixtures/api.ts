import {items} from './data';
import {completeFixtureOnboarding,fixtureAuthState} from './auth';
const forbidden=()=>{throw Error('Network forbidden in motion fixtures');};
let outcome='success';export const setOnboardingOutcome=(value:string)=>{outcome=value;};
export const api={get:async(path:string)=>{if(path==='/discovery/config')return {data:{vocabulary:{genres:['Adventure','Drama'],platforms:[{id:'TEST_ONLY',name:'Piattaforma di prova',region:'IT',verified_offer_count:1,featured_key:'netflix'}]}}};if(path==='/discovery/for-you')return {data:{items}};return forbidden();},post:async(path:string)=>{if(path!=='/onboarding')return forbidden();if(outcome!=='success')throw Error('Simulated '+outcome);return {data:{ok:true}};},put:forbidden};
export const authSession={get revision(){return fixtureAuthState().revision;},reloadProfile:async()=>{completeFixtureOnboarding();return fixtureAuthState().profile;},logout:forbidden};
