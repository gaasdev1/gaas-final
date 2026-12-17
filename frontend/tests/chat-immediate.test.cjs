// Actual discovery hook with controlled React hooks, storage and transport.
// No Auth, browser, model, production data or network.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file,resolve){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m.require=n=>resolve?.(n)??require(n);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,name);return m.exports;}
const previousFrame=global.requestAnimationFrame;global.requestAnimationFrame=()=>1;require('node:test').after(()=>{global.requestAnimationFrame=previousFrame;});
const presentation=load('services/chat-presentation.ts'),responses=load('services/feed-response.ts');
const companion=load('services/companion-expression.ts');
test('only the current exception question shows confirmation controls',()=>{
 const pending={role:'assistant',content:'Exception?',genre_exception:{version:4,genres:['Horror']}};
 assert.equal(presentation.activeGenreException([pending],4),pending.genre_exception);
 assert.equal(presentation.activeGenreException([pending],5),undefined);
 assert.equal(presentation.activeGenreException([pending,{role:'assistant',content:'new search'}],4),undefined);
});
test('opening general Chat preserves the current search without attaching a card; new search remains explicit',()=>{
 const feed=fs.readFileSync(path.resolve(__dirname,'../app/tabs/feed.tsx'),'utf8');
 const initial=feed.match(/useState<\{mode:ChatFocus;reference\?:Content\}>\(\{mode:'([^']+)'\}/)[1];
 assert.equal(initial,'auto');
 assert.equal(presentation.readinessChatFocus(initial,'sotto 90 minuti',false),'auto');
 assert.equal(presentation.selectedChatReference(initial,'VISIBLE_CARD'),undefined);
 assert.equal(presentation.readinessChatFocus(initial,'Nuova ricerca: thriller',false),'independent');
 assert(feed.includes("if(aiOpen)setChatFocus({mode:'auto'})"));
 assert(feed.includes("onClearReference={()=>void changeChatFocus('auto')}"));
});
test('readiness answers keep current general search without attaching a card; explicit new search stays independent',()=>{
 assert.equal(presentation.readinessChatFocus('independent','120 minuti',true),'auto');
 assert.equal(presentation.selectedChatReference('auto','VISIBLE_CARD'),undefined);
 assert.equal(presentation.readinessChatFocus('independent','120 minuti',false),'independent');
 assert.equal(presentation.readinessChatFocus('independent','Massimo 90 minuti. Mantieni gli altri criteri',false),'auto');
 assert.equal(presentation.readinessChatFocus('independent','Nuova ricerca: thriller',true),'independent');
 assert.equal(presentation.readinessChatFocus('title','120 minuti',true),'title');
 assert.equal(presentation.readinessChatFocus('independent','Nuova ricerca',true,true),'independent');
});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};};
const intent={category:'movie',personalization:'usual',moods:[],genres:[],exclude_genres:[],platform_ids:[],platform_required:false,availability_modes:['flatrate'],max_minutes:null,min_year:null,max_year:null,languages:[],popularity:'any',excluded_content_ids:[]};
const initial={intent,conversation:[],version:1,feed_revision:1};
function harness(saved=new Map()){
 let owner='TEST_A',cursor=0,cells=[],effects=[],pending=[],response=deferred(),storageWait,failStorage=false,cancelStatus='ABANDONED',recoverable=false,receiptStatus='RUNNING';const calls=[],events=[],gets=[],storageReads=[];
 const react={useRef:value=>{const i=cursor++;return cells[i]??(cells[i]={current:value});},useState:initial=>{const i=cursor++;if(!(i in cells))cells[i]=initial;return[cells[i],next=>{cells[i]=typeof next==='function'?next(cells[i]):next;}];},useEffect:(fn,deps)=>{const i=cursor++;if(!effects[i]||deps.some((d,j)=>d!==effects[i].deps[j]))pending.push(()=>{effects[i]?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const storage={getAllKeys:async()=>[...saved.keys()],getItem:async key=>saved.get(key),multiGet:async keys=>{storageReads.push([...keys]);return keys.map(key=>[key,saved.get(key)??null]);},setItem:async(key,value)=>{if(failStorage)throw Error('TEST storage failure');if(storageWait)await storageWait.promise;saved.set(key,value);},removeItem:async key=>saved.delete(key)};
 const api={get:async route=>(gets.push(route),route==='/discovery/bootstrap'?{data:{config:{ready:true,chat_operations_enabled:true,ai_ready:true},state:initial,page:{items:[],revision:1,next_offset:null}}}:route==='/discovery/state'?{data:initial}:route.startsWith('/discovery/feed')?{data:{items:[],revision:2,next_offset:null}}:(receiptStatus==='ABSENT'?Promise.reject({response:{status:404}}):{data:{status:receiptStatus,recoverable}})),post:async(route,body)=>{calls.push({route,body});if(route.endsWith('/cancel'))return {data:{status:cancelStatus}};if(route.endsWith('/release'))return {data:{status:'ABANDONED'}};return response.promise;}};
 const {useDiscovery}=load('services/discovery.ts',n=>n==='react'?react:n==='react-native'?{AppState:{addEventListener:()=>({remove(){}})}}:n==='@react-native-async-storage/async-storage'?{__esModule:true,default:storage}:n==='./api'?{api,authSession:{getState:()=>({status:'ready',profile:{id:owner}}),takeBootstrap:()=>undefined}}:n==='./feed-response'?responses:n==='./chat-presentation'?presentation:n==='./companion-expression'?companion:n==='./diagnostics'?{recordUIEvent:(...args)=>events.push(args)}:undefined);
 const render=()=>{cursor=0;const result=useDiscovery();const work=pending;pending=[];work.forEach(fn=>fn());return result;};
 return{saved,calls,events,gets,storageReads,render,ready:async()=>{render();await tick();render();await tick();return render();},receiptStatus:value=>receiptStatus=value,cancelStatus:value=>cancelStatus=value,recoverable:()=>recoverable=true,owner:value=>owner=value,hold:()=>{storageWait=deferred();return storageWait;},fail:()=>failStorage=true,answer:(operation='inform',extra={})=>{const sent=calls.find(c=>c.route==='/discovery/chat').body;response.resolve({data:{request_id:sent.request_id,operation,feed_updated:operation==='update_intent',state:{...initial,version:2,feed_revision:operation==='update_intent'?2:1,conversation:[{id:sent.request_id+':user',operation_id:sent.request_id,role:'user',content:sent.message},{id:sent.request_id+':assistant',operation_id:sent.request_id,role:'assistant',content:'TEST RESPONSE'}]},...extra}});},reject:(code='ai_timeout',status=504)=>response.reject({response:{status,data:{detail:{code}}}})};
}
test('local bubble and composer callback precede delayed storage and HTTP; response never clears a later draft',async()=>{
 const h=harness();let discovery=await h.ready();const storage=h.hold();let draft='TEST MESSAGE';
 const flight=discovery.chat(draft,'TITLE',[],{focus:'title',onLocal:()=>{draft='';}});discovery=h.render();
 assert.equal(draft,'');assert.equal(discovery.localChats[0].message,'TEST MESSAGE');assert.equal(h.calls.length,0);
 assert.equal(presentation.chatRows([],discovery.localChats).length,1);draft='NEW DRAFT';
 storage.resolve();await tick();h.answer();await flight;discovery=h.render();
 assert.equal(draft,'NEW DRAFT');assert.equal(discovery.localChats.length,0);assert.equal(discovery.state.conversation.length,2);
 assert.equal(discovery.companionCue?.reaction,'response');
 assert.equal(presentation.chatRows(discovery.state.conversation,[])[0].key,h.calls[0].body.request_id+':user');
});
test('same-turn double tap makes one stable operation and one HTTP request',async()=>{
 const h=harness(),d=await h.ready();const first=d.chat('TEST');assert.equal(await d.chat('TEST'),false);await tick();assert.equal(h.calls.length,1);h.answer();await first;
 assert(!('_local_status' in h.calls[0].body));assert(!('_started_at' in h.calls[0].body));
});

test('409 terminal failure is authoritatively reconciled, preserves editable text and permits a new ID',async()=>{
 const h=harness(),d=await h.ready();h.receiptStatus('FAILED');const flight=d.chat('TEST TERMINAL');await tick();const old=h.calls[0].body.request_id;h.reject('chat_operation_closed',409);await flight;await tick();
 const state=h.render();assert.equal(state.pendingChat,undefined);assert.equal(state.localChats[0]._local_status,'failed');assert.equal(state.localChats[0].message,'TEST TERMINAL');
 assert.equal(state.recoverChat(state.localChats[0]),'TEST TERMINAL');
 // A later explicit send has a new ID and excludes local replacement metadata.
 const next=state.chat('TEST TERMINAL EDITED');await tick();assert.notEqual(h.calls[1].body.request_id,old);assert(!('_replaces_request_id' in h.calls[1].body));await next;
 assert.equal(h.calls.filter(c=>c.route==='/discovery/chat').length,2);
});

test('409 does not unlock a running or uncertain operation or automatically repost it',async()=>{
 for(const status of ['RUNNING','UNCERTAIN']){
  const h=harness(),d=await h.ready();h.receiptStatus(status);const flight=d.chat('TEST PENDING');await tick();h.reject('chat_operation_closed',409);await flight;const state=h.render();assert(state.pendingChat);assert.equal(await state.chat('ANOTHER'),false);assert.equal(h.calls.length,1);
 }
});

test('a confirmed catalog rejection explains the error and unlocks the preserved draft without reposting',async()=>{
 const h=harness(),d=await h.ready();h.receiptStatus('FAILED');
 const flight=d.chat('TEST YEAR');await tick();h.reject('invalid_catalog_filters',422);await flight;
 const state=h.render();
 assert.equal(state.pendingChat,undefined);
 assert.match(state.error,/anni o il voto/);
 assert.equal(state.recoverChat(state.localChats[0]),'TEST YEAR');
 assert.equal(h.calls.filter(c=>c.route==='/discovery/chat').length,1);
});
test('a confirmed invalid AI reply keeps the original message editable without reposting',async()=>{
 const h=harness(),d=await h.ready();h.receiptStatus('FAILED');
 const flight=d.chat('Un horror per sabato');await tick();h.reject('ai_invalid_response',502);await flight;
 const state=h.render();
 assert.equal(state.pendingChat,undefined);assert.match(state.error,/non rispettava i criteri/);
 assert.equal(state.recoverChat(state.localChats[0]),'Un horror per sabato');
 assert.equal(h.calls.filter(call=>call.route==='/discovery/chat').length,1);
});

test('a definitive stale-version rejection is recoverable, while a bare missing closed receipt remains uncertain',async()=>{
 for(const [code,unlocks] of [['stale_discovery',true],['chat_operation_closed',false]]){
  const h=harness(),d=await h.ready();h.receiptStatus('ABSENT');const flight=d.chat('TEST STALE');await tick();h.reject(code,409);await flight;await tick();const current=h.render();assert.equal(!current.pendingChat,unlocks);assert.equal(current.localChats[0].message,'TEST STALE');assert.equal(h.calls.length,1);
 }
});

test('completed receipt clears the wait without reapplying its old state or reposting',async()=>{
 const h=harness(),d=await h.ready();h.receiptStatus('COMPLETED');const flight=d.chat('TEST COMPLETED');await tick();h.reject('chat_operation_closed',409);await flight;assert.equal(h.render().pendingChat,undefined);assert.equal(h.calls.length,1);
});

test('a rejected different payload sharing an old operation ID stays editable without duplicate React keys',()=>{
 const confirmed={operation_id:'OP',id:'OP:user',role:'user',content:'APPLIED ORIGINAL'},failed={request_id:'OP',version:1,proposed_content_ids:[],message:'REJECTED EDIT',_local_status:'failed'};
 const rows=presentation.chatRows([confirmed],[failed]);assert.equal(rows.length,2);assert.equal(new Set(rows.map(r=>r.key)).size,2);assert.equal(presentation.chatRows([confirmed],[{...failed,message:'APPLIED ORIGINAL'}]).length,1);
});
test('timeout preserves text and operation, reload restores without automatic resend, and account switch hides it',async()=>{
 const h=harness(),d=await h.ready();const flight=d.chat('TEST TIMEOUT');await tick();h.reject();await flight;
 const state=h.render();assert.equal(state.localChats[0]._local_status,'uncertain');const id=state.pendingChat.request_id;
 const restored=harness(h.saved),again=await restored.ready();assert.equal(again.pendingChat.request_id,id);assert.equal(again.localChats[0].message,'TEST TIMEOUT');assert.equal(restored.calls.length,0);
 restored.owner('TEST_B');assert.equal(restored.render().localChats.length,0);await tick();assert.equal(restored.render().pendingChat,undefined);
});
test('local persistence failure keeps recoverable text and does not send',async()=>{
 const h=harness(),d=await h.ready();h.fail();await d.chat('TEST UNSENT');const state=h.render();assert.equal(state.localChats[0]._local_status,'failed');assert.equal(state.localChats[0].message,'TEST UNSENT');assert.equal(h.calls.length,0);assert.equal(state.pendingChat,undefined);
});
test('cancelled context discards a late response and preserves the current state',async()=>{
 const h=harness(),d=await h.ready();const flight=d.chat('TEST OLD','OLD',[],{focus:'title'});await tick();await h.render().cancelChat();h.answer('update_intent');await flight;
 const state=h.render();assert.equal(state.state.feed_revision,1);assert.equal(state.state.conversation.length,0);assert.equal(state.localChats[0]._local_status,'failed');
});
test('message identities reconcile by operation and legacy identities survive unrelated insertions',()=>{
 const a={role:'user',content:'same'},b={role:'assistant',content:'other'};const old=presentation.keyedConversation([a,b,a]);assert.notEqual(old[0].key,old[2].key);
 assert.equal(presentation.keyedConversation([{role:'user',content:'different'},a,b,a])[1].key,old[0].key);
 const local={request_id:'OP',message:'same'},confirmed={id:'OP:user',operation_id:'OP',role:'user',content:'same'};assert.equal(presentation.chatRows([confirmed],[local]).length,1);
});
test('a readiness question stays before the local reply while preserving prior chat order',()=>{
 const previous={id:'OLD:assistant',operation_id:'OLD',role:'assistant',content:'PREVIOUS AI MESSAGE'};
 const local={request_id:'NEW',message:'MY REPLY',_local_status:'sending'};
 const rows=presentation.chatRows([previous],[local],'READINESS QUESTION');
 assert.deepEqual(rows.map(row=>row.content),['PREVIOUS AI MESSAGE','READINESS QUESTION','MY REPLY']);
});

test('informational response never records fresh cards and unknown cancellation cannot change focus',async()=>{
 const h=harness(),d=await h.ready();const flight=d.chat('TEST INFORMATION');await tick();h.cancelStatus('RUNNING');assert.equal(await h.render().cancelChat(),false);assert(h.render().pendingChat);h.answer();await flight;
 assert.equal(h.events.filter(([name])=>name==='chat_feed_ready').length,0);
});

test('explicit release retains recoverable text durably without reposting the message',async()=>{
 const h=harness(),d=await h.ready();const flight=d.chat('TEST RELEASE');await tick();h.reject();await flight;h.recoverable();await h.render().checkChat();await h.render().releaseChat();
 const after=h.render();assert.equal(after.pendingChat,undefined);assert.equal(after.localChats[0]._local_status,'failed');assert.equal(after.localChats[0].message,'TEST RELEASE');
 assert.equal(h.calls.filter(c=>c.route==='/discovery/chat').length,1);const restart=harness(h.saved),restored=await restart.ready();assert.equal(restored.pendingChat,undefined);assert.equal(restored.localChats.length,0);assert.equal(restored.hasUnreadArchive,true);assert.equal(restart.storageReads.length,0);await restored.loadChatArchive();assert.equal(restart.render().localChats[0].message,'TEST RELEASE');
});
test('return to cards requires this applied operation, matching revision and unchanged view scope',()=>{
 const applied={operation:'update_intent',feed_updated:true,feed_revision:4};assert(presentation.shouldReturnToCards(applied,{current:true,revision:4}));
 for(const outcome of [{...applied,operation:'inform'},{...applied,operation:'clarify'},{...applied,operation:'propose_preference'},{...applied,operation_replayed:true},{...applied,feed_updated:false}])assert(!presentation.shouldReturnToCards(outcome,{current:true,revision:4}));
 assert(!presentation.shouldReturnToCards(applied,{current:false,revision:4}));assert(!presentation.shouldReturnToCards(applied,{current:true,revision:5}));assert(!presentation.nearChatBottom(0,500,2000));
});


test('committed matching chat snapshot installs cards and session without another feed call',async()=>{
 const h=harness(),d=await h.ready();const flight=d.chat('TEST REFINE');await tick();
 const page={items:[{id:'TEST_CARD'}],revision:2,next_offset:null};
 const session={id:'TEST_SESSION',category:'movie',feed_revision:2,status:'ACTIVE',final_items:[]};
 h.answer('update_intent',{page,guided_session:session});await flight;const result=h.render();
 assert.deepEqual(result.items,page.items);assert.equal(result.initialSession.id,'TEST_SESSION');
 assert.equal(h.gets.filter(route=>route==='/discovery/feed').length,0);
});

test('mismatched or historical snapshot cannot replace the current authenticated feed',async()=>{
 for(const extra of [{page:{items:[{id:'STALE'}],revision:1},guided_session:{category:'movie',feed_revision:1}},
 {operation_replayed:true,page:{items:[{id:'OLD_RECEIPT'}],revision:2},guided_session:{category:'movie',feed_revision:2}}]){
  const h=harness(),d=await h.ready();const flight=d.chat('TEST SNAPSHOT');await tick();h.answer('update_intent',extra);await flight;
  const result=h.render();assert(!result.items.some(card=>['STALE','OLD_RECEIPT'].includes(card.id)));
  assert.equal(result.initialSession,undefined);
  if(extra.operation_replayed)assert(h.gets.includes('/discovery/state'));else assert(h.gets.includes('/discovery/feed'));
 }
});

test('readiness shows one relevant prompt and keeps empty catalog separate from uncertainty',()=>{
 const empty=presentation.readinessGuidance(undefined,true);
 assert.match(empty.message,/Nessun titolo/);
 const question='Quanto tempo hai?';
 const guidance=presentation.readinessGuidance({missing_reasons:['insufficient_candidate_support'],question});
 assert.equal(guidance.question,question);
 assert.equal(presentation.chatRows([{role:'assistant',content:question}],[],question).length,1);
 assert.equal(presentation.chatRows([{role:'assistant',content:'Quale film intendi?',focus_question:{request_id:'x'}}],[],question).length,1);
 assert.equal(presentation.chatRows([],[],question).length,1);
 assert.equal(presentation.readinessGuidance({missing_reasons:['unstable_result']}).question,undefined);
});

test('companion distinguishes confirmed requests, local saves, loading cards and uncertain delivery',()=>{
 const phase=options=>companion.chatCompanionPhase({pending:true,committed:false,busy:false,loading:false,recoverable:false,error:false,...options});
 assert.equal(phase({busy:true,status:'saving'}),'saving');
 assert.equal(phase({busy:true,status:'sending'}),'requesting');
 assert.equal(phase({busy:true,status:'sending',committed:true,loading:true}),'checking');
 assert.equal(phase({status:'accepted'}),'checking');
 assert.equal(phase({status:'accepted',busy:true}),'requesting');
 assert.equal(phase({status:'accepted',recoverable:true}),'uncertain');
 assert.equal(phase({busy:true,status:'uncertain',error:true}),'uncertain');
 assert.equal(phase({pending:false,error:true}),'failed');
 assert.equal(phase({pending:false,busy:true}),'idle');
 assert.equal(companion.companionExpression({phase:'uncertain',typing:true,reaction:'suggestions',greeting:true}),'uncertain');
});
test('only the confirmed page of the chat revision can animate suggestions or exhaustion',()=>{
 const get=(revision,items,next_offset,changed=true)=>companion.reactionFromPage({revision:2,changed,page:{revision,items,next_offset}});
 assert.equal(get(2,[{}],null,false),'response');
 assert.equal(get(1,[{}],null),'response');
 assert.equal(get(2,[],20),'response');
 assert.equal(get(2,[],null),'empty');
 assert.equal(get(2,[{}],null),'suggestions');
});
test('a late response from previous account never creates a companion cue',async()=>{
 const h=harness(),d=await h.ready();
 const flight=d.chat('RICHIESTA DA A');
 await tick();
 h.owner('TEST_B');h.render();
 h.answer();
 assert.equal(await flight,false);
 assert.equal(h.render().companionCue,undefined);
});

test('a confirmed reply keeps the optimistic message key across server ID variations and repeated rows',()=>{
 const pending={request_id:'OP',message:'Testo'};
 const saving=presentation.chatRows([],[{...pending,_local_status:'saving'}])[0];
 const failed=presentation.chatRows([],[{...pending,_local_status:'failed'}])[0];
 const applied={id:'server-specific-id',operation_id:'OP',role:'user',content:'Testo'};
 const reused=presentation.chatRows([applied,applied],[pending,pending]);
 assert.equal(reused.length,1);
 assert.equal(reused[0].key,saving.key);
 assert.equal(failed.key,saving.key);
 const fallback=presentation.chatRows([{id:'OP:user',role:'user',content:'Testo'}],[pending]);
 assert.equal(fallback.length,1);assert.equal(fallback[0].key,saving.key);
 const recovered=presentation.chatRows([applied],[{...pending,message:'Altro testo',_local_status:'failed'}]);
 assert.equal(recovered.length,2);
 assert.notEqual(recovered[0].key,recovered[1].key);
});

test('restore only reads active and legacy keys; archived drafts load in one batch on demand',async()=>{
 const active='gaas_chat_request_v1:TEST_A:active',archive='gaas_chat_failed_v1:TEST_A:';
 const entry=(id,status)=>JSON.stringify({request_id:id,version:1,message:'TEST '+id,proposed_content_ids:[],_local_status:status});
 const saved=new Map([[active,entry('active','uncertain')],['gaas_chat_request_v1:TEST_A:old',entry('old','failed')],['gaas_chat_request_v1:TEST_A:archived',entry('archived','sending')],[archive+'archived',entry('archived','failed')],['gaas_chat_failed_v1:TEST_B:other',entry('other','failed')]]);
 const h=harness(saved),ready=await h.ready();
 assert.equal(ready.chatRestoring,false);
 assert.equal(ready.pendingChat.request_id,'active');
 assert.deepEqual(h.storageReads,[[active,'gaas_chat_request_v1:TEST_A:old']]);
 assert.equal(ready.hasUnreadArchive,true);
 assert.deepEqual(ready.localChats.map(message=>message.request_id).sort(),['active','old']);
 await Promise.all([ready.loadChatArchive(),ready.loadChatArchive()]);
 assert.deepEqual(h.storageReads.at(-1),[archive+'archived']);
 assert.equal(h.storageReads.length,2);
 assert.deepEqual(h.render().localChats.map(message=>message.request_id).sort(),['active','archived','old']);
 assert.equal(h.calls.length,0);
});
