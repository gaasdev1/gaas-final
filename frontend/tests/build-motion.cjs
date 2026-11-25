// Explicit test-only entry/config. This command never exports application routes.
const path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const config=await require('metro-config').loadConfig({cwd:root,config:path.join(__dirname,'motion.metro.cjs')});
 config.maxWorkers=2;
 await require('metro').runBuild(config,{entry:path.join(__dirname,'motion-harness.tsx'),platform:'web',dev:false,minify:true,out:path.join(root,'build/swipe-motion-fixtures/bundle.js')});
})().catch(error=>{console.error(error.message);process.exitCode=1;});
