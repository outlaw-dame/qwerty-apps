import { test, expect } from '@playwright/test';
import { isolate } from './helpers.mjs';
import { LIVE, TOKEN, mockEmissary, packs, suggestions, watchConsole } from './mock-emissary.js';

const page_ = (step, extra = '') => `/Onboarding.dc.html?flow=a&theme=ios&step=${step}${extra}`;
const liveUrl = (step, extra = '') => page_(step, `&live=${encodeURIComponent(LIVE)}${extra}`) + '#token=' + TOKEN;

const ok = json => () => ({ status: 200, json });
const happy = () => ({ 'GET /api/v1/emissary/starter_packs': ok(packs()), 'GET /api/v2/suggestions': ok(suggestions()), 'POST /api/v1/accounts/:id/follow': c => ({ json: { id: c.path.split('/')[4], following: true, requested: false } }), 'DELETE /api/v1/suggestions/:id': ok({}), 'POST /api/v1/tags/:id/follow': ok({ name: 'x', following: true }) });

test.beforeEach(async ({ page }) => { await isolate(page); });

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
  test('collections come from the server, credited and linked, with the token in a header only', async ({ page }) => {
    const calls = mockEmissary(page, happy()), logs = watchConsole(page);
    await page.goto(liveUrl('packs'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    await expect(page.getByText('Fediverse developers')).toBeVisible();
    await expect(page.getByText('Blogs on the Fediverse')).toHaveCount(0);
    await expect(page.getByText('Demo data', { exact: true })).toHaveCount(0);
    // Remote packs credit and link their source; both show their language and topic
    const link = page.getByRole('link', { name: 'Open on fedidevs.com' });
    await expect(link).toHaveAttribute('href', 'https://fedidevs.com/s/abc');
    await expect(link).toHaveAttribute('rel', /noopener/);
    await expect(page.getByText('1 accounts · fedidevs.com · Welsh')).toBeVisible();
    await expect(page.getByText('2 accounts · Collection on emissary.test · English')).toBeVisible();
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
    const calls = mockEmissary(page, { ...happy(), 'POST /api/v1/accounts/:id/follow': c => ({ json: { id: 'x', following: false, requested: c.path.includes('s2') } }) });
    await page.goto(liveUrl('creators'));
    await expect(page.getByText('Ruth Adeyemi')).toBeVisible();
    await expect(page.getByText('Recommended by The Slow Hour')).toBeVisible();
    await expect(page.getByText('Featured in 3 collections · 2 pinned posts · Listed in 1 directory · Opted in to discovery')).toBeVisible();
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
    const calls = mockEmissary(page, { ...happy(), 'GET /api/v1/emissary/starter_packs': (c, n) => (n === 1 ? { status: 429, json: {}, headers: { 'Retry-After': '1' } } : { json: packs() }), 'GET /api/v2/suggestions': () => ({ status: 401, json: { error: 'The access token is invalid' } }) });
    await page.goto(liveUrl('feed').replace('flow=a', 'flow=b'));
    await expect(page.getByText('Slow reading')).toBeVisible();
    expect(calls.filter(c => c.path === '/api/v1/emissary/starter_packs')).toHaveLength(2);
    expect(calls.filter(c => c.path === '/api/v2/suggestions')).toHaveLength(1);
    await expect(page.getByText(/Demo data: people\. The server refused the token/)).toBeVisible();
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
    await expect(page.getByText('Paste an access token')).toBeVisible();
    expect(seen).toHaveLength(0);
    expect(calls.length).toBeGreaterThan(0);
  });
});
