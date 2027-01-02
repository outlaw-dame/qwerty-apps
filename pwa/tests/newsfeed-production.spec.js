import { test, expect } from '@playwright/test';
import { isolate, logic } from './helpers.mjs';
import { TOKEN, QWERTY, COL, status, fyStatus, page as pg, mockEmissary, watchConsole } from './mock-emissary.js';

// The Newsfeed as the real app runs it: no query at all, so the page is in production mode (QwertyAuth.mode()), and the only
// server it may talk to is https://qwertysns.com, which page.route plays here so nothing leaves the machine. The sign-in itself
// is covered by guided-production.spec.js; these tests start from what it leaves behind in the tab (the confirmed host and the token).
const HOME = '/api/v1/emissary/timelines/home';
const FY = '/api/v1/emissary/timelines/for_you';
const CREDITS = '/api/v1/emissary/credits';
const UNSAVE = '/api/v1/emissary/collections/:id/unsave';
const NEWSFEED = '/AniF7v4%20Newsfeed.dc.html';
const subs = page => page.locator('[data-lf="subs"]');
const item = (page, id) => subs(page).locator('[data-lf-id="' + id + '"]');
const demoPosts = page => page.locator('[data-feed="home-subs"] article[data-note]');
const bar = page => subs(page).locator('[data-lf-bar]');
const stored = page => page.evaluate(() => sessionStorage.getItem('qwerty-live-token'));

// Puts a sign-in in this tab the way exchange() leaves it, once, so a reload sees whatever the page did to it afterwards.
const signedIn = (page, { token = TOKEN, endsInMs = 3600 * 1000 } = {}) => page.addInitScript(([host, t, ends]) => {
  try {
    if (sessionStorage.getItem('test-seeded')) return;
    sessionStorage.setItem('test-seeded', '1');
    sessionStorage.setItem('qwerty-live-host', host);
    sessionStorage.setItem('qwerty-live-token', JSON.stringify({ o: host, t, sc: 'read write', x: Date.now() + ends }));
  } catch (e) { /* no storage */ }
}, [QWERTY, token, endsInMs]);

// Pictures inside a post may come from anywhere (the mock's posts have some), so only script-made requests are looked at.
const outside = page => { const urls = []; page.on('request', r => { const h = new URL(r.url()).hostname; if (['fetch', 'xhr', 'websocket', 'eventsource'].includes(r.resourceType()) && !/^(127\.0\.0\.1|localhost|qwertysns\.com)$/.test(h)) urls.push(r.url()); }); return urls; };

test.beforeEach(async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', '1'); } catch (e) { /* no storage */ } });
});

test.describe('signed in', () => {
  test('the Subscriptions tab asks qwertysns.com for the home timeline with the bearer token and shows the live posts', async ({ page }) => {
    const logs = watchConsole(page), elsewhere = outside(page);
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(2, { raw: { collection: COL } }), status(1, { name: 'Theo', acct: 'theo@x.example' })]) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(item(page, '2')).toContainText('Post number 2');
    await expect(item(page, '2')).toContainText('via Slow reading');
    await expect(item(page, '1')).toContainText('Theo');
    await expect(bar(page)).toContainText('Live: qwertysns.com');
    // Live posts replace the demo posts, they are not shown beside them
    await expect(demoPosts(page)).toHaveCount(0);
    await expect(subs(page).getByText('Demo data')).toHaveCount(0);
    const home = calls.filter(c => c.path === HOME);
    expect(home.map(c => c.url)).toEqual([QWERTY + HOME + '?limit=20&segment=subscriptions']);
    expect(home[0].auth).toBe('Bearer ' + TOKEN);
    expect(home[0].method).toBe('GET');
    // The token goes nowhere else, and nothing but qwertysns.com is called
    expect(calls.map(c => c.url).join('\n')).not.toContain(TOKEN);
    expect(page.url()).not.toContain(TOKEN);
    expect(logs.join('\n')).not.toContain(TOKEN);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(TOKEN);
    expect(elsewhere).toEqual([]);
  });

  test('a token in the query is removed from the address and the developer note about it is not shown', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios&token=attacker_token_123456');
    await expect(item(page, '1')).toBeVisible();
    expect(page.url()).not.toContain('attacker_token');
    await expect(page.getByText(/Paste it below|ignored, since addresses/)).toHaveCount(0);
    // A session nobody recorded an account for makes one verify_credentials call (see setupGate); the feed itself is the one other call.
    expect(calls.filter(c => c.path !== '/api/v1/accounts/verify_credentials').map(c => c.auth)).toEqual(['Bearer ' + TOKEN]);
    expect(calls.every(c => c.auth === 'Bearer ' + TOKEN)).toBe(true);
  });

  test('there is no token field, Connect button or server confirmation, since the sign-in already did that', async ({ page }) => {
    await signedIn(page);
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(item(page, '1')).toBeVisible();
    await expect(page.locator('input[type=password], [data-lf-key="lf-token"]')).toHaveCount(0);
    await expect(page.getByLabel('Access token')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Connect' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Yes, use this server' })).toHaveCount(0);
    await expect(page.getByText(/Nothing is requested until you confirm|Paste a new one|Developer mode/)).toHaveCount(0);
  });

  test('For You loads from qwertysns.com only once its tab is opened, with the same token', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]), ['GET ' + FY]: () => pg([fyStatus(7)]) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(item(page, '1')).toBeVisible();
    await page.waitForTimeout(400);
    expect(calls.filter(c => c.path === FY)).toHaveLength(0);
    await page.locator('a[href="#home-foryou"]').first().click();
    await expect(page.locator('[data-lf="foryou"] [data-lf-id="7"]')).toBeVisible();
    const fy = calls.filter(c => c.path === FY);
    expect(fy.map(c => c.url)).toEqual([QWERTY + FY + '?limit=20']);
    expect(fy[0].auth).toBe('Bearer ' + TOKEN);
  });

  test('unsaving a collection posts to qwertysns.com with the bearer token', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(2, { raw: { collection: COL } }), status(1)]), ['POST ' + UNSAVE]: () => ({ json: {} }) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(item(page, '2')).toBeVisible();
    await page.getByRole('button', { name: /^Saved: / }).first().click();
    await expect(item(page, '2')).toHaveCount(0);
    await expect(item(page, '1')).toBeVisible();
    const posts = calls.filter(c => c.method === 'POST');
    expect(posts.map(c => c.url)).toEqual([QWERTY + '/api/v1/emissary/collections/' + COL.id + '/unsave']);
    expect(posts[0].auth).toBe('Bearer ' + TOKEN);
  });

  test('the credits list comes from qwertysns.com, without the token', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([]), 'GET /api/v1/accounts/verify_credentials': () => ({ json: { id: 'me1', acct: 'mara', display_name: 'Mara' } }), ['GET ' + CREDITS]: () => ({ json: [{ id: 'osm', name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', license: 'ODbL', note: 'Place names.' }] }) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await page.locator('a[href="/writer/lina/"]:visible').first().click();
    await page.getByRole('button', { name: 'About and credits' }).click();
    await expect(page.locator('.page-current [data-credit="osm"]')).toContainText('OpenStreetMap');
    const mine = calls.filter(c => c.path === CREDITS);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every(c => c.auth === '' && c.url.startsWith(QWERTY + CREDITS))).toBe(true);
  });

  test('a token in the address is never used, and is removed from the address bar', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios#access_token=attacker_token_123456');
    await expect(item(page, '1')).toBeVisible();
    // A session nobody recorded an account for makes one verify_credentials call (see setupGate); the feed itself is the one other call.
    expect(calls.filter(c => c.path !== '/api/v1/accounts/verify_credentials').map(c => c.auth)).toEqual(['Bearer ' + TOKEN]);
    expect(calls.every(c => c.auth === 'Bearer ' + TOKEN)).toBe(true);
    expect(page.url()).not.toContain('attacker_token');
    expect(await stored(page)).not.toContain('attacker_token');
  });
});

test.describe('signed out, or on a design review flag', () => {
  test('with no sign-in the page is the demo and nothing calls a server', async ({ page }) => {
    const calls = mockEmissary(page, {}, QWERTY), elsewhere = outside(page);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(demoPosts(page).first()).toBeVisible();
    await expect(page.locator('[data-lf]')).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(calls).toHaveLength(0);
    expect(elsewhere).toEqual([]);
  });

  test('a host that was confirmed but has no token is the demo, with nothing to paste into', async ({ page }) => {
    await page.addInitScript(([k, v]) => { try { sessionStorage.setItem(k, v); } catch (e) { /* no storage */ } }, ['qwerty-live-host', QWERTY]);
    const calls = mockEmissary(page, {}, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(demoPosts(page).first()).toBeVisible();
    await page.waitForTimeout(400);
    expect(calls).toHaveLength(0);
    await expect(page.getByLabel('Access token')).toHaveCount(0);
  });

  for (const flag of ['demo=1', 'frame=1', 'embed=1', 'step=home', 'si=1']) {
    test('?' + flag + ' is the demo even with a sign-in in the tab', async ({ page }) => {
      await signedIn(page);
      const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) }, QWERTY);
      await page.goto(NEWSFEED + '?theme=ios&' + flag);
      await expect(demoPosts(page).first()).toBeVisible();
      await page.waitForTimeout(400);
      expect(calls).toHaveLength(0);
      await expect(page.locator('[data-lf]')).toHaveCount(0);
    });
  }

  test('a token that has run out is not used, is removed, and the page is the demo', async ({ page }) => {
    await signedIn(page, { endsInMs: -1000 });
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(demoPosts(page).first()).toBeVisible();
    await page.waitForTimeout(400);
    expect(calls).toHaveLength(0);
    expect(await stored(page)).toBeNull();
  });
});

test.describe('the server ends the sign-in', () => {
  test('a 401 on the timeline says to sign in again, removes the token and offers no token field', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => ({ status: 401, json: { error: 'The access token is invalid' } }) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(bar(page)).toContainText('Your sign-in ended. Sign in again.');
    expect(await stored(page)).toBeNull();
    // No demo posts stand in for the person's feed, and a 401 is not retried
    await expect(subs(page).getByText('Sign in to see your posts.')).toBeVisible();
    await expect(demoPosts(page)).toHaveCount(0);
    await expect(page.getByLabel('Access token')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Connect' })).toHaveCount(0);
    await expect(page.getByText(/Paste a new one/)).toHaveCount(0);
    expect(calls.filter(c => c.path === HOME)).toHaveLength(1);
    // The way forward is the onboarding page, which starts the sign-in
    await bar(page).getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/Onboarding\.dc\.html$/);
  });

  test('the same on a reload: with the token gone the page is the demo and asks for nothing', async ({ page }) => {
    await signedIn(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => ({ status: 401, json: {} }) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(bar(page)).toContainText('Your sign-in ended');
    const before = calls.length;
    await page.reload();
    await expect(demoPosts(page).first()).toBeVisible();
    await page.waitForTimeout(400);
    expect(calls).toHaveLength(before);
  });

  test('a 401 on unsave ends the sign-in the same way', async ({ page }) => {
    await signedIn(page);
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(2, { raw: { collection: COL } })]), ['POST ' + UNSAVE]: () => ({ status: 401, json: {} }) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(item(page, '2')).toBeVisible();
    await page.getByRole('button', { name: /^Saved: / }).first().click();
    await expect(bar(page)).toContainText('Your sign-in ended. Sign in again.');
    expect(await stored(page)).toBeNull();
    await expect(page.getByLabel('Access token')).toHaveCount(0);
  });

  test('a 403 on the timeline also ends the session without offering a token field', async ({ page }) => {
    await signedIn(page);
    mockEmissary(page, { ['GET ' + HOME]: () => ({ status: 403, json: {} }) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(bar(page)).toContainText('Your sign-in ended');
    await expect(page.getByLabel('Access token')).toHaveCount(0);
  });

  test('a 500 keeps the token and offers Retry', async ({ page }) => {
    await signedIn(page);
    let n = 0;
    mockEmissary(page, { ['GET ' + HOME]: () => (++n <= 3 ? { status: 500, json: {} } : pg([status(1)])) }, QWERTY);
    await page.goto(NEWSFEED + '?theme=ios');
    await expect(bar(page)).toContainText(/server had a problem|500/, { timeout: 20000 });
    expect(await stored(page)).toContain(TOKEN);
    await bar(page).getByRole('button', { name: 'Retry' }).click();
    await expect(item(page, '1')).toBeVisible();
  });
});

test('the dev mode is unchanged off production: ?live= still opens a session against that server', async ({ page }) => {
  const LIVE = 'https://emissary.test';
  await page.addInitScript(([k, v]) => { try { sessionStorage.setItem(k, v); } catch (e) { /* no storage */ } }, ['qwerty-live-host', LIVE]);
  const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) }, LIVE);
  const prod = mockEmissary(page, {}, QWERTY);
  await page.goto(NEWSFEED + '?theme=ios&live=' + encodeURIComponent(LIVE) + '#token=' + TOKEN);
  await expect(item(page, '1')).toBeVisible();
  expect(calls[0].auth).toBe('Bearer ' + TOKEN);
  expect(prod).toHaveLength(0);
  expect(await logic(page, c => c.lf.prod)).toBe(false);
});
