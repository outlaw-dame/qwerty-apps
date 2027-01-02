import { createHash } from 'node:crypto';
// A stand-in for an Emissary server, served through page.route so nothing leaves the machine. The shapes follow
// handler/mastodon/starter_packs.go and handler/mastodon/suggestions.go in the Emissary repository.
export const LIVE = 'https://emissary.test';
export const TOKEN = 'tok_9f3a1c7e2b5d48a6';

const account = (id, acct, extra = {}) => ({ id, username: acct.split('@')[0], acct, display_name: extra.name || acct.split('@')[0], url: 'https://' + (acct.split('@')[1] || 'emissary.test') + '/@' + acct.split('@')[0], note: '<p>' + (extra.note || 'Writes about things') + '</p>', avatar: extra.avatar ?? '', bot: false, ...extra.raw });

export const packs = () => [
  { id: 'p-local', uri: 'https://emissary.test/@slowhour/recommends', url: 'https://emissary.test/@slowhour', name: 'Slow reading', description: 'Essays worth the time.', account: account('u1', 'slowhour', { name: 'The Slow Hour' }), topics: ['writing'], matched_tags: ['writing'], reason: 'Based on your interest in #writing', language: 'en', languages: ['en'], languages_from: 'list', language_match: 'match', members_count: 2, accounts: [account('a1', 'mara', { name: 'Mara Okafor' }), account('a2', 'theo@mastodon.example', { name: 'Theo' })] },
  { id: 'p-remote', uri: 'https://fedidevs.com/s/abc', url: 'https://fedidevs.com/s/abc', name: 'Fediverse developers', description: 'Builders of the open web.', topics: ['tech'], matched_tags: [], reason: 'A starter pack from fedidevs.com', language: null, languages: ['cy'], languages_from: 'source', members_count: 1, accounts: [account('a3', 'dev@social.example', { name: 'Dev' })] }
];

export const suggestions = () => [
  { source: 'featured', sources: ['featured'], account: account('s1', 'ruth', { name: 'Ruth Adeyemi' }), emissary: { reason: 'Recommended by The Slow Hour', recommended_by: [account('u1', 'slowhour', { name: 'The Slow Hour' })], interests: ['writing'], featured_in: 3, pinned_posts: 2, listed_in: 1, opted_in: true, languages: ['en'], language_match: 'match' } },
  { source: 'global', sources: [], account: account('s2', 'ida@social.example', { name: 'Ida' }), emissary: { reason: 'Based on your interest in #writing', interests: ['writing'] } },
  { source: 'global', sources: [], account: account('s3', 'noor@social.example', { name: 'Noor' }), emissary: { reason: 'Featured in 2 collections', featured_in: 2 } }
];

// A Mastodon Status as Emissary's home timeline sends it. `collection` is {id, name} for a post that comes from a saved Collection.
export const COL = { id: 'a1b2c3d4e5f6a1b2c3d4e5f6', name: 'Slow reading' };
export const status = (id, o = {}) => ({
  id: String(id), created_at: new Date(Date.now() - (o.minutes ?? 5) * 60000).toISOString(), url: 'https://remote.example/@mara/' + id, spoiler_text: '', sensitive: false,
  content: '<p>Post number ' + id + '</p>', account: { id: 'u1', username: 'mara', acct: o.acct ?? 'mara@remote.example', display_name: o.name ?? 'Mara Okafor', url: 'https://remote.example/@mara', avatar: 'https://remote.example/a.png' },
  media_attachments: [], reblog: null, replies_count: 2, reblogs_count: 1, favourites_count: 4, collection: null, ...o.raw
});
// A For You entry: the same Status plus the reason the server gives (kind, label, source).
export const fyStatus = (id, kind = 'following', label = 'From Mara Okafor, who you follow', o = {}) => status(id, { ...o, raw: { reason: kind === null ? undefined : { kind, label, source: 'Mara Okafor' }, ...o.raw } });
// A page of the timeline answer: the body and the headers (an absolute rel=next Link, as Emissary writes it).
export const page = (list, next) => ({ status: 200, json: list, headers: next ? { Link: '<' + next + '>; rel="next"' } : {} });

export function mockEmissary(page, routes = {}, base = LIVE) {
  const calls = [];
  page.route(base + '/**', async route => {
    const req = route.request(), url = new URL(req.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE', 'Access-Control-Expose-Headers': 'Link' };
    if (base === APP && url.pathname.startsWith('/app/')) return route.fallback();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const call = { method: req.method(), path: url.pathname, search: url.search, url: req.url(), auth: req.headers()['authorization'] || '', headers: req.headers(), body: req.postData() || '' };
    calls.push(call);
    const key = req.method() + ' ' + url.pathname, handler = routes[key] || routes[req.method() + ' ' + url.pathname.replace(/\/[^/]+(\/(?:un)?follow)$/, '/:id$1')] || routes[req.method() + ' ' + url.pathname.replace(/^(\/api\/v1\/suggestions)\/[^/]+$/, '$1/:id')] || routes[req.method() + ' ' + url.pathname.replace(/^(\/api\/v1\/emissary\/collections)\/[^/]+(\/(?:un)?save)$/, '$1/:id$2')];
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

// qwertysns.com's OAuth endpoints, as Emissary answers them (handler/oauth-server.go): a code is tied to the S256 challenge it was
// asked for, works once, and is only handed out for the client and redirect address that asked. `authorize(url, how)` plays the
// part of the sign-in page and returns the address the browser would be sent back to; how is 'ok', 'deny', 'wrong-state' or
// 'wrong-iss'. `tokens` lists every /oauth/token body that arrived, `revokes` every /oauth/revoke body.
export const QWERTY = 'https://qwertysns.com';
// Where the app itself is served in production: same origin as the authorization server.
export const APP = 'https://qwertysns.com';
export function mockOAuth(page, { tokenStatus = 0, tokenType = 'Bearer', grant = '', routes = {} } = {}) {
  const codes = new Map(), authorizes = [], tokens = [], revokes = [], refresh = { now: 'rt_' + 'y'.repeat(24) };
  let n = 0;
  const form = c => Object.fromEntries(new URLSearchParams(c.body));
  const b64url = buf => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const calls = mockEmissary(page, {
    'POST /oauth/token': c => {
      const f = form(c); tokens.push({ ...f, headers: c.headers });
      // Emissary swaps the refresh token on every use, and an old one ends the sign-in (service/oauthUserToken.go RefreshGrant)
      if (f.grant_type === 'refresh_token') {
        if (f.refresh_token !== refresh.now || !f.client_id) return { status: 400, json: { error: 'invalid_grant' } };
        refresh.now = 'rt_' + 'z'.repeat(20) + (++n);
        return { json: { access_token: 'at_' + 'r'.repeat(24) + n, token_type: 'Bearer', scope: 'read write', expires_in: 3600, refresh_token: refresh.now } };
      }
      if (tokenStatus) return { status: tokenStatus, json: { error: 'server_error' } };
      const rec = codes.get(f.code);
      codes.delete(f.code); // single use, as in Emissary
      const bad = !rec || f.grant_type !== 'authorization_code' || f.client_id !== rec.client_id || f.redirect_uri !== rec.redirect_uri || !f.code_verifier || b64url(createHash('sha256').update(f.code_verifier).digest()) !== rec.challenge;
      if (bad) return { status: 400, json: { error: 'invalid_grant', error_description: 'secret detail that must not be shown' } };
      return { json: { access_token: 'at_' + 'x'.repeat(24) + (++n), token_type: tokenType, scope: grant || rec.scope, expires_in: 3600, refresh_token: 'rt_' + 'y'.repeat(24) } };
    },
    'POST /oauth/revoke': c => { revokes.push({ ...form(c), headers: c.headers }); return { status: revokes.length % 2 ? 200 : 404, json: {} }; },
    ...routes
  }, QWERTY);
  const authorize = (url, how = 'ok') => {
    const u = new URL(url), q = u.searchParams;
    authorizes.push(Object.fromEntries(q));
    if (u.origin + u.pathname !== QWERTY + '/oauth/authorize') throw new Error('not the authorize address');
    const back = new URL(q.get('redirect_uri'));
    if (how === 'deny') back.search = new URLSearchParams({ error: 'access_denied', state: q.get('state'), iss: QWERTY });
    else {
      const code = 'code_' + (codes.size + authorizes.length) + '_' + Math.random().toString(36).slice(2);
      codes.set(code, { challenge: q.get('code_challenge'), client_id: q.get('client_id'), redirect_uri: q.get('redirect_uri'), scope: q.get('scope') });
      back.search = new URLSearchParams({ code, state: how === 'wrong-state' ? 'not-the-state' : q.get('state'), iss: how === 'wrong-iss' ? 'https://evil.example' : QWERTY });
    }
    return back.href;
  };
  // GET /register?next=... as Emissary answers it once the person has made an account: it returns to `next` only when that is a
  // path on its own host (handler/signin.go registrationReturnPath), so this does the same and then plays the authorize request.
  // Returns where the browser ends up, or null when `next` would have been dropped. `registers` lists every `next` that arrived.
  const registers = [];
  const register = (url, how = 'ok') => {
    const u = new URL(url), next = u.searchParams.get('next') || '';
    registers.push(next);
    if (u.origin + u.pathname !== QWERTY + '/register') throw new Error('not the register address');
    if (!/^\/oauth\/authorize\?/.test(next) || /\\|#/.test(next) || next.length > 2000) return null;
    return authorize(QWERTY + next, how);
  };
  return { refresh, calls, authorize, register, authorizes, registers, tokens, revokes, codes };
}

// What a request body held: JSON, or multipart as Emissary reads it (text fields, and the files with their name, type and size).
export function readBody(call) {
  const type = call.headers['content-type'] || '', out = { kind: 'other', fields: {}, files: {} };
  if (type.startsWith('application/json')) return { ...out, kind: 'json', fields: JSON.parse(call.body || '{}') };
  const m = /^multipart\/form-data;\s*boundary=(.+)$/.exec(type);
  if (!m) return out;
  out.kind = 'multipart';
  for (const part of call.body.split('--' + m[1])) {
    const cut = part.indexOf('\r\n\r\n'), head = part.slice(0, cut), body = part.slice(cut + 4).replace(/\r\n$/, '');
    const name = /name="([^"]+)"/.exec(head), file = /filename="([^"]*)"/.exec(head), mime = /Content-Type:\s*(\S+)/i.exec(head);
    if (!name || cut < 0) continue;
    if (file) out.files[name[1]] = { filename: file[1], type: mime ? mime[1] : '', size: Buffer.byteLength(body, 'latin1') };
    else out.fields[name[1]] = body;
  }
  return out;
}

// A stand-in for the account half of Emissary (handler/mastodon/accounts.go): verify_credentials, and update_credentials with the
// same limits (display name 64 characters and no HTML, bio 8192, pictures must be images). `me` is the stored account, so a reload
// sees what was saved. `plan` is a queue of answers for the next PATCH calls ({status, json} to refuse, anything else is the real
// answer); `saves` lists every PATCH that arrived, parsed; `wait` slows each one down so two can overlap.
export function accountApi(initial = {}, { wait = 0 } = {}) {
  const me = { id: 'me1', username: 'mara', acct: 'mara', display_name: 'mara', avatar: '', header: '', following_count: 12, followers_count: 3, statuses_count: 40, source: { note: '' }, ...initial };
  const plan = [], saves = [];
  const routes = {
    'GET /api/v1/accounts/verify_credentials': () => ({ json: me }),
    'PATCH /api/v1/accounts/update_credentials': async c => {
      const body = readBody(c);
      saves.push({ ...body, auth: c.auth, headers: c.headers });
      if (wait) await new Promise(r => setTimeout(r, wait));
      if (plan.length) { const next = plan.shift(); if (next.status) return next; }
      const f = body.fields;
      if (typeof f.display_name === 'string' && (f.display_name.length > 64 || /[<>]/.test(f.display_name))) return { status: 422, json: { error: 'display_name is not valid' } };
      if (typeof f.note === 'string' && f.note.length > 8192) return { status: 422, json: { error: 'note is too long' } };
      for (const file of Object.values(body.files)) if (!/^image\/(png|jpeg|gif|webp|svg\+xml)$/.test(file.type)) return { status: 400, json: { error: 'not an image' } };
      if (typeof f.display_name === 'string') me.display_name = f.display_name || me.username;
      if (typeof f.note === 'string') me.source = { ...me.source, note: f.note };
      // an SVG is stored as a PNG and served as WebP (Emissary tools/svgraster), so the client never gets SVG back
      if (body.files.avatar) me.avatar = 'https://qwertysns.com/avatars/mara.webp';
      if (body.files.header) me.header = 'https://qwertysns.com/headers/mara.webp';
      return { json: me };
    }
  };
  return { me, plan, saves, routes };
}

// What Emissary's sign-up page carries once it honors `next` (_embed/templates/registration-simple/view.html): the value comes back in a hidden field.
export const SIGNUP_PAGE = '<!doctype html><title>Create your account</title><form method="post"><input type="hidden" name="next" value="/oauth/authorize"></form>';
// qwertysns.com's sign-in page: passes the nested authorization request through and answers with the redirect back that `ctl.how` asks for.
export async function qwertyServer(page, { how = 'ok', routes = {}, ...opts } = {}) {
  const ctl = { how }, o = mockOAuth(page, { ...opts, routes });
  await page.route(/^https:\/\/qwertysns\.com\/signin\?next=/, route => {
    const next = new URL(route.request().url()).searchParams.get('next');
    if (!next?.startsWith('/oauth/authorize?')) return route.fulfill({ status: 400 });
    return route.fulfill({ status: 302, headers: { Location: o.authorize(QWERTY + next, ctl.how) } });
  });
  // Sign-up on qwertysns.com. A browser follows a fulfilled redirect without asking page.route again, so the sign-up page and the
  // authorize request it returns to are answered in one hop.
  // The page's own look at /register?next=/oauth/authorize (live-core.js signUpReachable) is answered like Emissary with the
  // signup-return change: a sign-up page with the hidden `next` field. It is not a sign-up, so it is not counted in `registers`.
  await page.route(/^https:\/\/qwertysns\.com\/register(\?|$)/, route => {
    if (new URL(route.request().url()).searchParams.get('next') === '/oauth/authorize') return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: SIGNUP_PAGE });
    const to = o.register(route.request().url(), ctl.how);
    return to ? route.fulfill({ status: 302, headers: { Location: to } }) : route.fulfill({ status: 400, contentType: 'text/plain', body: 'next dropped' });
  });
  return { o, ctl, registers: o.registers };
}
