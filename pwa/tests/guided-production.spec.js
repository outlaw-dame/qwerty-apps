import { test, expect } from '@playwright/test';
import { isolate, logic, button, heading, toConnect } from './helpers.mjs';
import { LIVE, TOKEN, QWERTY, SIGNUP_PAGE, accountApi, mockEmissary, mockOAuth, qwertyServer, packs, suggestions, watchConsole } from './mock-emissary.js';

// The production page: no query at all, so it runs as the default (guided onboarding, qwerty.social only). qwerty.social is
// played by page.route, so nothing leaves the machine and the page itself is exactly what ships.
const OB = 'http://127.0.0.1:8099/Onboarding.dc.html';
const ME = { id: 'me1', username: 'mara', acct: 'mara', display_name: 'Mara Okafor', avatar: '', following_count: 12, followers_count: 3, statuses_count: 40 };
const API = {
  'GET /api/v1/accounts/verify_credentials': () => ({ json: ME }),
  'GET /api/v1/emissary/starter_packs': () => ({ json: packs() }),
  'GET /api/v2/suggestions': () => ({ json: suggestions() })
};
const SIGNED = 'You’re signed in as @mara@qwerty.social.';

test.beforeEach(async ({ page }) => { await isolate(page); });

const server = (page, { routes = {}, ...opts } = {}) => qwertyServer(page, { ...opts, routes: { ...API, ...routes } });

// Right after signing in the person is on About you. Leaving it alone sends nothing.
const skipAbout = async page => { await expect(heading(page)).toHaveText('About you'); await button(page, 'Set Up Later').click(); };
// The two public reads the instance step makes about qwerty.social itself are not part of signing in, and have their own tests (signin-gaps.spec.js).
const apiCalls = o => o.calls.filter(c => c.path.startsWith('/api/') && c.path !== '/api/v1/instance');

// Everything the developer token paste puts on the page. None of it may exist in production, whatever the page is saying.
// The About you step has a name, a bio and two picture pickers on purpose; they sit inside [data-profile] and are left out here.
async function expectNoTokenUi(page) {
  const outside = ':not([data-profile] *)';
  await expect(page.locator('input' + outside)).toHaveCount(0);
  await expect(page.locator('input[type=password]')).toHaveCount(0);
  await expect(page.getByLabel('Access token')).toHaveCount(0);
  await expect(page.getByPlaceholder('Access token')).toHaveCount(0);
  await expect(page.locator('textarea' + outside + ', input[type=text]' + outside)).toHaveCount(0);
  await expect(button(page, 'Connect')).toHaveCount(0);
  await expect(button(page, 'Yes, use this server')).toHaveCount(0);
  await expect(page.locator('[data-dev-note]')).toHaveCount(0);
  await expect(page.getByText(/Developer mode|Paste an access token|Your access token will be sent to/)).toHaveCount(0);
}

const CREATE = 'Continue to qwerty.social to create your account';
const SIGNIN = 'Continue to qwerty.social to sign in';

test.describe('your instance', () => {
  test('lists qwerty.social alone, with no way to type or search for another server', async ({ page }) => {
    await page.goto(OB);
    await button(page, 'Get started').click();
    await expect(heading(page)).toHaveText('What are you into?');
    await button(page, 'Set Up Later').click();
    await expect(heading(page)).toHaveText('Where your account lives');
    await expect(page.getByText('qwerty.social', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Home server', { exact: true })).toBeVisible();
    // Nothing the page cannot know: no member count, and no claim about who runs the server
    await expect(page.getByText(/48K|run by|qwerty\. team|Official/)).toHaveCount(0);
    // Nothing that takes a server name, and no other server anywhere on the step
    await expect(page.locator('input, textarea, [contenteditable]')).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByRole('searchbox')).toHaveCount(0);
    await expect(page.getByText(/Choose another server|Hide other servers|Search, or type a server/)).toHaveCount(0);
    await expect(page.getByText(/mastodon\.social|writers\.pub|joinmastodon/)).toHaveCount(0);
    await expect(page.getByText('Based on your choices')).toHaveCount(0);
    // The rules are there to read before agreeing
    await expect(page.getByText('qwerty.social rules')).toBeVisible();
    await expect(page.getByText('Be kind')).toBeVisible();
  });

  test('?servers=all does nothing outside demo mode, and brings the picker back in demo mode', async ({ page }) => {
    await page.goto(OB + '?servers=all');
    await button(page, 'Get started').click();
    await button(page, 'Set Up Later').click();
    await expect(page.getByText('Choose another server')).toHaveCount(0);
    await page.goto(OB + '?demo=1&servers=all&step=home&flow=b');
    await expect(page.getByText('Choose another server')).toBeVisible();
  });

  test('never calls anyone but this machine while you read the first steps', async ({ page }) => {
    const out = [];
    // The public reads about qwerty.social itself (what it says about its name, people and registration) are the only other calls.
    page.on('request', r => { const h = new URL(r.url()).hostname; if (!/^(127\.0\.0\.1|localhost)$/.test(h) && !['https://qwerty.social/api/v1/instance', 'https://qwerty.social/nodeinfo/2.0'].includes(r.url())) out.push(r.url()); });
    await toConnect(page);
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    expect(out).toEqual([]);
  });
});

test.describe('no token field in production', () => {
  test('there is no token input and no Connect button on any step before or after signing in', async ({ page }) => {
    await server(page);
    const none = () => expectNoTokenUi(page);
    await expect(page.locator('[data-live-bar]')).toHaveCount(0);
    await page.goto(OB); await none();
    await toConnect(page); await none();
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible(); await none();
  });

  // The strip at the top only shows when the page has something to say. These are the states where it does. In each one it must
  // be there (so the check is not passing on an empty page) and still carry no token field or Connect button.
  test('the status strip has no token field when the sign-in ended (401 while loading)', async ({ page }) => {
    await server(page, { routes: { 'GET /api/v1/emissary/starter_packs': () => ({ status: 401, json: { error: 'The access token is invalid' } }) } });
    await toConnect(page);
    await button(page, CREATE).click();
    await skipAbout(page);
    await expect(page.locator('[data-live-bar]')).toContainText('Your sign-in ended. Sign in again.');
    await expectNoTokenUi(page);
  });

  test('lists the server does not have are left out, with no demo people, no error and no token field', async ({ page }) => {
    await server(page, { routes: { ...API, 'GET /api/v1/emissary/starter_packs': () => ({ status: 404, json: { error: 'gone' } }), 'GET /api/v2/suggestions': () => ({ status: 404, json: { error: 'gone' } }) } });
    await toConnect(page);
    await button(page, CREATE).click();
    await skipAbout(page);
    await expect(page.getByText('Not available on qwerty.social').first()).toBeVisible();
    await expect(page.getByText(/Demo data/)).toHaveCount(0);
    await expect(page.getByText(/^Follow all/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^(Follow|Subscribe)$/ })).toHaveCount(0);
    await expectNoTokenUi(page);
  });

  test('the status strip has no token field when the server drops the token while the page is reloaded', async ({ page }) => {
    let known = true;
    await server(page, { routes: { ...API, 'GET /api/v1/accounts/verify_credentials': () => known ? { json: ME } : { status: 401, json: { error: 'The access token is invalid' } } } });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    await expectNoTokenUi(page);
    known = false;
    await page.reload();
    await expect(page.locator('[data-live-bar]')).toContainText('Your sign-in ended');
    await expectNoTokenUi(page);
  });

  test('a token in the address is dropped and not used', async ({ page }) => {
    const { o } = await server(page);
    await page.goto(OB + '#access_token=' + TOKEN + '&token_type=Bearer');
    await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
    expect(page.url()).not.toContain(TOKEN);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage) + JSON.stringify(localStorage))).not.toContain(TOKEN);
    expect(apiCalls(o)).toEqual([]);
  });

  test('?live= shows the developer notice and the token field, the production page does not', async ({ page }) => {
    mockEmissary(page, {});
    await page.addInitScript(([k, v]) => { try { sessionStorage.setItem(k, v); } catch (e) { /* no storage */ } }, ['qwerty-live-host', LIVE]);
    await page.goto(OB + '?live=' + encodeURIComponent(LIVE) + '&step=packs&flow=b');
    await expect(page.getByText('Developer mode: token paste. Not used in production.')).toBeVisible();
    await expect(page.getByLabel('Access token')).toBeVisible();
    await expect(button(page, 'Connect')).toBeVisible();
    await page.goto(OB);
    await expect(page.getByText('Developer mode')).toHaveCount(0);
    await expect(page.getByLabel('Access token')).toHaveCount(0);
  });
});

test.describe('the logo', () => {
  test('the welcome screen shows the qwerty. logo from this repo, and it loads', async ({ page }) => {
    await page.goto(OB);
    const img = page.getByRole('img', { name: 'qwerty.' });
    await expect(img).toBeVisible();
    expect(await img.getAttribute('src')).toBe('media/logo.svg');
    await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth)).toBeGreaterThan(0);
  });
});

test.describe('the hand-off', () => {
  test('Get started sends the person to qwerty.social with code, S256, state, read write and this page as the client', async ({ page }) => {
    const { o, registers } = await server(page);
    await toConnect(page);
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    await expect(page.getByText('You’ll create your account on qwerty.social, a separate server this app signs in to.')).toBeVisible();
    await expect(page.getByText(/never sees your password/)).toBeVisible();
    // Not a promise that sign-up resumes by itself
    await expect(page.getByText(/resume|automatically/i)).toHaveCount(0);
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    // Create account lands on sign-up first, which hands back to the same authorize request
    expect(registers).toHaveLength(1);
    expect(o.authorizes).toHaveLength(1);
    const q = o.authorizes[0];
    expect(Object.keys(q).sort()).toEqual(['client_id', 'code_challenge', 'code_challenge_method', 'redirect_uri', 'response_type', 'scope', 'state']);
    expect(q.response_type).toBe('code');
    expect(q.code_challenge_method).toBe('S256');
    expect(q.code_challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(q.state).toMatch(/^[A-Za-z0-9_-]{22,}$/);
    expect(q.scope).toBe('read write');
    expect(q.redirect_uri).toBe(OB);
    expect(q.client_id).toBe('http://127.0.0.1:8099/oauth/client.json');
    expect(o.tokens).toHaveLength(1);
    expect(o.tokens[0].redirect_uri).toBe(OB);
  });

  test('Create account goes to sign-up with only the authorize request as next, and nothing else', async ({ page }) => {
    const { o, registers } = await server(page);
    // Whatever the page's own address carries, the sign-up address is built from the authorize request alone
    await toConnect(page, [], OB + '?next=%2F%2Fevil.example&redirect_uri=https%3A%2F%2Fevil.example#next=//evil.example');
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    expect(registers).toHaveLength(1);
    expect(registers[0]).toMatch(/^\/oauth\/authorize\?/);
    expect(registers[0]).not.toMatch(/evil/);
    // The authorize request the server saw after sign-up is the one the page made, with its own state and challenge
    expect(o.authorizes).toHaveLength(1);
    expect(new URLSearchParams(registers[0].split('?')[1]).get('state')).toBe(o.authorizes[0].state);
    // And the code it got back worked: the verifier from before the detour was still there
    expect(o.tokens).toHaveLength(1);
  });

  test('Sign in goes straight to authorize and never to sign-up', async ({ page }) => {
    const { o, registers } = await server(page);
    await page.goto(OB);
    await button(page, /I already have an account/).click();
    await button(page, SIGNIN).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    expect(registers).toEqual([]);
    expect(o.authorizes).toHaveLength(1);
  });

  test('Sign in uses the same hand-off with its own words', async ({ page }) => {
    const { o } = await server(page);
    await page.goto(OB);
    await button(page, /I already have an account/).click();
    await expect(heading(page)).toHaveText('Sign in');
    await expect(page.getByText('You’ll sign in on qwerty.social, which is where your account lives.')).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
    await button(page, SIGNIN).click();
    // Back, with the person's own name and handle from the server
    await expect(page.getByText(SIGNED)).toBeVisible();
    await expect(heading(page)).toHaveText('Welcome, Mara.');
    await expect(page.getByText('Signed in as @mara@qwerty.social.', { exact: true })).toBeVisible();
    await expect(page.getByText(SIGNED)).toBeVisible();
    await expect(page.getByText('12 people you follow')).toBeVisible();
    expect(o.authorizes).toHaveLength(1);
    expect(o.authorizes[0].code_challenge_method).toBe('S256');
  });

  test('the person’s interests survive the trip to qwerty.social', async ({ page }) => {
    await server(page);
    await toConnect(page, ['Essays', 'Books']);
    await button(page, CREATE).click();
    await skipAbout(page);
    await expect(heading(page)).toHaveText('Build your feed');
    await expect(page.getByText('Collections, publications and people picked for your interests.')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-ob-choices'))).toBe('{"t":["Essays","Books"],"c":false,"a":true}');
    expect(await page.evaluate(() => localStorage.getItem('qwerty-ob-choices'))).toBeNull();
  });
});

test.describe('the return', () => {
  test('a wrong state is refused with the message, nothing is traded, and the person stays on the step', async ({ page }) => {
    const { o } = await server(page, { how: 'wrong-state' });
    await toConnect(page);
    await button(page, CREATE).click();
    const alert = page.getByRole('alert');
    await expect(alert).toContainText('That sign-in could not be checked, so it was not used. Try again.');
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    expect(o.tokens).toEqual([]);
    expect(apiCalls(o)).toEqual([]);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    expect(page.url()).toBe(OB);
    // The message holds keyboard focus, and Try again is a real, visible button
    await expect(alert).toBeFocused();
    await expect(button(page, 'Try again')).toBeVisible();
    await expect(button(page, 'Continue without an account')).toHaveCount(0);
  });

  test('a wrong issuer is refused the same way', async ({ page }) => {
    const { o } = await server(page, { how: 'wrong-iss' });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByRole('alert')).toContainText('could not be checked');
    expect(o.tokens).toEqual([]);
  });

  test('cancelling on qwerty.social leaves two ways on: try again, or go on without an account', async ({ page }) => {
    const { o, ctl } = await server(page, { how: 'deny' });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByRole('alert')).toContainText('Sign-in was cancelled. Nothing was changed.');
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    expect(o.tokens).toEqual([]);
    // Try again goes out again, and this time the person says yes
    ctl.how = 'ok';
    await button(page, 'Try again').click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    expect(o.authorizes).toHaveLength(2);
    expect(o.authorizes[1].state).not.toBe(o.authorizes[0].state);
  });

  test('going on without an account uses demo lists and sends nothing to qwerty.social', async ({ page }) => {
    const { o } = await server(page, { how: 'deny' });
    await toConnect(page);
    await button(page, CREATE).click();
    await button(page, 'Continue without an account').click();
    await expect(heading(page)).toHaveText('Build your feed');
    await expect(page.getByText('You’re browsing without an account. Nothing you choose here is saved.')).toBeVisible();
    expect(apiCalls(o)).toEqual([]);
    expect(o.tokens).toEqual([]);
  });

  test('qwerty.social not answering the trade shows plain words and Try again, and does not loop', async ({ page }) => {
    const { o } = await server(page, { tokenStatus: 500 });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByRole('alert')).toContainText('Sign-in did not finish (500). Start again.');
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    await expect(button(page, 'Try again')).toBeVisible();
    await page.waitForTimeout(800);
    expect(o.tokens).toHaveLength(1);
    expect(o.authorizes).toHaveLength(1);
    expect(apiCalls(o)).toEqual([]);
  });

  test('a good sign-in loads collections and people with the Bearer token, and keeps the sign-in only in this site’s storage', async ({ page }) => {
    const lines = watchConsole(page), { o } = await server(page);
    await toConnect(page, ['Essays']);
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    await skipAbout(page);
    await expect(page.getByText('Slow reading').first()).toBeVisible();
    const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t);
    expect(token).toMatch(/^at_/);
    const withAuth = apiCalls(o);
    expect(withAuth.length).toBeGreaterThanOrEqual(3);
    for (const c of withAuth) expect(c.auth).toBe('Bearer ' + token);
    expect(withAuth.map(c => c.path)).toEqual(expect.arrayContaining(['/api/v1/accounts/verify_credentials', '/api/v1/emissary/starter_packs', '/api/v2/suggestions']));
    // Never in the address and never printed. The kept sign-in is one localStorage entry; the one-time parts are gone.
    expect(page.url()).toBe(OB);
    const stored = await page.evaluate(() => JSON.stringify(localStorage) + '|' + JSON.stringify(sessionStorage));
    const [local, session] = stored.split('|');
    expect(Object.keys(JSON.parse(local)).sort()).toEqual(['qwerty-keep', 'qwerty-ob-pos-b']);
    expect(local).not.toMatch(/code_|verifier/);
    expect(session).not.toContain('rt_y');
    expect(session).not.toContain('qwerty-oauth-attempt');
    expect(lines.join('\n')).not.toContain(token);
    expect(lines.join('\n')).not.toMatch(/code_|rt_y/);
  });

  test('a 401 later on shows Sign in again, removes the token and offers a Sign in button, not a token field', async ({ page }) => {
    const { o } = await server(page, { routes: { 'GET /api/v1/emissary/starter_packs': () => ({ status: 401, json: { error: 'The access token is invalid' } }) } });
    await toConnect(page);
    await button(page, CREATE).click();
    await skipAbout(page);
    await expect(page.getByText('Your sign-in ended. Sign in again.')).toBeVisible();
    await expect(button(page, 'Sign in')).toBeVisible();
    await expect(page.locator('input')).toHaveCount(0);
    await expect(page.getByLabel('Access token')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    // The Sign in button starts a fresh hand-off
    await button(page, 'Sign in').click();
    await expect.poll(() => o.authorizes.length).toBe(2);
  });

  // Emissary refuses a browser POST or DELETE from another origin with a 403 whose body says so. The token is fine.
  const BLOCKED = { status: 403, json: { error: 'Cross-origin request blocked' } };
  const SO_WORDS = 'qwerty.social would not accept this from here, so it was not saved. Nothing was changed.';
  const onSignedIn = async (page, routes) => {
    const { o } = await server(page, { routes });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    // Go on until the step that lists the suggested people. Each step gets a moment to show them before moving on.
    const ruth = page.getByText('Ruth Adeyemi', { exact: true }).first();
    for (let i = 0; i < 6 && !(await ruth.waitFor({ timeout: 1500 }).then(() => true, () => false)); i++) await button(page, 'Continue').click();
    await expect(ruth).toBeVisible();
    return o;
  };
  const noSignInPrompt = async page => {
    await expect(page.getByText('Your sign-in ended. Sign in again.')).toHaveCount(0);
    await expect(button(page, 'Sign in')).toHaveCount(0);
    await expectNoTokenUi(page);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t)).toMatch(/^at_/);
  };

  test('a follow refused as cross-origin keeps the token, shows plain words and Retry, and never asks to sign in again', async ({ page }) => {
    const o = await onSignedIn(page, { 'POST /api/v1/accounts/:id/follow': () => BLOCKED });
    const row = page.locator('div', { has: page.getByText('Ruth Adeyemi', { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Follow', exact: true }) }).last();
    await row.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.locator('[data-live-bar]')).toContainText('Could not follow that account. ' + SO_WORDS);
    await expect(row.getByRole('button', { name: 'Retry' })).toBeVisible();
    await noSignInPrompt(page);
    // The page still reads with the same token, and Retry asks again rather than starting a sign-in
    await row.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('[data-live-bar]')).toContainText(SO_WORDS);
    expect(o.authorizes).toHaveLength(1);
    expect(apiCalls(o).filter(c => c.path.endsWith('/follow'))).toHaveLength(2);
    await noSignInPrompt(page);
  });

  test('a dismiss refused as cross-origin says so and keeps the suggestion and the token', async ({ page }) => {
    await onSignedIn(page, { 'DELETE /api/v1/suggestions/:id': () => BLOCKED });
    await page.getByLabel('Not interested').first().click();
    await expect(page.locator('[data-live-bar]')).toContainText('Could not remove that suggestion. ' + SO_WORDS);
    await expect(page.getByText('Ruth Adeyemi', { exact: true })).toBeVisible();
    await noSignInPrompt(page);
  });

  test('a real missing-scope 403 on a follow still ends the sign-in', async ({ page }) => {
    await onSignedIn(page, { 'POST /api/v1/accounts/:id/follow': () => ({ status: 403, json: { error: 'This action is outside the authorized scopes' } }) });
    await page.getByRole('button', { name: 'Follow', exact: true }).first().click();
    await expect(page.getByText('Your sign-in ended. Sign in again.')).toBeVisible();
    await expect(page.getByText(SO_WORDS)).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
  });

  test('Sign out on the last step asks qwerty.social to cancel the token and forgets it here', async ({ page }) => {
    const { o } = await server(page);
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    await skipAbout(page);
    for (const n of [1, 2, 3]) { await button(page, /Set Up Later|Continue/).first().click(); if (n === 3) break; }
    await expect(heading(page)).toHaveText(/You’re all set, Mara\./);
    await expect(page.getByText('@mara@qwerty.social', { exact: true }).first()).toBeVisible();
    const token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t);
    await button(page, 'Sign out').click();
    await expect(page.getByText('You’re signed out.')).toBeVisible();
    await expect(button(page, 'Get started')).toBeVisible();
    expect(o.revokes).toHaveLength(1);
    // The refresh token ends the whole sign-in, also when the access token has run out
    expect(token).toMatch(/^at_/);
    expect(o.revokes[0].token).toMatch(/^rt_/);
    expect(await page.evaluate(() => localStorage.getItem('qwerty-keep'))).toBeNull();
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
  });

  test('reloading after signing in keeps the step and asks the server again who this is', async ({ page }) => {
    const { o } = await server(page);
    await toConnect(page);
    await button(page, CREATE).click();
    await skipAbout(page);
    await expect(heading(page)).toHaveText('Build your feed');
    await page.reload();
    await expect(heading(page)).toHaveText('Build your feed');
    await expect.poll(() => o.calls.filter(c => c.path === '/api/v1/accounts/verify_credentials').length).toBe(2);
    await button(page, 'Set Up Later').click();
    await button(page, 'Set Up Later').click();
    await button(page, /Continue|Set Up Later/).first().click();
    await expect(heading(page)).toHaveText('You’re all set, Mara.');
    expect(o.authorizes).toHaveLength(1);
  });

  test('reloading before signing in never shows steps that need an account', async ({ page }) => {
    await server(page);
    await toConnect(page);
    await page.evaluate(() => localStorage.setItem('qwerty-ob-pos-b', JSON.stringify({ page: 'feed', path: 'new' })));
    await page.reload();
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    expect(await page.evaluate(() => localStorage.getItem('qwerty-ob-pos-b'))).not.toContain('secret');
  });
});

test.describe('demo mode', () => {
  test('?demo=1 never talks to qwerty.social', async ({ page }) => {
    const seen = [];
    page.on('request', r => { if (new URL(r.url()).hostname === 'qwerty.social') seen.push(r.url()); });
    await page.goto(OB + '?demo=1&flow=b');
    await button(page, 'Get started').click();
    await expect(heading(page)).toBeVisible();
    await page.goto(OB + '?step=feed&flow=b');
    await expect(page.getByText('Build your feed').first()).toBeVisible();
    await page.goto(OB + '?frame=1&flow=b');
    await expect(button(page, 'Get started')).toBeVisible();
    expect(seen).toEqual([]);
  });

  test('the design steps are still there in demo mode', async ({ page }) => {
    await page.goto(OB + '?demo=1&flow=b');
    await button(page, 'Get started').click();
    await button(page, 'Set Up Later').click();
    await page.getByRole('button', { name: /I agree to these rules/ }).click();
    await button(page, 'Continue').click();
    await expect(page.getByLabel('Email address')).toBeVisible();
  });
});

test.describe('keyboard and motion', () => {
  test('keyboard only: each step moves focus to its heading, and the hand-off button is reachable and named for where it goes', async ({ page }) => {
    const { o } = await server(page);
    await page.goto(OB);
    await button(page, 'Get started').focus();
    await page.keyboard.press('Enter');
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText('What are you into?');
    await button(page, 'Set Up Later').focus();
    await page.keyboard.press('Enter');
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText('Where your account lives');
    // Tab through the step: only buttons and links, each with a name, none of them able to take a server name
    const stops = [];
    for (let i = 0; i < 8; i++) { await page.keyboard.press('Tab'); stops.push(await page.evaluate(() => { const e = document.activeElement; return e.tagName + ':' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 40); })); }
    expect(stops, stops.join(' | ')).toEqual(stops.filter(s => /^(BUTTON|A):/.test(s) || /^BODY:/.test(s)));
    await page.getByRole('button', { name: /I agree to these rules/ }).focus();
    await page.keyboard.press('Space');
    await button(page, 'Continue').focus();
    await page.keyboard.press('Enter');
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText('Continue on qwerty.social');
    const go = button(page, CREATE);
    await go.focus();
    await expect(go).toBeFocused();
    expect(await go.evaluate(e => e.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
    await page.keyboard.press('Enter');
    await expect(page.getByText(SIGNED)).toBeVisible();
    // After the return the message holds focus, so it is read out
    await expect(page.locator('[data-notice]')).toBeFocused();
    expect(o.authorizes).toHaveLength(1);
  });

  test('error messages are announced as alerts and take focus', async ({ page }) => {
    await server(page, { how: 'deny' });
    await toConnect(page);
    await button(page, CREATE).click();
    const alert = page.getByRole('alert');
    await expect(alert).toBeFocused();
    expect(await alert.evaluate(e => getComputedStyle(e).outlineStyle)).not.toBe('none');
  });

  test('with reduced motion nothing on the page transitions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await toConnect(page);
    const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => { const c = getComputedStyle(e); return c.transitionDuration.split(',').some(d => parseFloat(d) > 0) || (c.animationName !== 'none' && parseFloat(c.animationDuration) > 0); }).length);
    expect(moving).toBe(0);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await page.evaluate(() => [...document.querySelectorAll('*')].some(e => parseFloat(getComputedStyle(e).transitionDuration) > 0))).toBe(true);
  });
});

// ---- Flags, framing and the embed message in production ----
const PROD_ORIGIN = 'https://qwertysns.com/app';
// Serves the real files under the production origin, so the page runs exactly as it would there. Call it after server(), so
// that it is asked before the mock of the rest of qwerty.social.
async function asProductionOrigin(page) {
  await page.route(PROD_ORIGIN + '/**', async route => {
    const u = new URL(route.request().url());
    const r = await fetch('http://127.0.0.1:8099' + u.pathname.slice('/app'.length));
    await route.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'text/plain', body: Buffer.from(await r.arrayBuffer()) });
  });
}
const PARENT = 'http://localhost:8099/parent.html', SAME_PARENT = 'http://127.0.0.1:8099/parent.html';
// A page that frames `src` and records every message it gets.
async function frameIn(page, parentUrl, src) {
  await page.route(parentUrl, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><script>window.__msgs=[];addEventListener("message",e=>__msgs.push({o:e.origin,d:e.data}))</script><iframe id=f src="' + src + '" width=420 height=800></iframe>' }));
  await page.goto(parentUrl);
  return page.frames().find(f => f !== page.mainFrame());
}

test.describe('production ignores the demo flags', () => {
  test('the page says no-referrer', async ({ page }) => {
    await page.goto(OB);
    await expect(page.locator('meta[name=referrer]')).toHaveAttribute('content', 'no-referrer');
  });

  for (const flags of ['embed=1', 'frame=1', 'step=done', 'si=1', 'si=%40x%40evil.example', 'demo=1&step=done&blocked=a.example']) {
    test('#' + flags + ' in the address does nothing', async ({ page }) => {
      const { o } = await server(page);
      await page.goto(OB + '#' + flags);
      await expect(button(page, 'Get started')).toBeVisible();
      await expect(page.getByText(/You’re all set/)).toHaveCount(0);
      await expect(page.locator('[data-dev-note]')).toHaveCount(0);
      expect(await page.evaluate(() => document.documentElement.getAttribute('data-demo'))).toBeNull();
      expect(apiCalls(o)).toEqual([]);
    });
  }

  test('on the production origin the same flags in the query do nothing either', async ({ page }) => {
    await server(page);
    await asProductionOrigin(page);
    await page.goto(PROD_ORIGIN + '/Onboarding.dc.html?embed=1&frame=1&step=done&si=1&demo=1');
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(page.getByText(/You’re all set/)).toHaveCount(0);
    expect(await page.evaluate(() => QwertyAuth.mode())).toBe('production');
  });

  test('off the production origin, a query flag still opens the demo', async ({ page }) => {
    await page.goto(OB + '?step=done');
    expect(await page.evaluate(() => QwertyAuth.mode())).toBe('demo');
    await expect(page.getByText(/You’re all set/)).toBeVisible();
  });
});

test.describe('framing', () => {
  test('production inside another page shows no sign-in, only a link to a new tab', async ({ page }) => {
    const fr = await frameIn(page, SAME_PARENT, OB);
    await expect(fr.locator('[data-frame-guard]')).toBeVisible();
    const link = fr.locator('[data-frame-guard] a');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(link).toHaveAttribute('href', OB);
    await expect(fr.getByRole('button')).toHaveCount(0);
    await expect(fr.locator('input')).toHaveCount(0);
    expect(await fr.evaluate(() => window.QwertyAuth.begin().then(() => 'started', e => e.message))).toMatch(/cannot start inside another page/);
    expect(await fr.evaluate(() => sessionStorage.getItem('qwerty-oauth-attempt'))).toBeNull();
  });

  test('so does the production origin with ?frame=1 or ?embed=1', async ({ page }) => {
    await asProductionOrigin(page);
    for (const flag of ['frame=1', 'embed=1']) {
      const fr = await frameIn(page, PARENT, PROD_ORIGIN + '/Onboarding.dc.html?' + flag);
      await expect(fr.locator('[data-frame-guard]')).toBeVisible();
      await expect(fr.getByRole('button')).toHaveCount(0);
    }
  });

  test('the page on its own has no guard', async ({ page }) => {
    await page.goto(OB);
    await expect(button(page, 'Get started')).toBeVisible();
    await expect(page.locator('[data-frame-guard]')).toHaveCount(0);
  });

  test('a design review frame (?frame=1 off the production origin) still works', async ({ page }) => {
    const fr = await frameIn(page, SAME_PARENT, OB + '?frame=1&flow=b');
    await expect(fr.locator('[data-frame-guard]')).toHaveCount(0);
    await expect(fr.getByRole('button', { name: 'Get started', exact: true })).toBeVisible();
  });
});

test.describe('the embed message', () => {
  const EMBED = 'http://127.0.0.1:8099/Onboarding.dc.html?embed=1&step=done&flow=b';
  test('reaches a parent on the same origin, with the real origin as its target', async ({ page }) => {
    const fr = await frameIn(page, SAME_PARENT, EMBED);
    await expect(fr.getByText(/You’re all set, Lina/)).toBeVisible({ timeout: 15000 });
    await logic(fr, l => l.finish());
    const ours = () => page.evaluate(() => window.__msgs.filter(m => m.d && m.d.type === 'qwerty-onboarded'));
    await expect.poll(async () => (await ours()).length).toBe(1);
    const m = (await ours())[0];
    expect(m.o).toBe('http://127.0.0.1:8099');
    expect(m.d.type).toBe('qwerty-onboarded');
  });

  // The browser drops a message whose target origin is not the receiver's, so what matters is the target the page names.
  test('it names the page\'s own origin as the target, never *, so another parent gets nothing', async ({ page }) => {
    const fr = await frameIn(page, SAME_PARENT, EMBED);
    await expect(fr.getByText(/You’re all set, Lina/)).toBeVisible({ timeout: 15000 });
    await fr.evaluate(() => { window.__posts = []; Object.defineProperty(window, 'parent', { get: () => ({ postMessage: (d, o) => window.__posts.push([o, d.type]) }), configurable: true }); });
    await logic(fr, l => l.finish());
    expect(await fr.evaluate(() => window.__posts)).toEqual([['http://127.0.0.1:8099', 'qwerty-onboarded']]);
  });
});

// About you: the profile really is saved on qwerty.social (PATCH /api/v1/accounts/update_credentials, same origin as the page in
// production). The account half of the server is accountApi in mock-emissary.js, with Emissary's limits.
test.describe('about you', () => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const BAR = '[data-live-bar]';
  const patches = o => o.calls.filter(c => c.method === 'PATCH');
  const nameBox = page => page.getByLabel('Display name');
  const bioBox = page => page.getByLabel('Bio', { exact: true });
  const photo = page => page.getByLabel('Choose a profile photo');
  const SAVED = 'Your profile is saved.';
  // Sign in through the mock, and stand on About you.
  async function aboutYou(page, { account = {}, wait = 0, routes = {}, ...opts } = {}) {
    const api = accountApi(account, { wait }), srv = await server(page, { routes: { ...API, ...api.routes, ...routes }, ...opts });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(heading(page)).toHaveText('About you');
    return { ...srv, api };
  }
  // Fills the form and presses Continue, which moves on to the next step while the save runs.
  async function fillAndGo(page, { name, bio }) {
    if (name !== undefined) await nameBox(page).fill(name);
    if (bio !== undefined) await bioBox(page).fill(bio);
    await button(page, 'Continue').click();
  }
  const finishFromFeed = async page => {
    await button(page, 'Set Up Later').click();
    await button(page, 'Set Up Later').click();
    await button(page, /Continue|Set Up Later/).first().click();
  };

  test('a changed name and bio are sent as JSON with the Bearer token, and are still there after a reload', async ({ page }) => {
    const lines = watchConsole(page), { o, api } = await aboutYou(page);
    await expect(nameBox(page)).toHaveValue('mara');
    await fillAndGo(page, { name: '  Marisol   Okafor ', bio: 'Reads slowly.\r\nWrites sometimes.  ' });
    await expect(heading(page)).toHaveText('Build your feed');
    await expect(page.locator(BAR)).toContainText(SAVED);
    expect(patches(o)).toHaveLength(1);
    const [save] = api.saves, token = await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t);
    expect(save.kind).toBe('json');
    expect(save.fields).toEqual({ display_name: 'Marisol Okafor', note: 'Reads slowly.\nWrites sometimes.' });
    expect(save.auth).toBe('Bearer ' + token);
    expect(patches(o)[0].search).toBe('');
    expect(patches(o)[0].url).not.toContain(token);
    expect(api.me.display_name).toBe('Marisol Okafor');
    expect(lines.join('\n')).not.toContain(token);
    await page.reload();
    await expect(heading(page)).toHaveText('Build your feed');
    await expect.poll(() => o.calls.filter(c => c.path === '/api/v1/accounts/verify_credentials').length).toBe(2);
    await finishFromFeed(page);
    await expect(heading(page)).toHaveText('You’re all set, Marisol.');
    expect(patches(o)).toHaveLength(1);
  });

  test('only the fields that changed are sent', async ({ page }) => {
    const { api } = await aboutYou(page, { account: { display_name: 'Mara Okafor', source: { note: 'Hello.' } } });
    await expect(nameBox(page)).toHaveValue('Mara Okafor');
    await expect(bioBox(page)).toHaveValue('Hello.');
    await fillAndGo(page, { bio: 'Hello again.' });
    await expect(page.locator(BAR)).toContainText(SAVED);
    expect(api.saves.map(x => x.fields)).toEqual([{ note: 'Hello again.' }]);
  });

  test('leaving the form as it is, or skipping, sends nothing', async ({ page }) => {
    const { o } = await aboutYou(page, { account: { display_name: 'Mara Okafor' } });
    await button(page, 'Continue').click();
    await expect(heading(page)).toHaveText('Build your feed');
    expect(patches(o)).toHaveLength(0);
    await page.reload();
    await expect(heading(page)).toHaveText('Build your feed');
    await expect.poll(() => o.calls.filter(c => c.path === '/api/v1/accounts/verify_credentials').length).toBe(2);
    expect(patches(o)).toHaveLength(0);
  });

  test('Skip on this step sends nothing even when the form was filled in', async ({ page }) => {
    const { o } = await aboutYou(page);
    await nameBox(page).fill('Someone Else');
    await button(page, 'Set Up Later').click();
    await expect(heading(page)).toHaveText('Build your feed');
    expect(patches(o)).toHaveLength(0);
  });

  test('a picture goes up as multipart with the other changes, and no more fields than that', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    await photo(page).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('img[src^="data:image/png;base64,"]')).toBeVisible();
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText(SAVED);
    expect(patches(o)).toHaveLength(1);
    const [save] = api.saves;
    expect(save.kind).toBe('multipart');
    expect(save.fields).toEqual({ display_name: 'Marisol' });
    expect(Object.keys(save.files)).toEqual(['avatar']);
    expect(save.files.avatar).toMatchObject({ filename: 'me.png', type: 'image/png' });
    expect(api.me.avatar).toBe('https://qwerty.social/avatars/mara.webp');
    // Saved once: the same picture is not sent again with the next change
    await page.evaluate(() => 0);
    await logic(page, l => l.pfSave());
    expect(patches(o)).toHaveLength(1);
  });

  test('a name with HTML, or over 64 characters, or a bio over 8192, cannot be sent', async ({ page }) => {
    const { o } = await aboutYou(page);
    const problem = page.locator('[data-profile-problem]');
    await nameBox(page).fill('<b>Mara</b>');
    await expect(problem).toHaveText('A display name cannot contain < or >.');
    await expect(button(page, 'Continue')).toBeDisabled();
    await nameBox(page).press('Enter');
    // Even a call that skips the button (a second code path, a double click) sends nothing while something is wrong
    await logic(page, l => l.pfSave());
    expect(patches(o)).toHaveLength(0);
    await nameBox(page).fill('x'.repeat(65));
    await expect(problem).toHaveText('A display name can be up to 64 characters.');
    await expect(button(page, 'Continue')).toBeDisabled();
    await nameBox(page).fill('x'.repeat(64));
    await expect(problem).toHaveCount(0);
    await expect(button(page, 'Continue')).toBeEnabled();
    await bioBox(page).fill('y'.repeat(8193));
    await expect(problem).toHaveText('A bio can be up to 8192 characters.');
    await expect(button(page, 'Continue')).toBeDisabled();
    await bioBox(page).press('Control+Enter');
    await bioBox(page).fill('y'.repeat(8192));
    await expect(problem).toHaveCount(0);
    expect(patches(o)).toHaveLength(0);
  });

  test('control and direction-override characters are stripped before sending', async ({ page }) => {
    const { api } = await aboutYou(page);
    await fillAndGo(page, { name: 'Ma\u202Eri\u202Ca\u0007 Ok', bio: 'one\u202Etwo\u0000three\n\nfour' });
    await expect(page.locator(BAR)).toContainText(SAVED);
    expect(api.saves[0].fields.display_name).toBe('Ma ri a Ok');
    expect(api.saves[0].fields.note).toBe('onetwothree\n\nfour');
  });

  test('a picture must really be a PNG, JPEG, GIF, WebP or SVG under 5 MB, whatever it is called', async ({ page }) => {
    const { o } = await aboutYou(page);
    const bad = page.locator('[data-picture-problem]');
    await photo(page).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.from('<html><body>not a picture</body></html>') });
    await expect(bad).toHaveText('Use a PNG, JPEG, GIF, WebP or SVG picture.');
    await photo(page).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: Buffer.alloc(0) });
    await expect(bad).toHaveText('That file is empty.');
    await photo(page).setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]) });
    await expect(bad).toHaveText('Pictures can be up to 5 MB.');
    await expect(page.locator('img[src^="data:"]')).toHaveCount(0);
    await page.getByLabel('Choose a banner').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: PNG });
    await expect(bad).toHaveCount(0);
    await expect(page.locator('img[src^="data:image/png"]')).toHaveCount(1);
  });

  // The server draws an SVG as a PNG and keeps no SVG (Emissary tools/svgraster). The page only decides what to offer to send.
  test('an SVG is accepted by its first bytes, shown as a picture, and sent as a file', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    const bad = page.locator('[data-picture-problem]');
    const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#c00"/></svg>';
    const heads = {
      bare: SVG,
      prolog: '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n' + SVG,
      bom: '\uFEFF  \n' + SVG,
      'comment and doctype': '<?xml version="1.0"?>\n<!-- Created by hand -->\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n' + SVG,
      'upper case': SVG.toUpperCase()
    };
    for (const [what, text] of Object.entries(heads)) {
      // The name and the type the browser reports do not matter, only the bytes
      await photo(page).setInputFiles({ name: 'me.bin', mimeType: 'application/octet-stream', buffer: Buffer.from(text) });
      await expect(bad, what).toHaveCount(0);
      await expect(page.locator('img[src^="data:image/svg+xml;base64,"]'), what).toHaveCount(1);
    }
    await page.getByLabel('Display name').fill('Marisol');
    await button(page, 'Continue').click();
    await expect.poll(() => api.saves.length).toBe(1);
    expect(api.saves[0].files.avatar.filename).toBe('me.bin');
    expect(api.saves[0].files.avatar.size).toBe(Buffer.byteLength(heads['upper case']));
  });

  test('a file that only mentions <svg> or is bigger than 1 MB as an SVG is not accepted as one', async ({ page }) => {
    await aboutYou(page);
    const bad = page.locator('[data-picture-problem]');
    const refuse = async (name, text, message) => {
      await photo(page).setInputFiles({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) });
      await expect(bad, name).toHaveText(message);
      await expect(page.locator('img[src^="data:image/svg+xml"]'), name).toHaveCount(0);
    };
    await refuse('html.svg', '<html><body><svg xmlns="http://www.w3.org/2000/svg"></svg></body></html>', 'Use a PNG, JPEG, GIF, WebP or SVG picture.');
    await refuse('text.svg', 'This is an <svg> picture, honest.', 'Use a PNG, JPEG, GIF, WebP or SVG picture.');
    await refuse('name.svg', '<svgfoo xmlns="http://www.w3.org/2000/svg"></svgfoo>', 'Use a PNG, JPEG, GIF, WebP or SVG picture.');
    await refuse('prolog.svg', '<?xml version="1.0"?><note>hi</note>', 'Use a PNG, JPEG, GIF, WebP or SVG picture.');
    await refuse('huge.svg', '<svg xmlns="http://www.w3.org/2000/svg">' + '<!--' + 'x'.repeat(1024 * 1024) + '--></svg>', 'An SVG picture can be up to 1 MB.');
  });

  test('a 401 that a new token does not cure removes the sign-in, says so, and puts the old name back', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 401, json: { error: 'The access token is invalid' } }, { status: 401, json: { error: 'The access token is invalid' } });
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText('your sign-in ended');
    await expect(page.locator(BAR)).toContainText('Your sign-in ended. Sign in again.');
    await expect(button(page, 'Sign in')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    // Once with the old token, once with a new one, and no more
    expect(patches(o)).toHaveLength(2);
    expect(await logic(page, l => l.state.acct.name)).toBe('mara');
    expect(api.me.display_name).toBe('mara');
  });

  test('a 403 from the server (no write scope) ends the sign-in, is not retried, and saves nothing', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 403, json: { error: 'This action is outside the authorized scopes' } });
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText('did not give this app permission to change your profile');
    await expect(page.getByText('Your sign-in ended. Sign in again.')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    expect(patches(o)).toHaveLength(1);
    expect(api.me.display_name).toBe('mara');
  });

  test('a token that was granted only read is never used to write', async ({ page }) => {
    const { o } = await aboutYou(page, { grant: 'read' });
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText('did not give this app permission to change your profile');
    expect(patches(o)).toHaveLength(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
  });

  test('a 403 that is only Emissary refusing a cross-origin write keeps the token, says why, and offers Skip for now but no Retry', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 403, json: { error: 'Cross-origin request blocked' } });
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText('does not accept profile changes made from this site');
    await expect(page.locator(BAR)).toContainText('trying again will not help');
    await expect(button(page, 'Retry')).toHaveCount(0);
    await expect(page.getByText('Your sign-in ended. Sign in again.')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t)).toMatch(/^at_/);
    expect(patches(o)).toHaveLength(1);
    await button(page, 'Skip for now').click();
    await expect(page.locator(BAR)).toHaveCount(0);
    expect(patches(o)).toHaveLength(1);
  });

  test('a 422 shows the server’s words as plain text, is not retried, and Skip for now closes the message', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 422, json: { error: '<img src=x onerror=alert(1)> is not allowed' } });
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText('<img src=x onerror=alert(1)> is not allowed');
    await expect(page.locator(BAR + ' img')).toHaveCount(0);
    expect(patches(o)).toHaveLength(1);
    await expect(button(page, 'Retry')).toHaveCount(0);
    await button(page, 'Skip for now').click();
    await expect(page.locator(BAR)).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('qwerty-live-token')).t)).toMatch(/^at_/);
    expect(patches(o)).toHaveLength(1);
  });

  test('a 400 about a picture is not retried', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 400, json: { error: 'not an image' } });
    await photo(page).setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('img[src^="data:image/png"]')).toBeVisible();
    await button(page, 'Continue').click();
    await expect(page.locator(BAR)).toContainText('could not use that picture');
    expect(patches(o)).toHaveLength(1);
  });

  test('a 5xx twice and then success is one saved profile, tried again with the same body', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 503, json: {} }, { status: 502, json: {} });
    await fillAndGo(page, { name: 'Marisol', bio: 'Hello' });
    await expect(page.locator(BAR)).toContainText(SAVED);
    expect(patches(o)).toHaveLength(3);
    expect(new Set(api.saves.map(x => JSON.stringify(x.fields))).size).toBe(1);
    expect(api.me.display_name).toBe('Marisol');
  });

  test('a 5xx every time stops after three tries and offers Retry, which sends it once more', async ({ page }) => {
    const { o, api } = await aboutYou(page);
    api.plan.push({ status: 500, json: {} }, { status: 500, json: {} }, { status: 500, json: {} });
    await fillAndGo(page, { name: 'Marisol' });
    await expect(page.locator(BAR)).toContainText('Your profile was not saved.');
    expect(patches(o)).toHaveLength(3);
    expect(await logic(page, l => l.state.acct.name)).toBe('mara');
    await button(page, 'Retry').click();
    await expect(page.locator(BAR)).toContainText(SAVED);
    expect(patches(o)).toHaveLength(4);
    expect(await logic(page, l => l.state.acct.name)).toBe('Marisol');
  });

  test('asking twice for the same change is one request, and a different change in between follows after it', async ({ page }) => {
    const { o, api } = await aboutYou(page, { wait: 400 });
    await nameBox(page).fill('Marisol');
    await logic(page, async l => { await Promise.all([l.pfSave(), l.pfSave()]); });
    expect(patches(o)).toHaveLength(1);
    await logic(page, l => l.pfSave());
    expect(patches(o)).toHaveLength(1);
    await logic(page, async l => { const a = l.pfSave(); l.setState({ name: 'Marisol Two' }); await Promise.all([a, l.pfSave()]); });
    expect(api.saves.map(x => x.fields.display_name)).toEqual(['Marisol', 'Marisol Two']);
    expect(api.me.display_name).toBe('Marisol Two');
  });

  test('asking twice for a change the server refuses is still one request', async ({ page }) => {
    const { o, api } = await aboutYou(page, { wait: 200 });
    api.plan.push({ status: 422, json: { error: 'no' } });
    await nameBox(page).fill('Marisol');
    await logic(page, async l => { await Promise.all([l.pfSave(), l.pfSave()]); });
    await expect(page.locator(BAR)).toContainText('would not save your profile: no');
    expect(patches(o)).toHaveLength(1);
  });

  test('only the four profile fields are ever put in the request', async ({ page }) => {
    const { api } = await aboutYou(page);
    await logic(page, l => QwertyLive.updateProfile(l.lv, { display_name: 'X', locked: true, bot: true, discoverable: false, source: { privacy: 'private' }, fields_attributes: { 0: { name: 'a', value: 'b' } } }));
    expect(api.saves).toHaveLength(1);
    expect(Object.keys(api.saves[0].fields)).toEqual(['display_name']);
  });

  test('nothing is sent without a signed-in session of the production server, and nothing in demo mode', async ({ page }) => {
    const seen = [];
    page.on('request', r => { if (r.method() === 'PATCH') seen.push(r.url()); });
    await server(page);
    await page.goto(OB);
    const tryIt = session => page.evaluate(async s => { try { await QwertyLive.updateProfile(s, { display_name: 'X' }); return 'sent'; } catch (e) { return e.local ? 'refused' : 'failed'; } }, session);
    const good = { origin: 'https://qwerty.social', ok: true, token: 'tok_9f3a1c7e2b5d48a6' };
    expect(await tryIt({ ...good, token: '' })).toBe('refused');
    expect(await tryIt({ ...good, ok: false })).toBe('refused');
    expect(await tryIt({ ...good, origin: 'https://evil.example' })).toBe('refused');
    expect(await tryIt({ ...good, scope: 'read' })).toBe('refused');
    expect(await tryIt(null)).toBe('refused');
    expect(await logic(page, l => l.pfSave().then(() => 'done'))).toBe('done');
    expect(seen).toEqual([]);
    // The same session on a design review page (demo mode) is refused too
    await page.goto(OB + '?demo=1&flow=b&step=you');
    expect(await tryIt(good)).toBe('refused');
    await nameBox(page).fill('Demo Person');
    await page.getByLabel('Username').fill('demoperson');
    await button(page, 'Continue').click();
    await expect(heading(page)).not.toHaveText('About you');
    expect(seen).toEqual([]);
  });

  test('the write scopes are read from what the server granted', async ({ page }) => {
    await page.goto(OB);
    const can = scope => page.evaluate(sc => QwertyLive.canWrite({ scope: sc }), scope);
    expect(await can('')).toBe(true);
    expect(await can('read write')).toBe(true);
    expect(await can('write:accounts')).toBe(true);
    expect(await can('read follow')).toBe(false);
    expect(await can('read')).toBe(false);
    expect(await can('overwrite')).toBe(false);
  });
});

// ---- Sign-up depends on Emissary's /register?next=, which may not be deployed ----
test.describe('sign-up when qwerty.social has no sign-up page', () => {
  const REGISTER = /^https:\/\/qwerty\.social\/register(\?|$)/, AUTHORIZE = /^https:\/\/qwerty\.social\/oauth\/authorize/;
  const NOTICE = /Creating an account is not available from here right now/;
  // The probe is a GET of /register?next=/oauth/authorize (no query on the path). The navigation carries the whole authorize request
  // as `next`. Both end on a plain page here, because a browser does not ask the test again once a fulfilled answer redirects it,
  // so where the person was sent is read from the address.
  // The app is on another origin than the server, so these answers allow it to read them: each case then tests the look itself.
  const CORS = { headers: { 'Access-Control-Allow-Origin': '*' } };
  const HTML = { status: 200, contentType: 'text/html; charset=utf-8', ...CORS };
  // Storage belongs to the app's origin, so it is read from a plain file there once the browser has moved on to the server.
  const stored = async page => { await page.goto(PROD_ORIGIN + '/oauth/client.json'); return page.evaluate(() => [localStorage.getItem('qwerty-oauth-signup') !== null, sessionStorage.getItem('qwerty-oauth-attempt') !== null]); };
  async function setUp(page, probe, probes = []) {
    const sent = [];
    await server(page);
    await asProductionOrigin(page);
    await page.route(REGISTER, route => { const u = new URL(route.request().url()); if (u.searchParams.get('next') === '/oauth/authorize') { probes.push(route.request().url()); return probe(route); } sent.push(u); return route.fulfill({ ...HTML, body: '<h1>Create your account</h1>' }); });
    await page.route(AUTHORIZE, route => { sent.push(new URL(route.request().url())); return route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Allow qwerty.?</h1>' }); });
    await toConnect(page, [], PROD_ORIGIN + '/Onboarding.dc.html');
    return sent;
  }

  for (const [name, probe] of [
    ['a 404', r => r.fulfill({ ...CORS, status: 404, contentType: 'text/html', body: '<h1>Not found</h1>' })],
    ['a 500', r => r.fulfill({ ...CORS, status: 500, contentType: 'text/html', body: 'oops' })],
    ['an answer that is not a page', r => r.fulfill({ ...CORS, status: 200, contentType: 'application/json', body: '{}' })],
    ['a sign-up page this origin may not read (qwerty.social today)', r => r.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', headers: { 'Access-Control-Allow-Origin': 'https://other.example' }, body: SIGNUP_PAGE })],
    ['no answer at all', r => r.abort()],
    // Emissary main: a sign-up page, but one that ignores `next`, so a new account would end on its profile
    ['a sign-up page that does not carry next back (Emissary before the signup-return change)', r => r.fulfill({ ...HTML, body: '<h1>Create your account</h1><form method="post"><input name="emailAddress"></form>' })],
    ['a sign-up page whose next field has another value', r => r.fulfill({ ...HTML, body: SIGNUP_PAGE.replace('value="/oauth/authorize"', 'value="/@me"') })],
    ['a next field that is not hidden', r => r.fulfill({ ...HTML, body: SIGNUP_PAGE.replace('type="hidden"', 'type="text"') })]
  ]) {
    test('with ' + name + ' the person is told in plain words, stays on the page, and can sign in instead', async ({ page }) => {
      const sent = await setUp(page, probe);
      await button(page, CREATE).click();
      await expect(page.getByText(NOTICE)).toBeVisible();
      await expect(page.getByRole('alert')).toContainText('sign in instead');
      expect(page.url().startsWith(PROD_ORIGIN + '/Onboarding.dc.html')).toBe(true);
      // Nothing was started: no sign-up attempt is kept, and the person was sent nowhere
      expect(await page.evaluate(() => localStorage.getItem('qwerty-oauth-signup'))).toBeNull();
      expect(sent).toEqual([]);
      // Sign in instead goes to the sign-in page, not sign-up
      await page.locator('[data-signin-instead]').click();
      await page.waitForURL(AUTHORIZE);
      expect(sent.map(u => u.pathname)).toEqual(['/oauth/authorize']);
      expect(await stored(page)).toEqual([false, true]);
    });
  }

  test('with a real sign-up page the person goes on to it, with the authorize request as next, and no notice shows', async ({ page }) => {
    const probes = [];
    const sent = await setUp(page, r => r.fulfill({ ...HTML, body: SIGNUP_PAGE }), probes);
    await button(page, CREATE).click();
    await page.waitForURL(/^https:\/\/qwerty\.social\/register\?next=/);
    // The look asked for the page with next=/oauth/authorize, and nothing else
    expect(probes).toEqual(['https://qwerty.social/register?next=%2Foauth%2Fauthorize']);
    expect(sent).toHaveLength(1);
    expect(sent[0].searchParams.get('next')).toMatch(/^\/oauth\/authorize\?/);
    expect((await stored(page))[0]).toBe(true);
  });

  test('signing in never looks for the sign-up page', async ({ page }) => {
    const looked = [];
    await server(page);
    await asProductionOrigin(page);
    await page.route(REGISTER, r => { looked.push(r.request().url()); return r.fulfill({ status: 404, body: '' }); });
    await page.route(AUTHORIZE, r => r.fulfill({ status: 200, contentType: 'text/html', body: 'Allow?' }));
    await page.goto(PROD_ORIGIN + '/Onboarding.dc.html');
    await button(page, /I already have an account/).click();
    await button(page, SIGNIN).click();
    await page.waitForURL(AUTHORIZE);
    expect(looked).toEqual([]);
  });

  test('off the production origin the page does not look, and goes straight to sign-up as before', async ({ page }) => {
    const { registers } = await server(page);
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(page.getByText(SIGNED)).toBeVisible();
    expect(registers).toHaveLength(1);
  });
});

// ---- Small things on About you ----
test.describe('about you, details', () => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  async function aboutYou(page, opts = {}) {
    const api = accountApi({}, opts), srv = await server(page, { routes: { ...API, ...api.routes } });
    await toConnect(page);
    await button(page, CREATE).click();
    await expect(heading(page)).toHaveText('About you');
    return { ...srv, api };
  }
  const photo = page => page.getByLabel('Choose a profile photo');

  test('a picture picked while a save is in flight is kept, and goes up with the next save', async ({ page }) => {
    const { api } = await aboutYou(page, { wait: 600 });
    await photo(page).setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: PNG });
    await page.getByLabel('Display name').fill('Marisol');
    await logic(page, l => { window.__run = l.pfSave(); return 0; });
    await expect.poll(() => api.saves.length).toBe(1);
    // The first request is on its way; another picture is chosen now
    await photo(page).setInputFiles({ name: 'second.png', mimeType: 'image/png', buffer: PNG });
    await expect.poll(() => logic(page, l => l.pf.avatar && l.pf.avatar.name)).toBe('second.png');
    await page.evaluate(() => window.__run);
    // The save that finished only sent first.png, so second.png is still waiting
    expect(api.saves[0].files.avatar.filename).toBe('first.png');
    expect(await logic(page, l => l.pf.avatar && l.pf.avatar.name)).toBe('second.png');
    await logic(page, l => l.pfSave());
    expect(api.saves).toHaveLength(2);
    expect(api.saves[1].files.avatar.filename).toBe('second.png');
    // That one is gone now: nothing is left to send
    expect(await logic(page, l => l.pf.avatar)).toBeNull();
    await logic(page, l => l.pfSave());
    expect(api.saves).toHaveLength(2);
  });

  test('the same goes for a banner picked while a save is in flight', async ({ page }) => {
    const { api } = await aboutYou(page, { wait: 600 });
    const banner = page.getByLabel('Choose a banner');
    await banner.setInputFiles({ name: 'one.png', mimeType: 'image/png', buffer: PNG });
    await expect(page.locator('img[src^="data:image/png"]')).toHaveCount(1);
    await logic(page, l => { window.__run = l.pfSave(); return 0; });
    await expect.poll(() => api.saves.length).toBe(1);
    await banner.setInputFiles({ name: 'two.png', mimeType: 'image/png', buffer: PNG });
    await expect.poll(() => logic(page, l => l.pf.header && l.pf.header.name)).toBe('two.png');
    await page.evaluate(() => window.__run);
    expect(await logic(page, l => l.pf.header && l.pf.header.name)).toBe('two.png');
  });

  test('the Remove banner button is at least 44 by 44 pixels', async ({ page }) => {
    await aboutYou(page);
    await page.getByLabel('Choose a banner').setInputFiles({ name: 'one.png', mimeType: 'image/png', buffer: PNG });
    const box = await page.getByRole('button', { name: 'Remove banner' }).boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  });

  test('zero-width characters in the name and bio are not sent', async ({ page }) => {
    const { api } = await aboutYou(page);
    await page.getByLabel('Display name').fill('Mar\u200Ba\uFEFF 👩\u200D👧');
    await page.getByLabel('Bio', { exact: true }).fill('hi\u2060 there\u200B');
    await button(page, 'Continue').click();
    await expect.poll(() => api.saves.length).toBe(1);
    expect(api.saves[0].fields.display_name).toBe('Mara 👩\u200D👧');
    expect(api.saves[0].fields.note).toBe('hi there');
  });
});
