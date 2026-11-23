const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const axios = require('axios');
function load(name) {
  const file = path.resolve(__dirname, `../services/${name}.ts`); const mod = new Module(file); mod.paths = Module._nodeModulePaths(path.dirname(file));
  mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file); return mod.exports;
}
const { SessionManager } = load('session-manager');
const { installSessionInterceptors } = load('session-api');
async function setup(adapter) {
  const values = new Map(); let refreshes = 0;
  const manager = new SessionManager({ getItem: async k => values.get(k), setItem: async (k,v) => values.set(k,v), removeItem: async k => values.delete(k) }, {
    get: async () => ({ data: { id: 'A', onboarding_completed: true } }),
    post: async () => { refreshes++; return { data: { access_token: 'TEST_ONLY_NEW', refresh_token: 'TEST_ONLY_REFRESH_NEW', user_id: 'A' } }; }
  });
  await manager.initialize(); await manager.accept({ access_token: 'TEST_ONLY_OLD', refresh_token: 'TEST_ONLY_REFRESH', user_id: 'A' });
  const api = axios.create({ adapter }); installSessionInterceptors(api, manager);
  return { manager, api, refreshes: () => refreshes };
}
const response = (config, status=200) => ({ config, status, statusText: '', headers: {}, data: {} });
const reject = (config, status) => { throw new axios.AxiosError('synthetic', 'ERR_BAD_RESPONSE', config, {}, response(config,status)); };

test('GET 401 renews once and repeats only that read with the new token', async () => {
  let count=0; const env=await setup(async config => { count++; if(count===1) return reject(config,401); assert.equal(config.headers.Authorization,'Bearer TEST_ONLY_NEW'); return response(config); });
  await env.api.get('/profile/taste'); assert.equal(count,2); assert.equal(env.refreshes(),1);
});
test('POST 401 never replays a mutation automatically', async () => {
  let count=0; const env=await setup(async config => { count++; return reject(config,401); });
  await assert.rejects(env.api.post('/swipes',{synthetic:true})); assert.equal(count,1); assert.equal(env.refreshes(),1);
});
test('repeated GET 401 stops after one retry and expires the session', async () => {
  let count=0; const env=await setup(async config => { count++; return reject(config,401); });
  await assert.rejects(env.api.get('/profile/taste')); assert.equal(count,2); assert.equal(env.manager.getState().status,'signedOut');
});
test('a server error does not clear the session or renew the token', async () => {
  const env=await setup(async config => reject(config,500)); await assert.rejects(env.api.get('/feed'));
  assert.equal(env.manager.getState().status,'ready'); assert.equal(env.refreshes(),0);
});
test('a delayed response from the previous account cannot resolve to its caller', async () => {
  let release; const wait=new Promise(r=>{release=r;});
  const env=await setup(async config=>{await wait; return response(config);});
  const old=env.api.get('/feed'); await new Promise(r=>setImmediate(r)); await env.manager.logout(); release();
  await assert.rejects(old,error=>axios.isCancel(error));
});
