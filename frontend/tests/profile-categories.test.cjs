const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(stem){const file=path.resolve(__dirname,'..',stem+'.ts'),m=new Module(file);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m.require=name=>name==='@/config/categories'?load('config/categories'):require(require.resolve(name,{paths:[path.dirname(file)]}));m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,file);return m.exports;}
const {categoryPreferences,sameCategories,saveProfileCategories}=load('services/profile-categories');
test('category edits preserve every saved genre, platform and historical selection without mutation',()=>{
 const original={favorite_genres:['Comedy','Commedia','TEST ONLY unknown'],avoid_genres:['Thriller'],blocked_genres:['Horror'],categories:['movie','tv'],platform_ids:['TEST ONLY platform']},snapshot=JSON.stringify(original);
 const result=categoryPreferences(original,['tv']);assert.equal(JSON.stringify(original),snapshot);assert.deepEqual(result.categories,['tv']);for(const field of ['favorite_genres','avoid_genres','blocked_genres','platform_ids']){assert.deepEqual(result[field],original[field]);assert.notEqual(result[field],original[field]);}
});
test('save uses the existing revision guard and requires a matching confirmation',async()=>{
 const snapshot={favorite_genres:['TEST ONLY unknown'],avoid_genres:[],categories:['movie','tv'],platform_ids:[]},calls=[];
 const transport={put:async(...args)=>{calls.push(args);return {data:{preferences:args[1]}};}};
 const saved=await saveProfileCategories(transport,snapshot,['tv'],'TEST_ONLY_REVISION');assert.deepEqual(saved.categories,['tv']);assert.equal(calls.length,1);assert.equal(calls[0][0],'/discovery/preferences');assert.equal(calls[0][2].headers['X-Preferences-Version'],'TEST_ONLY_REVISION');
 await assert.rejects(saveProfileCategories({put:async()=>({data:{error:'TEST ONLY resolved error'}})},snapshot,['tv'],'OLD'));
 await assert.rejects(saveProfileCategories({put:async()=>({data:{preferences:snapshot}})},snapshot,['tv'],'OLD'));
});
test('stale or uncertain saves are not retried automatically',async()=>{
 let calls=0;const failure={response:{status:409,data:{detail:{code:'stale_preferences'}}}};
 await assert.rejects(saveProfileCategories({put:async()=>{calls++;throw failure;}},{favorite_genres:[],avoid_genres:[],categories:['movie'],platform_ids:[]},['tv'],'OLD'));
 assert.equal(calls,1);
});
test('coming categories, empty selection and duplicates cannot enter a save payload',()=>{
 const original={favorite_genres:[],avoid_genres:[],categories:['movie'],platform_ids:[]};
 for(const selected of [[],['anime'],['manga'],['game'],['book'],['movie','movie']])assert.throws(()=>categoryPreferences(original,selected));
 assert(sameCategories(['movie','tv'],['tv','movie']));assert(!sameCategories(['movie'],['tv']));
});
