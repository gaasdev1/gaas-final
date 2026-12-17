// Explicit test entry only. No application routes, API calls or credentials.
const path=require('node:path'),fs=require('node:fs');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=path.join(root,'build/brand-v11-motion-fixture');fs.mkdirSync(out,{recursive:true});
 const config=await require('metro-config').loadConfig({cwd:root,config:path.join(__dirname,'brand-motion.metro.cjs')});config.maxWorkers=2;
 await require('metro').runBuild(config,{entry:path.join(__dirname,'brand-motion-harness.tsx'),platform:'web',dev:false,minify:true,out:path.join(out,'bundle.js')});
 fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>GAAS V11 motion QA</title><style>html,body,#root{height:100%;margin:0}#root{display:flex}</style><div id="root"></div><script src="bundle.js"></script>');
})().catch(error=>{console.error(error);process.exitCode=1;});
