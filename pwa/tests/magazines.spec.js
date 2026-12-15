import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isolate } from './helpers.mjs';

const pwa = name => readFileSync(fileURLToPath(new URL('../' + name, import.meta.url)), 'utf8');
const FILES = ['AniF7v4.dc.html', 'AniF7v4 Newsfeed.dc.html'];

// Flipboard magazines are ActivityPub Groups named @<magazine>-<curator>@flipboard.com. This is a
// fixed copy of what mastodon.social returned for them, so the checks need no network.
const TRAVEL = {
  fbtvtips: { handle: '@travel-tips-AfarMedia@flipboard.com', curator: '@AfarMedia@flipboard.com', since: 'December 2023' },
  fbtvplaces: { handle: '@the-places-cntraveler@flipboard.com', curator: '@cntraveler@flipboard.com', since: 'November 2023' },
  fbtvguides: { handle: '@travel-guides-travelleisure@flipboard.com', curator: '@travelleisure@flipboard.com', since: 'November 2023' },
  fbtvnews: { handle: '@travel-euronews@flipboard.com', curator: '@euronews@flipboard.com', since: 'December 2023' }
};

// The W table rows of the two app files that are magazines, keyed by W key.
function magazineRows(src) {
  const rows = {};
  for (const m of src.matchAll(/^ {4}(\w+): \{ name: '((?:[^'\\]|\\.)*)'[^\n]*\bmag: true\b[^\n]*\}/gm)) rows[m[1]] = m[0];
  return rows;
}
const field = (row, name) => (row.match(new RegExp('\\b' + name + ": '((?:[^'\\\\]|\\\\.)*)'")) || [])[1];

test.describe('magazine data in the app files', () => {
  for (const f of FILES) {
    test(f + ': every magazine has the full set of fields', () => {
      const rows = magazineRows(pwa(f));
      expect(Object.keys(rows)).toEqual(expect.arrayContaining(['fbfedi', 'fbaieco', ...Object.keys(TRAVEL)]));
      for (const [k, row] of Object.entries(rows)) {
        expect(row, k).toMatch(/\bflipboard: true\b/);
        expect(row, k).toMatch(/\bnoFeaturePolicy: true\b/);
        expect(row, k).toMatch(/\bregular: true\b/);
        expect(field(row, 'handle'), k).toMatch(/^@[\w.-]+-[\w.]+@flipboard\.com$/);
        // The curator is a key of an account we draw, or a handle shown as text
        expect(row.match(/\bcurator: '(\w+)'/) || field(row, 'curatorHandle'), k).toBeTruthy();
        const handle = field(row, 'curatorHandle');
        if (handle) expect(handle, k).toMatch(/^@\w+@flipboard\.com$/);
        // A bio must be plain text: no markup, no tracking of any kind
        expect(field(row, 'bio'), k).not.toMatch(/[<>]/);
      }
    });

    test(f + ': every Flipboard account, curators included, is marked as having no feature policy', () => {
      const rows = [...pwa(f).matchAll(/^ {4}\w+: \{ name: [^\n]*\bflipboard: true\b[^\n]*\}/gm)].map(m => m[0]);
      expect(rows.length).toBeGreaterThanOrEqual(7);
      for (const row of rows) expect(row, field(row, 'handle')).toMatch(/\bnoFeaturePolicy: true\b/);
    });

    test(f + ': the travel magazines carry real handles, curators and creation dates', () => {
      const rows = magazineRows(pwa(f));
      for (const [k, want] of Object.entries(TRAVEL)) {
        expect(field(rows[k], 'handle'), k).toBe(want.handle);
        expect(field(rows[k], 'curatorHandle'), k).toBe(want.curator);
        expect(field(rows[k], 'since'), k).toBe(want.since);
        // the curator named in the handle is the last part of the magazine name
        expect(want.handle.toLowerCase().includes('-' + want.curator.split('@')[1].toLowerCase() + '@'), k).toBe(true);
      }
    });
  }

  test('the two app files describe the same magazines', () => {
    expect(magazineRows(pwa(FILES[1]))).toEqual(magazineRows(pwa(FILES[0])));
  });
});

test.describe('magazines in Onboarding', () => {
  const src = pwa('Onboarding.dc.html');
  const mags = [...src.matchAll(/^ {4}\{ k: "(fbmag_\w+)"[^\n]*\bmag: true\b[^\n]*pub: "([^"]+)"[^\n]*\},?$/gm)].map(m => ({ k: m[1], pub: m[2], row: m[0] }));
  const MAGS = new Set([...src.match(/MAGS = new Set\(\[([^\]]*)\]\)/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]));

  test('every magazine account is in MAGS and every MAGS handle has an account', () => {
    expect(mags.map(m => m.pub).sort()).toEqual([...MAGS].sort());
    expect(mags).toHaveLength(6);
  });

  test('every magazine is a Flipboard account and sits in at least one Flipboard pack', () => {
    for (const m of mags) {
      expect(m.row, m.k).toMatch(/\bfb: true\b/);
      const packs = [...src.matchAll(/^ {4}\{ id: "(fb_\w+)"[^\n]*\bwho: \[([^\]]*)\]/gm)].filter(p => p[2].includes('"' + m.pub + '"'));
      expect(packs.length, m.k).toBeGreaterThan(0);
    }
  });

  test('the travel magazines match the app files (handle and Flipboard bio)', () => {
    const rows = magazineRows(pwa(FILES[0]));
    for (const [k, want] of Object.entries(TRAVEL)) {
      const m = mags.find(x => x.pub === want.handle);
      expect(m, k).toBeTruthy();
      expect(m.row, k).toContain('Magazine by ' + want.curator + '.');
      expect(m.row, k).toContain('name: "' + field(rows[k], 'name') + '"');
      expect(m.row, k).toContain('av: "' + field(rows[k], 'avatar') + '"');
    }
  });
});

test.describe('magazines on screen', () => {
  test.beforeEach(async ({ page }) => {
    await isolate(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', '1'); } catch (e) {} });
  });

  for (const f of FILES) {
    test(f + ': a travel magazine profile shows the Magazine pill and its curator as text', async ({ page }) => {
      await page.goto('/' + encodeURI(f) + '?theme=ios');
      await page.waitForFunction(() => window.__aniF7);
      await page.evaluate(() => window.__aniF7.views.current.router.navigate('/writer/fbtvtips/'));
      const curated = page.getByText('Flipboard magazine · curated by').last();
      await expect(curated).toBeVisible();
      await expect(curated).toContainText('@AfarMedia@flipboard.com');
      // the curator is shown as text, never as a link to somewhere we have no page for
      await expect(curated.locator('a')).toHaveCount(0);
      await expect(page.locator('[title="Flipboard magazine"]:visible').first()).toHaveText('Magazine');
      await expect(page.getByText('Tips and ideas for travel enthusiasts.').last()).toBeVisible();
    });
  }
});
