import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isolate } from './helpers.mjs';
import { LIVE, TOKEN, mockEmissary } from './mock-emissary.js';

const src = name => readFileSync(fileURLToPath(new URL('../' + name, import.meta.url)), 'utf8');
const APPS = [['AniF7v4.dc.html', '/AniF7v4.dc.html?theme=ios'], ['AniF7v4 Newsfeed.dc.html', '/AniF7v4%20Newsfeed.dc.html?theme=ios']];
const CREDITS = '/api/v1/emissary/credits';
const FEDIDEVS = { id: 'fedidevs', name: 'fedidevs', url: 'https://fedidevs.com', note: 'Used to suggest starter packs.' };
const FEDIDB = { id: 'fedidb', name: 'FediDB', url: 'https://fedidb.org', license: 'CC BY 4.0', license_url: 'https://creativecommons.org/licenses/by/4.0/', note: 'Its public data is used to suggest popular accounts.' };

test.beforeEach(async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', '1'); } catch (e) {} });
});

// Profile (the avatar at the top) > gear > Settings > About. Four taps from the feed, nothing near onboarding or the cards.
async function openAbout(page) {
  await page.locator('a[href="/writer/lina/"]:visible').first().click();
  await page.locator('a[data-act="settings"]:visible').first().click();
  await page.locator('.page-current a[href="/settings/about/"]').click();
  const about = page.locator('.page-current [data-ob="about"]');
  await expect(about).toBeVisible();
  return about;
}

test.describe('the FediDB credit is not on cards or in feeds', () => {
  for (const [file] of APPS) {
    test(file + ': the source never writes "via FediDB"', () => {
      const s = src(file);
      expect(s).not.toMatch(/via\s+FediDB/i);
      // FediDB is named only in the credits list and in a comment about where it is credited
      const lines = s.split('\n').filter(l => /fedidb/i.test(l));
      expect(lines.filter(l => !/CREDITS_STATIC|Settings > About/.test(l))).toEqual([]);
    });
  }

  for (const [file, url] of APPS) {
    test(file + ': feeds and the Explore suggestions never say FediDB, and the popular-on-the-fediverse card is still there', async ({ page }) => {
      await page.goto(url);
      await expect(page.locator('[data-feed="home-subs"] article[data-note]').first()).toBeVisible();
      await page.locator('a[data-act="explore"]:visible').first().click();
      const card = page.locator('[data-sugcard="fbmike"]');
      await expect(card).toBeVisible();
      await expect(card).toContainText('Popular on the fediverse');
      await expect(card).toContainText('42.3k followers');
      await expect(card).not.toContainText(/FediDB/i);
      // Every card on the page, hidden tabs included
      const all = await page.locator('[data-sugcard]').evaluateAll(els => els.map(e => e.textContent).join('\n'));
      expect(all).not.toMatch(/FediDB/i);
      expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/FediDB/i);
    });
  }

  test('Onboarding never mentions FediDB', () => {
    expect(src('Onboarding.dc.html')).not.toMatch(/fedidb/i);
  });

  for (const [file] of APPS) {
    test(file + ': fedidevs is named only in the credits list and its comments', () => {
      const lines = src(file).split('\n').filter(l => /fedidevs/i.test(l));
      expect(lines.filter(l => !/CREDITS_STATIC|id: 'fedidevs'|Settings > About/.test(l))).toEqual([]);
    });
  }
});

test.describe('Settings > About > Data sources & credits', () => {
  for (const [file, url] of APPS) {
    test(file + ': the built-in list credits FediDB as plain text with safe links', async ({ page }) => {
      await page.goto(url);
      const about = await openAbout(page);
      await expect(about).toContainText('Data sources & credits');
      const row = about.locator('[data-credit="fedidb"]');
      await expect(row).toContainText('FediDB');
      await expect(row).toContainText('suggest popular accounts');
      await expect(row).toContainText('License: CC BY 4.0');
      const site = row.locator('a[href="https://fedidb.org"]'), lic = row.locator('a[href="https://creativecommons.org/licenses/by/4.0/"]');
      for (const a of [site, lic]) {
        await expect(a).toHaveCount(1);
        await expect(a).toHaveAttribute('rel', 'noopener noreferrer');
        await expect(a).toHaveAttribute('target', '_blank');
      }
      await expect(site).toHaveText('fedidb.org');
      await expect(lic).toHaveText('CC BY 4.0');
      expect(await row.locator('a').count()).toBe(2);
      expect(await about.locator('img, script, iframe').count()).toBe(0);
    });
  }

  for (const [file, url] of APPS) {
    test(file + ': the built-in list credits fedidevs with a plain address and a safe link', async ({ page }) => {
      await page.goto(url);
      const about = await openAbout(page);
      const row = about.locator('[data-credit="fedidevs"]');
      await expect(row).toContainText('fedidevs');
      await expect(row).toContainText('Used to suggest starter packs.');
      await expect(row).toContainText('fedidevs.com');
      const site = row.locator('a[href="https://fedidevs.com"]');
      await expect(site).toHaveCount(1);
      await expect(site).toHaveText('fedidevs.com');
      await expect(site).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(site).toHaveAttribute('target', '_blank');
      expect(await row.locator('a').count()).toBe(1);
      await expect(row).not.toContainText('License');
    });
  }

  test('without live= the page never asks a server for credits', async ({ page }) => {
    const calls = mockEmissary(page, {});
    await page.goto(APPS[1][1]);
    await openAbout(page);
    await page.waitForTimeout(400);
    expect(calls).toHaveLength(0);
  });
});

test.describe('credits in live mode', () => {
  const live = (extra = '') => APPS[1][1] + '&live=' + encodeURIComponent(LIVE) + extra;
  const confirmed = page => page.addInitScript(([k, v]) => { try { sessionStorage.setItem(k, v); } catch (e) {} }, ['qwerty-live-host', LIVE]);

  test('the confirmed server\'s list replaces the built-in one, with no token sent', async ({ page }) => {
    await confirmed(page);
    const calls = mockEmissary(page, {
      ['GET ' + CREDITS]: () => ({ json: [
        { id: 'osm', name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', license: 'ODbL', license_url: 'https://opendatacommons.org/licenses/odbl/', note: 'Place names.' },
        FEDIDB, FEDIDEVS] }),
      ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] })
    });
    await page.goto(live('#token=' + TOKEN));
    const about = await openAbout(page);
    await expect(about.locator('[data-credit="osm"]')).toContainText('OpenStreetMap');
    await expect(about.locator('[data-credit="osm"] a[href="https://opendatacommons.org/licenses/odbl/"]')).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(about.locator('[data-credit="fedidb"]')).toContainText('CC BY 4.0');
    await expect(about.locator('[data-credit="fedidevs"] a[href^="https://fedidevs.com"]')).toHaveAttribute('rel', 'noopener noreferrer');
    const mine = calls.filter(c => c.path === CREDITS);
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every(c => c.auth === '' && c.method === 'GET')).toBe(true);
    expect(mine.map(c => c.url).join('\n')).not.toContain(TOKEN);
  });

  test('hostile entries are cut down to plain text and http(s) links', async ({ page }) => {
    await confirmed(page);
    mockEmissary(page, {
      ['GET ' + CREDITS]: () => ({ json: [
        { id: 'x', name: '<img src=x onerror="window.__pwned=1">Evil', url: 'javascript:alert(1)', license: '<b>MIT</b>', license_url: 'data:text/html,hi', note: '<script>window.__pwned=1</script>fine' },
        { id: 'y', name: '', url: 'https://nameless.example' },
        { id: 'z', name: 'Creds', url: 'https://user:pw@creds.example/' }] }),
      ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] })
    });
    await page.goto(live());
    const about = await openAbout(page);
    const row = about.locator('[data-credit="x"]');
    await expect(row).toContainText('Evil');
    await expect(row.locator('a')).toHaveCount(0);
    await expect(about.locator('[data-credit="y"]')).toHaveCount(0);
    await expect(about.locator('[data-credit="z"] a')).toHaveCount(0);
    await expect(about.locator('img, script, b')).toHaveCount(0);
    expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  });

  test('a failing or malformed answer keeps the built-in FediDB credit', async ({ page }) => {
    await confirmed(page);
    mockEmissary(page, { ['GET ' + CREDITS]: () => ({ status: 500, json: {} }), ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] }) });
    await page.goto(live());
    const about = await openAbout(page);
    await expect(about.locator('[data-credit="fedidb"]')).toContainText('FediDB');
    await expect(about.locator('[data-credit="fedidevs"]')).toContainText('fedidevs');
    await page.waitForTimeout(500);
    await expect(about.locator('[data-credit="fedidb"]')).toBeVisible();
  });

  test('a 401 from the public credits call does not drop the saved token', async ({ page }) => {
    await confirmed(page);
    const calls = mockEmissary(page, { ['GET ' + CREDITS]: () => ({ status: 401, json: {} }), ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] }) });
    await page.goto(live('#token=' + TOKEN));
    const about = await openAbout(page);
    await expect.poll(() => calls.filter(c => c.path === CREDITS).length).toBeGreaterThan(0);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toContain(TOKEN);
    await expect(page.locator('[data-lf-bar]').getByLabel('Access token')).toHaveCount(0);
    await expect(page.getByText('The saved token was removed')).toHaveCount(0);
    await expect(about.locator('[data-credit="fedidb"]')).toBeVisible();
  });

  test('at most 20 entries are kept', async ({ page }) => {
    await confirmed(page);
    mockEmissary(page, { ['GET ' + CREDITS]: () => ({ json: Array.from({ length: 30 }, (_, i) => ({ id: 'c' + i, name: 'Source ' + i })) }), ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] }) });
    await page.goto(live());
    const about = await openAbout(page);
    await expect(about.locator('[data-credit="c0"]')).toBeVisible();
    await expect(about.locator('[data-credit]')).toHaveCount(20);
    await expect(about.locator('[data-credit="c19"]')).toBeVisible();
    await expect(about.locator('[data-credit="c20"]')).toHaveCount(0);
  });

  test('the built-in fedidevs entry is a fallback only: a server list without it does not show it', async ({ page }) => {
    await confirmed(page);
    mockEmissary(page, { ['GET ' + CREDITS]: () => ({ json: [FEDIDB] }), ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] }) });
    await page.goto(live());
    const about = await openAbout(page);
    await expect(about.locator('[data-credit="fedidb"]')).toBeVisible();
    await expect(about.locator('[data-credit="fedidevs"]')).toHaveCount(0);
  });

  test('request() with auth: false never reports a 401 or 403 as a refused token', async ({ page }) => {
    const calls = mockEmissary(page, { 'GET /api/v1/emissary/credits': (c, n) => ({ status: n === 1 ? 401 : 403, json: {} }) });
    await page.goto(APPS[1][1]);
    const out = await page.evaluate(async origin => {
      const seen = [], r = [];
      for (let i = 0; i < 2; i++) {
        try { await QwertyLive.request({ origin, token: 'tok_should_stay_12345' }, '/api/v1/emissary/credits', { auth: false, tries: 1, onAuthFail: (s, t) => seen.push([s, t]) }); r.push('ok'); } catch (e) { r.push(e.status); }
      }
      return { seen, r };
    }, LIVE);
    expect(out).toEqual({ seen: [], r: [401, 403] });
    expect(calls.map(c => c.auth)).toEqual(['', '']);
  });

  test('a public call that is not a GET is refused before anything is sent', async ({ page }) => {
    const calls = mockEmissary(page, {});
    await page.goto(APPS[1][1]);
    const out = await page.evaluate(async origin => {
      const r = {};
      for (const method of ['POST', 'DELETE']) {
        try { await QwertyLive.request({ origin, token: '' }, '/api/v1/emissary/credits', { auth: false, method, tries: 1 }); r[method] = 'sent'; } catch (e) { r[method] = 'refused'; }
      }
      return r;
    }, LIVE);
    expect(out).toEqual({ POST: 'refused', DELETE: 'refused' });
    expect(calls).toHaveLength(0);
  });

  test('an unconfirmed server is not asked at all', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + CREDITS]: () => ({ json: [] }) });
    await page.goto(live());
    await page.evaluate(() => sessionStorage.removeItem('qwerty-live-host'));
    await page.reload();
    await openAbout(page);
    await page.waitForTimeout(400);
    expect(calls.filter(c => c.path === CREDITS)).toHaveLength(0);
  });

  test('a server that names no sources shows none, instead of the built-in list', async ({ page }) => {
    await confirmed(page);
    mockEmissary(page, { ['GET ' + CREDITS]: () => ({ json: [] }), ['GET /api/v1/emissary/timelines/home']: () => ({ json: [] }) });
    await page.goto(live());
    const about = await openAbout(page);
    await expect(about).toContainText('No outside data sources to credit.');
    await expect(about.locator('[data-credit]')).toHaveCount(0);
  });
});
