const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const {discoveryPosterSource,posterSource,forYouCaption}=require('./poster-support.cjs');
const root='https://image.tmdb.org/t/p/';
test('full-bleed discovery uses the crop dimensions and caps the download to a 780px portrait',()=>{
 const origin=new URL('w342/a.jpg',root);
 assert.equal(new URL(discoveryPosterSource(origin.href,320,680,1)).pathname,'/t/p/w500/a.jpg');
 assert.equal(new URL(discoveryPosterSource(origin.href,390,730,3)).pathname,'/t/p/w780/a.jpg');
 assert.equal(discoveryPosterSource('https://images.example/poster.jpg',390,730,3),'https://images.example/poster.jpg');
});
test('image sizes follow the verified configuration and measured density, never rewrite another provider',()=>{
 assert.equal(posterSource(root+'w500/a.jpg',120,2),root+'w342/a.jpg');assert.equal(posterSource(root+'w500/a.jpg',390,2),root+'w780/a.jpg');
 assert.equal(posterSource(root+'w500/a.jpg',360,3),root+'original/a.jpg');assert.equal(posterSource(root+'w780/a.jpg',640,2,'backdrop'),root+'w1280/a.jpg');
 for(const uri of ['https://other.example/w500/a.jpg',root+'w500/a.jpg?token=TEST',root+'invalid/a.jpg','fixture:missing'])assert.equal(posterSource(uri,390,3),uri);
});
function load(file){const name=path.resolve(__dirname,'..',file),m=new Module(name);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,name);return m.exports;}
const {confirmedRating}=load('services/confirmed-rating.ts'),{detailFrame,usableDetailOrigin}=load('services/detail-motion.ts');
test('rating confirmation waits for the actual write and never retries or accepts a resolved error value',async()=>{
 let calls=0,resolve;const flight=confirmedRating(()=>{calls++;return new Promise(r=>resolve=r);});let done=false;flight.then(()=>done=true);await Promise.resolve();assert.equal(done,false);assert.equal(calls,1);
 resolve({data:{interaction_saved:true}});await flight;assert.equal(done,true);assert.equal(calls,1);
 await assert.rejects(confirmedRating(async()=>({data:{ok:true}})),/confirmation_missing/);
 await assert.rejects(confirmedRating(async()=>{throw Error('TEST timeout');}),/TEST timeout/);
});
test('detail expansion starts at measured poster, ends at the panel and has a stable missing-origin fallback',()=>{
 const from={x:20,y:90,width:320,height:480},to={x:8,y:8,width:374,height:700};
 assert.equal(detailFrame(0,from,to).x,20);assert.equal(detailFrame(1,from,to).height,700);assert.equal(detailFrame(.5,from,to).width,347);
 assert.equal(detailFrame(1,undefined,to).opacity,1);assert(usableDetailOrigin(from,390,844));assert(!usableDetailOrigin({...from,y:1000},390,844));
});
test('short captions are grounded in positive contributions and technical detail stays separate',()=>{
 const base={genres:['Comedy'],selection_group:'personalized',affinity:{contributions:[{source:'declared',value:4}]}};
 assert.match(forYouCaption(base),/commedia vicina ai tuoi gusti/);assert(!forYouCaption(base).includes('Generi dichiarati'));
 assert.equal(forYouCaption({...base,selection_group:'popular'}),'Popolare nel catalogo.');assert.equal(forYouCaption({...base,affinity:{contributions:[{source:'declared',value:-4}]}}),'Da esplorare nel catalogo.');
});
