// All tokens and callback URLs below are synthetic, unit-test-only fixtures.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../services/auth-callback.ts');
const loaded = new Module(filename); loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { parseAuthCallback, validateAuthCallback, InvalidAuthLink } = loaded.exports;
const now = 1000000;
const fixture = kind => `http://test-only/auth/callback#type=${kind}&access_token=TEST_ONLY_ACCESS&refresh_token=TEST_ONLY_REFRESH&expires_in=3600`;

test('recovery is distinct from signup and validates upstream identity before allowing it', async () => {
  let checks = 0;
  const recovery = await validateAuthCallback(fixture('recovery'), { get: async (route, config) => {
    checks++; assert.equal(route, '/auth/user'); assert.equal(config.headers.Authorization, 'Bearer TEST_ONLY_ACCESS'); return { data: { id: 'TEST_ONLY_USER' } };
  } }, now);
  assert.equal(checks, 1); assert.equal(recovery.kind, 'recovery'); assert.equal(recovery.session.user_id, 'TEST_ONLY_USER');
  assert.equal(parseAuthCallback(fixture('signup'), now).kind, 'signup');
});
test('expired, malformed and unexpected-flow callbacks are rejected before a request', () => {
  for (const url of ['http://test-only/auth/callback', fixture('magiclink'), fixture('recovery') + '&expires_at=1', fixture('recovery') + '&error=expired', 'http://test-only/auth/callback?code=TEST_ONLY_CODE', fixture('recovery').replace('expires_in=3600', 'expires_in=NaN')]) {
    assert.throws(() => parseAuthCallback(url, now), InvalidAuthLink);
  }
});
test('revoked or expired upstream session and network failure never yield a usable recovery session', async () => {
  for (const status of [401, 503]) {
    await assert.rejects(validateAuthCallback(fixture('recovery'), { get: async () => { throw { response: { status } }; } }, now));
  }
  await assert.rejects(validateAuthCallback(fixture('recovery'), { get: async () => ({ data: {} }) }, now), InvalidAuthLink);
});
