const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(stem){const file=path.resolve(__dirname,'../services',stem+'.ts'),m=new Module(file);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m.require=name=>name==='./genres'?load('genres'):require(require.resolve(name,{paths:[path.dirname(file)]}));m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,file);return m.exports;}
const {tasteBubbles,bubbleLayout}=load('profile-universe');
test('uses real declared and current positive evidence once, preserving source data and conflicts',()=>{
 const data={effective_preferences:{favorite_genres:['Comedy','Commedia','Horror','Genere storico'],avoid_genres:[],blocked_genres:['Horror']},derived_taste:{positive_genres:{comedy:3,drama:1,horror:2}},taste_identities:[]};
 const original=JSON.stringify(data),bubbles=tasteBubbles(data);assert.equal(JSON.stringify(data),original);
 assert.equal(bubbles.filter(b=>b.id==='comedy').length,1);assert(!bubbles.some(b=>b.id==='horror'));assert(bubbles.some(b=>b.label==='Genere storico'));
 assert.equal(bubbles.find(b=>b.id==='comedy').support,2);assert.equal(bubbles.find(b=>b.id==='drama').support,1);
});
test('empty or missing evidence never creates a genre or a strength score',()=>{
 assert.deepEqual(tasteBubbles({effective_preferences:{favorite_genres:[],avoid_genres:[]},derived_taste:{positive_genres:{}}}),[]);
 assert.deepEqual(tasteBubbles({}),[]);
 assert.equal(tasteBubbles({declared_preferences:{favorite_genres:['Comedy'],avoid_genres:[]}})[0].support,1);
});
test('circles fit without overlap, including float clearance, at phone and desktop widths',()=>{
 const values=Array.from({length:12},(_,i)=>({id:String(i),label:'TEST ONLY '+i,support:i%2+1,explanation:''}));
 for(const width of [288,358,588]){
  const layout=bubbleLayout(values,width);assert.equal(layout.items.length,12);
  for(const [i,a] of layout.items.entries()){
   assert(a.x>=0&&a.x+a.width<=width);assert(a.y>=0&&a.y+a.height<=layout.height);
   for(const b of layout.items.slice(i+1)){const distance=Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2);assert(distance>=(a.width+b.width)/2+4);}
  }
 }
});
test('large text switches to fully reachable capsules instead of clipping labels',()=>{
 const layout=bubbleLayout([{id:'a',label:'TEST ONLY long preference',support:1,explanation:''}],288,2);
 assert.equal(layout.items[0].width,288);assert(layout.items[0].height>=112);assert(layout.items[0].capsule);
});
test('long historical labels reserve multiple text lines instead of being clipped inside a circle',()=>{
 const layout=bubbleLayout([{id:'a',label:'TEST ONLY una preferenza storica molto lunga da conservare',support:1,explanation:''}],288,2);
 assert(layout.items[0].capsule);assert(layout.items[0].height>=196);assert(layout.height>=layout.items[0].height);
});

test('packing is deterministic, organic and preserves the evidence sizes when the viewport changes',()=>{
 const values=Array.from({length:6},(_,i)=>({id:String(i),label:'Gusto '+i,support:i===1?2:1,explanation:''})),before=JSON.stringify(values);
 const phone=bubbleLayout(values,358),desktop=bubbleLayout(values,588);
 assert.deepEqual(phone,bubbleLayout(values,358));assert.equal(JSON.stringify(values),before);
 assert(new Set(phone.items.map(x=>Math.round(x.x))).size>3);
 assert(new Set(phone.items.map(x=>Math.round(x.y))).size>3);
 for(const [i,item] of phone.items.entries()){assert.equal(item.width,i===1?136:112);assert.equal(item.width,desktop.items[i].width);}
});

test('capsules and circles coexist without overlap across width, enlarged text and data changes',()=>{
 const values=Array.from({length:27},(_,i)=>({id:String(i),label:i%5?'Gusto '+i:'Preferenza storica con una etichetta molto lunga da conservare',support:i%2+1,explanation:''}));
 for(const width of [180,288,358,588])for(const font of [1,1.4,2])for(const selected of [values,values.slice(0,6),values.slice().reverse()]){
  const layout=bubbleLayout(selected,width,font);assert.equal(layout.items.length,selected.length);
  for(const [i,a] of layout.items.entries()){
   assert(a.x>=-.001&&a.x+a.width<=width+.001&&a.y>=0&&a.y+a.height<=layout.height+.001);
   for(const b of layout.items.slice(i+1)){
    if(!a.capsule&&!b.capsule)assert(Math.hypot(a.x+a.width/2-b.x-b.width/2,a.y+a.height/2-b.y-b.height/2)>=(a.width+b.width)/2+4);
    else assert(a.y+a.height<=b.y||b.y+b.height<=a.y);
   }
  }
 }
});
