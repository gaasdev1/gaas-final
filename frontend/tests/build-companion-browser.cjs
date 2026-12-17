// Test-only bundle. Production Expo Router never imports this entry.
const fs=require('node:fs');
const path=require('node:path');
(async()=>{
 const root=path.resolve(__dirname,'..');
 const output=path.join(root,'build/companion-prototype');
 fs.mkdirSync(output,{recursive:true});
 const config=await require('metro-config').loadConfig({cwd:root,config:path.join(__dirname,'brand-motion.metro.cjs')});
 config.maxWorkers=2;
 await require('metro').runBuild(config,{entry:path.join(__dirname,'companion-browser-harness.tsx'),platform:'web',dev:false,minify:true,out:path.join(output,'bundle.js')});
 fs.cpSync(path.join(root,'assets/companion'),path.join(output,'assets/assets/companion'),{recursive:true});
 fs.writeFileSync(path.join(output,'index.html'),'<!DOCTYPE html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mascotte GAAS</title><style>html,body,#root{height:100%;margin:0}#root{display:flex;background:#08090B}</style><div id="root"></div><script src="/bundle.js"></script></html>');
})().catch(error=>{console.error(error);process.exitCode=1;});
