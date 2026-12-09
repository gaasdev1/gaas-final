const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/feed-response.ts'),loaded=new Module(file);loaded.filename=file;loaded.paths=Module._nodeModulePaths(path.dirname(file));
loaded._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);
const {acceptFeedResponse,mergePage}=loaded.exports;
test('temporary Match refusals are hard criteria and ignore array order',()=>{
 const {sameHardCriteria}=loaded.exports;
 assert.equal(sameHardCriteria({category:'movie'},{category:'movie',rejected_proposal_ids:['A']}),false);
 assert.equal(sameHardCriteria({rejected_proposal_ids:['A','B']},{rejected_proposal_ids:['B','A']}),true);
});
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
test('late pages from an old intent cannot contaminate the new Feed',async()=>{
 let state={active:true,scope:1},items=[];const delayed=deferred();
 const old=acceptFeedResponse(delayed.promise,1,()=>state,5,0,page=>{items=mergePage(items,page.items)});
 state={active:true,scope:2};await acceptFeedResponse(Promise.resolve({revision:6,items:[{id:'NEW_INTENT'}],next_offset:null}),2,()=>state,6,0,page=>{items=page.items});
 delayed.resolve({revision:5,items:[{id:'OLD_INTENT'}],next_offset:null});assert.equal(await old,false);assert.deepEqual(items,[{id:'NEW_INTENT'}]);
});
test('logout/unmount discards a late success and a late failure',async()=>{
 for(const failure of [false,true]){let active=true,applied=0;const delayed=deferred();const result=acceptFeedResponse(delayed.promise,1,()=>({active,scope:1}),1,0,()=>applied++);active=false;if(failure)delayed.reject(new Error('OLD_ACCOUNT'));else delayed.resolve({revision:1,items:[{id:'A'}],next_offset:null});assert.equal(await result,false);assert.equal(applied,0);}
});
test('pagination deduplicates overlapping pages while preserving their stable order',()=>{
 assert.deepEqual(mergePage([{id:'A'},{id:'B'}],[{id:'B'},{id:'C'},{id:'C'},{id:'D'}]).map(item=>item.id),['A','B','C','D']);
});
test('HTTP failure, malformed success and wrong revision cannot confirm a Feed update',async()=>{
 for(const request of [Promise.reject(new Error('NETWORK')),Promise.resolve({revision:2,items:[],next_offset:null}),Promise.resolve({revision:1,items:[],next_offset:0})]){let applied=false;await assert.rejects(acceptFeedResponse(request,1,()=>({active:true,scope:1}),1,0,()=>{applied=true}));assert.equal(applied,false);}
});


// A changed hard constraint must clear obsolete cards, while compatible updates retain them.
test('new hard constraints are incompatible with the old visible page',()=>{
 const {sameHardCriteria}=loaded.exports;
 assert.equal(sameHardCriteria({category:'movie',max_minutes:120},{category:'movie',max_minutes:90}),false);
 assert.equal(sameHardCriteria({category:'movie',languages:['ko']},{category:'movie',languages:[]}),false);
 assert.equal(sameHardCriteria({category:'movie',platform_required:true,platform_ids:['A']},{category:'movie',platform_required:true,platform_ids:['B']}),false);
});
test('soft ranking changes and reordered set values do not invalidate eligible visible cards',()=>{
 const {sameHardCriteria}=loaded.exports;
 assert.equal(sameHardCriteria({category:'movie',genres:['A','B'],moods:['teso'],personalization:'usual'},{category:'movie',genres:['B','A'],moods:['leggero'],personalization:'explore'}),true);
});
