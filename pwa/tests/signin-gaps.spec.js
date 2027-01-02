import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isolate, button, heading, logic } from './helpers.mjs';
import { APP, status, page as pg, accountApi, qwertyServer } from './mock-emissary.js';

// The way in, driven from /app/ on the live origin the way a phone does it: the entry page, the onboarding page, qwertysns.com
// (played by page.route), setup, the feed. Nothing is seeded by hand except where a test says why. qwertysns.com here is the
// server as it is today: reads work, the extension routes are 404, and a write from another origin is refused.
const PLAIN = '/api/v1/timelines/home';
const ENTRY = APP + '/app/';
const FEED = /\/app\/AniF7v4%20Newsfeed\.dc\.html/;
const ONBOARDING = /\/app\/Onboarding\.dc\.html/;
const A = { id: 'a1', username: 'mara', acct: 'mara', display_name: 'Mara', avatar: '', header: '', following_count: 12, followers_count: 3, statuses_count: 40, source: { note: '' } };
const B = { ...A, id: 'b2', username: 'bea', acct: 'bea', display_name: 'Bea' };
const KEY = 'qwerty-onboarded';
const live = page => page.locator('[data-lf="subs"] [data-lf-id]');
const flag = page => page.evaluate(k => localStorage.getItem(k), KEY);
const flagMap = async page => JSON.parse(await flag(page));
const keep = page => page.evaluate(() => JSON.parse(localStorage.getItem('qwerty-keep') || 'null'));

// One qwertysns.com for every tab of a test. `who` is whoever the server will say the token belongs to.
const world = () => ({ who: A, timeline: [status(2), status(1)], saves: [], patch: null });

// Any answer that came over the network from the live hosts, rather than from page.route. There must be none: these tests never touch the real site.
const leaks = new WeakMap();
async function open(page, w, { routes = {} } = {}) {
  await isolate(page);
  const leaked = [];
  leaks.set(page, leaked);
  page.on('response', async r => { if (/^https:\/\/(qwertysns\.com|qwerty\.social)\//.test(r.url()) && await r.serverAddr().catch(() => null)) leaked.push(r.url()); });
  // The live origin is served from the pwa folder, under /app/
  await page.route(APP + '/app/**', async route => {
    const u = new URL(route.request().url());
    const r = await fetch('http://127.0.0.1:8099/' + u.pathname.slice('/app/'.length));
    await route.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'text/plain', body: Buffer.from(await r.arrayBuffer()) });
  });
  const api = accountApi(A);
  const srv = await qwertyServer(page, {
    routes: {
      'GET /api/v1/accounts/verify_credentials': () => ({ json: w.who }),
      ['GET ' + PLAIN]: () => pg(w.timeline),
      'PATCH /api/v1/accounts/update_credentials': c => { w.saves.push(c); return w.patch ? w.patch(c) : api.routes['PATCH /api/v1/accounts/update_credentials'](c); },
      ...routes
    }
  });
  // A redirect fulfilled by page.route is followed without asking page.route again, so a 302 back to the live origin would load the real
  // qwertysns.com. The sign-in page answers with a page that moves on instead, which page.route does see. (Registered last, so it wins.)
  await page.route(/^https:\/\/qwertysns\.com\/signin\?next=/, route => {
    const next = new URL(route.request().url()).searchParams.get('next');
    if (!next?.startsWith('/oauth/authorize?')) return route.fulfill({ status: 400 });
    const to = srv.o.authorize(APP + next, srv.ctl.how);
    return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><meta http-equiv="refresh" content="0;url=' + to.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">' });
  });
  return srv;
}

// /app/ -> onboarding -> "I already have an account" -> qwertysns.com -> back, signed in.
async function signIn(page) {
  await page.goto(ENTRY);
  await page.waitForURL(ONBOARDING);
  await button(page, /I already have an account/).click();
  await button(page, 'Continue to qwertysns.com to sign in').click();
  await expect(page.getByText(/You’re signed in as @/)).toBeVisible();
}
const onFeed = async page => {
  await page.waitForURL(FEED);
  await expect(live(page)).toHaveCount(2);
  // Long enough for the page to have sent the visitor elsewhere, had it wanted to
  await page.waitForTimeout(700);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(page.url()).toMatch(FEED);
};
// The first sign-in on a browser: Skip on the welcome step finishes setup and opens the feed.
async function firstSignInAndSkip(page) {
  await signIn(page);
  await button(page, 'Set Up Later').click();
  await onFeed(page);
}
// From the onboarding page of a signed-in person back to the start.
async function signOut(page) {
  await page.goto(APP + '/app/Onboarding.dc.html');
  await button(page, 'Sign out').click();
  await expect(page.getByText('You’re signed out.')).toBeVisible();
}

test.beforeEach(async ({ page }) => { await isolate(page); });
test.afterEach(async ({ context }) => { for (const p of context.pages()) expect(leaks.get(p) || []).toEqual([]); });

test.describe('first sign-in and returning, from /app/', () => {
  test('a first sign-in is offered setup, finishing writes the flag for that account, and the next sign-in is short', async ({ page }) => {
    await open(page, world());
    await signIn(page);
    await expect(heading(page)).toHaveText('Welcome, Mara.');
    expect(await flag(page)).toBeNull();
    await button(page, 'Set Up Later').click();
    await onFeed(page);
    // The flag is written by finishing, for this account and no other
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd' });
    await signOut(page);
    await button(page, /I already have an account/).click();
    await button(page, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(page)).toHaveText('Welcome back, Mara.');
    await expect(button(page, 'Go Through Setup')).toBeVisible();
    await button(page, 'Start reading').click();
    await onFeed(page);
  });

  test('going through every step and pressing Start reading writes the flag too', async ({ page }) => {
    await open(page, world());
    await signIn(page);
    await button(page, 'Continue').click();
    for (let i = 0; i < 5; i++) { const h = await heading(page).innerText(); await button(page, 'Set Up Later').click(); await expect(heading(page)).not.toHaveText(h); }
    await expect(heading(page)).toHaveText('You’re all set, Mara.');
    expect(await flag(page)).toBeNull();
    await button(page, 'Start reading').click();
    await onFeed(page);
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd' });
  });
});

test.describe('setup is per account', () => {
  test('a second account on the same browser is not treated as set up because the first one finished', async ({ page }) => {
    const w = world();
    await open(page, w);
    await firstSignInAndSkip(page);
    await signOut(page);
    // Signing out clears nothing of the setup state
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd' });
    w.who = B;
    await button(page, /I already have an account/).click();
    await button(page, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(page)).toHaveText('Welcome, Bea.');
    await expect(button(page, 'Go Through Setup')).toHaveCount(0);
    await button(page, 'Set Up Later').click();
    await onFeed(page);
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd', 'qwertysns.com/b2': 'd' });
    // And the first person still gets the short way in
    await signOut(page);
    w.who = A;
    await button(page, /I already have an account/).click();
    await button(page, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(page)).toHaveText('Welcome back, Mara.');
  });

  test('two tabs of one browser share the kept sign-in and the setup state', async ({ page, context }) => {
    const w = world();
    await open(page, w);
    await firstSignInAndSkip(page);
    // Who the kept sign-in belongs to is stored with it, so another tab knows without the token record of this one
    expect((await keep(page)).a).toBe('qwertysns.com/a1');
    const tab = await context.newPage();
    await open(tab, w);
    // The new tab has no token of its own, but the browser kept the sign-in: it opens the feed as Mara and does not offer setup again
    await tab.goto(ENTRY);
    await onFeed(tab);
    expect(await flagMap(tab)).toEqual({ 'qwertysns.com/a1': 'd' });
    await page.reload();
    await expect(live(page)).toHaveCount(2);
    // Signed out in the second tab, nothing is kept. The feed on its own still does not send the visitor to onboarding, since this
    // browser has been through it.
    await signOut(tab);
    expect(await keep(tab)).toBeNull();
    await tab.goto(APP + '/app/AniF7v4%20Newsfeed.dc.html');
    await tab.waitForTimeout(700);
    expect(tab.url()).toMatch(FEED);
    // The entry page sends it to onboarding, and the same person signing in again is the short way
    await tab.goto(ENTRY);
    await tab.waitForURL(ONBOARDING);
    await button(tab, /I already have an account/).click();
    await button(tab, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(tab)).toHaveText('Welcome back, Mara.');
  });

  test('a tab reloaded after another tab signed in as somebody else reads the setup state of the new person', async ({ page, context }) => {
    const w = world();
    await open(page, w);
    await firstSignInAndSkip(page);
    const tab = await context.newPage();
    await open(tab, w);
    await signOut(tab);
    w.who = B;
    await button(tab, /I already have an account/).click();
    await button(tab, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(tab)).toHaveText('Welcome, Bea.');
    // The first tab still has Mara's token record, but the browser's sign-in is now Bea's. Bea has not been through setup, so she is
    // offered it, once. Reading Mara's entry would have kept her on the feed.
    await page.goto(ENTRY);
    await page.waitForURL(/\/app\/Onboarding\.dc\.html\?go=back$/);
    await expect(heading(page)).toHaveText('Welcome, Bea.');
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd', 'qwertysns.com/b2': 'o' });
  });

  test('a sign-in with no setup state for the account is offered setup once, and the feed is not left again after that', async ({ page }) => {
    await open(page, world());
    await signIn(page);
    // Signed in, nothing finished, nothing written. The person opens the app instead of finishing.
    expect(await flag(page)).toBeNull();
    await page.goto(ENTRY);
    await page.waitForURL(/\/app\/Onboarding\.dc\.html\?go=back$/);
    await expect(heading(page)).toHaveText('Welcome, Mara.');
    await expect(button(page, 'Set Up Later')).toBeVisible();
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'o' });
    // Once. Opening the app again stays on the feed, with no frame and no second trip to onboarding
    await page.goto(ENTRY);
    await onFeed(page);
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'o' });
    // Finishing later still marks it done
    await signOut(page);
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'o' });
  });

  test('a session the page has no account for asks the server who it is, then offers setup once', async ({ page }) => {
    await open(page, world());
    await signIn(page);
    // As an older build left it: a token and no account
    await page.evaluate(() => { const r = JSON.parse(sessionStorage.getItem('qwerty-live-token')); delete r.a; sessionStorage.setItem('qwerty-live-token', JSON.stringify(r)); });
    await page.goto(APP + '/app/AniF7v4%20Newsfeed.dc.html');
    await page.waitForURL(/\/app\/Onboarding\.dc\.html\?go=back$/);
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'o' });
  });
});

test.describe('the feed never frames the onboarding on the live origin', () => {
  test('"Build your feed" and "Pick interests" leave the page for the step they name, with no frame', async ({ page }) => {
    const w = world();
    await open(page, w);
    await firstSignInAndSkip(page);
    w.timeline = [];
    await page.goto(ENTRY);
    await page.waitForURL(FEED);
    await expect(page.getByText('Your feed is quiet.')).toBeVisible();
    await button(page, 'Build your feed').click();
    await page.waitForURL(/\/app\/Onboarding\.dc\.html\?go=feed$/);
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(heading(page)).toHaveText('Build your feed');
    await page.goto(ENTRY);
    await page.waitForURL(FEED);
    await button(page, 'Pick interests').click();
    await page.waitForURL(/\/app\/Onboarding\.dc\.html\?go=interests$/);
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(heading(page)).toHaveText('What are you into?');
  });

  test('the onboarding page ignores go when nobody is signed in, and anything but its three names', async ({ page }) => {
    await open(page, world());
    await page.goto(APP + '/app/Onboarding.dc.html?go=feed');
    await expect(button(page, 'Get started')).toBeVisible();
    await page.goto(APP + '/app/Onboarding.dc.html?go=%3Cscript%3E');
    await expect(button(page, 'Get started')).toBeVisible();
    expect(await page.evaluate(() => QwertyAuth.params(new URL('https://qwertysns.com/app/Onboarding.dc.html?go=done&theme=md')).toString())).toBe('theme=md');
  });

  test('the demo shell on the live origin goes to the onboarding page too, and never frames it', async ({ page }) => {
    await open(page, world());
    await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', '1'); } catch (e) { /* no storage */ } });
    await page.goto(APP + '/app/AniF7v4.dc.html');
    await expect(page.locator('[data-feed], [data-act]').first()).toBeVisible();
    await logic(page, l => l.onboard('b', 'feed'));
    await page.waitForURL(ONBOARDING);
    await expect(page.locator('iframe')).toHaveCount(0);
  });

  test('a preview host behaves like the live origin: without demo flags the Newsfeed and the demo shell both go to onboarding', async ({ page }) => {
    const seen = [];
    page.on('framenavigated', f => { if (f === page.mainFrame()) seen.push(new URL(f.url()).pathname); });
    // The Newsfeed goes straight to the onboarding page, and the demo shell goes through the entry page, exactly as on qwertysns.com
    for (const [path, via] of [['/AniF7v4%20Newsfeed.dc.html', ['/AniF7v4%20Newsfeed.dc.html', '/Onboarding.dc.html']], ['/AniF7v4.dc.html', ['/AniF7v4.dc.html', '/', '/Onboarding.dc.html']]]) {
      seen.length = 0;
      await page.goto(path + '?theme=ios');
      await page.waitForURL(/\/Onboarding\.dc\.html$/);
      await expect(button(page, 'Get started')).toBeVisible();
      await expect(page.locator('iframe')).toHaveCount(0);
      expect(seen).toEqual(via);
    }
    // With the design review flag the shell is the demo and frames the onboarding, as it always did
    await page.goto('/AniF7v4.dc.html?theme=ios&demo=1');
    await expect(page.locator('iframe[data-onboarding]')).toHaveCount(1);
  });
});

test.describe('broken ground', () => {
  test('an expired access token with a kept sign-in is swapped for a new one, and the feed opens', async ({ page }) => {
    const { o } = await open(page, world());
    await firstSignInAndSkip(page);
    await page.evaluate(() => {
      const r = JSON.parse(sessionStorage.getItem('qwerty-live-token')); r.x = Date.now() - 1000; sessionStorage.setItem('qwerty-live-token', JSON.stringify(r));
      const k = JSON.parse(localStorage.getItem('qwerty-keep')); k.x = Date.now() - 1000; localStorage.setItem('qwerty-keep', JSON.stringify(k));
    });
    await page.goto(ENTRY);
    await onFeed(page);
    expect(o.tokens.filter(t => t.grant_type === 'refresh_token')).toHaveLength(1);
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd' });
  });

  test('an expired token with nothing kept goes to onboarding, drops the token, and does not bounce', async ({ page }) => {
    await open(page, world());
    await firstSignInAndSkip(page);
    // A sign-in that came without a refresh token, or a browser that would not store one
    await page.evaluate(() => { localStorage.removeItem('qwerty-keep'); const r = JSON.parse(sessionStorage.getItem('qwerty-live-token')); r.x = Date.now() - 1000; sessionStorage.setItem('qwerty-live-token', JSON.stringify(r)); });
    await page.goto(ENTRY);
    await page.waitForURL(ONBOARDING);
    await page.waitForTimeout(700);
    expect(page.url()).toMatch(ONBOARDING);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    // The same person signing in again is the short way: the setup state outlived the token
    await button(page, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(page)).toHaveText('Welcome back, Mara.');
  });

  test('blocked localStorage: sign-in and the feed still work, and nothing bounces between the pages', async ({ page }) => {
    await open(page, world());
    await page.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
    const loads = [];
    page.on('framenavigated', f => { if (f === page.mainFrame() && /Onboarding\.dc\.html/.test(f.url())) loads.push(f.url()); });
    await signIn(page);
    // Without localStorage the page cannot remember that this was a sign-in rather than a new account, so it goes on to the setup
    // steps of a new account. Every one of them can be skipped, and the last one opens the feed.
    for (let i = 0; i < 8 && !FEED.test(page.url()); i++) {
      const h = await heading(page).innerText();
      await button(page, h === 'You’re all set, Mara.' ? 'Start reading' : 'Set Up Later').click();
      await expect.poll(async () => FEED.test(page.url()) || await heading(page).innerText().catch(() => h) !== h).toBe(true);
    }
    await onFeed(page);
    // Setup could not be remembered, so the feed does not send the person back to be offered it again
    await page.goto(ENTRY);
    await onFeed(page);
    expect(loads.length).toBeLessThanOrEqual(4);
  });

  test('blocked sessionStorage: sign-in says it cannot keep its step, and leaves for nowhere', async ({ page }) => {
    await open(page, world());
    await page.addInitScript(() => { Object.defineProperty(window, 'sessionStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
    await page.goto(ENTRY);
    await page.waitForURL(ONBOARDING);
    await button(page, /I already have an account/).click();
    await button(page, 'Continue to qwertysns.com to sign in').click();
    await expect(page.getByText(/will not keep the sign-in step/)).toBeVisible();
    expect(page.url()).toMatch(ONBOARDING);
  });

  test('Back from the feed after Start reading lands on onboarding and stays; Forward returns to the feed', async ({ page }) => {
    await open(page, world());
    await firstSignInAndSkip(page);
    await page.goBack();
    await page.waitForURL(ONBOARDING);
    await page.waitForTimeout(700);
    expect(page.url()).toMatch(ONBOARDING);
    await expect(heading(page)).toBeVisible();
    await page.goForward();
    await onFeed(page);
  });

  test('sign-in is not asked twice: one authorize request for the whole first sign-in', async ({ page }) => {
    const { o } = await open(page, world());
    await firstSignInAndSkip(page);
    await page.goto(ENTRY);
    await onFeed(page);
    expect(o.authorizes).toHaveLength(1);
  });
});

test.describe('About you when the server will not take the write', () => {
  // The first sign-in path: Continue, skip the interests, and stand on About you with a name typed.
  async function toAbout(page, plan) {
    const w = world();
    w.patch = () => plan.shift() || { json: { ...A, display_name: 'Marisol' } };
    await open(page, w);
    await signIn(page);
    await button(page, 'Continue').click();
    await button(page, 'Set Up Later').click();
    await expect(heading(page)).toHaveText('About you');
    await page.getByLabel('Display name').fill('Marisol');
    await button(page, 'Continue').click();
    return w;
  }
  const BAR = '[data-live-bar]';
  // The line of the strip that carries the profile message (the strip has others, such as collections that are not on this server).
  const row = (page, re) => page.locator(BAR + ' > div').filter({ hasText: re });

  const no401 = () => ({ status: 401, json: { error: 'The access token is invalid' } });
  // `sends` is how many times the write reaches the server. A 401 on a kept sign-in is sent once more with a new token (the server
  // did nothing with it); when that one is refused too, the sign-in is over and nothing more is sent.
  for (const [name, plan, why, sends] of [
    ['the cross-origin refusal', [{ status: 403, json: { error: 'Cross-origin request blocked' } }], /does not accept profile changes made from this site/, 1],
    ['a 401', [no401(), no401()], /your sign-in ended/, 2],
    ['a 422', [{ status: 422, json: { error: 'display_name is not valid' } }], /would not save your profile: display_name is not valid/, 1]
  ]) {
    test(name + ' is said plainly, offers Skip for now, and is not sent again', async ({ page }) => {
      const w = await toAbout(page, plan);
      await expect(page.locator(BAR)).toContainText(why);
      await expect(row(page, why).getByRole('button')).toHaveText(['Skip for now']);
      await row(page, why).getByRole('button', { name: 'Skip for now' }).click();
      await expect(page.getByText(why)).toHaveCount(0);
      await page.waitForTimeout(500);
      expect(w.saves).toHaveLength(sends);
      if (sends === 2) expect(w.saves[1].auth).not.toBe(w.saves[0].auth);
    });
  }

  test('a server error still offers Retry, after the page has tried three times', async ({ page }) => {
    const e = () => ({ status: 503, json: {} });
    const w = await toAbout(page, [e(), e(), e()]);
    const r = row(page, /Your profile was not saved/);
    await expect(r.getByRole('button', { name: 'Retry' })).toBeVisible({ timeout: 15000 });
    await expect(r).toContainText('The server had a problem (503).');
    expect(w.saves).toHaveLength(3);
    await r.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator(BAR)).toContainText('Your profile is saved.');
    expect(w.saves).toHaveLength(4);
  });
});

test.describe('what qwertysns.com says about itself', () => {
  const OB = '/Onboarding.dc.html';
  const INSTANCE = (o = {}) => ({ uri: 'qwertysns.com', title: 'Qwertysns.com', short_description: '', description: '', version: '4.0.0 (compatible; Emissary)', stats: { user_count: 0, status_count: 0, domain_count: 0 }, registrations: false, approval_required: false, ...o });
  const NODEINFO = (o = {}) => ({ version: '2.0', software: { name: 'emissary', version: '0.9.0' }, openRegistrations: false, usage: { users: { total: 4 } }, metadata: { nodeName: 'Qwertysns.com', nodeDescription: '' }, ...o });
  const serve = (page, inst, node) => qwertyServer(page, { routes: { 'GET /api/v1/instance': () => inst, 'GET /nodeinfo/2.0': () => node } });
  const ok = json => ({ json });
  // Get started, skip the interests, and stand on the step that shows the server.
  async function toServer(page) {
    await page.goto(OB);
    await button(page, 'Get started').click();
    await button(page, 'Set Up Later').click();
    await expect(heading(page)).toHaveText('Where your account lives');
  }
  const FALSE_CLAIMS = /48K|run by|qwerty\. team|Official/;

  test('a server that reports 4 people and closed registration is shown as that, and nothing else is made up', async ({ page }) => {
    const { o } = await serve(page, ok(INSTANCE()), ok(NODEINFO()));
    await page.goto(OB);
    await expect(page.locator('[data-registration-closed]')).toBeVisible();
    await expect(page.getByText(FALSE_CLAIMS)).toHaveCount(0);
    // The count comes from the figure that is above zero: /api/v1/instance says 0, nodeinfo says 4
    expect(o.calls.map(c => c.method + ' ' + c.path).sort()).toEqual(expect.arrayContaining(['GET /api/v1/instance', 'GET /nodeinfo/2.0']));
    for (const c of o.calls.filter(c => c.path === '/api/v1/instance' || c.path === '/nodeinfo/2.0')) expect(c.auth).toBe('');
  });

  test('the server step shows the people count, registration, and a short description when the server gives them', async ({ page }) => {
    await serve(page, ok(INSTANCE({ registrations: true, short_description: '<p>A small <b>test</b> server</p>' })), ok(NODEINFO({ openRegistrations: true })));
    await toServer(page);
    const card = page.locator('button:has-text("qwertysns.com")').first();
    await expect(card).toContainText('4 people · Registration open');
    await expect(card).toContainText('A small test server');
    await expect(page.getByText(FALSE_CLAIMS)).toHaveCount(0);
    await expect(card.locator('b')).toHaveCount(0);
  });

  for (const [what, v1, ni] of [['zero', 0, 0], ['negative', -5, -3]]) {
    test(`a ${what} user count is not shown as a number of people`, async ({ page }) => {
      await serve(page, ok(INSTANCE({ registrations: true, stats: { user_count: v1 } })), ok(NODEINFO({ openRegistrations: true, usage: { users: { total: ni } } })));
      await toServer(page);
      const card = page.locator('button:has-text("qwertysns.com")').first();
      await expect(card).toContainText('Registration open');
      await expect(card).not.toContainText(/people|person/);
      expect(await page.evaluate(() => QwertyAuth.instanceInfo().then(i => i.users))).toBe(0);
    });
  }

  test('a server that does not say how many people or whether it takes sign-ups is shown as just its name', async ({ page }) => {
    await serve(page, ok(INSTANCE({ registrations: undefined })), { status: 404, json: {} });
    await toServer(page);
    const card = page.locator('button:has-text("qwertysns.com")').first();
    await expect(card).not.toContainText(/people|person|Registration/);
    await expect(button(page, 'Continue')).toBeVisible();
  });

  test('when neither answer can be read the page says only qwertysns.com, and Get started stays', async ({ page }) => {
    await serve(page, { status: 500, json: {} }, { status: 500, json: {} });
    await page.goto(OB);
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(page.locator('[data-registration-closed]')).toHaveCount(0);
    await toServer(page);
    const card = page.locator('button:has-text("qwertysns.com")').first();
    await expect(card).not.toContainText(/people|person|Registration/);
    await expect(page.getByText(FALSE_CLAIMS)).toHaveCount(0);
  });

  test('markup and oversized text from the server is shown as short plain text', async ({ page }) => {
    await serve(page, ok(INSTANCE({ title: '<img src=x onerror=alert(1)>' + 'x'.repeat(500), registrations: true, short_description: '<script>alert(1)</script>Hello ' + 'y'.repeat(900) })), ok(NODEINFO({ openRegistrations: true, usage: { users: { total: 'lots' } } })));
    await toServer(page);
    const card = page.locator('button:has-text("qwertysns.com")').first();
    await expect(card).toContainText('Hello');
    await expect(card.locator('img[src="x"], script')).toHaveCount(0);
    const text = await card.innerText();
    expect(text.length).toBeLessThan(500);
    expect(text).not.toMatch(/people|person/);
  });

  test('when registration is closed Create account is replaced by a plain explanation and Sign in', async ({ page }) => {
    await serve(page, ok(INSTANCE()), ok(NODEINFO()));
    await page.goto(OB);
    const closed = page.locator('[data-registration-closed]');
    await expect(closed).toContainText('New accounts on qwertysns.com are closed right now');
    await expect(button(page, 'Get started')).toHaveCount(0);
    await expect(button(page, /Create account/)).toHaveCount(0);
    await closed.getByRole('button', { name: 'Sign in' }).click();
    await expect(button(page, 'Continue to qwertysns.com to sign in')).toBeVisible();
  });

  test('registration open keeps Get started', async ({ page }) => {
    await serve(page, ok(INSTANCE({ registrations: true })), ok(NODEINFO({ openRegistrations: true })));
    await page.goto(OB);
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(page.locator('[data-registration-closed]')).toHaveCount(0);
  });

  test('a person who reaches the create step while registration is closed is told so and goes nowhere', async ({ page }) => {
    const { o, registers } = await serve(page, ok(INSTANCE()), ok(NODEINFO()));
    // Where a person left off last time: the create-account step
    await page.addInitScript(() => { try { localStorage.setItem('qwerty-ob-pos-b', JSON.stringify({ path: 'new', page: 'connect' })); } catch (e) { /* no storage */ } });
    await page.goto(OB);
    await expect(heading(page)).toHaveText('Continue on qwertysns.com');
    await expect(page.locator('[data-registration-closed], [data-handoff]').first()).toBeVisible();
    await expect.poll(() => o.calls.some(c => c.path === '/nodeinfo/2.0')).toBe(true);
    await page.waitForTimeout(300);
    await button(page, 'Continue to qwertysns.com to create your account').click();
    await expect(page.getByText(/not taking new accounts/)).toBeVisible();
    await expect(button(page, 'Sign in instead')).toBeVisible();
    expect(registers).toEqual([]);
    expect(o.authorizes).toHaveLength(0);
  });

  test('no page of the app says 48K people, "run by", or "qwerty. team" about the server', async ({ page }) => {
    await serve(page, ok(INSTANCE({ registrations: true })), ok(NODEINFO({ openRegistrations: true })));
    await toServer(page);
    await expect(page.getByText(FALSE_CLAIMS)).toHaveCount(0);
    await button(page, /I agree to these rules/).click();
    await button(page, 'Continue').click();
    await expect(heading(page)).toHaveText('Continue on qwertysns.com');
    await expect(page.getByText(FALSE_CLAIMS)).toHaveCount(0);
    await expect(page.getByText('You’ll create your account on qwertysns.com.', { exact: true })).toBeVisible();
  });
});

test('the shipped copy makes no claim the server does not: no 48K people, and nobody said to run it', () => {
  const here = fileURLToPath(new URL('.', import.meta.url));
  for (const f of ['../Onboarding.dc.html', '../../ios/Qwerty/Features/Onboarding/OnboardingView.swift']) {
    const src = readFileSync(join(here, f), 'utf8');
    expect(src, f).not.toMatch(/48K people|qwerty\. · 48K|run by the qwerty\. team|qwerty\. team/);
    expect(src, f).not.toMatch(/"Official"|'Official'/);
  }
});

test.describe('the setup store', () => {
  test('keeps at most twenty accounts, drops the oldest, never turns done into offered, and ignores what it cannot read', async ({ page }) => {
    await page.goto('/Onboarding.dc.html');
    const out = await page.evaluate(() => {
      const s = QwertyAuth.setup, r = {};
      localStorage.setItem('qwerty-onboarded', '1');
      r.legacySeen = s.seen(); r.legacyAnon = [s.mark(s.ANON, 'd'), s.state(s.ANON), localStorage.getItem('qwerty-onboarded')]; r.legacyState = s.state('qwertysns.com/a1'); r.legacyNext = s.state('qwertysns.com/a2');
      for (let i = 0; i < 25; i++) s.mark('qwertysns.com/u' + i, 'd');
      const m = JSON.parse(localStorage.getItem('qwerty-onboarded'));
      r.keys = Object.keys(m); r.has0 = s.state('qwertysns.com/u0'); r.has24 = s.state('qwertysns.com/u24');
      s.mark('qwertysns.com/u24', 'o'); r.noDowngrade = s.state('qwertysns.com/u24');
      r.bad = [s.mark('', 'd'), s.mark('qwertysns.com/x', 'z'), s.mark('x'.repeat(300), 'd'), s.state(''), s.state(undefined), s.state('__proto__'), s.state('constructor')];
      localStorage.setItem('qwerty-onboarded', '{"qwertysns.com/a":"d","qwertysns.com/b":"yes","__proto__":"d"}');
      r.odd = [s.state('qwertysns.com/a'), s.state('qwertysns.com/b'), s.seen()];
      localStorage.setItem('qwerty-onboarded', 'not json'); r.junk = [s.seen(), s.state('qwertysns.com/a')];
      localStorage.removeItem('qwerty-onboarded'); r.empty = s.seen();
      return r;
    });
    expect(out.legacySeen).toBe(true);
    // A finish without an account leaves the old flag for whoever signs in next, which gets it, and nobody after that
    expect(out.legacyAnon).toEqual([true, '', '1']);
    expect(out.legacyState).toBe('d');
    expect(out.legacyNext).toBe('');
    expect(out.keys).toHaveLength(20);
    expect(out.keys[0]).toBe('qwertysns.com/u5');
    expect(out.has0).toBe('');
    expect(out.has24).toBe('d');
    expect(out.noDowngrade).toBe('d');
    expect(out.bad).toEqual([false, false, false, '', '', '', '']);
    expect(out.odd).toEqual(['d', '', true]);
    expect(out.junk).toEqual([true, '']);
    expect(out.empty).toBe(false);
  });

  test('an account is recorded against its own token only, and a new token starts without one', async ({ page }) => {
    await open(page, world());
    await signIn(page);
    const out = await page.evaluate(async () => {
      const r = {}, rec = () => JSON.parse(sessionStorage.getItem('qwerty-live-token')), kept = () => JSON.parse(localStorage.getItem('qwerty-keep')).a;
      r.stored = rec().a; r.kept = kept();
      const s = QwertyAuth.session();
      r.read = s.account;
      r.badId = QwertyAuth.noteAccount(s, 'a b/../c');
      r.afterBad = rec().a;
      // A late answer for a token that is no longer the stored one changes nothing
      const old = { ...s, token: 'tok_another_token_1' };
      QwertyAuth.noteAccount(old, 'zzz');
      // The kept record is written under the refresh lock, so wait for that lock to be free before reading it
      await navigator.locks.request('qwerty-renew', () => {});
      r.afterLate = rec().a; r.keptLate = kept();
      return r;
    });
    expect(out.stored).toBe('qwertysns.com/a1');
    expect(out.read).toBe('qwertysns.com/a1');
    expect(out.badId).toBe('');
    expect(out.afterBad).toBe('qwertysns.com/a1');
    expect(out.afterLate).toBe('qwertysns.com/a1');
    // The kept sign-in has the same account, and a later answer does not replace it
    expect(out.kept).toBe('qwertysns.com/a1');
    expect(out.keptLate).toBe('qwertysns.com/a1');
  });

  test('recording the account waits for a refresh under way, so the new tokens and the account are both kept', async ({ page }) => {
    const { o } = await open(page, world());
    await signIn(page);
    let release, arrived = false;
    const held = new Promise(r => { release = r; });
    await page.route(/^https:\/\/qwertysns\.com\/oauth\/token$/, async route => { if (route.request().method() === 'POST') { arrived = true; await held; } await route.fallback(); });
    // A kept sign-in with an old access token and no account recorded yet
    await page.evaluate(() => { const k = JSON.parse(localStorage.getItem('qwerty-keep')); delete k.a; k.x = Date.now() - 1000; localStorage.setItem('qwerty-keep', JSON.stringify(k)); });
    await page.evaluate(() => { window.__s = QwertyAuth.session(); window.__req = QwertyLive.request(window.__s, '/api/v1/timelines/home').then(() => 'ok', e => e.status); });
    await expect.poll(() => arrived).toBe(true);
    // The refresh holds the lock and has read the old pair; the account arrives now
    await page.evaluate(() => QwertyAuth.noteAccount(window.__s, 'a1'));
    release();
    expect(await page.evaluate(() => window.__req)).toBe('ok');
    await page.evaluate(() => navigator.locks.request('qwerty-renew', () => {}));
    const k = await keep(page);
    expect(k.a).toBe('qwertysns.com/a1');
    expect(k.r).toBe(o.refresh.now);
    expect(o.tokens.filter(x => x.grant_type === 'refresh_token')).toHaveLength(1);
  });
});

test.describe('guards that only fail when something unusual happens', () => {
  test('storage that can be read but not written does not send the feed to onboarding', async ({ page }) => {
    await open(page, world());
    // Quota exceeded, or a private mode that lets getItem answer and refuses every setItem on localStorage
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (this === window.localStorage) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); };
    });
    await page.goto(APP + '/app/AniF7v4%20Newsfeed.dc.html');
    await page.waitForTimeout(700);
    expect(page.url()).toMatch(FEED);
    expect(await page.evaluate(() => QwertyAuth.setup.seen())).toBe(true);
  });

  test('a stored 1 from the old flag counts as done for the first account to sign in, and only that one', async ({ page }) => {
    const w = world();
    await open(page, w);
    await page.goto(APP + '/app/Onboarding.dc.html');
    await page.evaluate(k => localStorage.setItem(k, '1'), KEY);
    await signIn(page);
    // Finished before, so the short way in, not the setup steps
    await expect(heading(page)).toHaveText('Welcome back, Mara.');
    expect(await flagMap(page)).toEqual({ 'qwertysns.com/a1': 'd' });
    await button(page, 'Start reading').click();
    await onFeed(page);
    // The feed does not send that person to setup either
    await page.goto(ENTRY);
    await onFeed(page);
    // The old flag was handed to Mara. The next person to sign in on this browser has not been through setup.
    await signOut(page);
    w.who = B;
    await button(page, /I already have an account/).click();
    await button(page, 'Continue to qwertysns.com to sign in').click();
    await expect(heading(page)).toHaveText('Welcome, Bea.');
  });

  test('a new token starts without an account', async ({ page }) => {
    await open(page, world());
    await signIn(page);
    // The token record of this tab is what is tested here, so the kept sign-in (which carries its own account) is set aside
    const out = await page.evaluate(() => {
      localStorage.removeItem('qwerty-keep');
      const s = QwertyAuth.session(), before = s.account;
      QwertyLive.setToken(s, 'tok_somebody_else_1');
      return { before, after: s.account, stored: JSON.parse(sessionStorage.getItem('qwerty-live-token')).a || '', fresh: QwertyAuth.session().account || '' };
    });
    expect(out.before).toBe('qwertysns.com/a1');
    expect(out).toMatchObject({ after: '', stored: '', fresh: '' });
  });

  test('a late answer for a replaced token is not written onto the new token', async ({ page }) => {
    const w = world();
    let release;
    const held = new Promise(r => { release = r; });
    await open(page, w, { routes: { 'GET /api/v1/accounts/verify_credentials': async () => { if (w.hold) { w.arrived = true; await held; } return { json: A }; } } });
    await signIn(page);
    // A sign-in this tab holds on its own, with no account recorded yet
    await page.evaluate(() => { localStorage.removeItem('qwerty-keep'); const r = JSON.parse(sessionStorage.getItem('qwerty-live-token')); delete r.a; sessionStorage.setItem('qwerty-live-token', JSON.stringify(r)); });
    w.hold = true;
    // Mara's answer is still on its way when the token is replaced
    await page.evaluate(() => { window.__s = QwertyAuth.session(); window.__asked = QwertyAuth.learnAccount(window.__s); });
    await expect.poll(() => w.arrived).toBe(true);
    await page.evaluate(() => QwertyLive.setToken(window.__s, 'tok_somebody_else_1'));
    release();
    const out = await page.evaluate(async () => ({ late: await window.__asked, account: window.__s.account || '', stored: JSON.parse(sessionStorage.getItem('qwerty-live-token')).a || '' }));
    expect(out).toEqual({ late: '', account: '', stored: '' });
  });
});
