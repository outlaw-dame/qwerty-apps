import { test, expect } from '@playwright/test';
import { isolate } from './helpers.mjs';
import { LIVE, TOKEN, COL, status, page as pg, mockEmissary, watchConsole } from './mock-emissary.js';

const HOME = '/api/v1/emissary/timelines/home';
const PLAIN = '/api/v1/timelines/home';
const PATH = '/AniF7v4%20Newsfeed.dc.html?theme=ios';
const liveUrl = (extra = '') => PATH + '&live=' + encodeURIComponent(LIVE) + extra + '#token=' + TOKEN;
const list = page => page.locator('[data-lf-list]');
const item = (page, id) => page.locator('[data-lf-id="' + id + '"]');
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
    await expect(page.locator('[data-lf-bar]')).toContainText('Live: emissary.test');
    await expect(page.getByText('Demo data')).toHaveCount(0);
    // The labelled post has a Save toggle that starts on, since the server only labels saved collections
    await expect(item(page, '2').locator('button[data-act="acol-save"]')).toHaveAttribute('aria-pressed', 'true');
    // The demo posts are not shown beside the live ones
    await expect(page.locator('[data-feed="home-subs"] article[data-note]')).toHaveCount(0);
    expect(calls.filter(c => c.path === HOME).map(c => c.search)).toEqual(['?limit=20']);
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
    expect(await page.evaluate(() => [...document.querySelectorAll('[data-lf-list] p *')].map(e => e.localName).filter(n => n !== 'a' && n !== 'br'))).toEqual([]);
    expect(await list(page).locator('script, iframe, style, svg, object, embed').count()).toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll('[data-lf-list] *')].some(e => e.getAttributeNames().some(a => /^on/i.test(a))))).toBe(false);
    // Links: only http(s), always opened safely. The javascript:, data: and scheme-less ones are plain text
    const links = await page.evaluate(() => [...document.querySelectorAll('[data-lf-list] p a')].map(a => ({ href: a.href, rel: a.rel, target: a.target })));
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
    expect(paged).toEqual(['?limit=20', '?limit=20&max_id=30']);
    expect(calls.every(c => c.url.startsWith(LIVE + '/'))).toBe(true);
    expect(outside).toHaveLength(0);
    // Posts the server repeats are shown once, and with no next link the button is gone
    expect(await page.locator('[data-lf-id="30"]').count()).toBe(1);
    await expect(page.getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
  });

  test('a failed page keeps what is shown and offers another try', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: (c, n) => c.search.includes('max_id') ? (c.search.includes('max_id=5') && n < 5 ? { status: 400, json: {} } : pg([status(4)])) : pg([status(6)], LIVE + HOME + '?limit=20&max_id=5') });
    await page.goto(liveUrl());
    await page.getByRole('button', { name: 'Load older posts' }).click();
    await expect(page.locator('[data-lf-foot]')).toContainText('The server refused the request (400).');
    await expect(item(page, '6')).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('[data-lf-foot]')).toContainText('The server refused the request (400).');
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
    await page.evaluate(() => { document.querySelector('[data-lf-list]').closest('.page-content').scrollTop = 1500; });
    const probe = () => page.evaluate(() => ({ y: document.querySelector('[data-lf-id="110"]').getBoundingClientRect().top, st: document.querySelector('[data-lf-list]').closest('.page-content').scrollTop }));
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
    const ids2 = await page.evaluate(() => [...document.querySelectorAll('[data-lf-id]')].map(e => e.dataset.lfId));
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
    expect(calls.map(c => c.search)).toEqual(['?limit=20', '?limit=20', '?limit=20&max_id=49']);
  });

  test('an empty timeline says so, and does not fall back to demo posts', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([]) });
    await page.goto(liveUrl());
    await expect(list(page)).toContainText('Your feed is quiet.');
    await expect(list(page)).toContainText('live home timeline on emissary.test');
    await expect(page.locator('[data-feed="home-subs"] article[data-note]')).toHaveCount(0);
    await expect(page.getByText('Demo data')).toHaveCount(0);
  });

  test('a server that keeps failing leads to demo data with a Retry, after three spaced tries', async ({ page }) => {
    const times = []; let up = false;
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => { times.push(Date.now()); return up ? pg([status(77)]) : { status: 503, json: {} }; } });
    await page.goto(liveUrl());
    await expect(page.locator('[data-lf-bar]')).toContainText('Demo data', { timeout: 15000 });
    await expect(page.locator('[data-lf-bar]')).toContainText('The server had a problem (503).');
    await expect(page.locator('[data-feed="home-subs"] article[data-note]').first()).toBeVisible();
    expect(calls.filter(c => c.path === HOME)).toHaveLength(3);
    // Jittered doubling waits: at least 250 ms, then at least 500 ms
    expect(times[1] - times[0]).toBeGreaterThanOrEqual(240);
    expect(times[2] - times[1]).toBeGreaterThanOrEqual(480);
    up = true;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(item(page, '77')).toBeVisible();
    await expect(page.getByText('Demo data')).toHaveCount(0);
  });

  for (const code of [401, 403]) {
    test(`a ${code} removes the token, asks for a new one and stops asking`, async ({ page }) => {
      let ok = false;
      const calls = mockEmissary(page, { ['GET ' + HOME]: () => ok ? pg([status(5)]) : { status: code, json: {} } });
      await page.goto(liveUrl());
      const bar = page.locator('[data-lf-bar]');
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
    await expect(page.locator('[data-lf-bar]')).toContainText('Live: emissary.test');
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
    await expect(page.locator('[data-lf-bar]')).toContainText('not allowed');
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

  test('a 403 on unsave says the scope is missing and asks for a new token', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: both, 'POST /api/v1/emissary/collections/:id/unsave': () => ({ status: 403, json: {} }) });
    await page.goto(liveUrl());
    await unsaveBtn(page).first().click();
    await expect(page.getByText('The token is missing a scope. It needs read and write.').first()).toBeVisible();
    await expect(page.locator('[data-lf-bar]').getByLabel('Access token')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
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
    const bar = page.locator('[data-lf-bar]');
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
