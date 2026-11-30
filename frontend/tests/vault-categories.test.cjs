const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,name);return m.exports;}
const {vaultCategories,vaultCategory}=load('services/vault-categories.ts');
test('Vault watched filters cover the requested categories and normalize legacy television type',()=>{
 assert.deepEqual(vaultCategories.map(category=>category.key),['movie','tv','anime','manga','book','game']);
 assert.equal(vaultCategory('series'),'tv');
 assert.equal(vaultCategory('tv'),'tv');
 assert.equal(vaultCategory('movie'),'movie');
 assert.equal(vaultCategory('game'),'game');
 assert.equal(vaultCategory('podcast'),undefined);
});
