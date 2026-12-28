import { test, expect } from '@playwright/test';
import { isolate, logic, button } from './helpers.mjs';
import { TOKEN, QWERTY } from './mock-emissary.js';

// Where finishing the onboarding leads, and what a link that carries a token in its address is told. The production page is the
// default on 127.0.0.1 (no flags in the address). Nothing leaves the machine: isolate() refuses every other host.
const IGNORED = "That link's sign-in data was ignored for your safety. Sign in again.";
const notice = page => page.locator('[data-notice]');

test.beforeEach(async ({ page }) => { await isolate(page); });

const signedIn = page => page.addInitScript(([host, t]) => {
  try {
    if (sessionStorage.getItem('test-seeded')) return;
    sessionStorage.setItem('test-seeded', '1');
    sessionStorage.setItem('qwerty-live-host', host);
    sessionStorage.setItem('qwerty-live-token', JSON.stringify({ o: host, t, sc: 'read write', x: Date.now() + 3600000 }));
  } catch (e) { /* no storage */ }
}, [QWERTY, TOKEN]);

// finish() sets location.href, so the evaluate may be cut off by the navigation it starts.
const finish = page => logic(page, l => { l.finish(); return 0; }).catch(() => {});

test.describe('where finishing leads', () => {
  test('in production it is the Newsfeed page, not the demo shell, and no choices or account travel in the address', async ({ page }) => {
    await signedIn(page);
    await page.route(QWERTY + '/**', route => route.abort());
    await page.goto('/Onboarding.dc.html?theme=md&mode=dim');
    // Already signed in, so the page opens at the account and not at the welcome page
    await expect(button(page, 'Skip')).toBeVisible();
    const hits = [];
    page.on('framenavigated', f => { if (f === page.mainFrame()) hits.push(f.url()); });
    await finish(page);
    await page.waitForURL(/\/AniF7v4%20Newsfeed\.dc\.html\?/);
    const u = new URL(page.url());
    expect(u.pathname).toBe('/AniF7v4%20Newsfeed.dc.html');
    expect(u.searchParams.get('theme')).toBe('md');
    expect([...u.searchParams.keys()].sort()).toEqual(['mode', 'theme']);
    expect(hits.some(h => new URL(h).pathname === '/AniF7v4.dc.html')).toBe(false);
    expect(page.url()).not.toContain(TOKEN);
  });

  test('on a design review host (?demo=1) it still goes to the demo shell with the choices', async ({ page }) => {
    await page.goto('/Onboarding.dc.html?demo=1&theme=ios&step=done');
    await expect(page.getByText(/You’re all set/)).toBeVisible();
    await finish(page);
    await page.waitForURL(/\/AniF7v4\.dc\.html\?theme=ios&mode=/);
    expect(new URL(page.url()).searchParams.get('me')).toBeTruthy();
  });

  test('in developer mode (?live=) it still goes to the demo shell', async ({ page }) => {
    await page.goto('/Onboarding.dc.html?live=' + encodeURIComponent('https://emissary.test') + '&theme=ios');
    await expect(page.getByRole('button').first()).toBeVisible();
    await finish(page);
    await page.waitForURL(/\/AniF7v4\.dc\.html\?theme=ios/);
  });
});

test.describe('a token in the address of the sign-in page', () => {
  test('is dropped, said so in one plain line, and kept out of the address and storage', async ({ page }) => {
    await page.goto('/Onboarding.dc.html#token=' + TOKEN);
    await expect(notice(page)).toHaveText(IGNORED);
    expect(page.url()).not.toContain(TOKEN);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage) + JSON.stringify(localStorage))).not.toContain(TOKEN);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    await expect(button(page, 'Get started')).toBeVisible();
  });

  test('access_token in the fragment is handled the same way, and a reload does not repeat the message', async ({ page }) => {
    await page.goto('/Onboarding.dc.html#access_token=' + TOKEN + '&token_type=Bearer');
    await expect(notice(page)).toHaveText(IGNORED);
    await page.reload();
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });

  test('through the entry page the message is still there on the page the visitor lands on', async ({ page }) => {
    await page.goto('/index.html#access_token=' + TOKEN);
    await page.waitForURL(/\/Onboarding\.dc\.html$/);
    await expect(notice(page)).toHaveText(IGNORED);
    expect(page.url()).not.toContain(TOKEN);
  });

  test('a plain visit shows no message', async ({ page }) => {
    await page.goto('/Onboarding.dc.html');
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  });

  test('a flag left behind is not shown later (it is only good for the next page)', async ({ page }) => {
    await page.addInitScript(() => { try { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); sessionStorage.setItem('qwerty-link-ignored', String(Date.now() - 600000)); } } catch (e) { /* no storage */ } });
    await page.goto('/Onboarding.dc.html');
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-link-ignored'))).toBeNull();
  });

  test('the message does not replace a signed-in person\'s token', async ({ page }) => {
    await signedIn(page);
    await page.route(QWERTY + '/**', route => route.abort());
    await page.goto('/Onboarding.dc.html#token=tok_SOMEONEELSE9999');
    await expect(notice(page)).toHaveText(IGNORED);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t)).toBe(TOKEN);
  });

  test('a design review page (?demo=1) says nothing, since it never used a session', async ({ page }) => {
    await page.goto('/Onboarding.dc.html?demo=1#token=' + TOKEN);
    await expect(page.getByRole('button').first()).toBeVisible();
    expect(page.url()).not.toContain(TOKEN);
    await expect(page.getByText(IGNORED)).toHaveCount(0);
  });
});
