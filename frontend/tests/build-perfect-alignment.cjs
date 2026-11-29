// All content and debug controls remain in tests, outside Expo application routes.
const path=require('node:path'),fs=require('node:fs');
(async()=>{
 const root=path.resolve(__dirname,'..'),out=path.join(root,'build/perfect-alignment-fixture');fs.mkdirSync(out,{recursive:true});
 const config=await require('metro-config').loadConfig({cwd:root,config:path.join(__dirname,'motion.metro.cjs')});config.maxWorkers=2;
 await require('metro').runBuild(config,{entry:path.join(__dirname,'perfect-alignment-harness.tsx'),platform:'web',dev:false,minify:true,out:path.join(out,'bundle.js')});
 const fonts=path.join(out,'assets/assets/fonts');fs.mkdirSync(fonts,{recursive:true});
 for(const name of ['Manrope-Regular.ttf','Manrope-Medium.ttf','Manrope-Bold.ttf','SpaceGrotesk-Bold.ttf'])fs.copyFileSync(path.join(root,'assets/fonts',name),path.join(fonts,name));
 fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Perfect Alignment QA</title><style>html,body,#root{height:100%;margin:0}#root{display:flex}</style></head><body><div id="root"></div><script src="bundle.js"></script></body></html>');
 const titles=['ORBITE','LA NOTTE BLU','OLTRE IL MARE'],colors=['#C18E59','#42699E','#578976'];
 for(let i=0;i<3;i++)fs.writeFileSync(path.join(out,`poster-${i}.svg`),`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900"><defs><linearGradient id="g" x2=".2" y2="1"><stop stop-color="${colors[i]}"/><stop offset=".55" stop-color="#11141b"/><stop offset="1" stop-color="${colors[i]}"/></linearGradient><radialGradient id="e"><stop stop-color="#090b10" offset=".8"/><stop stop-color="${colors[i]}" offset=".9"/><stop stop-color="#E7D8BD" offset=".94"/><stop stop-color="${colors[i]}" offset=".96"/><stop stop-color="#11141b" offset="1"/></radialGradient></defs><rect width="600" height="900" fill="url(#g)"/><circle cx="300" cy="340" r="200" fill="url(#e)"/><path d="M0 730L150 580L290 760L440 600L600 740V900H0" fill="#08090B"/><text x="300" y="480" text-anchor="middle" fill="#F4F3EF" font-family="sans-serif" font-size="32" letter-spacing="8">${titles[i]}</text><text x="300" y="840" text-anchor="middle" fill="#9298A3" font-family="sans-serif" font-size="18">LOCANDINA SINTETICA DI COLLAUDO</text></svg>`);
})().catch(error=>{console.error(error);process.exitCode=1;});
