// Loopback-only preview of the isolated prototype.
const fs=require('node:fs');
const http=require('node:http');
const path=require('node:path');
const root=path.resolve(__dirname,'../build/companion-prototype');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png'};
http.createServer((request,response)=>{
 const pathname=new URL(request.url,'http://127.0.0.1').pathname;
 const relative=pathname==='/'?'index.html':pathname.slice(1);
 const file=path.resolve(root,relative);
 const type=types[path.extname(file)];
 if(!file.startsWith(root+path.sep)||!type||!fs.existsSync(file)){response.writeHead(404).end();return;}
 response.writeHead(200,{'Content-Type':type});
 fs.createReadStream(file).pipe(response);
}).listen(8093,'127.0.0.1');
