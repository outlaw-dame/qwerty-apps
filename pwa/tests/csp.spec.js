import { test, expect } from '@playwright/test';
import { isolate, button, heading, toConnect } from './helpers.mjs';
import { packs, suggestions, qwertyServer } from './mock-emissary.js';
import { serve } from './static-server.mjs';

// The pages are served here with the headers from deploy/headers.mjs, whatever QWERTY_TEST_CSP says, on a port of their own.
// A person following the real flow must never trip the policy, and nothing may be requested from a host outside this one
// (qwertysns.com is the exception: it is played by page.route, so the mocked API still goes through the policy).
let server, base;
test.beforeAll(async () => { server = await serve(0, { csp: true }); base = 'http://127.0.0.1:' + server.address().port; });
test.afterAll(() => new Promise(done => server.close(done)));

// Collects everything that shows the policy was hit, in the page and in any frame, and every request to a host that is not ours.
async function watch(page) {
  const seen = { violations: [], console: [], outside: [], pageErrors: [] };
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI), true);
  });
  page.on('console', m => { if (/content security policy|refused to (load|execute|connect|apply|frame|create)/i.test(m.text())) seen.console.push(m.text().slice(0, 160)); });
  page.on('pageerror', e => seen.pageErrors.push(e.message));
  page.on('request', r => { const h = new URL(r.url()).hostname; if (!/^(127\.0\.0\.1|qwertysns\.com)$/.test(h)) seen.outside.push(r.url()); });
  seen.collect = async () => { for (const f of page.frames()) seen.violations.push(...await f.evaluate(() => window.__csp || []).catch(() => [])); return seen; };
  return seen;
}
const clean = seen => ({ violations: seen.violations, console: seen.console, outside: seen.outside, pageErrors: seen.pageErrors });
const none = { violations: [], console: [], outside: [], pageErrors: [] };

test.beforeEach(async ({ page }) => { await isolate(page); });

test('the files really carry the policy the test is about', async ({ request }) => {
  const r = await request.get(base + '/Onboarding.dc.html');
  expect(r.headers()['content-security-policy']).toContain("script-src 'self' 'unsafe-eval'");
  expect(r.headers()['x-content-type-options']).toBe('nosniff');
  expect((await request.get(base + '/vendor/react-18.3.1/react.production.min.js')).headers()['cache-control']).toContain('immutable');
  // a file no rule covers is not served at all in this mode
  expect((await request.get(base + '/README.md')).status()).toBe(404);
});

test('the demo steps run under the policy without a violation or an outside request', async ({ page }) => {
  const seen = await watch(page);
  for (const step of ['topics', 'packs', 'creators', 'done']) {
    await page.goto(base + '/Onboarding.dc.html?demo=1&flow=a&theme=ios&step=' + step);
    await expect(page.locator('[data-step-heading]').filter({ hasNotText: '{{' }).first()).toBeVisible();
  }
  // Pictures that used to come from other servers are now the built-in ones: they load, and none is left broken.
  await page.goto(base + '/Onboarding.dc.html?demo=1&flow=a&theme=ios&step=creators');
  await expect(heading(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  const broken = await page.evaluate(() => [...document.images].filter(i => i.getAttribute('src') && i.complete && !i.naturalWidth).map(i => i.src));
  expect(broken).toEqual([]);
  expect(clean(await seen.collect())).toEqual(none);
});

test('the production sign-in flow runs under the policy without a violation or an outside request', async ({ page }) => {
  const seen = await watch(page);
  await qwertyServer(page, { routes: {
    'GET /api/v1/accounts/verify_credentials': () => ({ json: { id: 'me1', username: 'mara', acct: 'mara', display_name: 'Mara Okafor', avatar: '', following_count: 0, followers_count: 0, statuses_count: 0 } }),
    'GET /api/v1/emissary/starter_packs': () => ({ json: packs() }),
    'GET /api/v2/suggestions': () => ({ json: suggestions() })
  } });
  await toConnect(page, [], base + '/Onboarding.dc.html');
  await button(page, 'Continue to qwertysns.com to create your account').click();
  await expect(page.getByText('You’re signed in as @mara@qwertysns.com.')).toBeVisible();
  await expect(heading(page)).toHaveText('About you');
  await button(page, 'Set Up Later').click();
  expect(clean(await seen.collect())).toEqual(none);
});

// Emissary serves other servers' avatars, banners and previews from qwertysns.com/.media-proxy/<token> (handler/mediaProxy.go), so the
// strict policy does not need to name any other server. A picture that is still addressed to another server is refused by the browser.
test('a proxied avatar loads under the strict policy and a direct remote one is refused', async ({ page }) => {
  const seen = await watch(page);
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  await page.route(/^https:\/\/qwertysns\.com\/\.media-proxy\//, route => route.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  const reached = [];
  page.on('requestfinished', r => { if (/remote\.example/.test(r.url())) reached.push(r.url()); });
  await page.goto(base + '/Onboarding.dc.html');
  const outcome = await page.evaluate(() => Promise.all([
    'https://qwertysns.com/.media-proxy/v1.avatar.abc.def.ghi',
    'https://remote.example/avatars/a.png',
    'http://127.0.0.1:1/blocked.png'
  ].map(src => new Promise(res => { const i = new Image(); i.onload = () => res([src, true]); i.onerror = () => res([src, false]); i.src = src; }))));
  expect(Object.fromEntries(outcome)).toEqual({
    'https://qwertysns.com/.media-proxy/v1.avatar.abc.def.ghi': true,
    'https://remote.example/avatars/a.png': false,
    'http://127.0.0.1:1/blocked.png': false
  });
  const got = await seen.collect();
  expect(got.violations.some(v => v.startsWith('img-src') && v.includes('remote.example'))).toBe(true);
  // Nothing was fetched from the other server: the browser refused before connecting
  expect(reached).toEqual([]);
});

test('the sign-in return page and the reader pages load under their own policy', async ({ page }) => {
  const seen = await watch(page);
  await page.goto(base + '/oauth/callback.html?error=access_denied&state=s&iss=https%3A%2F%2Fqwertysns.com');
  await page.goto(base + '/AniF7v4.dc.html?theme=ios');
  await page.goto(base + '/AniF7v4%20Newsfeed.dc.html?theme=ios');
  await page.waitForLoadState('networkidle');
  expect(clean(await seen.collect())).toEqual(none);
});

test('the Onboarding page may be framed by this site and no other page may', async ({ page }) => {
  await page.goto(base + '/oauth/callback.html');
  const state = url => page.evaluate(u => new Promise(res => {
    const f = document.createElement('iframe');
    f.onload = () => { let ok = false; try { ok = !!f.contentDocument && f.contentDocument.body.childElementCount > 0; } catch (e) {} res(ok); };
    f.src = u; document.body.append(f);
  }), url);
  // callback.html itself has frame-src 'self', so the frame is allowed to start; what matters is whether the framed page may render
  expect(await state(base + '/Onboarding.dc.html?embed=1')).toBe(true);
  expect(await state(base + '/oauth/callback.html')).toBe(false);
});

// A form that gets injected into a page (say through unescaped text) must not be able to post to qwertysns.com, where the visitor's
// session cookie would go with it, or to this site. The policy carries form-action 'none', so the browser drops the submit.
for (const page_ of ['/Onboarding.dc.html', '/AniF7v4%20Newsfeed.dc.html', '/oauth/callback.html']) {
  test('an injected form cannot post anywhere from ' + decodeURIComponent(page_), async ({ page }) => {
    const seen = await watch(page);
    const posts = [];
    page.on('request', r => { if (r.method() === 'POST') posts.push(r.url()); });
    await page.goto(base + page_);
    // One submit at a time: a second one in the same task is dropped by the browser before the policy is asked.
    for (const action of ['https://qwertysns.com/api/v1/accounts/1/follow', base + '/Onboarding.dc.html']) {
      await page.evaluate(action => { const f = document.createElement('form'); f.method = 'post'; f.action = action; document.body.append(f); f.submit(); }, action);
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(300);
    const got = await seen.collect();
    expect(got.violations.filter(v => v.startsWith('form-action')).length).toBe(2);
    expect(posts).toEqual([]);
  });
}
