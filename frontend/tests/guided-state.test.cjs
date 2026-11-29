const{test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/guided-state.ts'),mod=new Module(file);mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);const{guidedView}=mod.exports;
test('a delayed save receipt cannot downgrade a confirmed choice at the same count',()=>{
 const chosen={id:'S',feed_revision:4,decision_count:10,status:'CHOSEN',chosen_content_id:'C'};
 assert.equal(guidedView(chosen,{...chosen,status:'READY',chosen_content_id:null},4),chosen);
});
test('a ready state comes from the server and an old scope cannot replace a new one',()=>{
 const active={id:'S',feed_revision:4,decision_count:9,status:'ACTIVE'},complete={...active,decision_count:10,status:'READY'};
 assert.equal(guidedView(active,complete,4),complete);assert.equal(guidedView(active,complete,5),undefined);
 assert.equal(guidedView({...active,id:'NEW'},complete,4).id,'NEW');
});

test('a newer refining state defeats an older READY receipt with the same decision count',()=>{
 const latest={id:'A',feed_revision:2,decision_count:9,status:'ACTIVE',updated_at:'2026-11-19T10:00:02+00:00'};
 const old={...latest,status:'READY',updated_at:'2026-11-19T10:00:01+00:00'};
 assert.equal(guidedView(latest,old,2),latest);
 assert.equal(guidedView(old,latest,2),latest);
});

test('a receipt from another revision cannot replace the matching session even if its timestamp is later',()=>{const current={id:'S',feed_revision:4,decision_count:4,status:'ACTIVE',updated_at:'2026-11-19T10:00:00Z'};assert.equal(guidedView(current,{...current,feed_revision:3,status:'READY',updated_at:'2026-11-19T11:00:00Z'},4),current);});
test('a ready result is available only in its revision with validated candidates',()=>{const {resultAvailable}=mod.exports;const ready={id:'S',feed_revision:4,status:'READY',presentable:true,readiness:{ready:true},final_items:[{id:'C'}]};assert.equal(resultAvailable(ready,4),true);assert.equal(resultAvailable(ready,5),false);assert.equal(resultAvailable({...ready,final_items:[]},4),false);assert.equal(resultAvailable({...ready,readiness:{ready:false}},4),false);assert.equal(resultAvailable({...ready,status:'ACTIVE'},4),false);});


test('a later catalog validation defeats an older READY receipt without changing the session timestamp',()=>{
 const base={id:'S',feed_revision:4,updated_at:'2026-11-27T12:00:00Z',decision_count:8,final_items:[{id:'C'}]};
 const old={...base,status:'READY',presentable:true,readiness:{ready:true},validated_at:'2026-11-27T12:00:01Z'};
 const fresh={...base,status:'ACTIVE',presentable:false,readiness:{ready:false},validated_at:'2026-11-27T12:00:03Z'};
 assert.equal(guidedView(fresh,old,4),fresh);assert.equal(guidedView(old,fresh,4),fresh);
 assert.equal(mod.exports.resultAvailable(fresh,4),false);
 assert.equal(guidedView(fresh,{...old,validated_at:undefined},4),fresh);
});

test('unvalidated legacy READY cannot celebrate; historical CHOSEN does not depend on current readiness',()=>{
 const base={id:'S',feed_revision:4,status:'READY',readiness:{ready:true},final_items:[{id:'C'}]};
 assert.equal(mod.exports.resultAvailable(base,4),false);
 assert.equal(mod.exports.resultAvailable({...base,presentable:false},4),false);
 assert.equal(mod.exports.resultAvailable({...base,status:'CHOSEN',chosen_content_id:'C',readiness:{ready:false}},4),true);
});
