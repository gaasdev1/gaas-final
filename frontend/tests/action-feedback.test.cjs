const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module'),ts=require('typescript');
const noticeFile=path.resolve(__dirname,'../services/action-notice.ts'),noticeModule=new Module(noticeFile);noticeModule._compile(ts.transpileModule(fs.readFileSync(noticeFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,noticeFile);
test('success confirmation expires, uncertain error remains, navigation clears old-card feedback',t=>{
 let message='',scope='A',effects=[],cursor=0,pending=[],clock=0,id=0;const timers=new Map();
 t.mock.method(global,'setTimeout',(fn,delay)=>{timers.set(++id,{fn,at:clock+delay});return id;});t.mock.method(global,'clearTimeout',key=>timers.delete(key));
 const react={useEffect:(fn,deps)=>{const index=cursor++;if(!effects[index]||deps.some((d,j)=>d!==effects[index].deps[j]))pending.push(()=>{effects[index]?.clean?.();effects[index]={deps,clean:fn()};});}};
 const file=path.resolve(__dirname,'../components/ActionFeedback.tsx'),m=new Module(file);m.paths=Module._nodeModulePaths(path.dirname(file));m.require=n=>n==='@/services/action-notice'?noticeModule.exports:n==='react'?react:n==='react/jsx-runtime'?require(n):{};m._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,file);
 const set=value=>message=typeof value==='function'?value(message):value;
 const render=()=>{cursor=0;m.exports.useActionNotice(message,set,scope);const work=pending;pending=[];work.forEach(fn=>fn());};
 const advance=ms=>{clock+=ms;for(const [key,timer] of timers)if(timer.at<=clock){timers.delete(key);timer.fn();}};
 render();message='Giudizio aggiornato.';render();advance(2599);assert.equal(message,'Giudizio aggiornato.');advance(1);assert.equal(message,'');render();message='Conferma non ricevuta: potrebbe essere salvato.';render();advance(10000);assert(message);scope='B';render();assert.equal(message,'');
});
