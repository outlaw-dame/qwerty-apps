import { test, expect } from '@playwright/test';
import { isolate, logic } from './helpers.mjs';
import { LIVE, TOKEN, COL, status, page as pg, mockEmissary, watchConsole } from './mock-emissary.js';

const HOME = '/api/v1/emissary/timelines/home';
const PLAIN = '/api/v1/timelines/home';
const PATH = '/AniF7v4%20Newsfeed.dc.html?theme=ios';
const liveUrl = (extra = '') => PATH + '&live=' + encodeURIComponent(LIVE) + extra + '#token=' + TOKEN;
const list = page => page.locator('[data-lf="subs"] [data-lf-list]');
const item = (page, id) => page.locator('[data-lf="subs"] [data-lf-id="' + id + '"]');
const unsaveBtn = page => page.getByRole('button', { name: /^Saved: / });

// Most tests act as someone who already confirmed the server in this tab; the confirmation tests remove that.
test.beforeEach(async ({ page }) => {
  await isolate(page);
  await page.addInitScript(([k, v]) => {
    try { localStorage.setItem('qwerty-onboarded', '1'); if (!sessionStorage.getItem('test-fresh')) sessionStorage.setItem(k, v); } catch (e) {}
  }, ['qwerty-live-host', LIVE]);
});
const unconfirmed = page => page.addInitScript(() => { try { if (!sessionStorage.getItem('test-fresh')) { sessionStorage.setItem('test-fresh', '1'); sessionStorage.removeItem('qwerty-live-host'); } } catch (e) {} });
const requestsTo = (page, host) => { const urls = []; page.on('request', r => { if (new URL(r.url()).hostname === host) urls.push(r.url()); }); return urls; };

test.describe('without live=', () => {
  test('the demo feed is unchanged and nothing calls a server', async ({ page }) => {
    const calls = mockEmissary(page, {}), outside = requestsTo(page, 'emissary.test');
    await page.goto(PATH);
    await expect(page.locator('[data-feed="home-subs"] article[data-note]').first()).toBeVisible();
    await expect(page.locator('[data-lf]')).toHaveCount(0);
    await page.waitForTimeout(600);
    expect(calls).toHaveLength(0);
    expect(outside).toHaveLength(0);
  });
});

test.describe('live timeline', () => {
  test('labelled and plain posts show, with the token only in the Authorization header', async ({ page }) => {
    const logs = watchConsole(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(2, { raw: { collection: COL } }), status(1, { name: 'Theo', acct: 'theo@x.example' })]) });
    await page.goto(liveUrl());
    await expect(item(page, '2')).toContainText('via Slow reading');
    await expect(item(page, '2')).toContainText('Post number 2');
    await expect(item(page, '1')).toContainText('Theo');
    await expect(item(page, '1')).not.toContainText('via ');
    await expect(item(page, '1').locator('button[data-act="acol-save"]')).toHaveCount(0);
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('Live: emissary.test');
    await expect(page.locator('[data-lf="subs"]').getByText('Demo data')).toHaveCount(0);
    // The labelled post has a Save toggle that starts on, since the server only labels saved collections
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toHaveAttribute('aria-pressed', 'true');
    // The demo posts are not shown beside the live ones
    await expect(page.locator('[data-feed="home-subs"] article[data-note]')).toHaveCount(0);
    expect(calls.filter(c => c.path === HOME).map(c => c.search)).toEqual(['?limit=20&segment=subscriptions']);
    expect(calls[0].auth).toBe('Bearer ' + TOKEN);
    expect(page.url()).not.toContain(TOKEN);
    expect(logs.join('\n')).not.toContain(TOKEN);
    expect(calls.map(c => c.url).join('\n')).not.toContain(TOKEN);
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(TOKEN);
  });

  test('hostile post content never runs and keeps only paragraphs, breaks and http(s) links', async ({ page }) => {
    const evil = [
      '<p>Hello <script>window.__pwn = 1</script><img src="https://evil.test/x.png" onerror="window.__pwn = 2">world</p>',
      '<p><a href="javascript:window.__pwn=3">js link</a> <a href="data:text/html,<script>window.__pwn=4</script>">data link</a> <a href="//evil.test/rel">relative</a></p>',
      '<p><a href="https://ok.example/path" onclick="window.__pwn=5" class="mention hashtag" target="_self"><span class="invisible">https://</span><span class="ellipsis">ok.example/pa</span><span class="invisible">th</span></a><br>line two</p>',
      '<style>body{display:none}</style><iframe src="https://evil.test/f"></iframe><div onmouseover="window.__pwn=6"><b>bold</b> <svg onload="window.__pwn=7"></svg></div>'
    ].join('');
    const outside = requestsTo(page, 'evil.test');
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(9, { name: 'A'.repeat(500) + '\u202Eevil', raw: { content: evil, spoiler_text: '<b>cw</b>', account: { id: 'u', acct: 'x\u202E@y', display_name: 'N'.repeat(300), url: 'javascript:alert(1)', avatar: 'data:image/png;base64,AAAA' } } })]) });
    await page.goto(liveUrl());
    const post = item(page, '9');
    await expect(post).toContainText('Hello');
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.__pwn)).toBeUndefined();
    expect(outside).toHaveLength(0);
    // Nothing besides the allowed elements, no event attributes, and no script, style or iframe anywhere in the list
    expect(await page.evaluate(() => [...document.querySelectorAll('[data-lf="subs"] [data-lf-list] p *')].map(e => e.localName).filter(n => n !== 'a' && n !== 'br'))).toEqual([]);
    expect(await list(page).locator('script, iframe, style, svg, object, embed').count()).toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('[data-lf="subs"] [data-lf-list] *')].some(e => e.getAttributeNames().some(a => /^on/i.test(a))))).toBe(false);
    // Links: only http(s), always opened safely. The javascript:, data: and scheme-less ones are plain text
    const links = await page.evaluate(() => [...document.querySelectorAll('[data-lf="subs"] [data-lf-list] p a')].map(a => ({ href: a.href, rel: a.rel, target: a.target })));
    expect(links).toEqual([{ href: 'https://ok.example/path', rel: 'noopener noreferrer', target: '_blank' }]);
    await expect(post).toContainText('js link');
    await expect(post).toContainText('ok.example/pa');
    await expect(post).not.toContainText('https://ok.example');
    // The author link and avatar are dropped when they are not http(s); long and direction-changing names are cut and cleaned
    expect(await post.locator('header a, article > a').count()).toBe(0);
    expect(await post.locator('img').count()).toBe(0);
    const name = await post.locator('article > div span').first().innerText();
    expect(name.length).toBeLessThanOrEqual(80);
    expect(await post.innerText()).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
    // The content warning wraps the post and shows its text, not markup
    await expect(post.locator('details > summary')).toHaveText('<b>cw</b>');
  });

  test('older posts follow the Link header on the confirmed server, whatever host it names', async ({ page }) => {
    const outside = requestsTo(page, 'evil.test');
    const calls = mockEmissary(page, {
      ['GET ' + HOME]: c => c.search.includes('max_id') ? pg([status(30), status(29)]) : pg([status(31), status(30)], 'https://evil.test' + HOME + '?limit=20&max_id=30&evil=1&access_token=x')
    });
    await page.goto(liveUrl());
    await expect(item(page, '31')).toBeVisible();
    await page.getByRole('button', { name: 'Load older posts' }).click();
    await expect(item(page, '29')).toBeVisible();
    const paged = calls.filter(c => c.path === HOME).map(c => c.search);
    expect(paged).toEqual(['?limit=20&segment=subscriptions', '?limit=20&max_id=30']);
    expect(calls.every(c => c.url.startsWith(LIVE + '/'))).toBe(true);
    expect(outside).toHaveLength(0);
    // Posts the server repeats are shown once, and with no next link the button is gone
    expect(await page.locator('[data-lf="subs"] [data-lf-id="30"]').count()).toBe(1);
    await expect(page.getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
  });

  test('a failed page keeps what is shown and offers another try', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: (c, n) => c.search.includes('max_id') ? (c.search.includes('max_id=5') && n < 5 ? { status: 400, json: {} } : pg([status(4)])) : pg([status(6)], LIVE + HOME + '?limit=20&max_id=5') });
    await page.goto(liveUrl());
    await page.getByRole('button', { name: 'Load older posts' }).click();
    await expect(page.locator('[data-lf="subs"] [data-lf-foot]')).toContainText('The server refused the request (400).');
    await expect(item(page, '6')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('[data-lf="subs"] [data-lf-foot]')).toContainText('The server refused the request (400).');
  });

  test('refresh keeps the reading position, adds new posts once, drops removed ones and keeps open warnings open', async ({ page }) => {
    const ids = Array.from({ length: 20 }, (_, i) => String(120 - i));
    const first = ids.map(id => status(id, { raw: id === '112' ? { spoiler_text: 'Spoilers', content: '<p>Hidden text</p>' } : {} }));
    const second = [status('121'), ...ids.filter(id => id !== '105').map(id => status(id, { raw: id === '112' ? { spoiler_text: 'Spoilers', content: '<p>Hidden text</p>', favourites_count: 99 } : {} }))];
    const calls = mockEmissary(page, { ['GET ' + HOME]: (c, n) => pg(n === 1 ? first : second) });
    await page.goto(liveUrl());
    // Safari has no native scroll anchoring, so turn it off here to test the page's own correction
    await page.addStyleTag({ content: '.page-content, .page-content * { overflow-anchor: none !important; }' });
    await expect(item(page, '120')).toBeVisible();
    await item(page, '112').locator('summary').click();
    await expect(item(page, '112').locator('details')).toHaveAttribute('open', '');
    await page.evaluate(() => { document.querySelector('[data-lf="subs"] [data-lf-list]').closest('.page-content').scrollTop = 1500; });
    const probe = () => page.evaluate(() => ({ y: document.querySelector('[data-lf="subs"] [data-lf-id="110"]').getBoundingClientRect().top, st: document.querySelector('[data-lf="subs"] [data-lf-list]').closest('.page-content').scrollTop }));
    const before = await probe();
    expect(before.st).toBeGreaterThan(1000);
    // Pressed from the page, as the pull-down does: a real click would first scroll the button into view
    await page.evaluate(() => document.querySelector('[data-act="lf-refresh"]').click());
    await expect(item(page, '121')).toHaveCount(1);
    await expect(item(page, '105')).toHaveCount(0);
    const after = await probe();
    expect(Math.abs(after.y - before.y)).toBeLessThan(2);
    // The changed post was redrawn (new count) but its warning is still open
    await expect(item(page, '112')).toContainText('99 likes');
    await expect(item(page, '112').locator('details')).toHaveAttribute('open', '');
    // No duplicates, and the new post is first
    const ids2 = await page.evaluate(() => [...document.querySelectorAll('[data-lf="subs"] [data-lf-id]')].map(e => e.dataset.lfId));
    expect(new Set(ids2).size).toBe(ids2.length);
    expect(ids2[0]).toBe('121');
    expect(calls.filter(c => c.path === HOME)).toHaveLength(2);
  });

  test('a refresh with nothing in common starts over from the fresh page', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: (c, n) => c.search.includes('max_id') ? pg([status(301)]) : n === 1 ? pg([status(10)], LIVE + HOME + '?limit=20&max_id=9') : pg([status(50)], LIVE + HOME + '?limit=20&max_id=49') });
    await page.goto(liveUrl());
    await expect(item(page, '10')).toBeVisible();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(item(page, '50')).toBeVisible();
    await expect(item(page, '10')).toHaveCount(0);
    await page.getByRole('button', { name: 'Load older posts' }).click();
    await expect(item(page, '301')).toBeVisible();
    expect(calls.map(c => c.search)).toEqual(['?limit=20&segment=subscriptions', '?limit=20&segment=subscriptions', '?limit=20&max_id=49']);
  });

  test('an empty timeline says so, and does not fall back to demo posts', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([]) });
    await page.goto(liveUrl());
    await expect(list(page)).toContainText('Your feed is quiet.');
    await expect(list(page)).toContainText('live home timeline on emissary.test');
    await expect(page.locator('[data-feed="home-subs"] article[data-note]')).toHaveCount(0);
    await expect(page.locator('[data-lf="subs"]').getByText('Demo data')).toHaveCount(0);
  });

  test('a server that keeps failing leads to demo data with a Retry, after three spaced tries', async ({ page }) => {
    const times = []; let up = false;
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => { times.push(Date.now()); return up ? pg([status(77)]) : { status: 503, json: {} }; } });
    await page.goto(liveUrl());
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('Demo data', { timeout: 15000 });
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('The server had a problem (503).');
    await expect(page.locator('[data-feed="home-subs"] article[data-note]').first()).toBeVisible();
    expect(calls.filter(c => c.path === HOME)).toHaveLength(3);
    // Jittered doubling waits: at least 250 ms, then at least 500 ms
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(240);
    expect(times[2] - times[1]).toBeGreaterThanOrEqual(480);
    up = true;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(item(page, '77')).toBeVisible();
    await expect(page.locator('[data-lf="subs"]').getByText('Demo data')).toHaveCount(0);
  });

  for (const code of [401, 403]) {
    test(`a ${code} removes the token, asks for a new one and stops asking`, async ({ page }) => {
      let ok = false;
      const calls = mockEmissary(page, { ['GET ' + HOME]: () => ok ? pg([status(5)]) : { status: code, json: {} } });
      await page.goto(liveUrl());
      const bar = page.locator('[data-lf="subs"] [data-lf-bar]');
      await expect(bar).toContainText('The saved token was removed');
      await expect(bar.getByLabel('Access token')).toBeVisible();
      await page.waitForTimeout(1200);
      expect(calls).toHaveLength(1);
      expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
      // A new token goes on from here
      ok = true;
      await bar.getByLabel('Access token').fill('new_token_12345678');
      await bar.getByRole('button', { name: 'Connect' }).click();
      await expect(item(page, '5')).toBeVisible();
      expect(calls[1].auth).toBe('Bearer new_token_12345678');
    });
  }

  test('an unconfirmed server is not asked for anything, and its token is not kept, until you say yes', async ({ page }) => {
    await unconfirmed(page);
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(8)]) });
    await page.goto(liveUrl());
    await expect(page.getByRole('button', { name: 'Yes, use this server' })).toBeVisible();
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('Live: emissary.test');
    await page.waitForTimeout(800);
    expect(calls).toHaveLength(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
    await page.getByRole('button', { name: 'Yes, use this server' }).click();
    await expect(item(page, '8')).toBeVisible();
    expect(calls[0].auth).toBe('Bearer ' + TOKEN);
  });

  test('an address that is not allowed shows the demo and asks for nothing', async ({ page }) => {
    const calls = mockEmissary(page, {});
    await page.goto(PATH + '&live=' + encodeURIComponent('http://evil.test') + '#token=' + TOKEN);
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('not allowed');
    await expect(page.locator('[data-feed="home-subs"] article[data-note]').first()).toBeVisible();
    expect(calls).toHaveLength(0);
  });

  test('an older server without the extension route falls back to the plain timeline, without labels', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + PLAIN]: () => pg([status(3, { raw: { collection: COL } })]) });
    await page.goto(liveUrl());
    await expect(item(page, '3')).toBeVisible();
    await expect(item(page, '3')).not.toContainText('via ');
    expect(calls.map(c => c.path)).toEqual([HOME, PLAIN]);
    // Later refreshes go straight to the plain route
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect.poll(() => calls.length).toBe(3);
    expect(calls[2].path).toBe(PLAIN);
  });
});

test.describe('saving a collection from its label', () => {
  const both = () => pg([status(2, { raw: { collection: COL } }), status(1), status(3, { raw: { collection: COL } })]);

  test('unsave flips at once, locks the button, sends one request, then removes the collection posts', async ({ page }) => {
    let release; const gate = new Promise(r => { release = r; });
    const calls = mockEmissary(page, { ['GET ' + HOME]: both, ['POST ' + '/api/v1/emissary/collections/:id/unsave']: async () => { await gate; return { json: {} }; } });
    await page.goto(liveUrl());
    await expect(unsaveBtn(page)).toHaveCount(2);
    await page.evaluate(() => { const b = [...document.querySelectorAll('button[data-act="acol-save"]')]; b[0].click(); b[1].click(); });
    // The state flipped before the server answered, on every copy of the button, and they cannot be tapped again
    const toggles = page.locator('button[data-act="acol-save"]');
    await expect(toggles.first()).toHaveAttribute('aria-pressed', 'false');
    await expect(toggles.first()).toBeDisabled();
    await expect(toggles.nth(1)).toHaveAttribute('aria-pressed', 'false');
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(1);
    release();
    await expect(item(page, '2')).toHaveCount(0);
    await expect(item(page, '3')).toHaveCount(0);
    await expect(item(page, '1')).toBeVisible();
    await expect(page.getByText('Removed from your saved collections.')).toBeVisible();
    const posts = calls.filter(c => c.method === 'POST');
    expect(posts.map(c => c.path)).toEqual(['/api/v1/emissary/collections/' + COL.id + '/unsave']);
    expect(posts[0].auth).toBe('Bearer ' + TOKEN);
  });

  test('Undo saves the collection again and the refresh brings its posts back', async ({ page }) => {
    let saved = true;
    const calls = mockEmissary(page, {
      ['GET ' + HOME]: () => saved ? both() : pg([status(1)]),
      'POST /api/v1/emissary/collections/:id/unsave': () => { saved = false; return { json: {} }; },
      'POST /api/v1/emissary/collections/:id/save': () => { saved = true; return { json: {} }; }
    });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect(item(page, '2')).toHaveCount(0);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(item(page, '2')).toBeVisible();
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toHaveAttribute('aria-pressed', 'true');
    expect(calls.filter(c => c.method === 'POST').map(c => c.path.split('/').pop())).toEqual(['unsave', 'save']);
    expect(calls.filter(c => c.path === HOME)).toHaveLength(2);
  });

  test('a failed unsave puts the button back and says why', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: both, 'POST /api/v1/emissary/collections/:id/unsave': () => ({ status: 500, json: {} }) });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect(page.getByText('The server had a problem (500).')).toBeVisible({ timeout: 10000 });
    await expect(item(page, '2')).toBeVisible();
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toBeEnabled();
    // Retried with backoff, not hammered
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(3);
  });

  test('a 403 on unsave says the scope is missing, keeps the token that still reads, and leaves the list alone', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: both, 'POST /api/v1/emissary/collections/:id/unsave': () => ({ status: 403, json: {} }) });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect(page.getByText('The token is missing a scope. It needs read and write.').first()).toBeVisible();
    // No prompt for a new token, the token stays stored, the posts stay, and the toggle is back to saved and usable
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]').getByLabel('Access token')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toContain(TOKEN);
    await expect(item(page, '2')).toBeVisible();
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toBeEnabled();
    // A refused write is not tried again, and reading still works with the same token
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(1);
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect.poll(() => calls.filter(c => c.path === HOME).length).toBe(2);
    expect(calls.filter(c => c.path === HOME).every(c => c.auth === 'Bearer ' + TOKEN)).toBe(true);
  });

  test('a late 401 answering a request made with an old token does not remove the token pasted since', async ({ page }) => {
    let release; const gate = new Promise(r => { release = r; }); let gets = 0;
    const calls = mockEmissary(page, {
      ['GET ' + HOME]: () => ++gets === 2 ? { status: 401, json: {} } : both(),
      'POST /api/v1/emissary/collections/:id/unsave': async () => { await gate; return { status: 401, json: {} }; }
    });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect.poll(() => calls.filter(c => c.method === 'POST').length).toBe(1);
    // The refresh is refused: the old token goes and a new one is pasted
    await page.getByRole('button', { name: 'Refresh' }).click();
    const bar = page.locator('[data-lf="subs"] [data-lf-bar]');
    await expect(bar.getByLabel('Access token')).toBeVisible();
    await bar.getByLabel('Access token').fill('new_token_12345678');
    await bar.getByRole('button', { name: 'Connect' }).click();
    await expect(item(page, '2')).toBeVisible();
    // Now the save that was sent with the old token is refused
    release();
    await expect(page.getByText('The server refused the token.').first()).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toContain('new_token_12345678');
    await expect(bar.getByLabel('Access token')).toHaveCount(0);
    await expect(item(page, '2')).toBeVisible();
    expect(calls.filter(c => c.path === HOME).at(-1).auth).toBe('Bearer new_token_12345678');
  });

  test('a token refused on a list request while a save is in flight does not leave the toggle locked', async ({ page }) => {
    let release; const gate = new Promise(r => { release = r; });
    const calls = mockEmissary(page, {
      ['GET ' + HOME]: (c, n) => n === 2 ? { status: 401, json: { error: 'The access token is invalid' } } : both(),
      'POST /api/v1/emissary/collections/:id/unsave': async () => { await gate; return { json: {} }; }
    });
    await page.goto(liveUrl());
    await expect(unsaveBtn(page)).toHaveCount(2);
    await unsaveBtn(page).first().click();
    await expect(page.locator('button[data-act="acol-save"]').first()).toBeDisabled();
    // The refresh gets a 401 while the save is still out, so the token is dropped
    await page.getByRole('button', { name: 'Refresh' }).click();
    const bar = page.locator('[data-lf="subs"] [data-lf-bar]');
    await expect(bar.getByLabel('Access token')).toBeVisible();
    release();
    await expect.poll(() => calls.filter(c => c.method === 'POST').length).toBe(1);
    await bar.getByLabel('Access token').fill('new_token_12345678');
    await bar.getByRole('button', { name: 'Connect' }).click();
    await expect(item(page, '2')).toBeVisible();
    await expect(unsaveBtn(page).first()).toBeEnabled();
    // And it still works: one more tap sends the request
    await unsaveBtn(page).first().click();
    await expect.poll(() => calls.filter(c => c.method === 'POST').length).toBe(2);
  });

  test('a collection name with quotes and angle brackets stays inert on the collection page', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) });
    await page.goto(liveUrl());
    await expect(item(page, '1')).toBeVisible();
    const name = '"><img src=x onerror="window.__pwn=1"><b id="x">';
    // The page component is not exposed, so reach its logic object through React's fiber on a rendered node
    await page.evaluate(n => {
      const el = [...document.querySelectorAll('*')].find(e => Object.keys(e).some(k => k.startsWith('__reactFiber$'))), key = Object.keys(el).find(k => k.startsWith('__reactFiber$'));
      let f = el[key]; while (f && !(f.stateNode && f.stateNode.logic)) f = f.return;
      const c = f.stateNode.logic; c.lf.cols['c1'] = { name: n, busy: false }; c.acolSaved['c1'] = true;
      window.__aniF7.views.current.router.navigate('/collection/c1/');
    }, name);
    const btn = page.locator('[data-acol-body="c1"] button[data-act="acol-save"]');
    await expect(btn).toHaveCount(1);
    await expect(btn).toHaveAttribute('aria-label', 'Saved: ' + name);
    expect(await page.evaluate(() => window.__pwn)).toBeUndefined();
    expect(await page.locator('[data-acol-body="c1"] img[src="x"], [data-acol-body="c1"] #x, [data-acol-body="c1"] [onerror]').count()).toBe(0);
    expect(await page.locator('[data-lf-slot]').count()).toBe(0);
    // The string the page builds holds no server text at all, only an empty slot
    const html = await page.evaluate(() => { const el = [...document.querySelectorAll('*')].find(e => Object.keys(e).some(k => k.startsWith('__reactFiber$'))); let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber$'))]; while (f && !(f.stateNode && f.stateNode.logic)) f = f.return; return f.stateNode.logic.acolSaveBtn('c1'); });
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('Saved');
  });

  test('a 404 on unsave means it is already gone', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: both, 'POST /api/v1/emissary/collections/:id/unsave': () => ({ status: 404, json: {} }) });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect(item(page, '2')).toHaveCount(0);
    await expect(page.getByText('Removed from your saved collections.')).toBeVisible();
  });

  test('a label whose collection id is not 24 hex characters is dropped and never sent anywhere', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1, { raw: { collection: { id: '../../admin', name: 'Sneaky' } } }), status(2, { raw: { collection: { id: 'A1B2C3D4E5F6A1B2C3D4E5F6', name: 'Upper' } } }), status(3, { raw: { collection: { id: COL.id, name: '   ' } } })]) });
    await page.goto(liveUrl());
    await expect(item(page, '1')).toBeVisible();
    await expect(list(page)).not.toContainText('via ');
    await expect(page.locator('button[data-act="acol-save"]')).toHaveCount(0);
    expect(calls.filter(c => c.method === 'POST')).toHaveLength(0);
  });
});

// ---- Helpers for the tests below ----
const itemIds = page => logic(page, c => c.lf.feeds.subs.items.map(i => i.id));
const gate = () => { let release; const wait = new Promise(r => { release = r; }); return { wait, release }; };
// Which control has keyboard focus: its data-act, or bar / foot for those regions, else the tag name (BODY means focus was lost)
const active = page => page.evaluate(() => { const a = document.activeElement; return a.dataset.act || (a.hasAttribute('data-lf-bar') ? 'bar' : a.hasAttribute('data-lf-foot') ? 'foot' : a.tagName); });
// A server whose pages hold sizes[n] posts each, counting down from 1000, each with a Link to the next older page
const chain = sizes => c => {
  const m = /max_id=(\d+)/.exec(c.search), top = m ? +m[1] - 1 : 1000, idx = m ? Math.round((1000 - top) / 80) : 0, n = sizes[Math.min(idx, sizes.length - 1)];
  const posts = Array.from({ length: n }, (_, i) => status(top - i));
  return pg(posts, LIVE + HOME + '?limit=20&max_id=' + (top - n + 1));
};
const more = page => page.evaluate(() => document.querySelector('[data-act="lf-more"]').click());

test.describe('keyboard focus stays on the control that was used', () => {
  test('Refresh keeps focus while it runs and after', async ({ page }) => {
    const g = gate();
    mockEmissary(page, { ['GET ' + HOME]: async (c, n) => { if (n > 1) await g.wait; return pg([status(1)]); } });
    await page.goto(liveUrl());
    await expect(item(page, '1')).toBeVisible();
    await page.locator('[data-act="lf-refresh"]').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('Refreshing');
    expect(await active(page)).toBe('lf-refresh');
    g.release();
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).not.toContainText('Refreshing');
    expect(await active(page)).toBe('lf-refresh');
  });

  test('Retry leaves focus in the status bar, not on the page', async ({ page }) => {
    const g = gate(); let up = false;
    mockEmissary(page, { ['GET ' + HOME]: async () => { if (!up) return { status: 400, json: {} }; await g.wait; return pg([status(1)]); } });
    await page.goto(liveUrl());
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    up = true;
    await page.getByRole('button', { name: 'Retry' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).not.toContainText('Demo data');
    expect(await active(page)).toBe('bar');
    g.release();
    await expect(item(page, '1')).toBeVisible();
    expect(await active(page)).not.toBe('BODY');
  });

  test('Connect leaves focus in the status bar, not on the page', async ({ page }) => {
    const g = gate();
    mockEmissary(page, { ['GET ' + HOME]: async () => { await g.wait; return pg([status(1)]); } });
    await page.goto(PATH + '&live=' + encodeURIComponent(LIVE));
    const bar = page.locator('[data-lf="subs"] [data-lf-bar]');
    await bar.getByLabel('Access token').fill('new_token_12345678');
    await bar.getByRole('button', { name: 'Connect' }).focus();
    await page.keyboard.press('Enter');
    await expect(bar.getByLabel('Access token')).toHaveCount(0);
    expect(await active(page)).toBe('bar');
    g.release();
    await expect(item(page, '1')).toBeVisible();
    expect(await active(page)).not.toBe('BODY');
  });

  test('a token typed and sent with Enter does not lose focus either', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => ({ status: 400, json: {} }) });
    await page.goto(PATH + '&live=' + encodeURIComponent(LIVE));
    const input = page.locator('[data-lf="subs"] [data-lf-bar]').getByLabel('Access token');
    await input.fill('short');
    await input.press('Enter');
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toContainText('does not look like an access token');
    expect(await active(page)).not.toBe('BODY');
    expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label'))).toBe('Access token');
  });

  test('"Yes, use this server" leaves focus in the status bar', async ({ page }) => {
    await unconfirmed(page);
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(8)]) });
    await page.goto(liveUrl());
    await page.getByRole('button', { name: 'Yes, use this server' }).focus();
    await page.keyboard.press('Enter');
    await expect(item(page, '8')).toBeVisible();
    expect(await active(page)).not.toBe('BODY');
  });

  test('"Load older posts" keeps focus while loading, and the foot when the button goes away', async ({ page }) => {
    const g = gate();
    mockEmissary(page, { ['GET ' + HOME]: async c => { if (!c.search.includes('max_id=40')) return pg([status(50)], LIVE + HOME + '?limit=20&max_id=40'); await g.wait; return pg([status(39)]); } });
    await page.goto(liveUrl());
    await page.getByRole('button', { name: 'Load older posts' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-act="lf-more"]')).toHaveText('Loading…');
    expect(await active(page)).toBe('lf-more');
    // Pressing it again while it loads does nothing
    await page.keyboard.press('Enter');
    g.release();
    await expect(item(page, '39')).toBeVisible();
    await expect(page.locator('[data-act="lf-more"]')).toHaveCount(0);
    expect(await active(page)).toBe('foot');
  });

  test('the button stays when more pages follow', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: chain([3]) });
    await page.goto(liveUrl());
    await page.getByRole('button', { name: 'Load older posts' }).focus();
    await page.keyboard.press('Enter');
    await expect(item(page, '997')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load older posts' })).toBeVisible();
    expect(await active(page)).toBe('lf-more');
  });
});

test.describe('touch targets in the status bar', () => {
  const tall = async (loc, min = 44) => expect((await loc.boundingBox()).height).toBeGreaterThanOrEqual(min);

  test('Yes, use this server', async ({ page }) => {
    await unconfirmed(page);
    mockEmissary(page, {});
    await page.goto(liveUrl());
    await tall(page.getByRole('button', { name: 'Yes, use this server' }));
  });

  test('the token field, Connect, Retry and Refresh', async ({ page }) => {
    let up = false;
    mockEmissary(page, { ['GET ' + HOME]: () => up ? pg([status(1)]) : { status: 400, json: {} } });
    await page.goto(PATH + '&live=' + encodeURIComponent(LIVE));
    const bar = page.locator('[data-lf="subs"] [data-lf-bar]');
    await tall(bar.getByLabel('Access token'));
    await tall(bar.getByRole('button', { name: 'Connect' }));
    await bar.getByLabel('Access token').fill('new_token_12345678');
    await bar.getByRole('button', { name: 'Connect' }).click();
    await tall(bar.getByRole('button', { name: 'Retry' }));
    up = true;
    await bar.getByRole('button', { name: 'Retry' }).click();
    await tall(bar.getByRole('button', { name: 'Refresh' }));
  });
});

test.describe('the 400 post limit and paging', () => {
  test('paging stops at 400 posts', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: chain([80]) });
    await page.goto(liveUrl());
    for (let i = 1; i < 5; i++) { await expect(page.locator('[data-lf="subs"] [data-lf-id]')).toHaveCount(80 * i); await more(page); }
    await expect(page.locator('[data-lf="subs"] [data-lf-id]')).toHaveCount(400);
    await expect(page.getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
    expect(await itemIds(page)).toHaveLength(400);
  });

  test('a refresh at the limit does not keep a next link that would skip the posts it cut', async ({ page }) => {
    let refreshed = false;
    mockEmissary(page, { ['GET ' + HOME]: c => refreshed ? pg([...Array.from({ length: 79 }, (_, i) => status(1079 - i)), status(1000)], LIVE + HOME + '?limit=20&max_id=1000') : chain([80, 80, 80, 80, 60])(c) });
    await page.goto(liveUrl());
    for (let i = 1; i < 5; i++) { await expect(page.locator('[data-lf="subs"] [data-lf-id]')).toHaveCount(80 * i); await more(page); }
    await expect(page.locator('[data-lf="subs"] [data-lf-id]')).toHaveCount(380);
    await expect(page.getByRole('button', { name: 'Load older posts' })).toBeVisible();
    refreshed = true;
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect.poll(async () => (await itemIds(page)).length).toBe(400);
    // 59 posts below the cut are not reachable from the old link, so there is no link
    await expect(page.getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
    expect(await logic(page, c => c.lf.feeds.subs.next)).toBe('');
    const ids = await itemIds(page);
    expect(new Set(ids).size).toBe(400);
    expect(ids[0]).toBe('1079');
  });

  test('a refresh below the limit keeps the next link', async ({ page }) => {
    let refreshed = false;
    mockEmissary(page, { ['GET ' + HOME]: c => refreshed ? pg([status(1001), status(1000)], LIVE + HOME + '?limit=20&max_id=1000') : pg([status(1000), status(999)], LIVE + HOME + '?limit=20&max_id=999') });
    await page.goto(liveUrl());
    await expect(item(page, '999')).toBeVisible();
    refreshed = true;
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(item(page, '1001')).toBeVisible();
    expect(await logic(page, c => c.lf.feeds.subs.next)).toBe(HOME + '?limit=20&max_id=999');
  });

  test('a page the server sends twice adds nothing and ends paging', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(3), status(2)], LIVE + HOME + '?limit=20&max_id=2') });
    await page.goto(liveUrl());
    await expect(item(page, '3')).toBeVisible();
    await more(page);
    await expect(page.getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
    expect(await itemIds(page)).toEqual(['3', '2']);
  });

  test('a post repeated inside one page, or in a later page, is kept once in the list', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: c => c.search.includes('max_id') ? pg([status(2), status(1)]) : pg([status(3), status(3), status(2)], LIVE + HOME + '?limit=20&max_id=2') });
    await page.goto(liveUrl());
    await expect(item(page, '3')).toBeVisible();
    expect(await itemIds(page)).toEqual(['3', '2']);
    await more(page);
    await expect(item(page, '1')).toBeVisible();
    expect(await itemIds(page)).toEqual(['3', '2', '1']);
  });

  test('a refresh that reorders posts it already had does not list them twice', async ({ page }) => {
    let n = 0;
    mockEmissary(page, { ['GET ' + HOME]: () => ++n === 1 ? pg([status(10), status(9), status(8)]) : pg([status(9), status(10)]) });
    await page.goto(liveUrl());
    await expect(item(page, '8')).toBeVisible();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect.poll(() => n).toBe(2);
    await expect.poll(async () => (await itemIds(page)).join()).toBe('9,10,8');
  });

  test('two loads at once send one request', async ({ page }) => {
    const g = gate();
    const calls = mockEmissary(page, { ['GET ' + HOME]: async () => { await g.wait; return pg([status(1)]); } });
    await page.goto(liveUrl());
    await expect.poll(() => calls.length).toBe(1);
    await logic(page, c => { c.lfLoad(c.lf.feeds.subs); c.lfLoad(c.lf.feeds.subs); });
    await page.waitForTimeout(300);
    g.release();
    await expect(item(page, '1')).toBeVisible();
    expect(calls.filter(c => c.path === HOME)).toHaveLength(1);
  });

  test('an older-posts answer that arrives after the token was dropped is thrown away', async ({ page }) => {
    const g = gate();
    const calls = mockEmissary(page, {
      ['GET ' + HOME]: async c => { if (!c.search.includes('max_id')) return pg([status(2, { raw: { collection: COL } }), status(1)], LIVE + HOME + '?limit=20&max_id=1'); await g.wait; return pg([status(0)]); },
      'POST /api/v1/emissary/collections/:id/unsave': () => ({ status: 401, json: {} })
    });
    await page.goto(liveUrl());
    await expect(item(page, '2')).toBeVisible();
    await more(page);
    await expect.poll(() => calls.filter(c => c.search.includes('max_id')).length).toBe(1);
    await unsaveBtn(page).first().click();
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]').getByLabel('Access token')).toBeVisible();
    g.release();
    await page.waitForTimeout(400);
    expect(await itemIds(page)).toEqual([]);
    await expect(page.locator('[data-lf="subs"] [data-lf-id]')).toHaveCount(0);
  });

  test('the 60 second return-to-tab refresh waits for a minute', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]) });
    await page.goto(liveUrl());
    await expect(item(page, '1')).toBeVisible();
    const back = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await back();
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(1);
    await logic(page, c => { c.lf.feeds.subs.lastAt = Date.now() - 61000; });
    await back();
    await expect.poll(() => calls.length).toBe(2);
    await back();
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(2);
  });
});

test.describe('saving: one request per tap', () => {
  test('a second tap on a collection that is already being saved is ignored', async ({ page }) => {
    const g = gate();
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(2, { raw: { collection: COL } })]), 'POST /api/v1/emissary/collections/:id/unsave': async () => { await g.wait; return { json: {} }; } });
    await page.goto(liveUrl());
    await expect(unsaveBtn(page)).toHaveCount(1);
    await logic(page, c => { c.lfSave('a1b2c3d4e5f6a1b2c3d4e5f6'); c.lfSave('a1b2c3d4e5f6a1b2c3d4e5f6'); });
    await page.waitForTimeout(300);
    g.release();
    await expect(item(page, '2')).toHaveCount(0);
    expect(calls.filter(c => c.method === 'POST').map(c => c.path.split('/').pop())).toEqual(['unsave']);
  });
});

test.describe('what the page draws from server content', () => {
  const full = (extra = {}) => status(7, { raw: { content: '<p>one<br>two</p><p>three</p>', ...extra } });

  test('line breaks are kept, and script, style, noscript and template text is not shown', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([full({ content: '<p>one<br>two</p><script>SCRIPTWORD</script><style>STYLEWORD</style><noscript>NOSCRIPTWORD</noscript><template>TEMPLATEWORD</template><p>three</p>' })]) });
    await page.goto(liveUrl());
    const post = item(page, '7');
    await expect(post).toContainText('three');
    expect(await post.locator('p br').count()).toBe(1);
    const t = await post.innerText();
    for (const w of ['SCRIPTWORD', 'STYLEWORD', 'NOSCRIPTWORD', 'TEMPLATEWORD']) expect(t).not.toContain(w);
    expect(t).toMatch(/one\s*\n\s*two/);
  });

  test('only image attachments are drawn, from the preview, and images do not send a referrer', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([full({ media_attachments: [
      { type: 'video', url: 'https://remote.example/v.mp4', preview_url: 'https://remote.example/vp.png' },
      { type: 'image', url: 'https://remote.example/full.png', preview_url: 'https://remote.example/prev.png', description: 'a cat' },
      { type: 'image', url: 'javascript:alert(1)' }
    ] })]) });
    await page.goto(liveUrl());
    const post = item(page, '7');
    await expect(post).toContainText('three');
    const imgs = await post.locator('img').evaluateAll(l => l.map(i => ({ src: i.getAttribute('src'), alt: i.alt, rp: i.getAttribute('referrerpolicy') })));
    // The avatar comes first, then the one image attachment
    expect(imgs).toEqual([{ src: 'https://remote.example/a.png', alt: '', rp: 'no-referrer' }, { src: 'https://remote.example/prev.png', alt: 'a cat', rp: 'no-referrer' }]);
  });

  test('a post that boosts a boost is dropped, a single boost shows the original', async ({ page }) => {
    const inner = status(6, { raw: { content: '<p>deep</p>' } });
    mockEmissary(page, { ['GET ' + HOME]: () => pg([
      status(5, { raw: { reblog: status(8, { raw: { reblog: inner } }) } }),
      status(4, { raw: { reblog: status(3, { raw: { content: '<p>original</p>' } }) } }),
      status(2)
    ]) });
    await page.goto(liveUrl());
    await expect(item(page, '2')).toBeVisible();
    await expect(item(page, '5')).toHaveCount(0);
    await expect(item(page, '4')).toContainText('reposted');
    await expect(item(page, '4')).toContainText('original');
    expect(await itemIds(page)).toEqual(['4', '2']);
  });

  test('links with a user name or password are plain text, here and in the shared address check', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([full({ content: '<p><a href="https://user:pw@ok.example/x">cred link</a> <a href="https://ok.example/y">fine link</a></p>', account: { id: 'u', acct: 'mara', display_name: 'Mara', url: 'https://u:p@remote.example/@mara', avatar: 'https://u:p@remote.example/a.png' } })]) });
    await page.goto(liveUrl());
    const post = item(page, '7');
    await expect(post).toContainText('cred link');
    expect(await post.locator('a').evaluateAll(l => l.map(a => a.href))).toEqual(['https://ok.example/y']);
    expect(await post.locator('img').count()).toBe(0);
    expect(await page.evaluate(() => [QwertyLive.url('https://u:p@a.example/'), QwertyLive.url('https://u@a.example/'), QwertyLive.url('https://a.example/p')])).toEqual(['', '', 'https://a.example/p']);
  });

  test('the token field hides what is typed', async ({ page }) => {
    mockEmissary(page, {});
    await page.goto(PATH + '&live=' + encodeURIComponent(LIVE));
    const input = page.locator('[data-lf="subs"] [data-lf-bar]').getByLabel('Access token');
    await expect(input).toHaveAttribute('type', 'password');
    await expect(input).toHaveAttribute('autocomplete', 'off');
  });
});

test.describe('requests', () => {
  test('every request refuses redirects, sends no cookies or referrer, and is not cached', async ({ page }) => {
    // The browser and Playwright both end a mocked redirect as a network error, so the options themselves are what can be checked
    await page.addInitScript(() => { const f = window.fetch; window.__inits = []; window.fetch = (u, o) => { window.__inits.push({ u: String(u), ...o, headers: undefined, signal: undefined }); return f(u, o); }; });
    mockEmissary(page, { ['GET ' + HOME]: () => pg([status(2, { raw: { collection: COL } })]), 'POST /api/v1/emissary/collections/:id/unsave': () => ({ json: {} }) });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect(page.getByText('Removed from your saved collections.')).toBeVisible();
    const inits = await page.evaluate(() => window.__inits.filter(i => i.u.startsWith('https://emissary.test')));
    expect(inits.map(i => i.method)).toEqual(['GET', 'POST']);
    for (const i of inits) expect([i.redirect, i.credentials, i.referrerPolicy, i.cache]).toEqual(['error', 'omit', 'no-referrer', 'no-store']);
  });

  test('only a GET, or a call marked repeat-safe, is tried again', async ({ page }) => {
    test.setTimeout(60000);
    const calls = mockEmissary(page, { 'GET /api/v1/probe': () => ({ status: 503, json: {} }), 'POST /api/v1/probe': () => ({ status: 503, json: {} }) });
    await page.goto(liveUrl());
    await expect(page.locator('[data-lf="subs"] [data-lf-bar]')).toBeVisible();
    const before = calls.length;
    const run = o => page.evaluate(async o => { try { await QwertyLive.request({ origin: 'https://emissary.test', token: 'tok_9f3a1c7e2b5d48a6' }, '/api/v1/probe', o); } catch (e) { return e.status; } }, o);
    expect(await run({ method: 'POST' })).toBe(503);
    expect(calls.slice(before).filter(c => c.method === 'POST')).toHaveLength(1);
    expect(await run({ method: 'POST', idempotent: true })).toBe(503);
    expect(calls.slice(before).filter(c => c.method === 'POST')).toHaveLength(4);
    expect(await run({})).toBe(503);
    expect(calls.slice(before).filter(c => c.method === 'GET' && c.path === '/api/v1/probe')).toHaveLength(3);
  });
});

test.describe('on the production origin', () => {
  // The page is served from https://qwerty.social/app/, as the proxy in front of Emissary would.
  async function onProduction(page) {
    await page.route('https://qwerty.social/app/**', async route => {
      const u = new URL(route.request().url());
      const r = await fetch('http://127.0.0.1:8099/' + u.pathname.slice('/app/'.length));
      await route.fulfill({ status: r.status, contentType: r.headers.get('content-type') || 'text/plain', body: Buffer.from(await r.arrayBuffer()) });
    });
  }

  test('?live= does not point the reader at another server, even one already confirmed in this tab, and a token in the address is still removed', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + PLAIN]: () => pg([status(1)]) }), outside = requestsTo(page, 'emissary.test');
    await onProduction(page);
    await page.goto('https://qwerty.social' + '/app' + liveUrl());
    await expect(page.locator('[data-feed="home-subs"] article[data-note]').first()).toBeVisible();
    await page.waitForTimeout(600);
    await expect(page.locator('[data-lf]')).toHaveCount(0);
    expect(calls).toHaveLength(0);
    expect(outside).toHaveLength(0);
    expect(page.url()).not.toContain(TOKEN);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
  });

  test('the same address on a development host still opens the live reader', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg([status(1)]), ['GET ' + PLAIN]: () => pg([status(1)]) });
    await page.goto(liveUrl());
    await expect(item(page, '1')).toBeVisible();
    expect(calls.length).toBeGreaterThan(0);
  });
});
