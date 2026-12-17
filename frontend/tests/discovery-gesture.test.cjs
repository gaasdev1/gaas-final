const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const file=path.resolve(__dirname,'../services/discovery-gesture.ts'),mod=new Module(file);mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);const {discoveryGestureDirection,decisionForDrag}=mod.exports;
const scope='owner:4:A';
test('only the immersive poster captures vertical gestures, and diagonal motion does not pick a direction',()=>{
 assert.equal(discoveryGestureDirection(0,150,false),undefined);
 assert.equal(discoveryGestureDirection(0,-150,true),'up');
 assert.equal(discoveryGestureDirection(0,150,true),'down');
 assert.equal(discoveryGestureDirection(60,10,false),'right');
 for(const [dx,dy] of [[75,65],[-80,-80],[12,0],[-10,4]])assert.equal(discoveryGestureDirection(dx,dy,true),undefined);
});
test('release requires the original direction and 80 points horizontally or 90 vertically',()=>{
 for(const [dx,dy,direction] of [[80,0,'right'],[-80,0,'left'],[0,-90,'up'],[0,90,'down']]){
  assert.equal(decisionForDrag(dx,dy,direction,scope,scope,true),direction);
  assert.equal(decisionForDrag(dx*.98,dy*.98,direction,scope,scope,true),undefined);
  assert.equal(decisionForDrag(-dx,-dy,direction,scope,scope,true),undefined);
 }
 assert.equal(decisionForDrag(0,120,'right',scope,scope,true),undefined);
});
test('late releases cannot act for another account, revision or poster',()=>{
 for(const nextScope of ['other:4:A','owner:5:A','owner:4:B']){
  assert.equal(decisionForDrag(120,0,'right',scope,nextScope,true),undefined);
  assert.equal(decisionForDrag(0,-120,'up',scope,nextScope,true),undefined);
 }
});
