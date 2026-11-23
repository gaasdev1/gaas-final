const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function fresh(){const file=path.resolve(__dirname,'../services/diagnostics.ts'),m=new Module(file);m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);return m.exports;}
for(const imageFirst of [true,false])test('entry requires matching controls and loaded image: '+imageFirst,()=>{
 const d=fresh(),raf=global.requestAnimationFrame,log=console.info;global.requestAnimationFrame=fn=>fn();console.info=()=>{};
 try{
  if(imageFirst){d.entryImageReady('PRIVATE_TEST_A');d.entryControlsReady('PRIVATE_TEST_B');}
  else{d.entryControlsReady('PRIVATE_TEST_B');d.entryImageReady('PRIVATE_TEST_A');}
  assert.equal(d.diagnosticSnapshot().length,0);
  d.entryImageReady('PRIVATE_TEST_B');d.entryControlsReady('PRIVATE_TEST_B');d.entryImageReady('PRIVATE_TEST_B');
  const events=d.diagnosticSnapshot();assert.equal(events.length,1);assert.equal(events[0].event,'entry_usable');assert.ok(events[0].startup_ms>=0);assert.deepEqual(Object.keys(events[0]).sort(),['event','startup_ms']);
 }finally{global.requestAnimationFrame=raf;console.info=log;}
});
