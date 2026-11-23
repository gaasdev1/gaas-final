const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const filename = path.resolve(__dirname, '../config/categories.ts');
const loaded = new Module(filename); loaded.paths = Module._nodeModulePaths(path.dirname(filename));
loaded.filename = filename;
loaded._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
const { betaCategories, normalizeCategory, canonicalCategory, betaContent, onboardingWeights } = loaded.exports;

test('only Film and TV are active and future categories remain visible', () => {
  assert.deepEqual(betaCategories.filter(x => x.enabled).map(x => x.key), ['movie', 'tv']);
  assert.deepEqual(betaCategories.filter(x => !x.enabled).map(x => x.key), ['anime', 'book', 'podcast']);
});
test('historical and indirect disabled categories fall back to Film, series maps to TV', () => {
  for (const value of ['book', 'anime', 'podcast', 'game', 'manga', 'invalid', undefined, ['book']]) assert.equal(normalizeCategory(value), 'movie');
  assert.equal(normalizeCategory('series'), 'tv'); assert.equal(normalizeCategory('tv'), 'tv');
  assert.equal(canonicalCategory('book'), undefined);
});
test('beta views exclude future content and onboarding sends only active categories', () => {
  const result = betaContent(['movie', 'tv', 'book', 'game', 'podcast', 'anime'].map(content_type => ({ content_type })));
  assert.deepEqual(result.map(x => x.content_type), ['movie', 'tv']);
  assert.deepEqual(onboardingWeights(['movie', 'book']), { movie: 1, tv: 0 });
});
