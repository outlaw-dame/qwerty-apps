import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isolate } from './helpers.mjs';
import { LIVE, TOKEN, mockEmissary, packs, suggestions, watchConsole } from './mock-emissary.js';

const page_ = (step, extra = '') => `/Onboarding.dc.html?flow=a&theme=ios&step=${step}${extra}`;
const liveUrl = (step, extra = '') => page_(step, `&live=${encodeURIComponent(LIVE)}${extra}`) + '#token=' + TOKEN;

const ok = json => () => ({ status: 200, json });
const happy = () => ({ 'GET /api/v1/emissary/starter_packs': ok(packs()), 'GET /api/v2/suggestions': ok(suggestions()), 'POST /api/v1/accounts/:id/follow': c => ({ json: { id: c.path.split('/')[4], following: true, requested: false } }), 'DELETE /api/v1/suggestions/:id': ok({}), 'POST /api/v1/tags/:id/follow': ok({ name: 'x', following: true }) });

// Most tests act as someone who already confirmed the server in this tab. The host confirmation tests remove that.
const CONFIRMED = 'qwerty-live-host';
test.beforeEach(async ({ page }) => { await isolate(page); await page.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem('test-fresh')) sessionStorage.setItem(k, v); } catch (e) {} }, [CONFIRMED, LIVE]); });
// Runs after the seeding script, and only on the first load of the tab, so a reload keeps whatever the person confirmed.
const unconfirmed = page => page.addInitScript(() => { try { if (!sessionStorage.getItem('test-fresh')) { sessionStorage.setItem('test-fresh', '1'); sessionStorage.removeItem('qwerty-live-host'); } } catch (e) {} });

async function chooseTopics(page, names) {
  // Each chip's accessible name starts with its icon glyph
  for (const n of names) await page.getByRole('button', { name: new RegExp('\\s' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$') }).click();
}

test.describe('without live=', () => {
  test('the demo steps render as before and nothing calls a server', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(page_('packs'));
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    await expect(page.locator('[data-live-bar]')).toHaveCount(0);
    await expect(page.getByText('Demo data')).toHaveCount(0);
    await page.goto(page_('creators'));
    await expect(page.getByText('Mara Okafor')).toBeVisible();
    await expect(page.getByLabel('Not interested')).toHaveCount(0);
    expect(calls).toHaveLength(0);
  });

  test('demo packs show their creator and no source, credit or link', async ({ page }) => {
    mockEmissary(page, happy());
    await page.goto(page_('topics'));
    await chooseTopics(page, ['Tech', 'Gaming', 'Science']);
    await page.getByRole('button', { name: 'Continue' }).first().click();
    await page.getByRole('radio', { name: /I do not give consent to auto-follow relevant hashtags$/ }).click();
    await page.getByRole('button', { name: 'Continue' }).last().click();
    await expect(page.getByText('Collections', { exact: true }).first()).toBeVisible();
    // These topics bring in packs that came from fedidevs, so this is where a source or link would show
    await expect(page.getByText(/^By @(viacampesinabe|vidrir|catsalad)@/).first()).toBeVisible();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).not.toMatch(/fedidevs/i);
    expect(text).not.toMatch(/Directory topic ·|Open on|See the curator|Collection on|Mastodon Collections|qwerty\. Collections|Flipboard directory|ActivityPub for WordPress|loops\.video|fedi\.directory/i);
    expect(await page.locator('a[target="_blank"]').count()).toBe(0);
    expect(await page.locator('a[href*="fedidevs"]').count()).toBe(0);
    // A pack with no single creator gets no "By" line
    await expect(page.getByText(/^By (Loops|ActivityPub|Flipboard)/)).toHaveCount(0);
  });

  test('a token in the address is removed and never used', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(page_('packs', '#access_token=' + TOKEN + '&token_type=Bearer'));
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    expect(page.url()).not.toContain(TOKEN);
    await page.goto(page_('packs', '&token=' + TOKEN));
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    expect(page.url()).not.toContain(TOKEN);
    expect(calls).toHaveLength(0);
  });
});

test.describe('with live=', () => {
  // A pack shows who made it and nothing about where it was found. fedidevs is credited under Settings > About.
  test('a remote pack shows its creator and no source, credit or link', async ({ page }) => {
    const remote = packs().map(p => p.id === 'p-remote' ? { ...p, account: { ...packs()[0].account, id: 'u9', username: 'devfan', acct: 'devfan@social.example', display_name: 'Dev Fan' } } : p);
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok(remote) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Fediverse developers')).toBeVisible();
    await expect(page.getByText('By @devfan@social.example', { exact: true })).toBeVisible();
    // The pack's own reason names the source ("A starter pack from fedidevs.com") and is dropped
    await expect(page.getByText('Builders of the open web.')).toBeVisible();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).not.toMatch(/fedidevs/i);
    expect(text).not.toMatch(/Open on|See the curator|Collection on|Directory topic ·/);
    expect(await page.locator('a[href*="fedidevs"]').count()).toBe(0);
    expect(await page.locator('a[target="_blank"]').count()).toBe(0);
  });

  // Emissary no longer sends `source` or `attribution`. A remote pack has no creator account, a local one has.
  test('packs without source or attribution render as before, with no source, credit or link', async ({ page }) => {
    const [local, remote] = packs();
    for (const p of [local, remote]) { expect(p).not.toHaveProperty('source'); expect(p).not.toHaveProperty('attribution'); }
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok([local, remote]) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByText('Fediverse developers')).toBeVisible();
    await expect(page.getByText('By @slowhour', { exact: true })).toBeVisible();
    // The remote pack has no creator, so it gets no "By" line and is not mistaken for a local pack
    await expect(page.getByText(/^By /)).toHaveCount(1);
    await expect(page.getByText('Builders of the open web.')).toBeVisible();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).not.toMatch(/fedidevs|Collection on|emissary\.test\/@slowhour\/recommends|Open on|See the curator|Directory topic ·/i);
    expect(await page.locator('a[target="_blank"]').count()).toBe(0);
  });

  test('a remote pack with a creator account and no attribution shows only the creator', async ({ page }) => {
    const [, remote] = packs();
    const withCreator = { ...remote, account: { ...packs()[0].account, id: 'u9', username: 'devfan', acct: 'devfan@social.example', display_name: 'Dev Fan' } };
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok([withCreator]) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('By @devfan@social.example', { exact: true })).toBeVisible();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).not.toMatch(/Collection on|fedidevs/i);
  });

  test('an older server that still sends source and attribution shows the same thing', async ({ page }) => {
    const old = packs().map(p => p.id === 'p-remote' ? { ...p, source: 'fedidevs.com', attribution: { name: 'fedidevs.com', url: 'https://fedidevs.com/s/abc' } } : { ...p, source: 'local' });
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok(old) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Fediverse developers')).toBeVisible();
    await expect(page.getByText(/^By /)).toHaveCount(1);
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/fedidevs|Collection on/i);
  });

  test('the page never reads a pack\'s source or attribution', () => {
    const html = readFileSync(fileURLToPath(new URL('../Onboarding.dc.html', import.meta.url)), 'utf8');
    const body = html.slice(html.indexOf('  lvPack(k) {'), html.indexOf('  lvReason('));
    expect(body.length).toBeGreaterThan(200);
    expect(body).not.toMatch(/attribution|\bk\.source\b|\.credit\b|local\s*=|\bplat\b/);
  });

  test('the server naming itself as the source in a reason is dropped for any known source name', async ({ page }) => {
    const odd = packs().map(p => ({ ...p, reason: 'From Fedi-Devs for you', description: p.description }));
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok(odd) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Builders of the open web.', { exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/fedi[\s._-]*devs/i);
  });

  test('a token in the query string is ignored and the person is told why', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(page_('packs', `&live=${encodeURIComponent(LIVE)}&access_token=${TOKEN}`));
    await expect(page.locator('[data-live-bar]')).toContainText('A token in the address before the # was ignored');
    expect(page.url()).not.toContain(TOKEN);
    expect(calls).toHaveLength(0);
    // Without a query token there is no such note
    await page.goto(page_('packs', `&live=${encodeURIComponent(LIVE)}`));
    await expect(page.locator('[data-live-bar]')).not.toContainText('was ignored');
  });

  test('collections come from the server, with the token in a header only', async ({ page }) => {
    const calls = mockEmissary(page, happy()), logs = watchConsole(page);
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByText('Fediverse developers')).toBeVisible();
    await expect(page.getByText('Blogs on the Fediverse')).toHaveCount(0);
    await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0);
    // Cards show language and topic. The source is not named or linked on them: it is credited in Settings > About.
    await expect(page.getByText('1 accounts · Welsh', { exact: true })).toBeVisible();
    await expect(page.getByText('2 accounts · English', { exact: true })).toBeVisible();
    await expect(page.getByText('By @slowhour', { exact: true })).toBeVisible();
    await expect(page.getByText('#writing', { exact: true })).toBeVisible();
    const list = calls.filter(c => c.path === '/api/v1/emissary/starter_packs');
    expect(list).toHaveLength(1);
    expect(list[0].auth).toBe('Bearer ' + TOKEN);
    // The token is in no address, no console line, and no request URL
    expect(page.url()).not.toContain(TOKEN);
    expect(logs.join('\n')).not.toContain(TOKEN);
    expect(calls.map(c => c.url).join('\n')).not.toContain(TOKEN);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(TOKEN);
  });

  test('following a pack member and the whole pack calls the follow endpoint with the token', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(liveUrl('packs'));
    await page.getByRole('button', { name: 'See who’s in it' }).first().click();
    await page.getByRole('button', { name: 'Follow', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toHaveCount(1);
    let follows = calls.filter(c => c.method === 'POST' && c.path.endsWith('/follow'));
    expect(follows.map(c => c.path)).toEqual(['/api/v1/accounts/a1/follow']);
    expect(follows[0].auth).toBe('Bearer ' + TOKEN);
    await page.getByRole('button', { name: 'Follow all 2' }).click();
    await expect(page.getByRole('button', { name: 'Following all' })).toBeVisible();
    follows = calls.filter(c => c.method === 'POST' && c.path.endsWith('/follow'));
    // a1 was followed already, so the pack only adds a2
    expect(follows.map(c => c.path)).toEqual(['/api/v1/accounts/a1/follow', '/api/v1/accounts/a2/follow']);
  });

  test('suggestions show why they are suggested, and follow and dismiss call the server', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': c => ({ json: { id: 'x', following: !c.path.includes('s2'), requested: c.path.includes('s2') } }) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    await expect(page.getByText('Recommended by The Slow Hour')).toBeVisible();
    await expect(page.getByText('Staff pick on emissary.test · Featured in 3 collections · 2 pinned posts · Listed in 1 directory · Opted in to discovery')).toBeVisible();
    await expect(page.getByText('Your language')).toBeVisible();
    // The reason already says "Featured in 2 collections", so it is not repeated
    await expect(page.getByText('Featured in 2 collections')).toHaveCount(1);
    const req = calls.find(c => c.path === '/api/v2/suggestions');
    expect(req.search).toContain('include_interests=true');
    expect(req.auth).toBe('Bearer ' + TOKEN);

    const row = name => page.locator('div', { has: page.getByText(name, { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Follow', exact: true }) }).last();
    await row('Ruth Adeyemi').getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(row('Ruth Adeyemi').getByRole('button', { name: 'Following' })).toBeVisible();
    await row('Ida').getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Requested' })).toBeVisible();

    await page.getByLabel('Not interested').nth(2).click();
    await expect(page.getByText('Noor', { exact: true })).toHaveCount(0);
    const mine = calls.filter(c => c.method !== 'GET' && !c.path.includes('/tags/')).map(c => `${c.method} ${c.path} ${c.auth === 'Bearer ' + TOKEN}`);
    expect(mine).toEqual(['POST /api/v1/accounts/s1/follow true', 'POST /api/v1/accounts/s2/follow true', 'DELETE /api/v1/suggestions/s3 true']);
  });

  test('chosen topics are followed as hashtags once the person agrees', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(liveUrl('topics'));
    await chooseTopics(page, ['Essays', 'Business & Finance', 'Writing']);
    await page.getByRole('button', { name: 'Continue' }).first().click();
    await page.getByRole('radio', { name: /I give consent to auto-follow relevant hashtags$/ }).click();
    await page.getByRole('button', { name: 'Continue' }).last().click();
    await expect(page.getByText('Followed 3 hashtags.')).toBeVisible();
    const tags = calls.filter(c => c.path.startsWith('/api/v1/tags/'));
    expect(tags.map(c => c.method + ' ' + c.path).sort()).toEqual(['POST /api/v1/tags/businessfinance/follow', 'POST /api/v1/tags/essays/follow', 'POST /api/v1/tags/writing/follow']);
    expect(tags.every(c => c.auth === 'Bearer ' + TOKEN)).toBe(true);
  });

  test('declining hashtag consent follows no hashtag', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(liveUrl('topics'));
    await chooseTopics(page, ['Essays', 'Writing']);
    await page.getByRole('button', { name: 'Continue' }).first().click();
    await page.getByRole('radio', { name: /I do not give consent to auto-follow relevant hashtags$/ }).click();
    await page.getByRole('button', { name: 'Continue' }).last().click();
    await expect(page.getByText('Collections', { exact: true }).first()).toBeVisible();
    expect(calls.filter(c => c.path.startsWith('/api/v1/tags/'))).toHaveLength(0);
  });

  test('a hashtag limit (422) stops the run and says so', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/tags/:id/follow': () => ({ status: 422, json: { error: 'too many' } }) });
    await page.goto(liveUrl('topics'));
    await chooseTopics(page, ['Essays', 'Writing', 'Design']);
    await page.getByRole('button', { name: 'Continue' }).first().click();
    await page.getByRole('radio', { name: /I give consent to auto-follow relevant hashtags$/ }).click();
    await page.getByRole('button', { name: 'Continue' }).last().click();
    await expect(page.getByText(/Followed 0 of 3 hashtags\. The server will not follow more hashtags/)).toBeVisible();
    expect(calls.filter(c => c.path.startsWith('/api/v1/tags/'))).toHaveLength(1);
  });

  test('a 500 then a 200 is retried and shows live data', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': (c, n) => (n === 1 ? { status: 500, json: { error: 'boom' } } : { json: packs() }) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0);
    expect(calls.filter(c => c.path === '/api/v1/emissary/starter_packs')).toHaveLength(2);
  });

  test('a 429 is retried too, and a 401 is not', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': (c, n) => (n === 1 ? { status: 429, json: {}, headers: { 'Retry-After': '1' } } : { json: packs() }) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    expect(calls.filter(c => c.path === '/api/v1/emissary/starter_packs')).toHaveLength(2);
    const bad = mockEmissary(page, { ...happy(), 'GET /api/v2/suggestions': () => ({ status: 401, json: { error: 'The access token is invalid' } }) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByLabel('Access token')).toBeVisible();
    await expect(page.getByText(/The server refused the token/)).toBeVisible();
    await expect(page.getByText('Mara Okafor')).toBeVisible();
    expect(bad.filter(c => c.path === '/api/v2/suggestions')).toHaveLength(1);
  });

  test('a hard failure falls back to the demo list, labelled, and Retry recovers', async ({ page }) => {
    let down = true;
    const calls = mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': () => (down ? { status: 503, json: { error: 'maintenance' } } : { json: packs() }) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Demo data', { exact: true })).toBeVisible();
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    await expect(page.getByText(/Demo data: collections\. The server had a problem \(503\)/)).toBeVisible();
    expect(calls.filter(c => c.path === '/api/v1/emissary/starter_packs')).toHaveLength(3);
    down = false;
    await page.locator('[data-live-bar]').getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0);
    expect(calls.filter(c => c.path === '/api/v1/emissary/starter_packs')).toHaveLength(4);
  });

  test('a server that cannot be reached falls back the same way', async ({ page }) => {
    await page.route(LIVE + '/**', route => (route.request().method() === 'OPTIONS' ? route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' } }) : route.abort()));
    await page.goto(liveUrl('packs'));
    await expect(page.getByText(/Could not reach the server/)).toBeVisible({ timeout: 15000 });
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
  });

  test('an empty answer shows the demo list and says the server had nothing yet', async ({ page }) => {
    mockEmissary(page, { ...happy(), 'GET /api/v2/suggestions': ok([]) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText(/Demo data: people\. The server had nothing to suggest yet/)).toBeVisible();
    await expect(page.getByText('Mara Okafor')).toBeVisible();
  });

  // A relationship the way Emissary answers it. Locked and not-yet-accepted remote accounts come back requested.
  const rel = (following, requested) => ({ json: { id: 'x', following, requested } });
  const peopleRow = (page, name) => page.locator('div', { has: page.getByText(name, { exact: true }) }).filter({ has: page.getByRole('button') }).last();

  test('a locked account shows Requested, and pressing it cancels the request', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': () => rel(false, true), 'POST /api/v1/accounts/:id/unfollow': () => rel(false, false) });
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    const pending = row.getByRole('button', { name: 'Requested, press to cancel the request' });
    await expect(pending).toBeVisible();
    await expect(pending).toHaveText('Requested');
    await pending.click();
    await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
    const mine = calls.filter(c => c.method === 'POST' && !c.path.includes('/tags/')).map(c => `${c.path} ${c.auth === 'Bearer ' + TOKEN}`);
    expect(mine).toEqual(['/api/v1/accounts/s1/follow true', '/api/v1/accounts/s1/unfollow true']);
    // It can be asked again after the cancel
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(row.getByRole('button', { name: /^Requested/ })).toBeVisible();
  });

  test('a follow answered with neither following nor requested shows a message and Retry', async ({ page }) => {
    let n = 0;
    mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': () => (++n === 1 ? rel(false, false) : rel(true, false)) });
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.locator('[data-live-bar]')).toContainText('Could not follow that account. The server answered, but the account was not followed');
    await expect(row.getByRole('button', { name: 'Retry' })).toBeVisible();
    await row.getByRole('button', { name: 'Retry' }).click();
    await expect(row.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
    await expect(page.locator('[data-live-bar]')).not.toContainText('Could not follow');
  });

  test('pressing Following calls unfollow and the row goes back to Follow', async ({ page }) => {
    let n = 0;
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': () => (++n === 1 ? rel(true, false) : rel(false, true)), 'POST /api/v1/accounts/:id/unfollow': () => rel(false, false) });
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await row.getByRole('button', { name: 'Following', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
    expect(calls.filter(c => c.path.endsWith('/unfollow')).map(c => c.path)).toEqual(['/api/v1/accounts/s1/unfollow']);
  });

  test('unfollowing a pack member undoes the pack as a whole', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/unfollow': () => rel(false, false) });
    await page.goto(liveUrl('packs'));
    await page.getByRole('button', { name: 'See who’s in it' }).first().click();
    await page.getByRole('button', { name: 'Follow all 2' }).click();
    await expect(page.getByRole('button', { name: 'Following all' })).toBeVisible();
    await page.getByRole('button', { name: 'Following', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Follow all 2' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Follow', exact: true })).toHaveCount(1);
    expect(calls.filter(c => c.path.endsWith('/unfollow')).map(c => c.path)).toEqual(['/api/v1/accounts/a1/unfollow']);
  });

  test('a second press while the unfollow is in flight sends no second call', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/unfollow': async () => { await new Promise(r => setTimeout(r, 600)); return rel(false, false); } });
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    const btn = row.getByRole('button', { name: 'Following', exact: true });
    await btn.click();
    await row.getByRole('button', { name: 'Following…' }).click({ force: true });
    await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
    expect(calls.filter(c => c.path.endsWith('/unfollow'))).toHaveLength(1);
  });

  test('a failed unfollow keeps the follow, shows Retry, and the retry unfollows', async ({ page }) => {
    let n = 0;
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/unfollow': () => (++n <= 3 ? { status: 500, json: {} } : rel(false, false)) });
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await row.getByRole('button', { name: 'Following', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Retry' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Could not unfollow that account\. The server had a problem \(500\)/)).toBeVisible();
    await row.getByRole('button', { name: 'Retry' }).click();
    await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
    expect(calls.filter(c => c.path.endsWith('/unfollow'))).toHaveLength(4);
  });

  test('a 401 on unfollow removes the saved token and asks for a new one', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/unfollow': () => ({ status: 401, json: { error: 'The access token is invalid' } }) });
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await row.getByRole('button', { name: 'Following', exact: true }).click();
    await expect(page.getByText('Paste an access token')).toBeVisible();
    expect(calls.filter(c => c.path.endsWith('/unfollow'))).toHaveLength(1);
  });

  test('a failed follow shows Retry on that row and keeps the page usable', async ({ page }) => {
    let n = 0;
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': () => (++n <= 3 ? { status: 500, json: {} } : { json: { following: true } }) });
    await page.goto(liveUrl('creators'));
    await page.getByRole('button', { name: 'Follow', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Retry' }).first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText(/Could not follow that account\. The server had a problem \(500\)/)).toBeVisible();
    await page.locator('div:has(> span)').getByRole('button', { name: 'Retry', exact: true }).last().click();
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(4);
  });

  test('every server string is shown as text, and unsafe addresses are not used', async ({ page }) => {
    const hostile = '<img src=x onerror="window.__xss=1"><script>window.__xss=2</script>';
    const evilPack = { ...packs()[0], id: 'p-evil', name: hostile, description: hostile, reason: hostile, url: 'javascript:window.__xss=3', accounts: [{ ...packs()[0].accounts[0], id: 'e1', display_name: hostile, acct: 'evil', avatar: 'javascript:window.__xss=4', note: hostile }] };
    const evilSuggestion = { ...suggestions()[0], account: { ...suggestions()[0].account, id: 'e2', display_name: hostile, acct: 'evil2', avatar: 'data:text/html,<script>window.__xss=5</script>', note: hostile }, emissary: { reason: hostile, interests: [hostile] } };
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok([evilPack]), 'GET /api/v2/suggestions': ok([evilSuggestion]) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('<img src=x', { exact: false }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /See the curator/ })).toHaveCount(0);
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('<img src=x', { exact: false }).first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__xss)).toBeUndefined();
    expect(await page.locator('img[onerror]').count()).toBe(0);
    const srcs = await page.locator('img').evaluateAll(a => a.map(i => i.getAttribute('src') || ''));
    expect(srcs.some(s => /^(javascript|data):/i.test(s))).toBe(false);
  });

  test('the token can be pasted into the panel, and then it is used', async ({ page }) => {
    const calls = mockEmissary(page, happy()), logs = watchConsole(page);
    await page.goto(page_('packs', '&live=' + encodeURIComponent(LIVE)));
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    await expect(page.getByText('Paste an access token')).toBeVisible();
    expect(calls).toHaveLength(0);
    await page.getByLabel('Access token').fill('not a token');
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page.getByText('That does not look like an access token.')).toBeVisible();
    expect(calls).toHaveLength(0);
    await page.getByLabel('Access token').fill(TOKEN);
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page.getByText('Slow reading')).toBeVisible();
    expect(calls[0].auth).toBe('Bearer ' + TOKEN);
    expect(page.url()).not.toContain(TOKEN);
    expect(logs.join('\n')).not.toContain(TOKEN);
    // A reload in the same tab keeps working from sessionStorage
    await page.reload();
    await expect(page.getByText('Slow reading')).toBeVisible();
  });

  test('an unsafe or plain-http server address is refused', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.route('http://evil.test/**', route => route.fulfill({ status: 200, body: '[]' }));
    for (const bad of ['http://evil.test', 'ftp://emissary.test', 'https://user:pw@emissary.test', 'javascript:alert(1)']) {
      await page.goto(page_('packs', '&live=' + encodeURIComponent(bad)) + '#token=' + TOKEN);
      await expect(page.getByText(/must be https/)).toBeVisible();
      await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    }
    expect(calls).toHaveLength(0);
  });

  test('a token for one server is not sent to another', async ({ page }) => {
    const calls = mockEmissary(page, happy());
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    const other = 'https://other.test';
    const seen = [];
    await page.route(other + '/**', route => { seen.push(route.request().headers()['authorization'] || ''); return route.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' }, body: '[]' }); });
    await page.goto(page_('packs', '&live=' + encodeURIComponent(other)));
    await expect(page.getByText(/Your access token will be sent to https:\/\/other\.test/)).toBeVisible();
    await expect(page.getByLabel('Access token')).toHaveCount(0);
    expect(seen).toHaveLength(0);
    expect(calls.length).toBeGreaterThan(0);
  });

  test('a link to a new server asks for confirmation before any token is used', async ({ page }) => {
    await unconfirmed(page);
    const calls = mockEmissary(page, happy()), logs = watchConsole(page);
    await page.goto(liveUrl('packs'));
    // The whole address is shown, nothing is sent, and the token from the link is not used yet
    await expect(page.getByText('Live: ' + LIVE)).toBeVisible();
    await expect(page.getByText('Your access token will be sent to ' + LIVE)).toBeVisible();
    await expect(page.getByLabel('Access token')).toHaveCount(0);
    await expect(page.getByText('Blogs on the Fediverse')).toBeVisible();
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    expect(page.url()).not.toContain(TOKEN);
    await page.getByRole('button', { name: 'Yes, use this server' }).click();
    await expect(page.getByText('Slow reading')).toBeVisible();
    expect(calls[0].auth).toBe('Bearer ' + TOKEN);
    expect(logs.join('\n')).not.toContain(TOKEN);
    // The choice holds for a reload of the same tab, with the saved token
    await page.reload();
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Yes, use this server' })).toHaveCount(0);
  });

  test('without a token in the link, confirming the server leads to the token field', async ({ page }) => {
    await unconfirmed(page);
    const calls = mockEmissary(page, happy());
    await page.goto(page_('packs', '&live=' + encodeURIComponent(LIVE)));
    await expect(page.getByLabel('Access token')).toHaveCount(0);
    await page.getByRole('button', { name: 'Yes, use this server' }).click();
    await expect(page.getByLabel('Access token')).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  test('a 401 on a follow removes the saved token and asks for a new one', async ({ page }) => {
    let revoked = true;
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': c => (revoked ? { status: 401, json: { error: 'The access token is invalid' } } : { json: { following: true } }) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    await page.getByRole('button', { name: 'Follow', exact: true }).first().click();
    await expect(page.getByLabel('Access token')).toBeVisible();
    await expect(page.getByText(/The saved token was removed/)).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    // A 401 is final, not retried
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(1);
    // Nothing more is sent without a token
    const before = calls.length;
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(before);
    // A new token brings the live list back and works
    revoked = false;
    await page.getByLabel('Access token').fill('tok_new_0123456789');
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    await page.getByRole('button', { name: 'Follow', exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
    expect(calls[calls.length - 1].auth).toBe('Bearer tok_new_0123456789');
  });

  test('a late 401 for a request sent with the old token does not remove the token pasted since', async ({ page }) => {
    let release; const gate = new Promise(r => { release = r; });
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': async c => { if (c.path.includes('/s1/')) await gate; return { status: 401, json: { error: 'The access token is invalid' } }; } });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    await peopleRow(page, 'Ruth Adeyemi').getByRole('button', { name: 'Follow', exact: true }).click();
    await expect.poll(() => calls.filter(c => c.path.includes('/s1/')).length).toBe(1);
    await peopleRow(page, 'Ida').getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.getByLabel('Access token')).toBeVisible();
    await page.getByLabel('Access token').fill('tok_new_0123456789');
    await page.getByRole('button', { name: 'Connect' }).click();
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    release();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toContain('tok_new_0123456789');
    await expect(page.getByLabel('Access token')).toHaveCount(0);
  });

  test('a 403 stops "Follow all" and asks for a new token', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': () => ({ status: 403, json: { error: 'outside the authorized scopes' } }) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    await page.getByRole('button', { name: /Follow all/ }).first().click();
    await expect(page.getByLabel('Access token')).toBeVisible();
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(1);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
  });

  test('a dismissal answered 404 on the second try still counts as done', async ({ page }) => {
    const calls = mockEmissary(page, { ...happy(), 'DELETE /api/v1/suggestions/:id': (c, n) => (n === 1 ? { status: 503, json: {} } : { status: 404, json: { error: 'Record not found' } }) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    await page.getByLabel('Not interested').first().click();
    await expect(page.getByText('Ruth Adeyemi')).toHaveCount(0, { timeout: 15000 });
    await expect(page.getByText(/Could not remove that suggestion/)).toHaveCount(0);
    expect(calls.filter(c => c.method === 'DELETE')).toHaveLength(2);
  });

  test('a dismissal that fails with another error is still reported', async ({ page }) => {
    mockEmissary(page, { ...happy(), 'DELETE /api/v1/suggestions/:id': () => ({ status: 400, json: {} }) });
    await page.goto(liveUrl('creators'));
    await page.getByLabel('Not interested').first().click();
    await expect(page.getByText(/Could not remove that suggestion/)).toBeVisible();
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
  });
});

// Emissary answers a follow with requested:true until the other side's Accept arrives, so the page checks the relationship again.
test.describe('after a follow request', () => {
  const rel = (following, requested) => ({ json: { id: 'x', following, requested } });
  const requested = () => ({ ...happy(), 'POST /api/v1/accounts/:id/follow': () => rel(false, true), 'POST /api/v1/accounts/:id/unfollow': () => rel(false, false) });
  const peopleRow = (page, name) => page.locator('div', { has: page.getByText(name, { exact: true }) }).filter({ has: page.getByRole('button') }).last();
  const checks = calls => calls.filter(c => c.path === '/api/v1/accounts/relationships');
  const idOf = c => new URLSearchParams(c.search).get('id[]');
  // The relationship answer for the account in the question, in the array shape Mastodon uses
  const answer = (following, requested) => c => ({ json: [{ id: 'unrelated', following: true, requested: false }, { id: idOf(c), following, requested }] });
  // Moves the page's clock on in small steps until the page has made n checks. Real time passes too, so answers can arrive between steps.
  const untilChecks = (page, calls, n) => expect.poll(async () => { await page.clock.runFor(1500); return checks(calls).length; }, { intervals: [30], timeout: 30000 }).toBe(n);

  test('a request that is accepted later turns into Following, and the check carries the token', async ({ page }) => {
    const calls = mockEmissary(page, { ...requested(), 'GET /api/v1/accounts/relationships': (c, n) => answer(n >= 2, n < 2)(c) });
    await page.clock.install();
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(row.getByRole('button', { name: /^Requested/ })).toBeVisible();
    await untilChecks(page, calls, 2);
    await expect(row.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
    expect(checks(calls).map(idOf)).toEqual(['s1', 's1']);
    expect(checks(calls).every(c => c.auth === 'Bearer ' + TOKEN)).toBe(true);
    // The row is settled, so there are no more checks
    await page.clock.runFor(30000);
    expect(checks(calls)).toHaveLength(2);
  });

  test('a request that is never accepted stays Requested and is checked four times at most', async ({ page }) => {
    const calls = mockEmissary(page, { ...requested(), 'GET /api/v1/accounts/relationships': (c) => answer(false, true)(c) });
    await page.clock.install();
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await untilChecks(page, calls, 4);
    for (let i = 0; i < 4; i++) { await page.clock.runFor(20000); await page.waitForTimeout(50); }
    expect(checks(calls)).toHaveLength(4);
    await expect(row.getByRole('button', { name: /^Requested/ })).toBeVisible();
  });

  test('a check that fails or answers nonsense does not change the row', async ({ page }) => {
    const calls = mockEmissary(page, { ...requested(), 'GET /api/v1/accounts/relationships': (c, n) => (n === 1 ? { status: 400, json: {} } : n === 2 ? { json: { id: idOf(c), following: true } } : { json: [{ id: 'other', following: true }] }) });
    await page.clock.install();
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await untilChecks(page, calls, 4);
    await expect(row.getByRole('button', { name: /^Requested/ })).toBeVisible();
    await expect(page.getByText(/Could not/)).toHaveCount(0);
  });

  test('cancelling while a check is out is not undone by its answer', async ({ page }) => {
    let release;
    const gate = new Promise(res => { release = res; });
    const calls = mockEmissary(page, { ...requested(), 'GET /api/v1/accounts/relationships': async c => { await gate; return answer(true, false)(c); } });
    await page.clock.install();
    await page.goto(liveUrl('creators'));
    const row = peopleRow(page, 'Ruth Adeyemi');
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await untilChecks(page, calls, 1);
    await row.getByRole('button', { name: /^Requested/ }).click();
    await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
    release();
    await page.clock.runFor(30000);
    await page.waitForTimeout(100);
    await expect(row.getByRole('button', { name: 'Follow', exact: true })).toBeVisible();
    await expect(row.getByRole('button', { name: 'Following', exact: true })).toHaveCount(0);
    expect(checks(calls)).toHaveLength(1);
  });

  test('every member of a pack followed with Follow all is checked and turns into Following', async ({ page }) => {
    const calls = mockEmissary(page, { ...requested(), 'GET /api/v1/accounts/relationships': c => answer(true, false)(c) });
    await page.clock.install();
    await page.goto(liveUrl('packs'));
    await page.getByRole('button', { name: 'See who’s in it' }).first().click();
    await page.getByRole('button', { name: 'Follow all 2' }).click();
    await expect(page.getByRole('button', { name: /^Requested/ })).toHaveCount(2);
    await untilChecks(page, calls, 2);
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toHaveCount(2);
    expect(checks(calls).map(idOf).sort()).toEqual(['a1', 'a2']);
  });
});

// Mastodon's own sources: a staff pick is shown as one, and stands in for a missing reason.
test.describe('suggestion sources', () => {
  const pick = (id, acct, sources, emissary) => ({ source: sources[0] || 'global', sources, account: { id, username: acct, acct, display_name: acct, url: 'https://emissary.test/@' + acct, note: '<p>Bio of ' + acct + '</p>', avatar: '' }, ...(emissary ? { emissary } : {}) });

  test('a staff pick with no Emissary extension says so instead of showing the bio', async ({ page }) => {
    mockEmissary(page, { ...happy(), 'GET /api/v2/suggestions': ok([pick('f1', 'frida', ['featured']), pick('f2', 'gus', ['friends_of_friends']), pick('f3', 'hana', ['most_followed']), pick('f4', 'ivo', ['bogus'])]) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Staff pick on emissary.test')).toHaveCount(1);
    await expect(page.getByText('Followed by people you follow')).toBeVisible();
    await expect(page.getByText('Popular across the fediverse')).toBeVisible();
    await expect(page.getByText('Bio of frida')).toHaveCount(0);
    // A source the page does not know is ignored, so that row keeps the bio
    await expect(page.getByText('Bio of ivo')).toBeVisible();
  });

  test('a staff pick with a reason from the server keeps the reason and adds the staff pick fact', async ({ page }) => {
    mockEmissary(page, { ...happy(), 'GET /api/v2/suggestions': ok([pick('f1', 'frida', ['featured'], { reason: 'Related to your interest in #photography', interests: ['photography'] })]) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Related to your interest in #photography')).toBeVisible();
    await expect(page.getByText('Staff pick on emissary.test')).toHaveCount(1);
    await expect(page.getByText('Bio of frida')).toHaveCount(0);
  });

  // The credit for FediDB lives in Settings > About only, so a server reason that names it is not shown.
  test('a server reason that names FediDB is not shown, and the row falls back to the other reasons', async ({ page }) => {
    mockEmissary(page, { ...happy(), 'GET /api/v2/suggestions': ok([
      pick('f1', 'frida', ['most_followed'], { reason: 'Popular via FediDB' }),
      pick('f2', 'gus', [], { reason: 'Seen on Fedi-DB', interests: ['writing'] }),
      pick('f3', 'hana', [], { reason: 'FEDI DB says so' }),
      pick('f4', 'ivo', [], { reason: 'Based on your interest in #writing' })]) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Popular across the fediverse')).toBeVisible();
    await expect(page.getByText('Based on your interest in #writing')).toHaveCount(2);
    await expect(page.getByText('Bio of hana')).toBeVisible();
    await expect(page.getByText('Bio of ivo')).toHaveCount(0);
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/fedi[\s._-]*db/i);
  });

  test('a starter pack reason that names FediDB is not shown either', async ({ page }) => {
    const p = { ...packs()[0], description: 'Essays worth the time.', reason: 'Popular on FediDB' };
    mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': ok([p]) });
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByText('Essays worth the time.')).toBeVisible();
    expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/fedi[\s._-]*db/i);
  });
});
