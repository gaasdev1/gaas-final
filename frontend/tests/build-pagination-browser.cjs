// Test-only Metro entry, never referenced by app.config or the production bundle.
const path=require('path'),fs=require('fs');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=path.join(root,'build/pagination-qa-20261206');fs.mkdirSync(out,{recursive:true});
 const config=await require('metro-config').loadConfig({cwd:root,config:path.join(__dirname,'brand-motion.metro.cjs')}),resolve=config.resolver.resolveRequest,mock=path.join(__dirname,'pagination-browser-mocks.ts');config.maxWorkers=2;
 config.resolver.resolveRequest=(context,name,platform)=>{
  const resolved=name.startsWith('@/')?path.join(root,name.slice(2)):name.startsWith('.')?path.resolve(path.dirname(context.originModulePath),name):name;
  if(['services/api','services/decision-sync','services/diagnostics','services/beta-analytics-runtime'].some(p=>resolved===path.join(root,p))||name==='expo-router'||name==='@react-native-async-storage/async-storage')return{type:'sourceFile',filePath:mock};
  return resolve(context,name,platform);
 };
 await require('metro').runBuild(config,{entry:path.join(__dirname,'pagination-browser-harness.tsx'),platform:'web',dev:false,minify:true,out:path.join(out,'bundle.js')});
 fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>GAAS Scopri · test isolato</title><style>html,body,#root{height:100%;margin:0}#root{display:flex}</style><div id="root"></div><script src="bundle.js"></script>');
})().catch(e=>{console.error(e);process.exitCode=1;});
