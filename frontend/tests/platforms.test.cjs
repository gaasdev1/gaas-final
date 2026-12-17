const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const filename=path.resolve(__dirname,'../config/platforms.ts');const compiled=new Module(filename);compiled.filename=filename;compiled.paths=Module._nodeModulePaths(path.dirname(filename));
compiled._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true}}).outputText,filename);
const {platformGroups,togglePlatform,summarizeOffers,platformOffers,availabilitySummary,availableOffers,featured}=compiled.exports;
const primary={id:'netflix-test',name:'Netflix',display_name:'Netflix',featured_key:'netflix',region:'IT',verified_offer_count:2};
const channel={id:'channel-test',name:'A channel',region:'IT',verified_offer_count:2};
test('only verified local featured identities are promoted; secondary and missing selections survive',()=>{
 const rows=[primary,channel,{...primary,id:'foreign',region:'US'},{...primary,id:'stale',verified_offer_count:0}];
 const groups=platformGroups(rows,['channel-test','historical-test'],'IT');assert.deepEqual(groups.main.map(p=>p.id),['netflix-test']);assert(groups.other.some(p=>p.id==='historical-test'));
 assert.deepEqual(togglePlatform(['channel-test','historical-test'],'netflix-test'),['channel-test','historical-test','netflix-test']);
 assert.deepEqual(togglePlatform(['channel-test','historical-test'],'channel-test'),['historical-test']);
});
test('offer summaries do not equate a channel or store with a selected subscription',()=>{
 const offer={provider_id:'channel-test',name:'A channel',region:'IT',mode:'flatrate'};
 assert.equal(summarizeOffers([offer],[primary,channel],['netflix-test'],[],'IT'),'Altre opzioni nel dettaglio');
 assert.equal(summarizeOffers([{...offer,mode:'rent'}],[primary,channel],['channel-test'],[],'IT'),'A channel · noleggio');
 assert.equal(summarizeOffers([offer],[primary,channel],[],['buy'],'IT'),'Altre opzioni nel dettaglio');
 assert.equal(summarizeOffers([{...offer,provider_id:'netflix-test'}],[primary],[],[],'IT'),'Netflix · abbonamento');
});
test('the presentation list never supplies an invented selectable Hulu identity',()=>{assert.deepEqual(featured.find(p=>p.key==='hulu').catalog_ids,[]);assert(!featured.some(p=>p.catalog_ids.includes(2)||p.catalog_ids.includes(2243)));});
test('known services use fixed landing pages and unknown providers remain information only',()=>{
 const fixture=(name,catalog_id)=>({name,catalog_id,mode:'rent',region:'IT',url:'https://example.test/films/one'});
 const rows=platformOffers([fixture('Rakuten TV'),fixture('iWonder Full Amazon channel '),fixture('New provider'),fixture('Excluded provider',2285)]);
 assert.deepEqual(rows.map(row=>[row.name,row.home]),[
  ['Rakuten TV','https://www.rakuten.tv/it'],
  ['iWonder Full Amazon channel ',undefined],
  ['New provider',undefined],
 ]);
});

test('only fresh offers with a known mode from the stated territory are linked',()=>{
 const stamp=new Date(Date.now()-86400_000).toISOString();
 const base={name:'Netflix',provider_id:'qa',region:'IT',checked_at:stamp,mode:'flatrate'};
 const title={availability_status:'verified',availability_max_age_days:14,availability_region:'IT',availability_checked_at:stamp,
  availability:[base,...['free','ads','rent','buy','unknown'].map(mode=>({...base,mode})),{...base,region:'US'},{...base,checked_at:'2000-01-01'}]};
 assert.equal(availableOffers(title).length,5);
 assert.deepEqual(platformOffers(availableOffers(title))[0].modes,['Abbonamento','Gratis','Con pubblicità','Noleggio','Acquisto']);
 assert.match(availabilitySummary(title),/Netflix.*Abbonamento.*IT/);
 assert.match(availabilitySummary({...title,availability:[],availability_status:'stale'}),/ultimo controllo/);
 assert.equal(availabilitySummary({availability:[]}), 'Disponibilità non verificata');
});
