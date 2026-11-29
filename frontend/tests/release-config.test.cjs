const {test}=require('node:test'),assert=require('node:assert/strict');
const config=require('../app.config.js');
test('release rejects localhost, LAN and credentials instead of building an unusable phone binary',()=>{
 for(const value of ['http://localhost:8000','https://192.168.1.30:8443','https://127.0.0.1','https://api.local','https://user:pass@example.test','https://[::1]',''])assert.throws(()=>config.publicHttps(value,'API'));
 assert.equal(config.publicHttps('https://api.example.test/','API'),'https://api.example.test');
});
test('local preview remains unchanged while TestFlight fails closed without real account/project configuration',()=>{
 const previous=process.env.GAAS_RELEASE_TARGET;delete process.env.GAAS_RELEASE_TARGET;
 try{const local={name:'Gaas'};assert.equal(config({config:local}),local);process.env.GAAS_RELEASE_TARGET='testflight';assert.throws(()=>config({config:local}));}finally{if(previous===undefined)delete process.env.GAAS_RELEASE_TARGET;else process.env.GAAS_RELEASE_TARGET=previous;}
});
