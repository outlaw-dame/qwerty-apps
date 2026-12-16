import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isolate } from './helpers.mjs';
import { QWERTY, mockOAuth, watchConsole } from './mock-emissary.js';

// A bare page that only loads live-core.js, so these tests do not depend on what the onboarding page does on load.
const BLANK = '/blank-auth.html';
const HERE = 'http://127.0.0.1:8099' + BLANK;

test.beforeEach(async ({ page }) => {
  await isolate(page);
  await page.route('**' + BLANK + '*', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script src="/live-core.js"></script>' }));
});

const begin = page => page.evaluate(() => window.QwertyAuth.begin());
const take = page => page.evaluate(() => window.QwertyAuth.takeCallback());
// Sign in as far as the page coming back with a code
async function comeBack(page, o, how) {
  await page.goto(BLANK);
  const url = await begin(page);
  await page.goto(o.authorize(url, how));
  return url;
}

test('the challenge is S256 of the verifier (RFC 7636 appendix B vector)', async ({ page }) => {
  await page.goto(BLANK);
  expect(await page.evaluate(() => window.QwertyAuth.challenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'))).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

test('begin() builds the authorize address, keeps a matching verifier and state in sessionStorage, and asks for nothing extra', async ({ page }) => {
  await page.goto(BLANK);
  const url = new URL(await begin(page)), q = url.searchParams;
  expect(url.origin + url.pathname).toBe(QWERTY + '/oauth/authorize');
  expect([...q.keys()].sort()).toEqual(['client_id', 'code_challenge', 'code_challenge_method', 'redirect_uri', 'response_type', 'scope', 'state']);
  expect(q.get('response_type')).toBe('code');
  expect(q.get('code_challenge_method')).toBe('S256');
  expect(q.get('scope')).toBe('read write');
  expect(q.get('redirect_uri')).toBe(HERE);
  expect(q.get('client_id')).toBe('http://127.0.0.1:8099/oauth/client.json');
  const a = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')));
  expect(a.v).toMatch(/^[A-Za-z0-9_-]{43,128}$/);
  expect(a.s).toMatch(/^[A-Za-z0-9_-]{22,}$/);
  expect(a.s).toBe(q.get('state'));
  expect(await page.evaluate(v => window.QwertyAuth.challenge(v), a.v)).toBe(q.get('code_challenge'));
  // Nothing about the attempt is kept where other tabs or later visits could read it
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe('{}');
  // Two attempts never share a verifier or a state
  const b = new URL(await begin(page)).searchParams;
  expect(b.get('state')).not.toBe(q.get('state'));
  expect(b.get('code_challenge')).not.toBe(q.get('code_challenge'));
});

test('the client document names this page as the client and the redirect', async ({ page }) => {
  const r = await page.request.get('http://127.0.0.1:8099/oauth/client.json');
  expect(r.status()).toBe(200);
  const j = await r.json();
  expect(j.client_name).toBe('qwerty.');
  expect(new URL(j.client_id).pathname).toBe('/oauth/client.json');
  expect(j.redirect_uris.length).toBeGreaterThan(0);
  // The iOS app's custom scheme is the one redirect that is not https (see ios/README.md).
  const web = j.redirect_uris.filter(u => u !== 'qwerty://oauth');
  expect(j.redirect_uris.length - web.length).toBeLessThanOrEqual(1);
  for (const u of [j.client_id, j.client_uri, ...web]) expect(new URL(u).protocol).toBe('https:');
});

// Every address in the client document either is a file in this repo (served from the placeholder host) or is the placeholder host's
// own root. A field pointing at a file that does not exist (the old logo_uri) makes the consent screen show a broken image.
test('every address in client.json resolves to a file here or is the placeholder host', async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const j = JSON.parse(readFileSync(root + 'oauth/client.json', 'utf8'));
  const urls = Object.entries(j).filter(([k]) => k === 'client_id' || k.endsWith('_uri') || k.endsWith('_uris')).flatMap(([, v]) => [].concat(v));
  expect(urls.length).toBeGreaterThan(2);
  for (const u of urls) {
    if (u === 'qwerty://oauth') continue;
    const x = new URL(u);
    expect(x.host, u).toBe('app.qwerty.social');
    if (x.pathname !== '/') expect(existsSync(root + decodeURIComponent(x.pathname.slice(1))), u).toBe(true);
  }
});

test('a good sign-in trades the code for a token that lives only in sessionStorage, and is not logged', async ({ page }) => {
  const lines = watchConsole(page), o = mockOAuth(page);
  await comeBack(page, o);
  const got = await take(page);
  expect(got.code).toMatch(/^code_/);
  // The address bar is clean at once, and the attempt is gone
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
  const r = await page.evaluate(async () => { const x = await window.QwertyAuth.exchange(); return { error: x.error, token: x.session && x.session.token, origin: x.session && x.session.origin }; });
  expect(r.error).toBeUndefined();
  expect(r.origin).toBe(QWERTY);
  expect(r.token).toMatch(/^at_/);
  // The request: a plain form POST, no Authorization, nothing outside the browser's own headers, the verifier matching the challenge
  expect(o.tokens).toHaveLength(1);
  const sent = o.tokens[0];
  expect(sent.grant_type).toBe('authorization_code');
  expect(sent.redirect_uri).toBe(HERE);
  expect(sent.client_id).toBe(o.authorizes[0].client_id);
  expect(sent.headers['content-type']).toMatch(/^application\/x-www-form-urlencoded/);
  expect(Object.keys(sent.headers).filter(h => h === 'authorization' || h === 'cookie' || h.startsWith('x-'))).toEqual([]);
  expect(o.calls.filter(c => c.path === '/oauth/token')[0].headers['authorization']).toBeUndefined();
  // Stored: the access token in this tab only, never the refresh token, nowhere in the address or the console
  const store = await page.evaluate(() => ({ s: JSON.stringify(sessionStorage), l: JSON.stringify(localStorage), href: location.href }));
  expect(store.s).toContain(r.token);
  expect(store.s).not.toContain('rt_');
  expect(store.s).not.toContain(sent.code_verifier);
  expect(store.l).toBe('{}');
  expect(store.href).not.toContain(r.token);
  const all = lines.join('\n');
  for (const secret of [r.token, sent.code, sent.code_verifier, o.authorizes[0].state, 'rt_yyyy']) expect(all).not.toContain(secret);
  // A reload in the same tab still has the person signed in
  await page.goto(BLANK);
  expect(await page.evaluate(() => window.QwertyAuth.session().token)).toBe(r.token);
});

test('a wrong state is rejected and nothing is sent to /oauth/token', async ({ page }) => {
  const o = mockOAuth(page);
  await comeBack(page, o, 'wrong-state');
  const got = await take(page);
  expect(got.code).toBeUndefined();
  expect(got.error).toBeTruthy();
  const x = await page.evaluate(() => window.QwertyAuth.exchange());
  expect(x.error).toBeTruthy();
  expect(o.tokens).toHaveLength(0);
  expect(new URL(page.url()).search).toBe('');
});

test('a missing state is rejected the same way', async ({ page }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK);
  const url = await begin(page);
  const back = new URL(o.authorize(url)); back.searchParams.delete('state');
  await page.goto(back.href);
  expect((await take(page)).error).toBeTruthy();
  await page.evaluate(() => window.QwertyAuth.exchange());
  expect(o.tokens).toHaveLength(0);
});

test('a callback from a different issuer is rejected', async ({ page }) => {
  const o = mockOAuth(page);
  await comeBack(page, o, 'wrong-iss');
  expect((await take(page)).error).toBeTruthy();
  await page.evaluate(() => window.QwertyAuth.exchange());
  expect(o.tokens).toHaveLength(0);
});

test('a callback without an issuer is rejected', async ({ page }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK);
  const back = new URL(o.authorize(await begin(page))); back.searchParams.delete('iss');
  await page.goto(back.href);
  expect((await take(page)).error).toBeTruthy();
  expect(o.tokens).toHaveLength(0);
});

// Emissary's refusal always carries iss (oauthDenialURL), but an error that arrives without one is shown, not treated as a crash.
test('an error answer without iss is shown as an error; with a different iss it is not trusted', async ({ page }) => {
  const o = mockOAuth(page);
  const back = async mutate => { await page.goto(BLANK); const u = new URL(await begin(page)), st = u.searchParams.get('state'); const b = new URL(o.authorize(u.href, 'deny')); mutate(b.searchParams, st); await page.goto(b.href); return take(page); };
  const none = await back(q => q.delete('iss'));
  expect(none.kind).toBe('cancelled');
  expect(none.code).toBeUndefined();
  const other = await back(q => q.set('iss', 'https://evil.example'));
  expect(other.kind).toBe('invalid');
  // A wrong state with no iss is still refused
  const bad = await back(q => { q.delete('iss'); q.set('state', 'nope'); });
  expect(bad.kind).toBe('invalid');
  // An error answer that also carries a code never yields the code
  const both = await back(q => { q.delete('iss'); q.set('code', 'code_x'); });
  expect(both.code).toBeUndefined();
  expect(await page.evaluate(() => window.QwertyAuth.exchange())).toHaveProperty('error');
  expect(o.tokens).toHaveLength(0);
});

test('access_denied comes back as a plain message and no exchange happens', async ({ page }) => {
  const o = mockOAuth(page);
  await comeBack(page, o, 'deny');
  const got = await take(page);
  expect(got.code).toBeUndefined();
  expect(got.error).toMatch(/cancelled/i);
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
  expect(o.tokens).toHaveLength(0);
});

test('a callback with no attempt behind it (another tab, or a forged link) is rejected', async ({ page }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK + '?code=abc123&state=abc&iss=' + encodeURIComponent(QWERTY));
  expect((await take(page)).error).toBeTruthy();
  await page.evaluate(() => window.QwertyAuth.exchange());
  expect(o.tokens).toHaveLength(0);
  expect(new URL(page.url()).search).toBe('');
});

test('a page with no sign-in answer in its address is left alone', async ({ page }) => {
  await page.goto(BLANK + '?step=3');
  expect(await take(page)).toBeNull();
  expect(new URL(page.url()).search).toBe('?step=3');
});

test('replaying the same callback address is rejected and the verifier and state are gone after the first use', async ({ page }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK);
  const back = o.authorize(await begin(page));
  await page.goto(back);
  expect((await take(page)).code).toBeTruthy();
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
  await page.evaluate(() => window.QwertyAuth.exchange());
  expect(o.tokens).toHaveLength(1);
  await page.goto(back);
  expect((await take(page)).error).toBeTruthy();
  await page.evaluate(() => window.QwertyAuth.exchange());
  expect(o.tokens).toHaveLength(1);
});

test('an attempt older than ten minutes is rejected', async ({ page }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK);
  const back = o.authorize(await begin(page));
  await page.evaluate(() => { const a = JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')); a.t -= 10 * 60 * 1000 + 1000; sessionStorage.setItem('qwerty-oauth-attempt', JSON.stringify(a)); });
  await page.goto(back);
  expect((await take(page)).error).toMatch(/too long/i);
  expect(o.tokens).toHaveLength(0);
});

test('exchange() is single shot: a second call sends nothing, and a refused code is not retried', async ({ page }) => {
  const o = mockOAuth(page, { tokenStatus: 503 });
  await comeBack(page, o);
  await take(page);
  const r = await page.evaluate(async () => [await window.QwertyAuth.exchange(), await window.QwertyAuth.exchange()]);
  expect(r[0].error).toBeTruthy();
  expect(r[1].error).toBeTruthy();
  expect(o.tokens).toHaveLength(1);
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('at_');
});

test('server error text is shown in short plain words, never the server\'s own', async ({ page }) => {
  const o = mockOAuth(page);
  await comeBack(page, o);
  await take(page);
  // Spoil the verifier so the mock answers invalid_grant with a description
  await page.evaluate(() => { window.__f = window.fetch; window.fetch = (u, i) => { i.body.set('code_verifier', 'x'.repeat(43)); return window.__f(u, i); }; });
  const r = await page.evaluate(() => window.QwertyAuth.exchange());
  expect(r.error).toMatch(/expired or was already used/);
  expect(r.error).not.toContain('secret detail');
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('at_');
});

test('a token reply that is not a Bearer token is refused and nothing is stored', async ({ page }) => {
  const o = mockOAuth(page, { tokenType: 'mac' });
  await comeBack(page, o);
  await take(page);
  const r = await page.evaluate(() => window.QwertyAuth.exchange());
  expect(r.error).toBeTruthy();
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('at_');
});

test('signOut() revokes with a plain form POST and forgets the token even if the server answers 404 or is down', async ({ page }) => {
  const o = mockOAuth(page);
  for (const round of [0, 1]) {
    await comeBack(page, o);
    await take(page);
    const tok = await page.evaluate(async () => (await window.QwertyAuth.exchange()).session.token);
    if (round === 1) await page.route(QWERTY + '/oauth/revoke', r => r.abort());
    const left = await page.evaluate(async () => { const s = window.QwertyAuth.session(); await window.QwertyAuth.signOut(s); return { token: s.token, stored: JSON.stringify(sessionStorage) }; });
    expect(left.token).toBe('');
    expect(left.stored).not.toContain(tok);
  }
  expect(o.revokes).toHaveLength(1);
  expect(o.revokes[0].token).toMatch(/^at_/);
  expect(o.revokes[0].headers['authorization']).toBeUndefined();
  // No referrer: the page address (which can carry a return) is not told to the server
  expect(o.revokes[0].headers['referer']).toBeUndefined();
});

test('the token exchange sends no referrer either', async ({ page }) => {
  const o = mockOAuth(page);
  await comeBack(page, o);
  await take(page);
  await page.evaluate(() => window.QwertyAuth.exchange());
  expect(o.tokens).toHaveLength(1);
  expect(o.tokens[0].headers['referer']).toBeUndefined();
});

test('mode(): production is the default, demo for design review, dev only with ?live=', async ({ page }) => {
  await page.goto(BLANK);
  const m = q => page.evaluate(s => window.QwertyAuth.mode(new URL('http://127.0.0.1:8099/Onboarding.dc.html' + s)), q);
  expect(await m('')).toBe('production');
  expect(await m('?flow=a')).toBe('production');
  for (const q of ['?demo=1', '?frame=1', '?embed=1', '?step=3', '?si=2']) expect(await m(q), q).toBe('demo');
  expect(await m('?live=https%3A%2F%2Femissary.test')).toBe('dev');
  expect(await m('?live=https%3A%2F%2Femissary.test&step=3')).toBe('dev');
  expect(await m('?live=')).toBe('production');
  const f = u => page.evaluate(x => window.QwertyAuth.mode(new URL(x)), u);
  expect(await f('file:///x/Onboarding.dc.html')).toBe('demo');
  expect(await f('http://example.com/Onboarding.dc.html')).toBe('demo');
  expect(await f('capacitor://localhost/onboarding.html')).toBe('demo');
  expect(await f('https://app.qwerty.social/Onboarding.dc.html')).toBe('production');
});

// On the real origins the demo flags mean nothing, in any form. This is the one check (QWERTY_CONFIG.productionOrigins).
test('on a production origin no demo flag works, and the fragment is never read', async ({ page }) => {
  await page.goto(BLANK);
  const r = await page.evaluate(() => {
    const out = {};
    for (const o of QWERTY_CONFIG.productionOrigins) for (const q of ['?embed=1', '?frame=1', '?demo=1', '?step=done', '?si=1', '#embed=1&frame=1&step=done&si=1&demo=1'])
      out[o + q] = [QwertyAuth.mode(new URL(o + '/Onboarding.dc.html' + q)), QwertyAuth.params(new URL(o + '/Onboarding.dc.html' + q + '&theme=md')).toString()];
    return out;
  });
  for (const [k, v] of Object.entries(r)) { expect(v[0], k).toBe('production'); expect(v[1], k).not.toMatch(/embed|frame|demo|step|si=/); }
  expect(Object.keys(r).length).toBe(12);
  const lone = await page.evaluate(() => [QwertyAuth.isProductionOrigin(new URL('https://app.qwerty.social/x')), QwertyAuth.isProductionOrigin(new URL('https://app.qwerty.social.evil.example/x')), QwertyAuth.isProductionOrigin(new URL('http://127.0.0.1:8099/x'))]);
  expect(lone).toEqual([true, false, false]);
  // Elsewhere the fragment is not a source of flags either
  const hash = await page.evaluate(() => ['', '?live=https%3A%2F%2Femissary.test'].map(q => QwertyAuth.mode(new URL('http://127.0.0.1:8099/Onboarding.dc.html' + q + '#embed=1&step=done&si=1&frame=1'))));
  expect(hash).toEqual(['production', 'dev']);
});

test('the embed message only goes to this page\'s own origin and the configured parents, never *', async ({ page }) => {
  await page.goto(BLANK);
  expect(await page.evaluate(() => QwertyAuth.embedTargets(new URL('http://127.0.0.1:8099/x')))).toEqual(['http://127.0.0.1:8099']);
  expect(await page.evaluate(() => QWERTY_CONFIG.embedParents)).toEqual([]);
  expect(await page.evaluate(() => QwertyAuth.embedTargets(new URL('file:///x')))).toEqual([]);
});

// A write that Emissary's CrossOriginProtection refuses is a 403, but the token is fine. A 403 for a missing scope is not that.
test.describe('a write refused as cross-origin', () => {
  const FOLLOW = '/api/v1/accounts/42/follow', BLOCKED = [
    ['the plain error body', { error: 'Cross-origin request blocked' }],
    ['the detailed error body', { code: 403, location: 'middleware.CrossOriginProtection', message: 'Cross-origin request blocked', details: ['cross-origin request detected from Sec-Fetch-Site header'] }]
  ];
  async function signedIn(page, routes) {
    const o = mockOAuth(page, { routes });
    await comeBack(page, o);
    await take(page);
    await page.evaluate(() => window.QwertyAuth.exchange());
    return o;
  }
  // Runs one request on the signed-in session and reports what came back, whether onAuthFail ran, and the token left behind.
  const send = (page, path, opts) => page.evaluate(async ([path, opts]) => {
    const s = window.QwertyAuth.session(); let failed = 0, err = null;
    try { await window.QwertyLive.request(s, path, { ...opts, onAuthFail: () => { failed++; } }); } catch (e) { err = { status: e.status, message: e.message, crossOrigin: e.crossOrigin === true }; }
    return { err, failed, token: s.token, stored: sessionStorage.getItem('qwerty-live-token') };
  }, [path, opts]);

  for (const [name, body] of BLOCKED) {
    test('POST with ' + name + ' keeps the token, skips onAuthFail and says nothing was saved', async ({ page }) => {
      const o = await signedIn(page, { ['POST ' + FOLLOW]: () => ({ status: 403, json: body }) });
      const r = await send(page, FOLLOW, { method: 'POST', idempotent: true });
      expect(r.err).toEqual({ status: 403, message: 'qwerty.social would not accept this from here, so it was not saved. Nothing was changed.', crossOrigin: true });
      expect(r.failed).toBe(0);
      expect(r.token).toMatch(/^at_/);
      expect(r.stored).toContain(r.token);
      // Refused for good, so there is no retry
      expect(o.calls.filter(c => c.path === FOLLOW)).toHaveLength(1);
    });
  }

  test('DELETE is treated the same way', async ({ page }) => {
    await signedIn(page, { 'DELETE /api/v1/suggestions/7': () => ({ status: 403, json: BLOCKED[0][1] }) });
    const r = await send(page, '/api/v1/suggestions/7', { method: 'DELETE' });
    expect(r.err.crossOrigin).toBe(true);
    expect(r.failed).toBe(0);
    expect(r.token).toMatch(/^at_/);
  });

  test('a 403 for a missing scope on a POST still drops the token through onAuthFail', async ({ page }) => {
    await signedIn(page, { ['POST ' + FOLLOW]: () => ({ status: 403, json: { error: 'This action is outside the authorized scopes' } }) });
    const r = await send(page, FOLLOW, { method: 'POST' });
    expect(r.err).toMatchObject({ status: 403, crossOrigin: false });
    expect(r.err.message).toMatch(/missing a scope/);
    expect(r.failed).toBe(1);
  });

  test('a 403 on a GET that says cross-origin is not special, since a read cannot be blocked that way', async ({ page }) => {
    await signedIn(page, { 'GET /api/v1/timelines/home': () => ({ status: 403, json: BLOCKED[0][1] }) });
    const r = await send(page, '/api/v1/timelines/home', {});
    expect(r.err).toMatchObject({ status: 403, crossOrigin: false });
    expect(r.failed).toBe(1);
  });

  test('a 403 with an empty or unreadable body on a POST is a normal scope refusal', async ({ page }) => {
    await signedIn(page, { ['POST ' + FOLLOW]: () => ({ status: 403, json: {} }) });
    expect((await send(page, FOLLOW, { method: 'POST' })).failed).toBe(1);
  });
});
