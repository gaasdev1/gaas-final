const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const mod=new Module(file);mod.filename=file;mod.paths=Module._nodeModulePaths(path.dirname(file));mod.require=name=>name==='./genres'?load(path.resolve(__dirname,'../services/genres.ts')):require(require.resolve(name,{paths:[path.dirname(file)]}));mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,file);return mod.exports;}
const {matchExplanation}=load(path.resolve(__dirname,'../services/match-explanation.ts'));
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
