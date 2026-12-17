const {test}=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs'),path=require('node:path');
function action(route,name,env){
 const filename=path.resolve(__dirname,'../app/tabs',route+'.tsx'),source=fs.readFileSync(filename,'utf8'),ast=ts.createSourceFile(filename,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let fn;
 function find(n){if(ts.isFunctionDeclaration(n)&&n.name?.text===name)fn=n;ts.forEachChild(n,find);}find(ast);assert(fn);
 const js=ts.transpileModule(fn.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 return Function(...Object.keys(env),js+';return '+name)(...Object.values(env));
}
function harness(route){
 let resolve,reject;const response=new Promise((yes,no)=>{resolve=yes;reject=no;}),events=[],calls=[],navigation=[];let refresh=0,posterFlights=0;
 const owner={profile:{id:'TEST_A'}},mounted={current:true},focused={current:true},scope={current:0},lock={current:false},view={current:'TEST_A:movie:true'},epoch={current:0};
 const env={api:{post:(url)=>{calls.push(url);return response;}},axisLock:lock,lock,setAxisBusy:value=>events.push(['busy',value]),setBusy:value=>events.push(['busy',value]),vaultFeedback:undefined,setVaultFeedback:value=>{env.vaultFeedback=value;events.push(['vault',value]);},setAnalysis:()=>{},closeChat:()=>{},router:{push:path=>navigation.push(path)},saveScope:scope,auth:owner,mounted,focused,authSession:{getState:()=>owner},setSavedCard:id=>events.push(['saved',id]),setLocalNotice:text=>events.push(['notice',text]),guided:{reload:async()=>{refresh++;}},cinemaRef:{current:{collect:()=>posterFlights++}},currentOwner:{current:'TEST_A'},owner:'TEST_A',viewScope:view,viewEpoch:epoch,alive:mounted,client:{setQueryData:(_,update)=>events.push(['saved',update([])])},setNotice:text=>events.push(['notice',text]),favorites:{refetch:async()=>{refresh++;}}};
 const save=card=>action(route,route==='feed'?'bookmark':'save',env)(card);
 return {save,navigation,resolve,reject,events,calls,mounted,focused,scope,owner,env,epoch,posterFlights:()=>posterFlights,refresh:()=>refresh};
}
const card={id:'TEST_CARD',image_url:'TEST_ONLY'};
for(const route of ['feed','search']){
 test(route+': pending uses one request, success needs explicit ok and never moves the poster',async()=>{
  const h=harness(route),flight=h.save(card);await h.save(card);assert.equal(h.calls.length,1);assert(h.events.some(([k,v])=>k==='vault'&&v.state==='pending'));assert(!h.events.some(([k])=>k==='saved'));
  h.resolve({data:{ok:true,created:true}});await flight;assert(h.events.some(([k,v])=>k==='vault'&&v.state==='saved'));assert.equal(h.posterFlights(),0);assert.equal(h.calls.length,1);assert.equal(h.refresh(),1);
 });
 for(const outcome of ['http_error','timeout','invalid_ack'])test(route+': '+outcome+' never seals success or retries',async()=>{
  const h=harness(route),flight=h.save(card);if(outcome==='invalid_ack')h.resolve({data:{ok:false}});else h.reject(outcome==='timeout'?Error('TEST timeout'):{response:{status:500}});await flight;
  assert(h.events.some(([k,v])=>k==='vault'&&v.state==='error'));assert(!h.events.some(([k,v])=>k==='saved'||k==='vault'&&v.state==='saved'));assert.equal(h.calls.length,1);assert.equal(h.posterFlights(),0);
  if(route==='feed'){await h.save(card);assert.deepEqual(h.navigation,['/tabs/favorites']);assert.equal(h.calls.length,1);}
 });
 for(const boundary of ['account','exit_return','unmount'])test(route+': late confirmation after '+boundary+' produces no visual success',async()=>{
  const h=harness(route),flight=h.save(card);
  if(boundary==='account'){h.owner.profile.id='TEST_B';h.env.currentOwner.current='TEST_B';}
  if(boundary==='exit_return'){h.scope.current++;h.epoch.current++;}
  if(boundary==='unmount')h.mounted.current=false;
  h.resolve({data:{ok:true,created:true}});await flight;assert(!h.events.some(([k,v])=>k==='saved'||k==='vault'&&v.state==='saved'));assert.equal(h.posterFlights(),0);assert.equal(h.calls.length,1);
 });
}
