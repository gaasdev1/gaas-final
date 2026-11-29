// Actual grouped artwork hook, controlled image outcomes, no real image/network.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness(){let cursor=0,cells=[],effects=[],pending=[],requests=[];
 const react={useState:initial=>{const i=cursor++;if(!(i in cells))cells[i]=initial;return [cells[i],value=>cells[i]=typeof value==='function'?value(cells[i]):value];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((v,j)=>v!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const filename=path.resolve(__dirname,'../components/useMatchPoster.ts'),m=new Module(filename);m.require=name=>name==='@/services/poster-source'?require('./poster-support.cjs'):name==='react'?react:name==='@/services/match-poster'?{prepareMatchPoster:uri=>new Promise(resolve=>requests.push({uri,resolve}))}:require(name);
 m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,filename);
 return {requests,render:(items,enabled=true)=>{cursor=0;const value=m.exports.useMatchArtworks(items,enabled);const work=pending;pending=[];work.forEach(fn=>fn());return value;},unmount:()=>effects.forEach(e=>e?.cleanup?.())};
}
const sample=[0,1,2,3].map(i=>({id:'TEST_'+i,image_url:'TEST_IMAGE_'+i}));
test('three posters prepare concurrently and freeze only confirmed artwork before the scene',async()=>{
 const h=harness();assert.equal(h.render(sample).prepared,false);assert.equal(h.requests.length,3);
 h.requests[0].resolve('ready');h.requests[1].resolve('timeout');await tick();assert.equal(h.render(sample).prepared,false);
 h.requests[2].resolve('failed');await tick();const ready=h.render(sample);assert.equal(ready.prepared,true);assert.equal(ready.available,true);assert.deepEqual([...ready.candidateIds],['TEST_0']);h.unmount();
});
test('a late preparation cannot replace a different result or resurrect an abandoned hook',async()=>{
 const h=harness();h.render(sample);const changed=[{id:'NEW',image_url:'NEW_IMAGE'}];h.render(changed);
 for(const r of h.requests.slice(0,3))r.resolve('ready');await tick();assert.equal(h.render(changed).prepared,false);
 h.requests[3].resolve('ready');await tick();assert.deepEqual([...h.render(changed).candidateIds],['NEW']);h.unmount();
 const away=harness();away.render(sample);away.unmount();away.requests.forEach(r=>r.resolve('ready'));await tick();
});
