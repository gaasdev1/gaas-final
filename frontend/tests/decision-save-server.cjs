// Isolated UI fixture server. Never connects to Supabase or any real backend.
// Start this on 18000 and Expo on 8082 with EXPO_PUBLIC_API_BASE_URL pointing here.
const http = require('node:http');
let mode = 'hold';
let saved = false;
const savedIds = new Set();
let requests = [];
let pending = [];

function reply(res, status, data) {
  if (res.destroyed || res.writableEnded) return;
  res.writeHead(status, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(data));
}
function cards(category) {
  const base = Math.max(0, ['movie', 'tv', 'book', 'anime', 'game', 'podcast'].indexOf(category)) * 10;
  return [0, 1].map(index => ({
    id: `00000000-0000-4000-8000-${String(base + index + 1).padStart(12, '0')}`,
    title: `TEST ${category} ${index ? 'B' : 'A'}`, content_type: category,
    source: 'test-only', external_id: `fixture-${index}`, description: 'Synthetic card confined to frontend tests.',
    image_url: 'http://localhost:18000/cover.svg', banner_url: null, genres: [], tags: [], moods: [],
    rating: 5, popularity: 1, release_year: 2026, compatibility_score: 50
  })).filter(card => !savedIds.has(card.id));
}
function finish(res, status, malformed) {
  if (status === 200 && !malformed) { saved = true; savedIds.add(res.testContentId); }
  reply(res, status, malformed ? { error: 'synthetic resolved error value' } : status !== 200 ? { detail: 'Synthetic rejection' } : {
    interaction_saved: true, taste_updated: true, compatibility_score: 50,
    should_trigger_match: false, match_type: 'NONE', vault_updated: false,
    remaining_super_likes: 2, profile_update: { added_tags: [], removed_or_penalized_tags: [] }
  });
}

http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const url = new URL(req.url, 'http://localhost:18000');
  let raw = '';
  for await (const chunk of req) raw += chunk;
  const body = raw ? JSON.parse(raw) : {};
  if (url.pathname === '/__test/control') {
    if (body.reset) {
      if (pending.length) return reply(res, 409, { error: 'Release the previous test request before resetting' });
      saved = false; savedIds.clear(); requests = []; mode = body.mode || 'hold';
    }
    if (body.release) {
      const waiting = pending; pending = [];
      for (const response of waiting) finish(response, body.status || 200, !!body.malformed);
    }
    return reply(res, 200, { mode, saved, pending: pending.length });
  }
  if (url.pathname === '/__test/state') return reply(res, 200, {
    mode, saved, pending: pending.length, requests,
    swipeRequests: requests.filter(r => r.path === '/swipes').length
  });
  // Refuse to receive a real session token in the isolated fixture process.
  if (req.headers.authorization) return reply(res, 400, { detail: 'Test fixture requires an empty test-browser session' });
  requests.push({ method: req.method, path: url.pathname, category: url.searchParams.get('category'), action: body.swipe_type || body.interaction_type });
  if (url.pathname === '/cover.svg') {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
    return res.end('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#25314a"/><text x="40" y="180" fill="white" font-size="40">TEST ONLY</text></svg>');
  }
  if (url.pathname === '/feed') return reply(res, 200, cards(url.searchParams.get('category') || 'book'));
  if (url.pathname === '/sessions') return reply(res, 200, { id: '00000000-0000-4000-8000-000000000099', category: body.category, decision_count: 0, target_decisions: 10, status: 'ACTIVE' });
  if (url.pathname === '/interaction') return reply(res, 200, { ok: true, decision_count: 1, target_decisions: 10, session_completed: false, top_3: [] });
  if (url.pathname === '/swipes') {
    res.testContentId = body.content_id;
    if (mode === 'hold') { pending.push(res); return; }
    if (mode === 'http_error') return finish(res, 400, false);
    if (mode === 'malformed') return finish(res, 200, true);
    if (mode === 'disconnect') return req.socket.destroy();
    return finish(res, 200, false);
  }
  if (url.pathname === '/profile') return reply(res, 200, { username: 'TEST USER', onboarding_completed: true });
  if (url.pathname === '/profile/taste') return reply(res, 200, {});
  if (url.pathname === '/search') return reply(res, 200, { results: [] });
  return reply(res, 404, { detail: 'No test handler' });
}).listen(18000, '127.0.0.1', () => console.log('Isolated decision UI fixture: http://localhost:18000'));
