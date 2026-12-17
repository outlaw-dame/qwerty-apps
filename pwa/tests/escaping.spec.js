import { test, expect } from '@playwright/test';
import { isolate } from './helpers.mjs';

// The app is served from the same origin as Emissary, so markup that reaches the DOM from a URL runs with the signed-in
// user's cookie. These tests open hostile routes and search terms on both Framework7 pages and check that the text is
// shown as text: no injected element, no dialog, no script error.
const PAGES = [['AniF7v4.dc.html', '/AniF7v4.dc.html'], ['Newsfeed', '/AniF7v4%20Newsfeed.dc.html']];

const PAYLOADS = {
  form: '<form id=pwn action=//evil.test><input name=x></form>',
  img: '<img id=pwn src=x onerror=alert(1)>',
  quotes: '"><svg id=pwn onload=alert(1)>\' onfocus=\'alert(1)',
  amp: 'a&amp;b&lt;i&gt;&#60;b&#62;'
};
const JS_URL = 'javascript:alert(1)';

// Anything the payloads above could create, or that carries an inline handler, inside the app.
const injected = page => page.evaluate(() => {
  const root = document.body;
  return [...root.querySelectorAll('#pwn, form[action*="evil"], img[src="x"], svg[onload], [onerror], [onfocus], a[href^="javascript:" i]')]
    .map(e => e.outerHTML.slice(0, 120));
});

// Script errors and console errors only. The "Failed to load resource" lines come from the blocked outside requests, and the
// Permissions-Policy line is Chromium commenting on a feature name in the deployed headers. The data:audio line is the audio
// unlock on the first tap being refused by the media-src policy. None of the three is about escaping.
function watchErrors(page) {
  const lines = [];
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|Permissions-Policy|data:audio\/wav/i.test(m.text())) lines.push(m.text()); });
  page.on('pageerror', e => lines.push(String(e.message)));
  return lines;
}

async function visit(page, base, route, extra = '') {
  const logs = watchErrors(page), dialogs = [];
  page.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  await page.goto(base + '?theme=ios' + extra + '&route=' + encodeURIComponent(route));
  await page.waitForTimeout(900);
  return { logs, dialogs };
}
const clean = async (page, { logs, dialogs }) => {
  expect(await injected(page)).toEqual([]);
  expect(dialogs).toEqual([]);
  expect(logs).toEqual([]);
};

test.beforeEach(async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', '1'); } catch (e) {} });
});

for (const [name, base] of PAGES) {
  test.describe(name, () => {
    for (const [kind, payload] of Object.entries(PAYLOADS)) {
      test('/tag/ with ' + kind + ' is shown as text', async ({ page }) => {
        const seen = await visit(page, base, '/tag/' + encodeURIComponent(encodeURIComponent(payload)) + '/');
        await clean(page, seen);
        const cur = page.locator('.page-current[data-name="tag"]');
        await expect(cur).toHaveCount(1);
        const shown = (await cur.locator('.navbar .title').textContent()).toLowerCase();
        expect(shown).toBe('#' + payload.toLowerCase());
        await expect(cur.locator('[data-empty]')).toContainText(payload.toLowerCase());
      });
    }

    test('/tag/ with a malformed percent escape does not throw', async ({ page }) => {
      const seen = await visit(page, base, '/tag/%25E0%25A4%25A/');
      await clean(page, seen);
    });

    test('search term from the URL is shown as text', async ({ page }) => {
      for (const payload of Object.values(PAYLOADS)) {
        const seen = await visit(page, base, '/search/?q=' + encodeURIComponent(payload));
        await clean(page, seen);
        await expect(page.locator('.page-current[data-name="search"] [data-search]')).toHaveValue(payload);
        await expect(page.locator('.page-current[data-name="search"] [data-results]')).toContainText(payload);
      }
    });

    test('search typed into the box is shown as text', async ({ page }) => {
      const seen = await visit(page, base, '/search/');
      const box = page.locator('.page-current[data-name="search"] [data-search]');
      await box.fill(PAYLOADS.img);
      await page.waitForTimeout(300);
      await clean(page, seen);
      await expect(page.locator('.page-current[data-name="search"] [data-results]')).toContainText(PAYLOADS.img);
    });

    for (const seg of ['writer', 'bio', 'article', 'note', 'edits', 'collection', 'recs']) {
      for (const [kind, payload] of Object.entries({ ...PAYLOADS, js: JS_URL })) {
        test('/' + seg + '/ with ' + kind + ' injects nothing', async ({ page }) => {
          const seen = await visit(page, base, '/' + seg + '/' + encodeURIComponent(payload) + '/');
          await clean(page, seen);
        });
      }
    }
  });
}

// Values that arrive as query parameters and end up in the signed-in user's own profile and the bot label.
test.describe('profile and bot parameters', () => {
  const evil = '<img id=pwn src=x onerror=alert(1)>';
  test('?me= name, handle, bio, publication and avatar are text', async ({ page }) => {
    const me = JSON.stringify({ name: 'Lina ' + evil, handle: '@l"' + evil, bio: evil, pub: evil, avatar: 'x" onerror="alert(1)' });
    const seen = await visit(page, PAGES[0][1], '/writer/lina/', '&me=' + encodeURIComponent(me));
    await clean(page, seen);
  });
  test('?me= with an avatar that is not an image address falls back to the initials', async ({ page }) => {
    await visit(page, PAGES[0][1], '/writer/lina/', '&me=' + encodeURIComponent(JSON.stringify({ name: 'Lina Sato', avatar: 'javascript:alert(1)' })));
    expect(await page.evaluate(() => [...document.querySelectorAll('img')].map(i => i.getAttribute('src')).filter(s => /^javascript:/i.test(s || '')))).toEqual([]);
  });
  for (const [name, base] of PAGES) {
    test(name + ' ?bot=1 operator name and contact are text', async ({ page }) => {
      const q = '&bot=1&botshow=name&botop=' + encodeURIComponent(evil) + '&botcontact=' + encodeURIComponent(evil);
      const seen = await visit(page, base, '/writer/lina/', q), { logs, dialogs } = seen;
      await clean(page, seen);
      await page.evaluate(() => { const el = document.querySelector('[data-act="bot"][data-w="lina"]'); if (el) el.click(); });
      await page.waitForTimeout(400);
      await clean(page, { logs, dialogs });
    });
  }
});
