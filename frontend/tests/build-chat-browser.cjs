// Independent test bundle: production export never resolves the fake transport.
const path=require('node:path'),fs=require('node:fs');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=path.join(root,'build',process.env.GAAS_CHAT_FIXTURE_OUT||'chat-browser-fixture');
 const config=await require('metro-config').loadConfig({cwd:root,config:path.join(__dirname,'motion.metro.cjs')}),resolve=config.resolver.resolveRequest;
 config.resolver.resolveRequest=(context,name,platform)=>name==='./api'&&context.originModulePath.endsWith(path.join('services','discovery.ts'))?context.resolveRequest(context,path.join(__dirname,'chat-browser-api.ts'),platform):resolve(context,name,platform);
 config.maxWorkers=2;
 fs.mkdirSync(out,{recursive:true});
 await require('metro').runBuild(config,{entry:path.join(__dirname,'chat-browser-harness.tsx'),platform:'web',dev:false,minify:true,out:path.join(out,'bundle.js')});
 fs.cpSync(path.join(root,'assets/companion'),path.join(out,'assets/assets/companion'),{recursive:true});
 fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><title>Chat isolated test</title><style>html,body,#root{height:100%;margin:0}#root{display:flex}</style></head><body><div id="root"></div><script src="bundle.js"></script></body></html>');
})().catch(error=>{console.error(error);process.exitCode=1;});
