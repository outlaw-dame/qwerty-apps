import { test, expect } from '@playwright/test';
import { isolate, button } from './helpers.mjs';
import { QWERTY, status, page as pg, accountApi, mockOAuth, watchConsole } from './mock-emissary.js';

// The app around the feed for someone who is signed in (live-app.js), against a server like qwerty.social today: the plain Mastodon
// routes are there, the routes only our own Emissary has answer 404.
const FEED = '/AniF7v4%20Newsfeed.dc.html?theme=ios';
const CLIENT = 'http://127.0.0.1:8099/oauth/client.json';
const T0 = 'at_' + 'x'.repeat(24) + '0', R0 = 'rt_' + 'y'.repeat(24);
const subs = page => page.locator('[data-lf="subs"]');
const toast = page => page.locator('.toast');
const keep = page => page.evaluate(() => JSON.parse(localStorage.getItem('qwerty-keep') || 'null'));

// A sign-in kept from before, the way exchange() leaves it. `left` is how long its access token still has.
async function kept(page, { left = 3000000, used = 0 } = {}) {
  await page.addInitScript(([o, t, r, c, left, used]) => {
    try {
      localStorage.setItem('qwerty-onboarded', '1');
      if (sessionStorage.getItem('seeded') || localStorage.getItem('seeded')) return;
      localStorage.setItem('seeded', '1');
      localStorage.setItem('qwerty-keep', JSON.stringify({ o, t, r, c, sc: 'read write', g: 'gA', x: Date.now() + left, u: Date.now() - used }));
    } catch (e) { /* no storage */ }
  }, [QWERTY, T0, R0, CLIENT, left, used]);
}
function serve(page, routes = {}) {
  const api = accountApi({ display_name: 'Mara Okafor', note: '<p>Reads <a href="https://a.example/x">things</a></p>', followers_count: 1 });
  const o = mockOAuth(page, { routes: { ...api.routes, 'GET /api/v1/timelines/home': () => pg([status(2), status(1)]), ...routes } });
  return { o, api };
}
const at = (o, path, method) => o.calls.filter(c => c.path === path && (!method || c.method === method));
const goTab = (page, id) => page.evaluate(i => window.__aniF7.tab.show(i), id);
const goProfile = page => page.locator('a[href="/writer/lina/"]:visible').first().click();

test.beforeEach(async ({ page }) => { await isolate(page); });

test.describe('staying signed in', () => {
  test('a new visit with a token that is still good opens the feed, with no new sign-in and no refresh', async ({ page }) => {
    await kept(page);
    const { o } = serve(page);
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    expect(at(o, '/api/v1/timelines/home')[0].auth).toBe('Bearer ' + T0);
    expect(o.tokens).toEqual([]);
  });

  test('an old token is swapped once before anything is asked, though several requests start together', async ({ page }) => {
    const logs = watchConsole(page);
    await kept(page, { left: -1000 });
    const { o } = serve(page);
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    expect(o.tokens).toHaveLength(1);
    expect(o.tokens[0]).toMatchObject({ grant_type: 'refresh_token', refresh_token: R0, client_id: CLIENT });
    expect(o.calls.filter(c => c.path.startsWith('/api/')).every(c => c.auth.startsWith('Bearer at_r'))).toBe(true);
    const k = await keep(page);
    expect(k.r).toBe(o.refresh.now); expect(k.r).not.toBe(R0);
    expect(page.url() + logs.join('\n')).not.toMatch(/at_|rt_/);
  });

  test('two tabs that need a new token at the same moment use the refresh token once', async ({ page, context }) => {
    await kept(page, { left: -1000 });
    const a = serve(page);
    const other = await context.newPage();
    await isolate(other);
    // Both tabs talk to one server
    await other.route(QWERTY + '/**', async route => {
      const q = route.request(), u = new URL(q.url()), cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
      if (q.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      if (u.pathname === '/oauth/token') { const f = Object.fromEntries(new URLSearchParams(q.postData())); a.o.tokens.push(f); const ok = f.refresh_token === a.o.refresh.now; if (ok) a.o.refresh.now = 'rt_' + 'o'.repeat(24); return route.fulfill({ status: ok ? 200 : 400, headers: cors, contentType: 'application/json', body: JSON.stringify(ok ? { access_token: 'at_' + 'o'.repeat(24), token_type: 'Bearer', expires_in: 3600, refresh_token: a.o.refresh.now } : { error: 'invalid_grant' }) }); }
      return route.fulfill({ status: 200, headers: cors, contentType: 'application/json', body: u.pathname.endsWith('/home') ? JSON.stringify([status(9)]) : '{}' });
    });
    await Promise.all([page.goto(FEED), page.waitForFunction(() => localStorage.getItem('seeded')).then(() => other.goto(FEED))]);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    await expect(subs(other).locator('[data-lf-id]')).toHaveCount(1);
    expect(a.o.tokens).toHaveLength(1);
  });

  test('a token the server turns down early is swapped and the request sent again', async ({ page }) => {
    await kept(page);
    const { o } = serve(page, { 'GET /api/v1/timelines/home': c => c.auth === 'Bearer ' + T0 ? { status: 401, json: { error: 'x' } } : pg([status(5)]) });
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id="5"]')).toBeVisible();
    expect(o.tokens.length).toBe(1);
  });

  test('when the server ended the sign-in, the person is asked to sign in and nothing is kept', async ({ page }) => {
    await kept(page, { left: -1000 });
    const { o } = serve(page); o.refresh.now = 'rt_somethingelse';
    await page.goto(FEED);
    await expect(subs(page).getByText('Your sign-in ended. Sign in again.')).toBeVisible();
    await expect(subs(page).getByRole('button', { name: 'Sign in' })).toBeVisible();
    await expect(page.locator('[data-feed="home-subs"] article[data-note]')).toHaveCount(0);
    expect(await keep(page)).toBeNull();
  });

  test('a server that cannot be reached does not sign anyone out', async ({ page }) => {
    await kept(page, { left: -1000 });
    serve(page, { 'POST /oauth/token': () => ({ status: 503, json: {} }) });
    await page.goto(FEED);
    await expect(subs(page).getByRole('button', { name: 'Retry' }).first()).toBeVisible({ timeout: 15000 });
    expect((await keep(page)).r).toBe(R0);
  });

  test('a tab left open while another tab signs in as somebody else never acts as that person', async ({ page }) => {
    await kept(page);
    const { o } = serve(page, { 'POST /api/v1/statuses': () => ({ json: status(50) }) });
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    await page.locator('[data-act="compose"]:visible').first().click();
    await page.getByLabel('Your post').fill('Written as A');
    // What a new sign-in in another tab leaves behind
    await page.evaluate(() => { const k = JSON.parse(localStorage.getItem('qwerty-keep')); localStorage.setItem('qwerty-keep', JSON.stringify({ ...k, g: 'gB', t: 'at_' + 'b'.repeat(24), r: 'rt_' + 'b'.repeat(24) })); });
    await button(page, 'Post').click();
    await expect(page.getByText(/Not posted/)).toBeVisible();
    await expect(subs(page).getByText('Your sign-in ended. Sign in again.')).toBeVisible();
    expect(at(o, '/api/v1/statuses', 'POST')).toHaveLength(0);
    expect(o.calls.some(c => c.auth.includes('bbbb'))).toBe(false);
    // The other tab stays signed in
    expect((await keep(page)).g).toBe('gB');
  });

  test('a sign-in nobody used for two months is dropped', async ({ page }) => {
    await kept(page, { used: 61 * 86400000 });
    const { o } = serve(page);
    await page.goto('/index.html');
    await page.waitForURL(/Onboarding\.dc\.html$/);
    expect(await keep(page)).toBeNull();
    // The welcome page reads what qwerty.social says about itself, without credentials. Nothing else is asked, and nothing with the old token.
    expect(o.calls.filter(c => !['/api/v1/instance', '/nodeinfo/2.0'].includes(c.path))).toEqual([]);
    expect(o.calls.every(c => c.auth === '' && c.method === 'GET')).toBe(true);
  });

  test('signing out from the profile ends the sign-in on the server and here', async ({ page }) => {
    await kept(page);
    const { o } = serve(page, { 'GET /api/v1/accounts/me1/statuses': () => pg([]) });
    await page.goto(FEED);
    await goProfile(page);
    await button(page, 'Sign out').click();
    await page.waitForURL(/Onboarding\.dc\.html$/);
    await expect(button(page, 'Get started')).toBeVisible();
    expect(o.revokes).toHaveLength(1);
    expect(o.revokes[0]).toMatchObject({ token: R0, token_type_hint: 'refresh_token', client_id: CLIENT });
    expect(await page.evaluate(() => [localStorage.getItem('qwerty-keep'), sessionStorage.getItem('qwerty-live-token')])).toEqual([null, null]);
  });
});

test.describe('the person, not the demo account', () => {
  test('Profile shows their own name, bio, counts and posts', async ({ page }) => {
    await kept(page);
    serve(page, { 'GET /api/v1/accounts/me1/statuses': () => pg([status(7, { name: 'Mara Okafor' })]) });
    await page.goto(FEED);
    await goProfile(page);
    const p = page.locator('[data-la-profile]');
    await expect(p.getByRole('heading', { name: 'Mara Okafor' })).toBeVisible();
    await expect(p.getByText('@mara@qwerty.social')).toBeVisible();
    await expect(p.getByText('12 following')).toBeVisible();
    await expect(p.getByText('1 follower', { exact: true })).toBeVisible();
    await expect(p.locator('[data-la-posts] [data-lf-id="7"]')).toBeVisible();
    await expect(page.getByText('Lina Sato')).toHaveCount(0);
  });

  test('a profile or name with markup in it is shown as text', async ({ page }) => {
    await kept(page);
    const evil = '<img src=x onerror="window.__pwned=1">';
    const { api } = serve(page, { 'GET /api/v1/accounts/me1/statuses': () => pg([]), 'GET /api/v1/notifications': () => ({ json: [{ id: 'n', type: 'follow', created_at: new Date().toISOString(), account: { acct: 'e@x.example', display_name: evil } }] }) });
    api.me.display_name = evil; api.me.note = '<p>hi<script>window.__pwned=1</script>' + evil + '</p>';
    await page.goto(FEED);
    await goTab(page, '#view-activity');
    await expect(page.locator('[data-activity="all"]').getByText(evil)).toBeVisible();
    await goTab(page, '#view-home');
    await goProfile(page);
    await expect(page.locator('[data-la-profile]').getByRole('heading', { name: evil })).toBeVisible();
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  });

  test('Activity shows real notifications, and an honest empty line when there are none', async ({ page }) => {
    await kept(page);
    let list = [{ id: 'n1', type: 'mention', created_at: new Date().toISOString(), account: { acct: 'theo@x.example', display_name: 'Theo' }, status: status(31) }, { id: 'n2', type: 'follow', created_at: new Date().toISOString(), account: { acct: 'ida@x.example', display_name: 'Ida' } }, { id: 'n3', type: 'constructor', account: {} }];
    serve(page, { 'GET /api/v1/notifications': () => ({ json: list }) });
    await page.goto(FEED);
    await goTab(page, '#view-activity');
    const all = page.locator('[data-activity="all"]');
    await expect(all.getByText('Theo mentioned you')).toBeVisible();
    await expect(all.getByText('Ida followed you')).toBeVisible();
    await expect(all.locator('[data-la-note]')).toHaveCount(2);
    await expect(page.locator('[data-activity="mentions"] [data-la-note]')).toHaveCount(1);
    list = [];
    await page.reload();
    await goTab(page, '#view-activity');
    await expect(all.getByText(/Nothing yet/)).toBeVisible();
  });

  test('a content warning folds a post away in Activity too', async ({ page }) => {
    await kept(page);
    serve(page, { 'GET /api/v1/notifications': () => ({ json: [{ id: 'n', type: 'mention', created_at: new Date().toISOString(), account: { acct: 'theo@x.example', display_name: 'Theo' }, status: status(31, { raw: { spoiler_text: 'Film ending' } }) }] }) });
    await page.goto(FEED);
    await goTab(page, '#view-activity');
    const all = page.locator('[data-activity="all"]');
    await expect(all.getByText('Film ending')).toBeVisible();
    await expect(all.getByText('Post number 31')).toBeHidden();
    await all.getByText('Film ending').click();
    await expect(all.getByText('Post number 31')).toBeVisible();
  });

  test('sections with nothing behind them are not offered, and no demo post shows anywhere', async ({ page }) => {
    await kept(page);
    serve(page, { 'GET /api/v1/bookmarks': () => pg([]) });
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    for (const l of ['Casts', 'Communities', 'Explore']) await expect(page.getByRole('button', { name: l, exact: true }).or(page.getByRole('link', { name: l, exact: true })).filter({ visible: true })).toHaveCount(0);
    await goTab(page, '#home-saved');
    await expect(page.locator('[data-lf="saved"]').getByText(/Nothing saved yet/)).toBeVisible();
    await expect(page.locator('article[data-note]')).toHaveCount(0);
    await expect(page.getByText('Demo data')).toHaveCount(0);
  });
});

test.describe('doing things', () => {
  test('a post is sent once, and shows only after the server took it', async ({ page }) => {
    await kept(page);
    const { o } = serve(page, { 'POST /api/v1/statuses': c => ({ json: status(50, { raw: { content: '<p>' + JSON.parse(c.body).status + '</p>' } }) }) });
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    await page.locator('[data-act="compose"]:visible').first().click();
    await button(page, 'Post').click();
    await expect(page.getByText('Write something first.')).toBeVisible();
    await page.getByLabel('Your post').fill('Hello from the app');
    await button(page, 'Post').dblclick();
    await expect(toast(page).getByText('Posted.')).toBeVisible();
    await expect(subs(page).locator('[data-lf-id="50"]')).toContainText('Hello from the app');
    const sent = at(o, '/api/v1/statuses', 'POST');
    expect(sent).toHaveLength(1);
    expect(JSON.parse(sent[0].body)).toEqual({ status: 'Hello from the app', visibility: 'public' });
  });

  test('the first post of an empty feed shows without a refresh', async ({ page }) => {
    await kept(page);
    serve(page, { 'GET /api/v1/timelines/home': () => pg([]), 'POST /api/v1/statuses': () => ({ json: status(50) }) });
    await page.goto(FEED);
    await expect(subs(page).getByText(/It has no posts yet/)).toBeVisible();
    await page.locator('[data-act="compose"]:visible').first().click();
    await page.getByLabel('Your post').fill('First');
    await button(page, 'Post').click();
    await expect(subs(page).locator('[data-lf-id="50"]')).toBeVisible();
  });

  test('a post the server refuses is not called posted, and the words stay', async ({ page }) => {
    await kept(page);
    const { o } = serve(page, { 'POST /api/v1/statuses': () => ({ status: 422, json: { error: 'Too long for us' } }) });
    await page.goto(FEED);
    await page.locator('[data-act="compose"]:visible').first().click();
    await page.getByLabel('Your post').fill('Keep me');
    await button(page, 'Post').click();
    await expect(page.getByText(/Not posted\. .*Too long for us/)).toBeVisible();
    await expect(page.getByLabel('Your post')).toHaveValue('Keep me');
    await expect(toast(page).getByText('Posted.')).toHaveCount(0);
    expect(at(o, '/api/v1/statuses', 'POST')).toHaveLength(1);
  });

  test('no answer is said to be unclear, and is not sent twice', async ({ page }) => {
    await kept(page);
    serve(page);
    let n = 0;
    await page.route(QWERTY + '/api/v1/statuses', r => { if (r.request().method() !== 'POST') return r.fallback(); n++; return r.abort(); });
    await page.goto(FEED);
    await page.locator('[data-act="compose"]:visible').first().click();
    await page.getByLabel('Your post').fill('Once');
    await button(page, 'Post').click();
    await expect(page.getByText(/may or may not have been posted/)).toBeVisible();
    expect(n).toBe(1);
  });

  test('like, repost, save and reply go to the server, and a refusal puts the button back', async ({ page }) => {
    await kept(page);
    const ok = () => ({ json: {} });
    const { o } = serve(page, { 'POST /api/v1/statuses/2/favourite': ok, 'POST /api/v1/statuses/2/unfavourite': ok, 'POST /api/v1/statuses/2/bookmark': ok, 'POST /api/v1/statuses/2/reblog': () => ({ status: 403, json: {} }), 'POST /api/v1/statuses': () => ({ json: status(60) }) });
    await page.goto(FEED);
    const post = subs(page).locator('[data-lf-id="2"]'), act = k => post.locator('[data-la-act="' + k + '"]');
    await act('like').click();
    await expect(act('like')).toHaveAttribute('aria-pressed', 'true');
    await expect(act('like')).toContainText('5');
    await act('like').click();
    await expect(act('like')).toHaveAttribute('aria-pressed', 'false');
    await act('mark').click();
    await expect(act('mark')).toHaveAttribute('aria-pressed', 'true');
    await act('boost').click();
    await expect(act('boost')).not.toHaveAttribute('aria-disabled', 'true');
    await expect(act('boost')).toHaveAttribute('aria-pressed', 'false');
    await act('reply').click();
    await expect(page.getByLabel('Your reply')).toHaveValue('@mara@remote.example ');
    await page.getByLabel('Your reply').fill('@mara@remote.example yes');
    await button(page, 'Reply').last().click();
    await expect(toast(page).getByText('Reply sent.')).toBeVisible();
    expect(JSON.parse(at(o, '/api/v1/statuses', 'POST')[0].body)).toEqual({ status: '@mara@remote.example yes', visibility: 'public', in_reply_to_id: '2' });
    expect(await keep(page)).not.toBeNull();
  });
});

test.describe('For You on a server without one', () => {
  test('mixes hashtags, suggested people and local posts, says why, and leaves out what the feed has', async ({ page }) => {
    await kept(page);
    const { o } = serve(page, {
      'GET /api/v1/followed_tags': () => ({ json: [{ name: 'writing' }, { name: '../../x' }] }),
      'GET /api/v1/timelines/tag/writing': () => pg([status(71, { minutes: 1 }), status(2)]),
      'GET /api/v2/suggestions': () => ({ json: [{ account: { id: 'ru', acct: 'ruth', display_name: 'Ruth' } }] }),
      'GET /api/v1/accounts/ru/statuses': () => pg([status(72, { minutes: 3 })]),
      'GET /api/v1/timelines/public': () => pg([status(73, { minutes: 2 }), status(71)])
    });
    await page.goto(FEED);
    await expect(subs(page).locator('[data-lf-id]')).toHaveCount(2);
    await goTab(page, '#home-foryou');
    const fy = page.locator('[data-lf="foryou"]');
    await expect(fy.locator('[data-lf-id]')).toHaveCount(3);
    expect(await fy.locator('[data-lf-id]').evaluateAll(els => els.map(e => e.dataset.lfId))).toEqual(['71', '73', '72']);
    await expect(fy.getByText('From #writing, a hashtag you follow')).toBeVisible();
    await expect(fy.getByText('From Ruth, suggested for you')).toBeVisible();
    await expect(fy.getByText('New on qwerty.social')).toBeVisible();
    await expect(fy.getByText(/has no For You of its own/)).toBeVisible();
    expect(o.calls.some(c => c.path.includes('..') || c.path.includes('%2F'))).toBe(false);
  });

  test('one source failing leaves the others', async ({ page }) => {
    await kept(page);
    serve(page, { 'GET /api/v1/timelines/public': () => pg([status(73)]) });
    await page.goto(FEED);
    await goTab(page, '#home-foryou');
    await expect(page.locator('[data-lf="foryou"] [data-lf-id="73"]')).toBeVisible();
  });
});
