const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const name=path.resolve(__dirname,'..',file),m=new Module(name);m.paths=Module._nodeModulePaths(path.dirname(name));m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,name);return m.exports;}
const {catalogFilterError,catalogFilterOverrides,catalogFilterValues}=load('services/catalog-filters.ts');
const {sameHardCriteria}=load('services/feed-response.ts');
test('the chat year and vote draft cannot restore an older genre, category or exclusion',()=>{
 const draft=catalogFilterValues({category:'movie',genres:['Horror'],exclude_genres:[],min_year:1990,max_year:1999,min_public_rating:7});
 const current={category:'tv',genres:['Thriller'],exclude_genres:['Horror']};
 assert.deepEqual({...current,...draft},{...current,min_year:1990,max_year:1999,min_public_rating:7});
});
test('unrestricted defaults and real zero rating stay distinct, valid extremes and half steps',()=>{
 for(const value of [{},{min_year:null,max_year:null,min_public_rating:null},{min_year:1900,max_year:2100,min_public_rating:0},{min_public_rating:.5},{min_public_rating:10}])assert.equal(catalogFilterError(value),'');
 assert(!sameHardCriteria({min_public_rating:null},{min_public_rating:0}));
});
test('invalid draft bounds and rating values cannot be applied',()=>{
 for(const value of [{min_year:1899},{max_year:2101},{min_year:2000,max_year:1990},{min_year:2000.5},{min_public_rating:7.1},{min_public_rating:-1},{min_public_rating:NaN},{min_public_rating:Infinity}])assert(catalogFilterError(value));
});
test('temporary reset keeps explicit overrides and changes feed scope without modifying other criteria',()=>{
 const ids=catalogFilterOverrides(['min_year']);assert.deepEqual(ids,['min_year','max_year','min_public_rating']);assert.deepEqual(catalogFilterOverrides(ids),ids);
 assert(!sameHardCriteria({genres:['Drama'],min_public_rating:7},{genres:['Drama'],min_public_rating:7.5}));
 assert(sameHardCriteria({genres:['Drama'],min_public_rating:7},{genres:['Drama'],min_public_rating:7}));
});
