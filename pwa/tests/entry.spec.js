import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { isolate, button } from './helpers.mjs';
import { serve } from './static-server.mjs';

// The entry page (index.html + index.js) decides where a visitor lands. It is served here with the real headers, whatever
// QWERTY_TEST_CSP says, so a policy hit shows up too. Sessions are made the way live-core.js stores them (sessionStorage).
let server, base;
test.beforeAll(async () => { server = await serve(0, { csp: true }); base = 'http://127.0.0.1:' + server.address().port; });
test.afterAll(() => new Promise(done => server.close(done)));
test.beforeEach(async ({ page }) => { await isolate(page); });

const TOKEN = 'tok_ABCDEFGH12345678';
// Runs before any page script on the entry page only, so the page the visitor is sent to is not touched.
const withSession = (page, { token = TOKEN, x, host = 'https://qwertysns.com' } = {}) => page.addInitScript(([t, exp, h]) => {
  if (!/\/(index\.html)?$/.test(location.pathname)) return;
  sessionStorage.setItem('qwerty-live-host', h);
  sessionStorage.setItem('qwerty-live-token', JSON.stringify(exp ? { o: h, t, sc: '', x: exp } : { o: h, t, sc: '' }));
}, [token, x, host]);

// Records every address the tab visits, so a token showing up in one is caught even if the page moved on at once.
function trackUrls(page) {
  const urls = [];
  page.on('framenavigated', f => { if (f === page.mainFrame()) urls.push(f.url()); });
  page.on('request', r => urls.push(r.url()));
  return urls;
}

test('a signed-out visitor lands on the guided onboarding', async ({ page }) => {
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  await expect(button(page, 'Get started')).toBeVisible();
});

test('"/" is the entry page too', async ({ page }) => {
  await page.goto(base + '/');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
});

test('a visitor with a stored session lands on the app, and the encoded name loads', async ({ page }) => {
  await withSession(page, { x: Date.now() + 600000 });
  const responses = [];
  page.on('response', r => responses.push(r.status() + ' ' + new URL(r.url()).pathname));
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/AniF7v4%20Newsfeed\.dc\.html$/);
  expect(responses).toContain('200 /AniF7v4%20Newsfeed.dc.html');
});

test('a session whose server expiry has passed goes to the onboarding, and is dropped from storage', async ({ page }) => {
  await withSession(page, { x: Date.now() - 1000 });
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
});

test('a token for a server nobody confirmed does not count as signed in', async ({ page }) => {
  await withSession(page, { host: 'https://elsewhere.example' });
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
});

test('the decision runs from <head> before anything is drawn, and Back does not return to the entry page', async ({ page }) => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const head = html.slice(0, html.indexOf('</head>'));
  expect(head).toMatch(/<script src="live-core\.js"><\/script>\s*<script src="index\.js"><\/script>/);
  expect(head).not.toMatch(/\b(defer|async)\b/);
  expect(readFileSync(new URL('../index.js', import.meta.url), 'utf8')).toContain('location.replace(');
  await page.goto(base + '/Onboarding.dc.html');
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  const paths = [];
  page.on('framenavigated', f => { if (f === page.mainFrame()) paths.push(new URL(f.url()).pathname); });
  await page.goBack();
  await page.waitForLoadState('load');
  expect(page.url()).toBe(base + '/Onboarding.dc.html');
  expect(paths).not.toContain('/index.html');
  // about:blank, the first Onboarding visit, and the entry page's slot, which was replaced. A pushed entry would make it 4.
  expect(await page.evaluate(() => history.length)).toBe(3);
});

test('no token appears in any address, request or the redirect target', async ({ page }) => {
  await withSession(page, { x: Date.now() + 600000 });
  const urls = trackUrls(page);
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/AniF7v4%20Newsfeed\.dc\.html$/);
  await page.waitForLoadState('load');
  expect(urls.length).toBeGreaterThan(2);
  expect(urls.filter(u => u.includes(TOKEN) || /access_token|[?&#]token=/.test(u))).toEqual([]);
});

test('a token handed to the entry page in its address is not carried on', async ({ page }) => {
  const urls = trackUrls(page);
  await page.goto(base + '/index.html?token=' + TOKEN + '#access_token=' + TOKEN);
  await page.waitForURL(/\/Onboarding\.dc\.html/);
  expect(page.url()).toBe(base + '/Onboarding.dc.html');
  expect(urls.filter(u => new URL(u).pathname !== '/index.html' && u.includes(TOKEN))).toEqual([]);
});

test('a sign-in answer goes to the callback page with its query and hash untouched, and is not consumed', async ({ page }) => {
  // A live sign-in attempt waits in storage. The entry page must leave it alone.
  const attempt = JSON.stringify({ v: 'verifier', s: 'abc', r: 'x', c: 'id', t: Date.now() });
  await page.addInitScript(a => { if (/index\.html$/.test(location.pathname)) sessionStorage.setItem('qwerty-oauth-attempt', a); }, attempt);
  const seen = [];
  page.on('framenavigated', f => { if (f === page.mainFrame()) seen.push(f.url()); });
  await page.goto(base + '/index.html?code=C0DE&state=abc&iss=https%3A%2F%2Fqwertysns.com#frag');
  await page.waitForURL(/\/oauth\/callback\.html/);
  expect(seen.some(u => u === base + '/oauth/callback.html?code=C0DE&state=abc&iss=https%3A%2F%2Fqwertysns.com#frag')).toBe(true);
  // An error answer is forwarded the same way.
  await page.goto(base + '/index.html?error=access_denied&state=abc');
  await page.waitForURL(/\/oauth\/callback\.html/);
});

test('iss alone in the query is a sign-in answer, and goes to the callback page as it came', async ({ page }) => {
  const seen = [];
  page.on('framenavigated', f => { if (f === page.mainFrame()) seen.push(f.url()); });
  await page.goto(base + '/index.html?iss=https%3A%2F%2Fqwertysns.com');
  await page.waitForURL(/\/oauth\/callback\.html/);
  expect(seen).toContain(base + '/oauth/callback.html?iss=https%3A%2F%2Fqwertysns.com');
});

test('blocked session storage falls through to the onboarding with no console error', async ({ page }) => {
  const problems = [];
  // Messages from the entry page and its two scripts. The onboarding page that follows has its own noise (header notes, missing pictures).
  const ENTRY = /^\/(index\.html|index\.js|live-core\.js)?$/;
  page.on('console', m => { if (['error', 'warning'].includes(m.type()) && ENTRY.test(new URL(m.location().url || 'about:blank', base).pathname)) problems.push(m.text().slice(0, 160)); });
  page.on('pageerror', e => problems.push(e.message));
  // What a browser with storage turned off does: reading sessionStorage throws. Only on the entry page, so the next page is normal.
  await page.addInitScript(() => {
    if (!/\/(index\.html)?$/.test(location.pathname)) return;
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
  });
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  await expect(button(page, 'Get started')).toBeVisible();
  expect(problems).toEqual([]);
});

test('without JavaScript the page shows plain links to both pages, the app one URL-encoded', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await isolate(page);
  await page.goto(base + '/index.html');
  const links = await page.locator('a').evaluateAll(as => as.map(a => [a.getAttribute('href'), a.textContent.trim()]));
  expect(links).toEqual([['Onboarding.dc.html', 'Get started'], ['AniF7v4%20Newsfeed.dc.html', 'Open the app']]);
  expect(page.url()).toBe(base + '/index.html');
  await page.getByRole('link', { name: 'Open the app' }).click();
  await page.waitForURL(/AniF7v4%20Newsfeed\.dc\.html$/);
  await ctx.close();
});

test('the entry page and its scripts run under the real policy without a violation', async ({ page }) => {
  const problems = [];
  page.on('console', m => { if (/content security policy|refused to (load|execute|connect|apply|frame|create)/i.test(m.text())) problems.push(m.text().slice(0, 160)); });
  page.on('pageerror', e => problems.push(e.message));
  const r = await page.request.get(base + '/index.html');
  expect(r.headers()['content-security-policy']).toContain("script-src 'self';");
  expect(r.headers()['x-frame-options']).toBe('DENY');
  // Both scripts really ran: the visitor was sent on, which only index.js can do.
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  expect(problems).toEqual([]);
});

test('former issuer credentials cannot open the new account or reach its API', async ({ page }) => {
  const old = 'https://qwerty.social';
  await withSession(page, { host: old, x: Date.now() + 600000 });
  await page.addInitScript(([o, t]) => {
    if (location.pathname !== '/index.html') return;
    localStorage.setItem('qwerty-keep', JSON.stringify({
      o, t, r: t, c: 'https://qwertysns.com/app/oauth/client.json', g: 'former', sc: 'read', x: Date.now() + 600000, u: Date.now(),
    }));
  }, [old, TOKEN]);
  const sent = [];
  page.on('request', req => {
    if (req.headers().authorization || req.postData()?.includes(TOKEN)) sent.push(new URL(req.url()).pathname);
  });
  await page.goto(base + '/index.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  expect(await page.evaluate(() => [sessionStorage.getItem('qwerty-live-token'), localStorage.getItem('qwerty-keep')])).toEqual([null, null]);
  expect(sent).toEqual([]);
});
