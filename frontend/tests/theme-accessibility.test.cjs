const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
function load(file){const mod=new Module(file);mod.require=name=>name==='react-native'?{Platform:{select:options=>options.web}}:name==='./visual'?load(path.resolve(__dirname,'../config/visual.ts')):require(name);mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,file);return mod.exports;}
const {theme}=load(path.resolve(__dirname,'../config/theme.ts'));
function luminance(hex){const values=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);return values[0]*.2126+values[1]*.7152+values[2]*.0722;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test('normal and secondary token text meet WCAG AA on both app surfaces',()=>{for(const fg of ['text','muted'])for(const bg of ['background','surface'])assert.ok(contrast(theme.colors[fg],theme.colors[bg])>=4.5,`${fg}/${bg}`);});
test('primary action text and focus indicator have sufficient contrast',()=>{assert.ok(contrast(theme.colors.onAccent,theme.colors.accent)>=4.5);assert.ok(contrast(theme.colors.accent,theme.colors.surface)>=3);});
