// Actual discovery hook + actual Scopri prefetch effect, isolated transport.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const load=(file,resolve)=>{const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,name);return m.exports;};
const responses=load('services/feed-response.ts'),presentation=load('services/chat-presentation.ts');
const feed=fs.readFileSync(path.resolve(__dirname,'../app/tabs/feed.tsx'),'utf8');
const prefetchSource=feed.match(/useEffect\(\(\)=>\{\s*if\(discovery\.ready&&!discovery\.loading[\s\S]*?\]\);/)[0];
const prefetch=new Function('useEffect','discovery','pool','decidedIds',prefetchSource);
const endCondition=feed.match(/\{(!cardIsLoading && !isError && !discovery\.error[^\n]+) && \(/)[1];
const isEnd=new Function('discovery','item',`const cardIsLoading=false,isError=false,showResults=false;return ${endCondition};`);
const tick=()=>new Promise(r=>setImmediate(r));
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};}
const cards=(...ids)=>ids.map(id=>({id,content_type:'movie'}));
const page=(items,next_offset,revision=1)=>({items,revision,next_offset,candidate_count:100,empty_reason:items.length?null:'filters_too_restrictive'});
function harness(initial=page(cards('A','B'),20)){
 let cursor=0,cells=[],effects=[],pending=[],owner='TEST_A',bootstrap=initial,decided=new Set();const requests=[];
 const react={useRef:v=>{const i=cursor++;return cells[i]??(cells[i]={current:v});},useState:v=>{const i=cursor++;if(!(i in cells))cells[i]=v;return[cells[i],n=>{cells[i]=typeof n==='function'?n(cells[i]):n;}];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const storage={getAllKeys:async()=>[],getItem:async()=>null};
 const api={get:async(route,options)=>{
  if(route==='/discovery/bootstrap')return{data:{config:{ready:true},state:{intent:{category:bootstrap.items[0]?.content_type??'movie'},conversation:[],version:bootstrap.revision,feed_revision:bootstrap.revision},page:bootstrap}};
  assert.equal(route,'/discovery/feed');const f=deferred();requests.push({...f,params:options.params});return f.promise;
 }};
 const {useDiscovery}=load('services/discovery.ts',n=>n==='react'?react:n==='react-native'?{AppState:{addEventListener:()=>({remove(){}})}}:n==='@react-native-async-storage/async-storage'?{__esModule:true,default:storage}:n==='./api'?{api,authSession:{getState:()=>({profile:{id:owner}}),takeBootstrap:()=>undefined}}:n==='./feed-response'?responses:n==='./chat-presentation'?presentation:n==='./companion-expression'?load('services/companion-expression.ts'):n==='./diagnostics'?{recordUIEvent(){}}:undefined);
 const render=()=>{cursor=0;const d=useDiscovery();prefetch(react.useEffect,d,d.items,decided);const work=pending;pending=[];work.forEach(fn=>fn());return d;};
 const flush=async()=>{let d;for(let i=0;i<4;i++){await tick();d=render();}return d;};
 render();return{render,flush,requests,decide:ids=>decided=new Set(ids),owner:v=>owner=v,bootstrap:v=>bootstrap=v,unmount:()=>{effects.forEach(e=>e?.cleanup?.());}};
}
test('slow page preserves usable cards, marks only continuation busy and never declares exhaustion',async()=>{
 const h=harness(),d=await h.flush();assert.equal(h.requests.length,1);assert(d.pageLoading);assert.equal(d.items[0].id,'A');assert.equal(isEnd(d,undefined),false);
 h.decide(['A','B']);const waiting=h.render();assert.equal(waiting.page.next_offset,20);assert.equal(isEnd(waiting,undefined),false);
 h.requests[0].resolve({data:page(cards('C'),null)});const done=await h.flush();assert.deepEqual(done.items.map(c=>c.id),['A','B','C']);assert.equal(done.pageLoading,false);assert.equal(isEnd(done,done.items[2]),false);
});
test('HTTP error and timeout keep cursor/criteria, no automatic retry; explicit double retry sends one read',async()=>{
 for(const error of [{response:{status:503}},new Error('TEST_TIMEOUT')]){
  const h=harness();await h.flush();h.requests[0].reject(error);const d=await h.flush();assert(d.pageError);assert.equal(d.error,'');assert.equal(isEnd(d,undefined),false);assert.equal(d.page.next_offset,20);assert.equal(h.requests.length,1);
  const before=JSON.stringify(d.state);const a=d.more(),b=d.more();assert.equal(h.requests.length,2);assert.equal(h.requests[1].params.offset,20);
  h.requests[1].resolve({data:page(cards('B','C'),null)});await Promise.all([a,b]);const recovered=await h.flush();assert.equal(recovered.pageError,'');assert.equal(JSON.stringify(recovered.state),before);assert.deepEqual(recovered.items.map(c=>c.id),['A','B','C']);
 }
});
test('empty nonterminal pages continue at returned cursor; overlapping pages neither duplicate nor skip cards',async()=>{
 const h=harness();await h.flush();h.requests[0].resolve({data:page([],40)});let d=await h.flush();assert.equal(h.requests[1].params.offset,40);assert.equal(isEnd(d,undefined),false);
 h.requests[1].resolve({data:page(cards('B','C','C','D'),60)});d=await h.flush();assert.equal(h.requests[2].params.offset,60);
 h.requests[2].resolve({data:page(cards('E'),null)});d=await h.flush();assert.deepEqual(d.items.map(c=>c.id),['A','B','C','D','E']);assert.equal(h.requests.length,3);assert.equal(isEnd(d,undefined),true);
});
test('terminal empty page ends only when no visible card remains, regardless of original candidate count',async()=>{
 const h=harness();await h.flush();h.requests[0].resolve({data:page([],null)});const d=await h.flush();assert.equal(d.page.candidate_count,100);assert.equal(h.requests.length,1);assert.equal(isEnd(d,d.items[0]),false);assert.equal(isEnd(d,undefined),true);
});
test('new category/revision ignores old success and its finally cannot unlock a newer page',async()=>{
 const h=harness();let d=await h.flush();h.bootstrap(page([{id:'TV',content_type:'tv'}],20,2));await d.reload();d=await h.flush();assert.equal(h.requests.length,2);
 h.requests[0].resolve({data:page(cards('OLD'),40)});d=await h.flush();assert(d.pageLoading);assert.deepEqual(d.items.map(c=>c.id),['TV']);await d.more();assert.equal(h.requests.length,2);
 h.requests[1].resolve({data:page([{id:'TV2',content_type:'tv'}],null,2)});d=await h.flush();assert.deepEqual(d.items.map(c=>c.id),['TV','TV2']);
});
test('late error from previous revision cannot poison a new page or restart a request',async()=>{
 const h=harness();let d=await h.flush();h.bootstrap(page(cards('NEW'),null,2));await d.reload();h.requests[0].reject(new Error('OLD'));d=await h.flush();assert.equal(d.pageError,'');assert.equal(d.error,'');assert.deepEqual(d.items.map(c=>c.id),['NEW']);assert.equal(h.requests.length,1);
});
test('old account callbacks cannot deliver or send pages under a different account',async()=>{
 const h=harness();const old=await h.flush();h.owner('TEST_B');await old.more();assert.equal(h.requests.length,1);h.requests[0].resolve({data:page(cards('PRIVATE_OLD'),40)});await h.flush();
 assert(!h.render().items.some(c=>c.id==='PRIVATE_OLD'));h.bootstrap(page(cards('ACCOUNT_B'),null,3));await h.render().reload();const d=await h.flush();assert.deepEqual(d.items.map(c=>c.id),['ACCOUNT_B']);assert.equal(d.pageLoading,false);assert.equal(d.pageError,'');
});
test('unmount discards late success',async()=>{
 const h=harness();await h.flush();h.unmount();h.requests[0].resolve({data:page(cards('LATE'),null)});await tick();assert(!h.render().items.some(c=>c.id==='LATE'));
});
test('nonadvancing cursor is recoverable error and is never an exhaustion signal',async()=>{
 const h=harness();await h.flush();h.requests[0].resolve({data:page([],20)});const d=await h.flush();assert(d.pageError);assert.equal(d.page.next_offset,20);assert.equal(isEnd(d,undefined),false);assert.equal(h.requests.length,1);
});
test('empty pages never clear user genres and a terminal filtered page offers the filter editor',()=>{
 const d={ready:true,loading:false,busy:false,pageLoading:false,pageError:'',page:page([],40)};
 assert.equal(isEnd(d,undefined),false);
 d.page.next_offset=null;
 assert.equal(isEnd(d,undefined),true);
 assert.doesNotMatch(feed,/expandGenres|auto_expand_genres/);
 assert.match(feed,/filters_too_restrictive','availability_not_verified'[\s\S]*?setFiltersOpen\(true\)[\s\S]*?>Modifica filtri</);
});
