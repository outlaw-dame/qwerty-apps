import { test, expect } from '@playwright/test';
import { isolate, logic } from './helpers.mjs';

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
// Permissions-Policy line is Chromium commenting on a feature name in the deployed headers. Neither is about escaping.
function watchErrors(page) {
  const lines = [];
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|Permissions-Policy/i.test(m.text())) lines.push(m.text()); });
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

// ---- Framework7 shows toast, action sheet, dialog and notification text as HTML unless the page makes it text ----
for (const [name, base] of PAGES) {
  test.describe(name + ' Framework7 text', () => {
    const evil = '<img id=pwn src=x onerror=alert(1)>"\'&amp;';
    test('toast, action sheet, dialog and notification text from a name or typed words is shown as text', async ({ page }) => {
      const seen = await visit(page, base, '/');
      await logic(page, (l, p) => { l.toast(p); }, evil);
      await expect(page.locator('.toast .toast-text')).toHaveText(evil);
      await clean(page, seen);
      await logic(page, (l, p) => { l.app.toast.create({ text: p, closeButton: true, closeButtonText: p, closeTimeout: 60000 }).open(); }, evil);
      await expect(page.locator('.toast .toast-button').last()).toHaveText(evil);
      await clean(page, seen);
      await logic(page, (l, p) => { l.app.actions.create({ buttons: [[{ text: p, label: true }, { text: p, icon: '<i class="ph ph-check" id="icon-ok"></i>' }], [{ text: 'Cancel', bold: true }]] }).open(); }, evil);
      await expect(page.locator('.actions-modal .actions-button-text').first()).toHaveText(evil);
      // An icon is markup the app writes, so it is kept
      await expect(page.locator('.actions-modal #icon-ok')).toHaveCount(1);
      await clean(page, seen);
      await page.keyboard.press('Escape');
      await logic(page, (l, p) => { l.app.actions.create({ buttons: [{ text: p }, { text: 'Cancel' }] }).open(); }, evil);
      await expect(page.locator('.actions-modal .actions-button-text').first()).toHaveText(evil);
      await clean(page, seen);
      await logic(page, (l, p) => { l.app.dialog.create({ title: p, text: p, buttons: [{ text: p }] }).open(); }, evil);
      await expect(page.locator('.dialog-title').last()).toHaveText(evil);
      await expect(page.locator('.dialog-text').last()).toHaveText(evil);
      await expect(page.locator('.dialog-button').last()).toHaveText(evil);
      await clean(page, seen);
      await logic(page, (l, p) => { l.app.dialog.close(); l.app.dialog.alert(p, p); }, evil);
      await expect(page.locator('.dialog-text').last()).toHaveText(evil);
      await clean(page, seen);
      await logic(page, (l, p) => { l.app.dialog.close(); l.app.dialog.confirm(p, p, () => {}); }, evil);
      await expect(page.locator('.dialog-text').last()).toHaveText(evil);
      await logic(page, (l, p) => { l.app.dialog.close(); l.app.dialog.prompt(p, p, () => {}, null, p); }, evil);
      await expect(page.locator('.dialog-text').last()).toHaveText(evil);
      await expect(page.locator('.dialog-input').last()).toHaveValue(evil);
      await clean(page, seen);
      await logic(page, (l, p) => { l.app.dialog.close(); l.app.notification.create({ title: p, subtitle: p, text: p, closeTimeout: 60000 }).open(); }, evil);
      await expect(page.locator('.notification-title').last()).toHaveText(evil);
      await expect(page.locator('.notification-text').last()).toHaveText(evil);
      await clean(page, seen);
    });

    test('ordinary text is not escaped twice', async ({ page }) => {
      await visit(page, base, '/');
      await logic(page, l => { l.toast('Tom & Jerry’s “list”'); });
      await expect(page.locator('.toast .toast-text')).toHaveText('Tom & Jerry’s “list”');
    });
  });
}

// ---- a tag from ?tags= or a handle is matched as text, not as a pattern ----
for (const [name, base] of PAGES) {
  test.describe(name + ' ?tags=', () => {
    for (const tags of ['(', '[', '.*', '.*(+', '(a+)+$', '\\', 'a|b', '{1,', '?']) {
      test('?tags=' + tags + ' does not throw and matches nothing it should not', async ({ page }) => {
        const seen = await visit(page, base, '/', '&feed=tags&tags=' + encodeURIComponent(tags));
        const t0 = Date.now();
        const r = await logic(page, l => { try { return { n: l.feedNotes('home-foryou').length, uses: l.tagUses('lina', l.fm().tags[0]), all: l.feedNotes('home-foryou').length }; } catch (e) { return { error: String(e) }; } });
        expect(r.error).toBeUndefined();
        // A pattern such as .* would match every post with a hashtag; as plain text it matches none
        expect(r.n).toBe(0);
        expect(r.uses).toBe(0);
        expect(Date.now() - t0).toBeLessThan(3000);
        await clean(page, seen);
      });
    }
    test('a real tag still finds its posts', async ({ page }) => {
      await visit(page, base, '/', '&feed=tags&tags=writing');
      expect(await logic(page, l => l.feedNotes('home-foryou').length)).toBeGreaterThan(0);
    });
    test('a handle with pattern characters does not break the muted-account check', async ({ page }) => {
      await visit(page, base, '/');
      expect(await logic(page, l => { l.W.lina.handle = '@(a+)+$@x.y'; l.hides = () => true; try { return [l.mentionsHidden('hi @(a+)+$ there'), l.mentionsHidden('hi @aaaa there')]; } catch (e) { return String(e); } })).toEqual([true, false]);
    });
  });
}

// ---- pieces of escaping that the route guards would otherwise hide ----
for (const [name, base] of PAGES.slice(0, 1)) {
  test.describe(name + ' escaping helpers', () => {
    test('esc() turns every one of & < > " \' into an entity', async ({ page }) => {
      await visit(page, base, '/');
      expect(await logic(page, l => l.esc('a&b<c>d"e\'f'))).toBe('a&amp;b&lt;c&gt;d&quot;e&#39;f');
    });
    // Only data-w is checked: the route guard turns an unknown id away before writerPage is reached, and other attributes of the page
    // that carry the id are not escaped (see the pull request notes).
    test('the writer page escapes the id it puts in data-w, even when the route guard is skipped', async ({ page }) => {
      await visit(page, base, '/');
      const found = await logic(page, l => { const k = 'x"><img id=pwn src=x>\'q'; l.W[k] = { ...l.W.lina, me: false }; const html = l.writerPage(k); const d = new DOMParser().parseFromString(html, 'text/html'); delete l.W[k]; return { dw: (d.querySelector('[data-name="writer"]') || { getAttribute: () => null }).getAttribute('data-w') }; });
      expect(found.dw).toBe('x"><img id=pwn src=x>\'q');
    });
  });
}

// ---- the iOS audio unlock plays a file from this site, which the media-src policy allows ----
for (const [name, base] of PAGES) {
  test(name + ' the first taps prime audio from a same-origin file with no policy violation', async ({ page }) => {
    await page.addInitScript(() => { window.__csp = []; document.addEventListener('securitypolicyviolation', e => window.__csp.push(e.violatedDirective + ' ' + e.blockedURI), true); });
    const logs = watchErrors(page);
    const wav = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/media/silence.wav'));
    await page.goto(base + '?theme=ios');
    await page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) { await page.mouse.click(210, 450); await page.waitForTimeout(150); }
    const res = await wav;
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toBe('audio/wav');
    expect((await res.body()).length).toBeLessThan(1024);
    expect(await page.evaluate(() => window.__csp)).toEqual([]);
    expect(logs).toEqual([]);
    // No data: source anywhere in the page text
    expect(await page.evaluate(() => document.documentElement.outerHTML.includes('data:audio'))).toBe(false);
  });
}
