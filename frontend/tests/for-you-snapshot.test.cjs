const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/for-you-snapshot.ts'),m=new Module(file);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);const {stableForYou}=m.exports;
test('confirmed preference/rating refresh updates metadata without moving the current page and marks removed recommendations unavailable',()=>{
 const old=[{id:'A',rating:1},{id:'B',rating:2},{id:'C',rating:3}],next=[{id:'C',rating:5},{id:'B',rating:4},{id:'D',rating:1}];
 const result=stableForYou(old,next);assert.deepEqual(result.items.map(i=>i.id),['A','B','C']);assert.equal(result.items[1].rating,4);assert.equal(result.items[2].rating,5);assert.deepEqual(result.unavailable,['A']);assert(result.changed);assert.equal(old[1].rating,2);
});
