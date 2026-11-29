// Real pure helpers, deterministic inputs; no browser, Auth or database writes.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const name=path.resolve(__dirname,'..',file),m=new Module(name);m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,name);return m.exports;}
const layout=load('services/discovery-layout.ts'),chat=load('services/chat-presentation.ts');

test('portrait geometry fits the measured stage instead of depending on screen width',()=>{
 for(const height of [260,320,400,500,620,800]){
  const width=layout.posterWidthForHeight(height);
  assert(width<=416);assert(width*1.5+8<=height);
 }
 assert.equal(layout.posterWidthForHeight(undefined),416);
 assert.equal(layout.posterWidthForHeight(100),160); // Shorter areas retain vertical scrolling.
});

test('portrait and landscape cover sizing accounts for the height being filled',()=>{
 assert.equal(layout.coverSourceWidth(390,620,2/3),620*2/3);
 assert.equal(layout.coverSourceWidth(390,620,16/9),620*16/9);
 assert(layout.coverSourceWidth(390,620,16/9)>2*390);
});

test('the displayed card is sent only after an explicit title attachment',()=>{
 assert.equal(chat.selectedChatReference('independent','TEST_CARD'),undefined);
 assert.equal(chat.selectedChatReference('auto','TEST_CARD'),undefined);
 assert.equal(chat.selectedChatReference('title','TEST_CARD'),'TEST_CARD');
 assert.equal(chat.selectedChatReference('title',undefined),undefined);
});

test('direction reveal is eligible only for a confirmed current change, never a replay or information',()=>{
 const current={current:true,revision:4};
 assert(chat.shouldReturnToCards({feed_updated:true,operation:'update_intent',feed_revision:4},current));
 for(const outcome of [{feed_updated:false,operation:'informational',feed_revision:4},{feed_updated:true,operation:'update_intent',feed_revision:3},{feed_updated:true,operation:'update_intent',feed_revision:4,operation_replayed:true}])assert.equal(chat.shouldReturnToCards(outcome,current),false);
 assert.equal(chat.shouldReturnToCards({feed_updated:true,operation:'update_intent',feed_revision:4},{current:false,revision:4}),false);
});


test('a direction cue is consumed once and cannot animate another account or later card',()=>{
 const cue={owner:'TEST_OWNER',revision:4},scope={owner:'TEST_OWNER',revision:4,cardId:'CARD_A',focused:true,chatOpen:false};
 assert(chat.mayEnterDirection(cue,undefined,scope));
 assert.equal(chat.mayEnterDirection(cue,cue,{...scope,cardId:'CARD_B'}),false);
 for(const changed of [{owner:'OTHER_OWNER'},{revision:5},{focused:false},{chatOpen:true},{cardId:undefined}])assert.equal(chat.mayEnterDirection(cue,undefined,{...scope,...changed}),false);
 assert(chat.mayEnterDirection({...cue},cue,scope));
});
