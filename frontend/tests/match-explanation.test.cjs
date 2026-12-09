const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const mod=new Module(file);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod.require=name=>name==='./genres'?load(path.resolve(__dirname,'../services/genres.ts')):require(require.resolve(name,{paths:[path.dirname(file)]}));mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,file);return mod.exports;}
const {matchExplanation}=load(path.resolve(__dirname,'../services/match-explanation.ts'));
const {matchCaption}=load(path.resolve(__dirname,'../services/match-explanation.ts'));
const {forYouReasons}=load(path.resolve(__dirname,'../services/for-you-reasons.ts'));
test('rotating explanations retain actual genres, episode duration and positive evidence',()=>{
 const item={content_type:'tv',genres:['Animation','Animazione','Comedy'],release_year:2019,episode_runtime_minutes:24,
  affinity:{compatibility:{version:'compatibility-v2',components:[{source:'watched',known:true,points:5},{source:'saved',known:false,points:10}]}}};
 const first=forYouReasons(item,0,{genres:['animation'],max_minutes:30});
 const second=forYouReasons(item,1,{genres:['animation'],max_minutes:30});
 assert.notEqual(first[0],second[0]);
 assert(first[0].includes('Animazione'));
 assert.equal(first[1],'24 min a episodio, entro i 30 che hai indicato.');
 assert(first[2].includes('apprezzato'));
 assert.deepEqual(first.slice(-1),second.slice(-1));
 assert(![...first,...second].some(line=>line.includes('salvato')));
});
test('catalog popularity is distinguished from affinity and an unknown signal gives no personal claim',()=>{
 const item={content_type:'movie',genres:['Drama'],runtime_minutes:105};
 assert(forYouReasons({...item,selection_group:'popular'})[0].includes('popolarità'));
 assert(forYouReasons({...item,affinity:{compatibility:{version:'compatibility-v2',components:[{source:'declared',known:false,points:8}]}}})[0].includes('scoperta'));
});
test('result caption uses only known positive channels and preserves complete evidence',()=>{
 const card={affinity:{compatibility:{version:'compatibility-v2',components:[{source:'watched',known:true,points:4},{source:'saved',known:false,points:20},{source:'declared',known:true,points:-2}]}}};
 const before=JSON.stringify(card);assert.equal(matchCaption(card,'FULL SOURCE EXPLANATION'),'In sintonia con i tuoi giudizi.');assert.equal(JSON.stringify(card),before);
 assert.equal(matchCaption({affinity:{compatibility:{version:'compatibility-v2',components:[]}}},'Motivo verificato · Altro motivo'),'Motivo verificato');
 assert.equal(matchCaption({},''),'Esplora i dettagli di questa proposta.');
});
test('explains verified genre and duration, deduplicates translated aliases without changing rank data',()=>{
 const card={genres:['Animation','Animazione'],content_type:'movie',runtime_minutes:75,affinity:{score:42,contributions:[],reasons:['TEST ONLY rank reason']}};
 const original=JSON.stringify(card);assert.equal(matchExplanation(card,{genres:['animation'],max_minutes:80}),'Animazione: tra i generi che cerchi. 75 min, entro il limite di 80.');assert.equal(JSON.stringify(card),original);
});
test('does not invent interest or claim a duration or genre that fails the constraints',()=>{
 const card={genres:['Drama'],content_type:'movie',runtime_minutes:120,affinity:{contributions:[{source:'direct_interest',value:0}],reasons:['TEST ONLY fallback']}};
 assert.equal(matchExplanation(card,{genres:['Animation'],max_minutes:80}),'TEST ONLY fallback');
});
test('uses episode duration for TV and interest only when backed by a positive contribution',()=>{
 const card={genres:[],content_type:'tv',runtime_minutes:200,episode_runtime_minutes:25,affinity:{contributions:[{source:'direct_interest',value:1.5}]}};
 assert.equal(matchExplanation(card,{genres:[],max_minutes:30}),'25 min per episodio, entro il limite di 30. Hai indicato interesse per questo titolo.');
});
