const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../services/session-manager.ts');
const loaded = new Module(filename); loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { SessionManager } = loaded.exports;
const A = { id: 'test-account-A', onboarding_completed: true };
const B = { id: 'test-account-B', onboarding_completed: false };
const session = (id = A.id) => ({ access_token: `TEST_ONLY_${id}`, refresh_token: `TEST_ONLY_REFRESH_${id}`, user_id: id, expires_at: 9999999999 });
const failure = (status, code) => ({ response: { status, data: { detail: { code } } } });
function storage() {
  const map = new Map();
  return { map, getItem: async key => map.get(key) || null, setItem: async (key, value) => { map.set(key, value); }, removeItem: async key => { map.delete(key); } };
}
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

test('no stored session means signed out without protected requests', async () => {
  let reads = 0; const manager = new SessionManager(storage(), { get: async () => { reads++; }, post: async () => {} });
  await manager.initialize(); assert.equal(manager.getState().status, 'signedOut'); assert.equal(reads, 0);
});
test('onboarded account restores from storage and keeps its verified profile', async () => {
  const store = storage(); const transport = { get: async () => ({ data: A }), post: async () => {} };
  const first = new SessionManager(store, transport); await first.initialize(); await first.accept(session());
  const second = new SessionManager(store, transport); await second.initialize();
  assert.equal(second.getState().status, 'ready'); assert.equal(second.getState().profile.id, A.id); assert.equal(second.getState().profile.onboarding_completed, true);
});
test('a failed optional discovery bootstrap does not block the verified profile', async () => {
  for (const error of [failure(500), new Error('Request timed out')]) {
    const calls = [];
    const manager = new SessionManager(storage(), {
      get: async (route, config) => {
        calls.push({route, config});
        if (config.params?.include_discovery) throw error;
        return {data: A};
      },
      post: async () => assert.fail('Unexpected write'),
    }, () => Date.now(), () => true);
    await manager.initialize();
    await manager.accept(session());
    assert.equal(manager.getState().status, 'ready');
    assert.deepEqual(calls.map(({route, config}) => [route, config.params]), [
      ['/profile', {include_discovery: true}], ['/profile', undefined],
    ]);
    assert.equal(manager.takeBootstrap(), undefined);
  }
});
test('incomplete profile stays incomplete until the persisted profile says completed', async () => {
  let profile = B; const store = storage(); const transport = { get: async () => ({ data: profile }), post: async () => {} };
  const manager = new SessionManager(store, transport); await manager.initialize(); await manager.accept(session(B.id));
  assert.equal(manager.getState().profile.onboarding_completed, false);
  profile = { ...B, onboarding_completed: true }; await manager.reloadProfile();
  const restored = new SessionManager(store, transport); await restored.initialize(); assert.equal(restored.getState().profile.onboarding_completed, true);
});
test('network or server profile failure never creates a profile or erases the session', async () => {
  const store = storage(); await store.setItem('gaas_session', JSON.stringify(session())); let broken = true; let writes = 0;
  const manager = new SessionManager(store, { get: async () => { if (broken) throw failure(503); return { data: A }; }, post: async () => { writes++; } });
  await manager.initialize(); assert.equal(manager.getState().status, 'error'); assert.ok(store.map.has('gaas_session')); assert.equal(writes, 0);
  broken = false; await manager.retry(); assert.equal(manager.getState().status, 'ready');
});
test('only a verified profile_missing response invokes explicit initialization', async () => {
  const store = storage(); let missing = true; const paths = [];
  const manager = new SessionManager(store, { get: async () => { if (missing) throw failure(404, 'profile_missing'); return { data: A }; }, post: async p => { paths.push(p); missing = false; return { data: { ok: true } }; } });
  await manager.initialize(); await manager.accept(session()); assert.deepEqual(paths, ['/profile/ensure']); assert.equal(manager.getState().status, 'ready');
});
test('refresh is single-flight and persists the rotated refresh token', async () => {
  const store = storage(); let count = 0; const wait = deferred();
  const manager = new SessionManager(store, { get: async () => ({ data: A }), post: async () => { count++; await wait.promise; return { data: { ...session(), access_token: 'TEST_ONLY_ROTATED', refresh_token: 'TEST_ONLY_ROTATED_REFRESH' } }; } });
  await manager.initialize(); await manager.accept(session());
  const p = manager.refresh(); const q = manager.refresh(); wait.resolve(); await Promise.all([p, q]);
  assert.equal(count, 1); assert.equal(JSON.parse(store.map.get('gaas_session')).refresh_token, 'TEST_ONLY_ROTATED_REFRESH');
});
test('expired stored session is renewed before its profile is fetched', async () => {
  const store = storage(); await store.setItem('gaas_session', JSON.stringify({ ...session(), expires_at: 1 })); const calls = [];
  const manager = new SessionManager(store, { get: async () => { calls.push('profile'); return { data: A }; }, post: async () => { calls.push('refresh'); return { data: session() }; } });
  await manager.initialize(); assert.deepEqual(calls, ['refresh', 'profile']);
});
test('invalid refresh signs out, but a transient refresh failure retains the session', async () => {
  for (const status of [400, 503]) {
    const store = storage(); const manager = new SessionManager(store, { get: async () => ({ data: A }), post: async () => { throw failure(status); } });
    await manager.initialize(); await manager.accept(session()); await assert.rejects(manager.refresh());
    assert.equal(manager.getState().status, status === 400 ? 'signedOut' : 'error'); assert.equal(store.map.has('gaas_session'), status === 503);
  }
});
test('a delayed profile from A cannot publish after logout and login as B', async () => {
  const store = storage(); const wait = deferred();
  const manager = new SessionManager(store, { get: async (p, config) => config.headers.Authorization.includes(A.id) ? wait.promise : { data: B }, post: async () => ({ data: {} }) });
  await manager.initialize(); const old = manager.accept(session());
  await new Promise(r => setImmediate(r)); await manager.logout(); await manager.accept(session(B.id)); wait.resolve({ data: A }); await assert.rejects(old);
  assert.equal(manager.getState().profile.id, B.id); assert.equal(JSON.parse(store.map.get('gaas_session')).user_id, B.id);
});
test('logout clears stored credentials and aborts the previous account signal', async () => {
  const store = storage(); const manager = new SessionManager(store, { get: async () => ({ data: A }), post: async () => ({ data: {} }) });
  await manager.initialize(); await manager.accept(session()); const previous = manager.signal; await manager.logout();
  assert.equal(previous.aborted, true); assert.equal(manager.getState().status, 'signedOut'); assert.equal(store.map.has('gaas_session'), false);
});

test('a late unauthorized profile retry from A cannot sign out B', async () => {
  const wait = deferred(); let readsA = 0;
  const manager = new SessionManager(storage(), {
    get: async (path, config) => {
      if (!config.headers.Authorization.includes(A.id)) return { data: B };
      readsA++;
      if (readsA === 1) throw failure(401);
      return wait.promise;
    },
    post: async path => ({ data: path === '/auth/refresh' ? session() : {} })
  });
  await manager.initialize(); const old = manager.accept(session());
  await new Promise(r => setImmediate(r));
  await manager.logout(); await manager.accept(session(B.id));
  wait.resolve(Promise.reject(failure(401))); await assert.rejects(old);
  assert.equal(manager.getState().status, 'ready'); assert.equal(manager.getState().profile.id, B.id);
});

test('entry bootstrap is one-use, short-lived and never persisted with authentication',async()=>{let clock=1000;const store=storage();const bootstrap={state:{version:1},config:{ready:true},page:{items:[]}};const transport={get:async()=>({data:{...A,discovery_bootstrap:bootstrap}}),post:async()=>{}};const manager=new SessionManager(store,transport,()=>clock,()=>true);await manager.initialize();await manager.accept(session());assert.deepEqual(manager.takeBootstrap(),bootstrap);assert.equal(manager.takeBootstrap(),undefined);assert.equal(manager.getState().profile.discovery_bootstrap,undefined);assert.ok(!store.map.get('gaas_session').includes('bootstrap'));await manager.reloadProfile();clock+=5001;assert.equal(manager.takeBootstrap(),undefined);});
test('logout/account boundary and explicit invalidation discard entry bootstrap',async()=>{let current=A;const manager=new SessionManager(storage(),{get:async()=>({data:{...current,discovery_bootstrap:{account:current.id}}}),post:async()=>({data:{}})},()=>1000,()=>true);await manager.initialize();await manager.accept(session());manager.clearBootstrap();assert.equal(manager.takeBootstrap(),undefined);await manager.reloadProfile();await manager.logout();assert.equal(manager.takeBootstrap(),undefined);current=B;await manager.accept(session(B.id));assert.equal(manager.takeBootstrap(),undefined);});
