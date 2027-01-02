import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isolate } from './helpers.mjs';
import { APP, QWERTY, SIGNUP_PAGE, mockOAuth, watchConsole } from './mock-emissary.js';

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
  expect(new URL(j.client_id).pathname).toBe('/app/oauth/client.json');
  expect(j.redirect_uris.length).toBeGreaterThan(0);
  // No custom scheme: another app could claim it. The iOS app returns through the https callback page.
  for (const u of [j.client_id, j.client_uri, j.logo_uri, ...j.redirect_uris]) expect(new URL(u).protocol).toBe('https:');
});

// One origin, one client id and one redirect set: the document the server fetches, QWERTY_CONFIG and the production origin list
// must say the same thing, or sign-in fails at the consent screen with a message nobody can act on.
test('client.json, QWERTY_CONFIG and the production origin agree', async ({ page }) => {
  await page.goto(BLANK);
  const cfg = await page.evaluate(() => JSON.parse(JSON.stringify(QWERTY_CONFIG)));
  const j = JSON.parse(readFileSync(fileURLToPath(new URL('..', import.meta.url)) + 'oauth/client.json', 'utf8'));
  expect(j.client_id).toBe(cfg.appClientId);
  expect(cfg.instance).toBe(QWERTY);
  expect(cfg.productionOrigins).toEqual([APP]);
  for (const u of [j.client_id, j.client_uri, j.logo_uri, ...cfg.redirectUris]) expect(new URL(u).origin, u).toBe(APP);
  expect([...j.redirect_uris].sort()).toEqual([...cfg.redirectUris].sort());
  expect(j.redirect_uris.every(u => /^https:\/\/qwertysns\.com\/app\/[^?#]+$/.test(u))).toBe(true);
});

// Every address in the client document is a file in this repo, served under /app/. A field pointing at a file that does not
// exist makes the consent screen show a broken image or a dead link.
test('every address in client.json resolves to a file here', async () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const j = JSON.parse(readFileSync(root + 'oauth/client.json', 'utf8'));
  const urls = Object.entries(j).filter(([k]) => k === 'client_id' || k.endsWith('_uri') || k.endsWith('_uris')).flatMap(([, v]) => [].concat(v));
  expect(urls.length).toBeGreaterThan(4);
  expect(j.logo_uri).toBeTruthy();
  for (const u of urls) {
    const x = new URL(u);
    expect(x.host, u).toBe('qwertysns.com');
    expect(x.pathname.startsWith('/app/'), u).toBe(true);
    const rel = decodeURIComponent(x.pathname.slice('/app/'.length));
    expect(rel && !rel.split('/').includes('..') && existsSync(root + rel), u).toBe(true);
  }
  // The logo is a real PNG, which is what consent screens can show everywhere
  expect(readFileSync(root + 'media/logo.png').subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
});

// The page under test is served from the production origin at the given path, as the Cloudflare Worker would.
async function onProduction(page, path) {
  await page.route(APP + '/app/**', async route => {
    const u = new URL(route.request().url());
    if (u.pathname === BLANK_PROD) return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script src="/app/live-core.js"></script>' });
    const r = await fetch('http://127.0.0.1:8099/' + u.pathname.slice('/app/'.length));
    await route.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'text/plain', body: Buffer.from(await r.arrayBuffer()) });
  });
  await page.goto(APP + path);
}
const BLANK_PROD = '/app/Onboarding.dc.html';

test('on the production origin begin() asks for the registered client and redirect, and takes no other address', async ({ page }) => {
  await onProduction(page, BLANK_PROD);
  const q = new URL(await begin(page)).searchParams;
  expect(q.get('client_id')).toBe('https://qwertysns.com/app/oauth/client.json');
  expect(q.get('redirect_uri')).toBe('https://qwertysns.com/app/Onboarding.dc.html');
  // Another path on the same origin is not a registered redirect, so no sign-in starts from it and nothing is stored
  await page.evaluate(() => sessionStorage.clear());
  await page.route(APP + '/app/other.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script src="/app/live-core.js"></script>' }));
  await page.goto(APP + '/app/other.html');
  expect(await page.evaluate(() => window.QwertyAuth.begin().then(() => 'started', e => e.message))).toMatch(/cannot start from this address/);
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
});

test('a return whose stored redirect is not a registered address is refused before any token request', async ({ page }) => {
  const o = mockOAuth(page);
  await onProduction(page, BLANK_PROD);
  await begin(page);
  await page.evaluate(() => { const a = JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')); a.r = 'https://qwertysns.com/app/evil.html'; sessionStorage.setItem('qwerty-oauth-attempt', JSON.stringify(a)); });
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')).s);
  await page.evaluate(([s, iss]) => history.replaceState(null, '', location.pathname + '?code=abc123&state=' + s + '&iss=' + encodeURIComponent(iss)), [state, QWERTY]);
  const got = await take(page);
  expect(got.error).toBeTruthy();
  expect(got.kind).toBe('invalid');
  expect(o.tokens).toHaveLength(0);
});

test('the sign-up address is /register with the authorize request as its only next, and nothing else can be made', async ({ page }) => {
  await page.goto(BLANK);
  const url = new URL(await page.evaluate(() => window.QwertyAuth.begin({ create: true })));
  expect(url.origin + url.pathname).toBe(QWERTY + '/register');
  expect([...url.searchParams.keys()]).toEqual(['next']);
  const next = url.searchParams.get('next');
  // The shape the server accepts: one path starting with a single slash, no backslash, no fragment, within its length cap
  expect(next.startsWith('/oauth/authorize?')).toBe(true);
  expect(next).not.toMatch(/^\/[\\/]|\\|#/);
  expect(next.length).toBeLessThan(2000);
  const inner = new URL(QWERTY + next).searchParams;
  expect(inner.get('redirect_uri')).toBe(HERE);
  expect(inner.get('state')).toBe(JSON.parse(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).s);
  // A hostile address bar does not reach it
  await page.goto(BLANK + '?next=%2F%2Fevil.example&redirect_uri=https%3A%2F%2Fevil.example#next=//evil.example');
  const hostile = new URL(await page.evaluate(() => window.QwertyAuth.begin({ create: true })));
  expect(hostile.searchParams.get('next')).not.toMatch(/evil/);
  // The builder itself refuses any other target
  const bad = ['https://evil.example/oauth/authorize?a=1', QWERTY + '/signin?x=1', QWERTY + '/oauth/authorize/../x', QWERTY + '/oauth/authorize?a=1#frag', QWERTY + '/oauth/authorize?a=\\evil', QWERTY + '/oauth/authorize?a=' + 'x'.repeat(1900), 'http://qwertysns.com/oauth/authorize?a=1', 'https://user@qwertysns.com/oauth/authorize?a=1', 'javascript:alert(1)', ''];
  for (const b of bad) expect(await page.evaluate(x => { try { return window.QwertyAuth.signUpAddress(x); } catch (e) { return 'refused'; } }, b), b).toBe('refused');
  expect(await page.evaluate(x => window.QwertyAuth.signUpAddress(x), QWERTY + '/oauth/authorize?a=1')).toBe(QWERTY + '/register?next=' + encodeURIComponent('/oauth/authorize?a=1'));
});

test('a sign-up comes back in the tab the email opened, hours later, and works once', async ({ page, context }) => {
  // On the context, so the new tab reaches the same mock server (and the same single-use codes)
  const o = mockOAuth(context);
  await page.goto(BLANK);
  const url = new URL(await page.evaluate(() => window.QwertyAuth.begin({ create: true })));
  // Only the sign-up attempt is kept, and in localStorage, so another tab of this browser can finish it
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('qwerty-oauth-signup')); a.t -= 40 * 60 * 1000; localStorage.setItem('qwerty-oauth-signup', JSON.stringify(a)); });
  const back = o.authorize(QWERTY + url.searchParams.get('next'));
  const tab = await context.newPage();
  await tab.route('**' + BLANK + '*', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script src="/live-core.js"></script>' }));
  await tab.goto(back);
  expect((await tab.evaluate(() => window.QwertyAuth.takeCallback())).code).toMatch(/^code_/);
  expect(await tab.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
  const r = await tab.evaluate(async () => { const x = await window.QwertyAuth.exchange(); return x.error || x.session.token; });
  expect(r).toMatch(/^at_/);
  // The same address again finds nothing to finish
  await tab.goto(back);
  expect((await tab.evaluate(() => window.QwertyAuth.takeCallback())).kind).toBe('invalid');
  // Past an hour it is refused too
  await page.goto(BLANK);
  const late = new URL(await page.evaluate(() => window.QwertyAuth.begin({ create: true })));
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('qwerty-oauth-signup')); a.t -= 61 * 60 * 1000; localStorage.setItem('qwerty-oauth-signup', JSON.stringify(a)); });
  await page.goto(o.authorize(QWERTY + late.searchParams.get('next')));
  expect((await take(page)).kind).toBe('invalid');
});

test('starting a sign-in does not cancel a sign-up that is waiting for its email, and each finishes on its own', async ({ page, context }) => {
  const o = mockOAuth(context);
  await page.goto(BLANK);
  const up = new URL(await page.evaluate(() => window.QwertyAuth.begin({ create: true })));
  const inAddr = await begin(page);
  // Both are kept, one in each store
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).not.toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).not.toBeNull();
  // Finishing the sign-in leaves the sign-up for its own email link
  await page.goto(o.authorize(inAddr));
  expect((await take(page)).code).toMatch(/^code_/);
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).not.toBeNull();
  // A second sign-up replaces the first, so the older state no longer works
  const again = new URL(await page.evaluate(() => window.QwertyAuth.begin({ create: true })));
  await page.goto(o.authorize(QWERTY + up.searchParams.get('next')));
  expect((await take(page)).kind).toBe('invalid');
  // A stray answer with an unknown state does not wipe the pending sign-up either
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).not.toBeNull();
  await page.goto(o.authorize(QWERTY + again.searchParams.get('next')));
  expect((await take(page)).code).toMatch(/^code_/);
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
});

test('a plain sign-in still gets ten minutes, and only in its own tab', async ({ page, context }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK);
  const plain = await begin(page);
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
  const tab = await context.newPage();
  await tab.route('**' + BLANK + '*', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script src="/live-core.js"></script>' }));
  await tab.goto(o.authorize(plain));
  expect((await tab.evaluate(() => window.QwertyAuth.takeCallback())).kind).toBe('invalid');
  await page.goto(BLANK);
  const old = await begin(page);
  await page.evaluate(() => { const a = JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')); a.t -= 11 * 60 * 1000; sessionStorage.setItem('qwerty-oauth-attempt', JSON.stringify(a)); });
  await page.goto(o.authorize(old));
  expect((await take(page)).kind).toBe('invalid');
});

test('the callback page for the installed apps exists, removes the code from the address and sends nothing', async ({ page }) => {
  const sent = [];
  page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:8099/')) sent.push(r.url()); });
  await page.goto('http://127.0.0.1:8099/oauth/callback.html?code=secret123&state=s&iss=https%3A%2F%2Fqwertysns.com');
  await expect(page.getByRole('heading', { name: 'You can go back to qwerty.' })).toBeVisible();
  await expect.poll(() => page.evaluate(() => location.search)).toBe('');
  expect(await page.evaluate(() => document.documentElement.outerHTML)).not.toContain('secret123');
  expect(await page.evaluate(() => document.querySelector('meta[name=referrer]').content)).toBe('no-referrer');
  expect(sent).toEqual([]);
});

test('the link-rule templates are valid JSON, keep their placeholders and claim only the callback address', async () => {
  const dir = fileURLToPath(new URL('../deploy/.well-known/', import.meta.url));
  const aasa = readFileSync(dir + 'apple-app-site-association', 'utf8'), links = readFileSync(dir + 'assetlinks.json', 'utf8');
  const a = JSON.parse(aasa), l = JSON.parse(links);
  expect(aasa).toContain('REPLACE_APPLE_TEAM_ID');
  expect(links).toContain('REPLACE_SHA256_CERT_FINGERPRINT');
  expect(links).toContain('REPLACE_ANDROID_PACKAGE_NAME');
  expect(a.applinks.details[0].components.map(c => c['/'])).toEqual(['/app/oauth/callback.html']);
  expect(l[0].relation).toEqual(['delegate_permission/common.handle_all_urls']);
});

test('a good sign-in trades the code for a token, keeps the sign-in in one place, and logs nothing', async ({ page }) => {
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
  // Stored: the access token in this tab, the kept sign-in in one localStorage entry, nothing in the address or the console
  const store = await page.evaluate(() => ({ s: JSON.stringify(sessionStorage), l: JSON.stringify(localStorage), href: location.href }));
  expect(store.s).toContain(r.token);
  expect(store.s).not.toContain('rt_');
  expect(store.s).not.toContain(sent.code_verifier);
  expect(Object.keys(JSON.parse(store.l))).toEqual(['qwerty-keep']);
  const kept = JSON.parse(JSON.parse(store.l)['qwerty-keep']);
  expect(kept).toMatchObject({ o: QWERTY, t: r.token, c: sent.client_id });
  expect(kept.r).toMatch(/^rt_/);
  expect(store.l).not.toContain(sent.code_verifier);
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
    const left = await page.evaluate(async () => { const s = window.QwertyAuth.session(); await window.QwertyAuth.signOut(s); return { token: s.token, stored: JSON.stringify(sessionStorage) + JSON.stringify(localStorage) }; });
    expect(left.token).toBe('');
    expect(left.stored).not.toContain(tok);
    expect(left.stored).not.toContain('rt_');
  }
  expect(o.revokes).toHaveLength(1);
  expect(o.revokes[0].token).toMatch(/^rt_/);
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
  expect(await f('https://qwertysns.com/app/Onboarding.dc.html')).toBe('production');
});

// On the real origins the demo flags mean nothing, in any form. This is the one check (QWERTY_CONFIG.productionOrigins).
test('on a production origin no demo flag works, and the fragment is never read', async ({ page }) => {
  await page.goto(BLANK);
  const r = await page.evaluate(() => {
    const out = {};
    for (const o of QWERTY_CONFIG.productionOrigins) for (const q of ['?embed=1', '?frame=1', '?demo=1', '?step=done', '?si=1', '#embed=1&frame=1&step=done&si=1&demo=1'])
      out[o + q] = [QwertyAuth.mode(new URL(o + '/app/Onboarding.dc.html' + q)), QwertyAuth.params(new URL(o + '/app/Onboarding.dc.html' + q + '&theme=md')).toString()];
    return out;
  });
  for (const [k, v] of Object.entries(r)) { expect(v[0], k).toBe('production'); expect(v[1], k).not.toMatch(/embed|frame|demo|step|si=/); }
  expect(Object.keys(r).length).toBe(6);
  const lone = await page.evaluate(() => ['https://qwertysns.com/app/x', 'https://qwertysns.com.evil.example/x', 'https://app.qwertysns.com/x', 'http://qwertysns.com/x', 'http://127.0.0.1:8099/x'].map(u => QwertyAuth.isProductionOrigin(new URL(u))));
  expect(lone).toEqual([true, false, false, false, false]);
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
      expect(r.err).toEqual({ status: 403, message: 'qwertysns.com would not accept this from here, so it was not saved. Nothing was changed.', crossOrigin: true });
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

// ---- the sign-up attempt does not stay behind ----
test('a sign-up attempt that was never finished is deleted when a page starts, and a live one is kept', async ({ page }) => {
  await page.goto(BLANK);
  await page.evaluate(() => window.QwertyAuth.begin({ create: true }));
  // Fresh: kept for its own return
  expect(await take(page)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).not.toBeNull();
  // An hour and a minute old: deleted when the next page loads, with nobody having come back for it and takeCallback never called
  await page.evaluate(() => { const a = JSON.parse(localStorage.getItem('qwerty-oauth-signup')); a.t -= 61 * 60 * 1000; localStorage.setItem('qwerty-oauth-signup', JSON.stringify(a)); });
  await page.goto(BLANK);
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
  // Junk and a time in the future go too, for either kind
  await page.evaluate(() => { localStorage.setItem('qwerty-oauth-signup', '{not json'); sessionStorage.setItem('qwerty-oauth-attempt', JSON.stringify({ issuer: 'https://qwertysns.com', v: 'v', s: 's', t: Date.now() + 3600000 })); });
  expect(await take(page)).toBeNull();
  expect(await page.evaluate(() => [localStorage.getItem('qwerty-oauth-signup'), sessionStorage.getItem('qwerty-oauth-attempt')])).toEqual([null, null]);
});

// The reader pages never call takeCallback, so what clears a stale attempt there is live-core.js itself when it loads.
for (const path of ['/AniF7v4.dc.html', '/AniF7v4%20Newsfeed.dc.html', '/Onboarding.dc.html']) {
  test('opening ' + decodeURIComponent(path) + ' deletes a stale sign-up attempt and keeps a live one', async ({ page }) => {
    await page.goto(BLANK);
    const seed = age => page.evaluate(age => { localStorage.setItem('qwerty-oauth-signup', JSON.stringify({ issuer: 'https://qwertysns.com', v: 'v', s: 's', r: 'r', c: 'c', t: Date.now() - age })); }, age);
    await seed(30 * 60 * 1000);
    await page.goto(path + '?theme=ios');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).not.toBeNull();
    await seed(61 * 60 * 1000);
    await page.goto(path + '?theme=ios');
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
  });
}

test('answering a sign-in also deletes a stale sign-up attempt that was waiting beside it', async ({ page }) => {
  const o = mockOAuth(page);
  await page.goto(BLANK);
  const url = await begin(page);
  // The load-time clean-up leaves a page with an answer in its address alone, so this is takeCallback's own purge
  await page.evaluate(() => localStorage.setItem('qwerty-oauth-signup', JSON.stringify({ issuer: 'https://qwertysns.com', v: 'v', s: 'other', t: Date.now() - 2 * 3600 * 1000 })));
  await page.goto(o.authorize(url));
  expect((await take(page)).code).toMatch(/^code_/);
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
});

test('a sign-up attempt is allowed an hour, not a day, and a sign-in ten minutes', async ({ page }) => {
  await page.goto(BLANK);
  expect(await page.evaluate(() => QWERTY_CONFIG.signUpAttemptMs)).toBe(60 * 60 * 1000);
  expect(await page.evaluate(() => QWERTY_CONFIG.attemptMs)).toBe(10 * 60 * 1000);
});

// ---- what is kept for the token ----
async function signedInTab(page, opts) {
  const o = mockOAuth(page, opts);
  await comeBack(page, o);
  await take(page);
  return { o, got: await page.evaluate(async () => { const x = await window.QwertyAuth.exchange(); return x.error || { token: x.session.token, scope: x.session.scope }; }) };
}

test('after a reload the token comes back with the scope the server granted, so a read-only token is still read-only', async ({ page }) => {
  const { got } = await signedInTab(page, { grant: 'read' });
  expect(got.scope).toBe('read');
  // The same tab, a new page view: the session is rebuilt from sessionStorage
  await page.goto(BLANK);
  const s = await page.evaluate(() => { const x = window.QwertyAuth.session(); return { token: x.token, scope: x.scope, writes: window.QwertyLive.canWrite(x) }; });
  expect(s).toEqual({ token: got.token, scope: 'read', writes: false });
  // And a token that was granted write keeps it
  await page.evaluate(() => sessionStorage.clear());
  const second = await signedInTab(page, { grant: 'read write' });
  await page.goto(BLANK);
  expect(await page.evaluate(() => { const x = window.QwertyAuth.session(); return [x.scope, window.QwertyLive.canWrite(x)]; })).toEqual(['read write', true]);
  expect(second.got.scope).toBe('read write');
});

test('the stored token carries the time the server says it ends, and without a kept sign-in a token past that time is not given back', async ({ page }) => {
  const { got } = await signedInTab(page);
  await page.evaluate(() => localStorage.removeItem('qwerty-keep'));
  const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')));
  expect(stored.t).toBe(got.token);
  expect(stored.x).toBeGreaterThan(Date.now() + 3500 * 1000);
  expect(stored.x).toBeLessThanOrEqual(Date.now() + 3600 * 1000);
  await page.evaluate(() => { const v = JSON.parse(sessionStorage.getItem('qwerty-live-token')); v.x = Date.now() - 1; sessionStorage.setItem('qwerty-live-token', JSON.stringify(v)); });
  await page.goto(BLANK);
  expect(await page.evaluate(() => window.QwertyAuth.session().token)).toBe('');
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
});

test('an expires_in longer than an hour is held to an hour, and a missing one stores no end time', async ({ page }) => {
  await page.goto(BLANK);
  const r = await page.evaluate(() => {
    const out = [], s = { origin: 'https://qwertysns.com' };
    window.QwertyLive.setToken(s, 'tok_12345678', 'read', 999999);
    out.push(JSON.parse(sessionStorage.getItem('qwerty-live-token')).x - Date.now());
    window.QwertyLive.setToken(s, 'tok_12345678', 'read');
    out.push(JSON.parse(sessionStorage.getItem('qwerty-live-token')).x);
    return out;
  });
  expect(r[0]).toBeLessThanOrEqual(3600 * 1000);
  expect(r[0]).toBeGreaterThan(3590 * 1000);
  expect(r[1]).toBeUndefined();
});

// ---- no cookie ever goes with the app's own requests ----
test('every request to qwertysns.com is made with credentials "omit", so the session cookie is never sent', async ({ page, context }) => {
  await context.addCookies([{ name: 'session', value: 'emissary-cookie', domain: 'qwertysns.com', path: '/', secure: true }]);
  const o = mockOAuth(page, { routes: {
    'GET /api/v1/accounts/verify_credentials': () => ({ json: { id: 'me1', username: 'mara' } }),
    'PATCH /api/v1/accounts/update_credentials': () => ({ json: { id: 'me1' } })
  } });
  await page.addInitScript(() => {
    const real = window.fetch;
    window.__fetches = [];
    window.fetch = (input, init) => { window.__fetches.push({ url: String(input && input.url || input), credentials: init && init.credentials }); return real.call(window, input, init); };
  });
  await onProduction(page, BLANK_PROD);
  // Sign in (token request), read and write (the shared request function), then sign out (revoke)
  const url = await begin(page);
  await page.goto(o.authorize(url));
  await take(page);
  await page.evaluate(async () => {
    const x = await window.QwertyAuth.exchange(), s = x.session;
    await window.QwertyLive.request(s, '/api/v1/accounts/verify_credentials');
    await window.QwertyLive.updateProfile(s, { display_name: 'Mara' });
    await window.QwertyLive.request(s, '/api/v1/accounts/verify_credentials', { auth: false });
    await window.QwertyAuth.signOut(s);
  });
  const sent = (await page.evaluate(() => window.__fetches)).filter(f => f.url.startsWith(QWERTY));
  expect(sent.map(f => new URL(f.url).pathname)).toEqual(['/oauth/token', '/api/v1/accounts/verify_credentials', '/api/v1/accounts/update_credentials', '/api/v1/accounts/verify_credentials', '/oauth/revoke']);
  for (const f of sent) expect(f.credentials, f.url).toBe('omit');
  // The sign-up check is a read of /register and carries no cookie either
  await page.route(/^https:\/\/qwertysns\.com\/register(\?|$)/, r => r.fulfill({ status: 200, contentType: 'text/html', body: SIGNUP_PAGE }));
  expect(await page.evaluate(() => window.QwertyAuth.signUpReachable())).toBe(true);
  expect((await page.evaluate(() => window.__fetches)).filter(f => f.url.startsWith(QWERTY + '/register')).map(f => f.credentials)).toEqual(['omit']);
});

// A redirect cannot be played through page.route (the browser follows it to the real server), so the answer is a stand-in Response
// whose address is set. This is the only way to prove the check on where the answer came from.
test('the sign-up check accepts only an answer that came from /register, whatever page it ends on', async ({ page }) => {
  await onProduction(page, BLANK_PROD);
  const look = url => page.evaluate(async ([url, body]) => {
    window.fetch = async () => { const r = new Response(body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); Object.defineProperty(r, 'url', { value: url }); return r; };
    return window.QwertyAuth.signUpReachable();
  }, [url, SIGNUP_PAGE]);
  expect(await look(QWERTY + '/register?next=%2Foauth%2Fauthorize')).toBe(true);
  // /register sent the person to the sign-in page, which has the same field in this stand-in, so only the address says no
  expect(await look(QWERTY + '/signin?next=%2Foauth%2Fauthorize')).toBe(false);
  expect(await look(QWERTY + '/register/other')).toBe(false);
});

// ---- ?live= and the other flags on the production origin ----
test('on the production origin ?live= and every other flag is ignored, on /app/ and on any other path, in the query and the fragment', async ({ page }) => {
  await page.goto(BLANK);
  const r = await page.evaluate(() => {
    const out = {}, flags = ['live=https%3A%2F%2Fevil.example', 'live=http%3A%2F%2F127.0.0.1%3A8099', 'live=https%3A%2F%2Fqwertysns.com', 'demo=1', 'frame=1', 'embed=1', 'step=3', 'si=1', 'live=https%3A%2F%2Fevil.example&step=3&demo=1&embed=1'];
    for (const path of ['/app/Onboarding.dc.html', '/app/AniF7v4%20Newsfeed.dc.html', '/app/', '/', '/somebody', '/@mara/live', '/oauth/authorize'])
      for (const f of flags) {
        out['q ' + path + '?' + f] = QwertyAuth.mode(new URL('https://qwertysns.com' + path + '?' + f));
        out['h ' + path + '#' + f] = QwertyAuth.mode(new URL('https://qwertysns.com' + path + '#' + f));
        out['b ' + path + '?' + f + '#' + f] = QwertyAuth.mode(new URL('https://qwertysns.com' + path + '?' + f + '#' + f));
      }
    return out;
  });
  expect(Object.keys(r).length).toBe(7 * 9 * 3);
  for (const [k, v] of Object.entries(r)) expect(v, k).toBe('production');
  // The settings the page reads keep only the cosmetic ones, live included in what is dropped
  const kept = await page.evaluate(() => QwertyAuth.params(new URL('https://qwertysns.com/app/Onboarding.dc.html?live=https%3A%2F%2Fevil.example&demo=1&theme=ios&accent=blue&mode=dark')).toString());
  expect(kept).toBe('theme=ios&mode=dark&accent=blue');
  // Off the production origin the developer flag still works, so the dev tools are not broken
  expect(await page.evaluate(() => QwertyAuth.mode(new URL('http://127.0.0.1:8099/Onboarding.dc.html?live=https%3A%2F%2Femissary.test')))).toBe('dev');
  // Another origin that merely looks like production is not production
  expect(await page.evaluate(() => ['https://qwertysns.com.evil.example', 'https://app.qwertysns.com', 'http://qwertysns.com'].map(o => QwertyAuth.mode(new URL(o + '/app/x?live=https%3A%2F%2Fa.example'))))).toEqual(['dev', 'dev', 'dev']);
});

// ---- the cleaning of names and bios ----
test('zero-width characters and bidi overrides are removed from names and bios, while Hebrew and Arabic marks, joiners and ordinary text stay', async ({ page }) => {
  await page.goto(BLANK);
  const r = await page.evaluate(() => {
    const L = window.QwertyLive;
    return {
      zw: L.cleanName('Ma\u200Bra\u2060 O\uFEFFkafor').value,
      marks: L.cleanName('\u05E9\u05DC\u05D5\u05DD Dana\u200F (\u200E\u0644\u0646\u0627\u200E\u061C)').value,
      override: L.cleanName('Mara\u202E\u202A\u202B\u202C\u202D\u2066\u2067\u2068\u2069Okafor').value,
      noteOverride: L.cleanNote('exe.\u202Etxt\u2066').value,
      zwj: L.cleanName('👩\u200D👩\u200D👧').value,
      zwnj: L.cleanName('می\u200Cخواهم').value,
      note: L.cleanNote('Line one\u200B\nLine\uFEFF two\u2060\u200F').value,
      noteZwj: L.cleanNote('family 👨\u200D👩\u200D👦').value,
      spoof: L.cleanName('adm\u200Bin').value === L.cleanName('admin').value,
      server: L.text('Ma\u200Bra', 50)
    };
  });
  expect(r).toEqual({ zw: 'Mara Okafor', marks: '\u05E9\u05DC\u05D5\u05DD Dana\u200F (\u200E\u0644\u0646\u0627\u200E\u061C)', override: 'Mara Okafor', noteOverride: 'exe.txt', zwj: '👩\u200D👩\u200D👧', zwnj: 'می\u200Cخواهم', note: 'Line one\nLine two\u200F', noteZwj: 'family 👨\u200D👩\u200D👦', spoof: true, server: 'Mara' });
});

test('a pending login from the previous issuer cannot redeem a code on this server', async ({ page }) => {
  const o = mockOAuth(page);
  await onProduction(page, BLANK_PROD);
  await begin(page);
  await page.evaluate(() => { const a = JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')); a.issuer = 'https://qwerty.social'; sessionStorage.setItem('qwerty-oauth-attempt', JSON.stringify(a)); });
  const state = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-oauth-attempt')).s);
  await page.evaluate(([s, iss]) => history.replaceState(null, '', location.pathname + '?code=abc123&state=' + s + '&iss=' + encodeURIComponent(iss)), [state, QWERTY]);
  const got = await take(page);
  expect(got.error).toBeTruthy();
  expect(got.kind).toBe('invalid');
  expect(o.tokens).toHaveLength(0);
});

test('a recent sign-up without an issuer is discarded before it can be used', async ({ page }) => {
  await page.goto(BLANK);
  await page.evaluate(() => localStorage.setItem('qwerty-oauth-signup', JSON.stringify({
    v: 'v', s: 's', r: 'r', c: 'c', t: Date.now(),
  })));
  await page.reload();
  expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
});
