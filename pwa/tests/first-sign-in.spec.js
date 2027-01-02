import { test, expect } from '@playwright/test';
import { isolate, button, heading } from './helpers.mjs';
import { APP, status, page as pg, accountApi, qwertyServer } from './mock-emissary.js';

// The whole way in for someone new to this device, with nothing seeded: sign in, set up, read. The other Newsfeed tests start
// with `qwerty-onboarded` already set, which is how a loop between the feed and the sign-in went unnoticed.
const PLAIN = '/api/v1/timelines/home';
const OB = 'http://127.0.0.1:8099/Onboarding.dc.html';
const live = page => page.locator('[data-lf="subs"] [data-lf-id]');

test.beforeEach(async ({ page }) => { await isolate(page); });

// qwertysns.com as it is today: the plain home timeline, and 404 for the routes only our own Emissary has.
async function signIn(page) {
  const api = accountApi({ display_name: 'Mara' });
  const srv = await qwertyServer(page, { routes: { ...api.routes, ['GET ' + PLAIN]: () => pg([status(2), status(1)]) } });
  await page.goto(OB);
  await button(page, /I already have an account/).click();
  await button(page, 'Continue to qwertysns.com to sign in').click();
  await expect(page.getByText('You’re signed in as @mara@qwertysns.com.')).toBeVisible();
  return { ...srv, api };
}
async function onFeed(page) {
  await page.waitForURL(/AniF7v4%20Newsfeed\.dc\.html/);
  await expect(live(page)).toHaveCount(2);
  // Long enough for the page to have opened the onboarding, had it wanted to
  await page.waitForTimeout(800);
  await expect(page.locator('iframe')).toHaveCount(0);
  expect(page.url()).toMatch(/AniF7v4%20Newsfeed\.dc\.html/);
}

test('a first sign-in can skip setup and lands on the live feed, with one sign-in and no frame', async ({ page }) => {
  const { o } = await signIn(page);
  await expect(heading(page)).toHaveText('Welcome, Mara.');
  await button(page, 'Set Up Later').click();
  await onFeed(page);
  expect(o.authorizes).toHaveLength(1);
});

test('a first sign-in goes through every setup step, then to the live feed', async ({ page }) => {
  const { o } = await signIn(page);
  await button(page, 'Continue').click();
  const seen = [];
  for (let i = 0; i < 5; i++) {
    const h = await heading(page).innerText();
    seen.push(h);
    await button(page, 'Set Up Later').click();
    await expect(heading(page)).not.toHaveText(h);
  }
  expect(new Set(seen).size).toBe(5);
  expect(seen).toContain('About you');
  await expect(heading(page)).toHaveText('You’re all set, Mara.');
  // Nothing of the demo account shows on the card
  await expect(page.getByText(/occasional essayist|Lina Sato/)).toHaveCount(0);
  await button(page, 'Start reading').click();
  await onFeed(page);
  expect(o.authorizes).toHaveLength(1);
});

test('signing in again on a device that is set up is short, and setup is still offered', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', JSON.stringify({ 'qwertysns.com/me1': 'd' })); } catch (e) { /* no storage */ } });
  await signIn(page);
  await expect(heading(page)).toHaveText('Welcome back, Mara.');
  await expect(button(page, 'Go Through Setup')).toBeVisible();
  await button(page, 'Start reading').click();
  await onFeed(page);
});

test('Go Through Setup opens the first setup step', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('qwerty-onboarded', JSON.stringify({ 'qwertysns.com/me1': 'd' })); } catch (e) { /* no storage */ } });
  await signIn(page);
  await button(page, 'Go Through Setup').click();
  await expect(button(page, 'Set Up Later')).toBeVisible();
  await expect(heading(page)).not.toHaveText(/Welcome/);
});

test('a first visit to the Newsfeed without a sign-in goes to the onboarding page itself, not a frame', async ({ page }) => {
  await page.goto('/AniF7v4%20Newsfeed.dc.html');
  await page.waitForURL(/\/Onboarding\.dc\.html$/);
  await expect(button(page, 'Get started')).toBeVisible();
  await expect(page.locator('iframe, [data-frame-guard]')).toHaveCount(0);
});

test('on the live domain a first visit to the demo shell goes through the entry page to onboarding', async ({ page }) => {
  await page.route(APP + '/app/**', async route => {
    const u = new URL(route.request().url());
    const r = await fetch('http://127.0.0.1:8099/' + u.pathname.slice('/app/'.length));
    await route.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'text/plain', body: Buffer.from(await r.arrayBuffer()) });
  });
  await page.goto(APP + '/app/AniF7v4.dc.html');
  await page.waitForURL(APP + '/app/Onboarding.dc.html');
  await expect(button(page, 'Get started')).toBeVisible();
  await expect(page.locator('iframe, [data-frame-guard]')).toHaveCount(0);
});
