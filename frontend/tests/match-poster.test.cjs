// Isolated image-loader responses, no network or application data.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/match-poster.ts'),m=new Module(file);
m.require=n=>n==='react-native'?{Image:{prefetch:()=>{throw Error('No real prefetch in tests');}}}:require(n);
m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);
const {createMatchPosterLoader}=m.exports;
test('proposal prefetch is reused by scene preparation and supports web void or native true',async()=>{
 for(const success of [undefined,true]){let calls=0;const loader=createMatchPosterLoader(async()=>{calls++;return success;});
  const early=loader.prime('TEST_POSTER');assert.equal(await loader.prepare('TEST_POSTER'),'ready');assert.equal(await early,'ready');assert.equal(calls,1);}
});
test('missing and failed posters release the result without throwing or retrying',async()=>{
 for(const fail of [()=>Promise.resolve(false),()=>Promise.reject(Error('TEST ONLY')),()=>{throw Error('TEST ONLY');}]){let calls=0;const loader=createMatchPosterLoader(()=>{calls++;return fail();});
  assert.equal(await loader.prepare(undefined),'missing');assert.equal(calls,0);assert.equal(await loader.prepare('TEST_BAD'),'failed');assert.equal(await loader.prepare('TEST_BAD'),'failed');assert.equal(calls,1);}
});
test('a stalled poster has a finite budget; late success warms cache without changing the settled scene result',async()=>{
 let resolve,calls=0;const loader=createMatchPosterLoader(()=>{calls++;return new Promise(r=>resolve=r);},15);
 const result=await loader.prepare('TEST_SLOW');assert.equal(result,'timeout');resolve(true);await Promise.resolve();
 assert.equal(result,'timeout');assert.equal(await loader.prepare('TEST_SLOW'),'ready');assert.equal(calls,1);
});

test('a cold poster taking 700 ms remains within the actual preparation budget',async()=>{
 let resolve;const loader=createMatchPosterLoader(()=>new Promise(r=>resolve=r));
 const prepared=loader.prepare('TEST_COLD_POSTER');await new Promise(r=>setTimeout(r,700));resolve(true);assert.equal(await prepared,'ready');
});
