const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(name){const file=path.resolve(__dirname,'../services/'+name+'.ts'),mod=new Module(file);mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);return mod.exports;}
const changes=load('user-data'),profile=load('profile-data');
test('negative and zero signals never become positive profile tastes',()=>{assert.deepEqual(profile.signedGenres({Horror:-4,Thriller:3,Drama:0,Comedy:1,Unknown:NaN},true),['Thriller','Comedy']);assert.deepEqual(profile.signedGenres({Horror:-4,Drama:-1,Comedy:3},false),['Horror','Drama']);});
test('profile edits, AI consent and watched judgments invalidate current profile, reads do not',()=>{
 const events=[],off=changes.subscribeUserData(resources=>events.push(resources));
 changes.noteUserMutation('/profile/taste','get',{});
 changes.noteUserMutation('/discovery/preferences','put',{});
 changes.noteUserMutation('/discovery/chat','post',{operation:'preferences_saved'});
 changes.noteUserMutation('/swipes/consumption','post',{taste_updated:true});
 assert.equal(events.length,3);assert.ok(events.every(resources=>resources.has('profile')));
 off();changes.resetUserDataSignals();assert.equal(events.length,3);
});
test('interest refreshes recommendation and session evidence and can reorder saved Vault titles',()=>{
 const interest=changes.changedResources('/swipes','post',{interaction_saved:true,taste_updated:false});
 assert.ok(interest.includes('for-you'));assert.ok(interest.includes('session'));assert.ok(interest.includes('favorites'));assert.ok(!interest.includes('config'));
 const watched=changes.changedResources('/swipes/consumption','post',{consumption_saved:true});
 assert.ok(watched.includes('favorites'));assert.ok(watched.includes('for-you'));
});

const diag=load('diagnostics');
test('diagnostic events are bounded and exclude prompts, owners, emails and tokens',()=>{const original=console.info;console.info=()=>{};try{for(let i=0;i<220;i++)diag.recordUIEvent('card_visible',{revision:i,prompt:'TEST_ONLY_PRIVATE',email:'private@example.com',token:'TEST_ONLY_TOKEN',owner:'TEST_ONLY_OWNER'});const events=diag.diagnosticSnapshot();assert.equal(events.length,200);assert.equal(events[0].revision,20);for(const event of events)assert.deepEqual(Object.keys(event).sort(),['event','revision']);}finally{console.info=original;}});
