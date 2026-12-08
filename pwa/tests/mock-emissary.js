// A stand-in for an Emissary server, served through page.route so nothing leaves the machine. The shapes follow
// handler/mastodon/starter_packs.go and handler/mastodon/suggestions.go in the Emissary repository.
export const LIVE = 'https://emissary.test';
export const TOKEN = 'tok_9f3a1c7e2b5d48a6';

const account = (id, acct, extra = {}) => ({ id, username: acct.split('@')[0], acct, display_name: extra.name || acct.split('@')[0], url: 'https://' + (acct.split('@')[1] || 'emissary.test') + '/@' + acct.split('@')[0], note: '<p>' + (extra.note || 'Writes about things') + '</p>', avatar: extra.avatar ?? '', bot: false, ...extra.raw });

export const packs = () => [
  { id: 'p-local', uri: 'https://emissary.test/@slowhour/recommends', url: 'https://emissary.test/@slowhour', name: 'Slow reading', description: 'Essays worth the time.', account: account('u1', 'slowhour', { name: 'The Slow Hour' }), source: 'local', topics: ['writing'], matched_tags: ['writing'], reason: 'Based on your interest in #writing', language: 'en', languages: ['en'], languages_from: 'list', language_match: 'match', members_count: 2, accounts: [account('a1', 'mara', { name: 'Mara Okafor' }), account('a2', 'theo@mastodon.example', { name: 'Theo' })] },
  { id: 'p-remote', uri: 'https://fedidevs.com/s/abc', url: 'https://fedidevs.com/s/abc', name: 'Fediverse developers', description: 'Builders of the open web.', source: 'fedidevs.com', attribution: { name: 'fedidevs.com', url: 'https://fedidevs.com/s/abc' }, topics: ['tech'], matched_tags: [], reason: 'A starter pack from fedidevs.com', language: null, languages: ['cy'], languages_from: 'source', members_count: 1, accounts: [account('a3', 'dev@social.example', { name: 'Dev' })] }
];

export const suggestions = () => [
  { source: 'featured', sources: ['featured'], account: account('s1', 'ruth', { name: 'Ruth Adeyemi' }), emissary: { reason: 'Recommended by The Slow Hour', recommended_by: [account('u1', 'slowhour', { name: 'The Slow Hour' })], interests: ['writing'], featured_in: 3, pinned_posts: 2, listed_in: 1, opted_in: true, languages: ['en'], language_match: 'match' } },
  { source: 'global', sources: [], account: account('s2', 'ida@social.example', { name: 'Ida' }), emissary: { reason: 'Based on your interest in #writing', interests: ['writing'] } },
  { source: 'global', sources: [], account: account('s3', 'noor@social.example', { name: 'Noor' }), emissary: { reason: 'Featured in 2 collections', featured_in: 2 } }
];

export function mockEmissary(page, routes = {}) {
  const calls = [];
  page.route(LIVE + '/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,DELETE' };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const call = { method: req.method(), path: url.pathname, search: url.search, url: req.url(), auth: req.headers()['authorization'] || '' };
    calls.push(call);
    const key = req.method() + ' ' + url.pathname, handler = routes[key] || routes[req.method() + ' ' + url.pathname.replace(/\/[^/]+(\/(?:un)?follow)$/, '/:id$1')] || routes[req.method() + ' ' + url.pathname.replace(/^(\/api\/v1\/suggestions)\/[^/]+$/, '$1/:id')];
    const n = calls.filter(c => c.method === call.method && c.path === call.path).length;
    const out = handler ? await handler(call, n) : { status: 404, json: { error: 'Record not found' } };
    return route.fulfill({ status: out.status ?? 200, headers: { ...cors, 'Content-Type': 'application/json', ...(out.headers || {}) }, body: JSON.stringify(out.json ?? {}) });
  });
  return calls;
}

// Records everything the page prints, so a test can prove the token is never in it.
export function watchConsole(page) {
  const lines = [];
  page.on('console', m => lines.push(m.text()));
  page.on('pageerror', e => lines.push(String(e.message)));
  return lines;
}
