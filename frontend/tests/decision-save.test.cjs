// Run: node --test tests/decision-save.test.cjs (no network or database).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { AxiosError } = require('axios');

const filename = path.resolve(__dirname, '../services/decision-save.ts');
const compiled = new Module(filename);
compiled.paths = Module._nodeModulePaths(path.dirname(filename));
compiled._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS }
}).outputText, filename);
const { assertDecisionSaved, decisionSaveFailure } = compiled.exports;
const httpError = status => new AxiosError('synthetic HTTP error', 'ERR_BAD_RESPONSE', undefined, undefined, { status });

test('requires explicit persistence confirmation, including for resolved error values', () => {
  assert.doesNotThrow(() => assertDecisionSaved({ interaction_saved: true }));
  for (const value of [undefined, null, {}, { ok: true }, { error: 'synthetic' }, new Error('synthetic'), { interaction_saved: false }, { interaction_saved: 'true' }]) {
    assert.throws(() => assertDecisionSaved(value));
  }
});

test('HTTP rejection is actionable without claiming a network timeout failed to save', () => {
  assert.equal(decisionSaveFailure(httpError(400), false).uncertain, false);
  assert.match(decisionSaveFailure(httpError(400), false).message, /HTTP 400/);
  assert.match(decisionSaveFailure(httpError(401), false).message, /Accedi di nuovo/);
});

test('timeout, disconnection, server errors and malformed success remain uncertain', () => {
  for (const error of [new AxiosError('timeout', 'ECONNABORTED'), new AxiosError('offline', 'ERR_NETWORK'), httpError(408), httpError(500), new Error('unconfirmed response')]) {
    const failure = decisionSaveFailure(error, false);
    assert.equal(failure.uncertain, true);
    assert.match(failure.message, /potrebbe essere stata salvata/);
    assert.match(failure.message, /Ricarica/);
  }
});

test('an earlier LONG_VIEW write keeps even a subsequent HTTP rejection uncertain', () => {
  assert.equal(decisionSaveFailure(httpError(400), true).uncertain, true);
});
