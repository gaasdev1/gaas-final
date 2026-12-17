const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(stem){const file=path.resolve(__dirname,'../services',stem+'.ts'),m=new Module(file);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText,file);return m.exports;}
const {profileHeaderGeometry,collapseProgress,profileAvatarScale}=load('profile-motion');
test('header and body reserve the same continuous collapse, with a usable compact avatar',()=>{
 const g=profileHeaderGeometry(390,1,'TEST_ONLY_LONG_USERNAME');
 assert(g.distance>=120&&g.distance<=180);assert(g.avatar*profileAvatarScale>=44);
 for(const offset of [0,30,90,g.distance]){
  const headerBottom=g.expanded-collapseProgress(offset,g.distance)*g.distance;
  const bodyTop=g.expanded+12-offset;assert(bodyTop>=headerBottom);
 }
 assert.equal(collapseProgress(-30,g.distance),0);assert.equal(collapseProgress(10000,g.distance),1);
 assert.equal(collapseProgress(0,g.distance),0);
});
test('large text reserves more space and desktop width remains bounded',()=>{
 const normal=profileHeaderGeometry(320,1,'TEST_ONLY_VERY_LONG_USERNAME');
 const enlarged=profileHeaderGeometry(320,2,'TEST_ONLY_VERY_LONG_USERNAME');
 assert(enlarged.expanded>normal.expanded);assert.equal(profileHeaderGeometry(1440,1,'TEST').width,620);
});
test('resume search has room for a touch target both expanded and compact',()=>{
 const standard=profileHeaderGeometry(390,1,'GAAS');
 const withResume=profileHeaderGeometry(390,1,'GAAS',true);
 assert(withResume.expanded-standard.expanded>=44);
 assert(withResume.compact>=25+44);
});
