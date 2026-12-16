import { test, expect } from '@playwright/test';
import { isolate, logic } from './helpers.mjs';
import { LIVE, TOKEN, status, fyStatus, page as pg, mockEmissary, watchConsole } from './mock-emissary.js';

const HOME = '/api/v1/emissary/timelines/home';
const FY = '/api/v1/emissary/timelines/for_you';
const PATH = '/AniF7v4%20Newsfeed.dc.html?theme=ios';
const liveUrl = (extra = '') => PATH + '&live=' + encodeURIComponent(LIVE) + extra + '#token=' + TOKEN;
const subs = page => page.locator('[data-lf="subs"]');
const fy = page => page.locator('[data-lf="foryou"]');
const fyItem = (page, id) => fy(page).locator('[data-lf-id="' + id + '"]');
const openForYou = page => page.locator('a[href="#home-foryou"]').first().click();

test.beforeEach(async ({ page }) => {
  await isolate(page);
  await page.addInitScript(([k, v]) => {
    try { localStorage.setItem('qwerty-onboarded', '1'); if (!sessionStorage.getItem('test-fresh')) sessionStorage.setItem(k, v); } catch (e) {}
  }, ['qwerty-live-host', LIVE]);
});
const unconfirmed = page => page.addInitScript(() => { try { if (!sessionStorage.getItem('test-fresh')) { sessionStorage.setItem('test-fresh', '1'); sessionStorage.removeItem('qwerty-live-host'); } } catch (e) {} });
const base = { ['GET ' + HOME]: () => pg([status(1)]) };

test.describe('For You: when it loads', () => {
  test('nothing is asked of For You until its tab is opened', async ({ page }) => {
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => pg([fyStatus(7)]) });
    await page.goto(liveUrl());
    await expect(subs(page).locator('[data-lf-id="1"]')).toBeVisible();
    await page.waitForTimeout(500);
    expect(calls.filter(c => c.path === FY)).toHaveLength(0);
    await openForYou(page);
    await expect(fyItem(page, '7')).toBeVisible();
    expect(calls.filter(c => c.path === FY).map(c => c.search)).toEqual(['?limit=20']);
    // The plain home route is never used for For You
    expect(calls.filter(c => c.path !== FY && c.path !== HOME)).toHaveLength(0);
  });

  test('before the server is confirmed or a token exists, opening the tab asks for nothing', async ({ page }) => {
    await unconfirmed(page);
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => pg([fyStatus(7)]) });
    await page.goto(PATH + '&live=' + encodeURIComponent(LIVE));
    await openForYou(page);
    await expect(page.getByRole('button', { name: 'Yes, use this server' })).toBeVisible();
    await page.waitForTimeout(400);
    expect(calls).toHaveLength(0);
    // Confirming, then pasting a token, is what starts it
    await page.getByRole('button', { name: 'Yes, use this server' }).click();
    const bar = fy(page).locator('[data-lf-bar]');
    await expect(bar.getByLabel('Access token')).toBeVisible();
    await page.waitForTimeout(300);
    expect(calls).toHaveLength(0);
    await bar.getByLabel('Access token').fill('new_token_12345678');
    await bar.getByRole('button', { name: 'Connect' }).click();
    await expect(fyItem(page, '7')).toBeVisible();
    expect(calls.filter(c => c.path === FY).map(c => c.auth)).toEqual(['Bearer new_token_12345678']);
  });

  test('the token is only in the Authorization header, never in an address or the console', async ({ page }) => {
    const logs = watchConsole(page);
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => pg([fyStatus(7)]) });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fyItem(page, '7')).toBeVisible();
    expect(calls.every(c => c.auth === 'Bearer ' + TOKEN)).toBe(true);
    expect(calls.map(c => c.url).join('\n')).not.toContain(TOKEN);
    expect(page.url()).not.toContain(TOKEN);
    expect(logs.join('\n')).not.toContain(TOKEN);
  });
});

test.describe('For You: the reason line', () => {
  test('each kind shows its words and icon as plain text, above the author', async ({ page }) => {
    mockEmissary(page, {
      ...base,
      ['GET ' + FY]: () => pg([
        fyStatus(4, 'following', 'From Mara Okafor, who you follow'),
        fyStatus(3, 'boost', 'Boosted by Theo'),
        fyStatus(2, 'reaction', 'Liked by Theo'),
        fyStatus(1, 'tag', 'From #writing, a hashtag you follow')
      ])
    });
    await page.goto(liveUrl());
    await openForYou(page);
    const want = { 4: ['following', 'ph-user-check', 'From Mara Okafor, who you follow'], 3: ['boost', 'ph-repeat', 'Boosted by Theo'], 2: ['reaction', 'ph-heart', 'Liked by Theo'], 1: ['tag', 'ph-hash', 'From #writing, a hashtag you follow'] };
    for (const [id, [kind, icon, label]] of Object.entries(want)) {
      const row = fyItem(page, id).locator('[data-lf-why]');
      await expect(row).toHaveAttribute('data-lf-why', kind);
      await expect(row.locator('span')).toHaveText(label);
      expect(await logic(page, (c, k) => c.LF_KINDS[k], kind)).toBe(icon);
      await expect(row.locator('i')).toHaveAttribute('aria-hidden', 'true');
      // Not a control, and it sits before the author line
      expect(await row.locator('a, button, input').count()).toBe(0);
      expect(await fyItem(page, id).locator('article').evaluate(a => a.firstElementChild.hasAttribute('data-lf-why'))).toBe(true);
    }
  });

  test('a long label wraps instead of being cut to one line, and stops at four lines', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const long = 'From ' + 'a very long name '.repeat(9).trim() + ', who you follow';
    const huge = 'x'.repeat(160);
    mockEmissary(page, { ...base, ['GET ' + FY]: () => pg([fyStatus(3, 'following', long), fyStatus(2, 'following', huge), fyStatus(1, 'following', 'Short one')]) });
    await page.goto(liveUrl());
    await openForYou(page);
    const measure = id => fyItem(page, id).locator('[data-lf-why] span').evaluate(el => {
      const cs = getComputedStyle(el), line = parseFloat(cs.lineHeight);
      return { lines: Math.round(el.clientHeight / line), clamp: cs.webkitLineClamp, white: cs.whiteSpace, text: el.textContent, overflowX: el.scrollWidth > el.clientWidth + 1 };
    });
    const a = await measure('3'), b = await measure('2'), c = await measure('1');
    expect(a.white).not.toBe('nowrap');
    expect(a.clamp).toBe('4');
    expect(a.lines).toBeGreaterThan(1);
    expect(a.lines).toBeLessThanOrEqual(4);
    expect(a.text.length).toBeGreaterThan(100);
    // A long word with no spaces breaks inside the row instead of running past the edge
    expect(b.overflowX).toBe(false);
    expect(b.lines).toBeGreaterThan(1);
    expect(b.text).toBe(huge);
    expect(c.lines).toBe(1);
  });

  test('hostile names and labels stay inert text and are cut to size', async ({ page }) => {
    const outside = [];
    page.on('request', r => { if (new URL(r.url()).hostname === 'evil.test') outside.push(r.url()); });
    mockEmissary(page, {
      ...base,
      ['GET ' + FY]: () => pg([
        fyStatus(3, 'boost', 'Boosted by <img src="https://evil.test/x.png" onerror="window.__pwn=1"><script>window.__pwn=2</script>'),
        fyStatus(2, 'reaction', 'Liked by \u202Egnirts\u202C &lt;b&gt;bold&lt;/b&gt; &amp;lt;'),
        fyStatus(1, 'tag', 'From #' + 'w'.repeat(400))
      ])
    });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fyItem(page, '3')).toBeVisible();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__pwn)).toBeUndefined();
    expect(outside).toHaveLength(0);
    const row = id => fyItem(page, id).locator('[data-lf-why] span');
    await expect(row('3')).toHaveText('Boosted by <img src="https://evil.test/x.png" onerror="window.__pwn=1"><script>window.__pwn=2</script>');
    expect(await fyItem(page, '3').locator('[data-lf-why] *').evaluateAll(els => els.map(e => e.localName))).toEqual(['i', 'span']);
    // An escaped bracket comes back as the character, drawn as text. A doubly escaped one is shown once-decoded, never as markup.
    await expect(row('2')).toHaveText('Liked by gnirts <b>bold</b> &lt;');
    expect(await fyItem(page, '2').locator('b').count()).toBe(0);
    expect(await row('2').innerText()).not.toMatch(/[\u202A-\u202E\u2066-\u2069]/);
    expect((await row('1').innerText()).length).toBeLessThanOrEqual(160);
  });

  test('an unknown kind, a missing reason or an empty label shows the post and no reason row', async ({ page }) => {
    mockEmissary(page, {
      ...base,
      ['GET ' + FY]: () => pg([
        fyStatus(4, 'trending', 'Everyone is reading this'),
        fyStatus(3, null),
        fyStatus(2, 'following', '   '),
        fyStatus(1, '__proto__', 'x'),
        fyStatus(5, 'following', 'From Mara Okafor, who you follow')
      ])
    });
    await page.goto(liveUrl());
    await openForYou(page);
    for (const id of ['4', '3', '2', '1']) {
      await expect(fyItem(page, id)).toContainText('Post number ' + id);
      await expect(fyItem(page, id).locator('[data-lf-why]')).toHaveCount(0);
    }
    await expect(fyItem(page, '5').locator('[data-lf-why]')).toHaveCount(1);
  });

  test('Subscriptions never draws a reason, even when the server sends one', async ({ page }) => {
    mockEmissary(page, { ['GET ' + HOME]: () => pg([fyStatus(1, 'following', 'From Mara Okafor, who you follow')]) });
    await page.goto(liveUrl());
    await expect(subs(page).locator('[data-lf-id="1"]')).toBeVisible();
    await expect(subs(page).locator('[data-lf-why]')).toHaveCount(0);
  });
});

test.describe('Subscriptions asks for its segment', () => {
  test('the first request and the next page both carry segment=subscriptions', async ({ page }) => {
    const calls = mockEmissary(page, {
      ['GET ' + HOME]: c => c.search.includes('max_id')
        ? pg([status(1)])
        : pg([status(3), status(2)], 'https://emissary.test' + HOME + '?limit=20&max_id=2&segment=subscriptions&evil=1')
    });
    await page.goto(liveUrl());
    await expect(subs(page).locator('[data-lf-id="3"]')).toBeVisible();
    await subs(page).getByRole('button', { name: 'Load older posts' }).click();
    await expect(subs(page).locator('[data-lf-id="1"]')).toBeVisible();
    expect(calls.filter(c => c.path === HOME).map(c => c.search)).toEqual(['?limit=20&segment=subscriptions', '?limit=20&max_id=2&segment=subscriptions']);
  });

  test('a server without the extension route falls back to the plain route with no segment', async ({ page }) => {
    const calls = mockEmissary(page, { 'GET /api/v1/timelines/home': () => pg([status(8)]) });
    await page.goto(liveUrl());
    await expect(subs(page).locator('[data-lf-id="8"]')).toBeVisible();
    expect(calls.map(c => c.path + c.search)).toEqual([HOME + '?limit=20&segment=subscriptions', '/api/v1/timelines/home?limit=20']);
  });

  test('a Link header with another segment gives no next page, a good one keeps it', async ({ page }) => {
    mockEmissary(page, base);
    await page.goto(liveUrl());
    const next = await page.evaluate(([h]) => {
      const l = v => '<https://emissary.test' + h + '?limit=20&max_id=5' + v + '>; rel="next"';
      return [QwertyLive.nextPath(l('&segment=subscriptions'), h), QwertyLive.nextPath(l('&segment=for_you'), h), QwertyLive.nextPath(l('&segment='), h), QwertyLive.nextPath(l('&segment=subscriptions%0d%0a'), h), QwertyLive.nextPath(l(''), h)];
    }, [HOME]);
    expect(next).toEqual([HOME + '?limit=20&max_id=5&segment=subscriptions', '', '', '', HOME + '?limit=20&max_id=5']);
  });
});

test.describe('For You: paging and empty', () => {
  test('the next page follows the Link, and the last page has no button and no further request', async ({ page }) => {
    const calls = mockEmissary(page, {
      ...base,
      ['GET ' + FY]: c => c.search.includes('max_id=2') ? pg([fyStatus(1)]) : pg([fyStatus(3), fyStatus(2)], LIVE + FY + '?limit=20&max_id=2')
    });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fyItem(page, '3')).toBeVisible();
    const more = fy(page).getByRole('button', { name: 'Load older posts' });
    await more.click();
    await expect(fyItem(page, '1')).toBeVisible();
    await expect(more).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(calls.filter(c => c.path === FY).map(c => c.search)).toEqual(['?limit=20', '?limit=20&max_id=2']);
  });

  test('a single page without a next link shows no Load older posts button', async ({ page }) => {
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => pg([fyStatus(2), fyStatus(1)]) });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fyItem(page, '2')).toBeVisible();
    await expect(fy(page).getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
    expect(calls.filter(c => c.path === FY)).toHaveLength(1);
  });

  test('an empty For You gives the design empty state and says it is live', async ({ page }) => {
    mockEmissary(page, { ...base, ['GET ' + FY]: () => pg([]) });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fy(page)).toContainText('For You follows your interests.');
    await expect(fy(page)).toContainText('This is your live For You on emissary.test. It has no posts yet.');
    await expect(fy(page).locator('[data-lf-bar]').getByText('Demo data')).toHaveCount(0);
    await expect(fy(page).getByRole('button', { name: 'Load older posts' })).toHaveCount(0);
  });

  test('an older post already loaded is not listed twice after a refresh', async ({ page }) => {
    let refreshed = false;
    mockEmissary(page, {
      ...base,
      ['GET ' + FY]: c => c.search.includes('max_id') ? pg([fyStatus(1)]) : refreshed ? pg([fyStatus(4), fyStatus(3), fyStatus(2)], LIVE + FY + '?limit=20&max_id=2') : pg([fyStatus(3), fyStatus(2)], LIVE + FY + '?limit=20&max_id=2')
    });
    await page.goto(liveUrl());
    await openForYou(page);
    await fy(page).getByRole('button', { name: 'Load older posts' }).click();
    await expect(fyItem(page, '1')).toBeVisible();
    refreshed = true;
    await fy(page).getByRole('button', { name: 'Refresh' }).click();
    await expect(fyItem(page, '4')).toBeVisible();
    expect(await fy(page).locator('[data-lf-id]').evaluateAll(els => els.map(e => e.dataset.lfId))).toEqual(['4', '3', '2', '1']);
  });
});

test.describe('For You: failures', () => {
  for (const code of [401, 403]) {
    test(`a ${code} on For You clears the token for both tabs and asks for a new one`, async ({ page }) => {
      let ok = false;
      const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => ok ? pg([fyStatus(5)]) : { status: code, json: {} } });
      await page.goto(liveUrl());
      await expect(subs(page).locator('[data-lf-id="1"]')).toBeVisible();
      await openForYou(page);
      const bar = fy(page).locator('[data-lf-bar]');
      await expect(bar).toContainText('The saved token was removed');
      await expect(bar).toContainText(code === 401 ? 'The server refused the token.' : 'The token is missing a scope.');
      await expect(bar.getByLabel('Access token')).toBeVisible();
      // Subscriptions dropped its posts too, and shows the same prompt
      await expect(subs(page).locator('[data-lf-id]')).toHaveCount(0);
      await expect(subs(page).locator('[data-lf-bar]')).toContainText('The saved token was removed');
      expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
      const before = calls.length;
      await page.waitForTimeout(1000);
      expect(calls).toHaveLength(before);
      // A new token loads the tab that is open
      ok = true;
      await bar.getByLabel('Access token').fill('new_token_12345678');
      await bar.getByRole('button', { name: 'Connect' }).click();
      await expect(fyItem(page, '5')).toBeVisible();
      expect(calls[calls.length - 1].auth).toBe('Bearer new_token_12345678');
    });
  }

  test('a 401 on Subscriptions also clears For You', async ({ page }) => {
    let bad = false;
    mockEmissary(page, { ['GET ' + HOME]: () => bad ? { status: 401, json: {} } : pg([status(1)]), ['GET ' + FY]: () => pg([fyStatus(7)]) });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fyItem(page, '7')).toBeVisible();
    bad = true;
    await logic(page, c => c.lfRefresh(c.lf.feeds.subs));
    await expect(fy(page).locator('[data-lf-bar]')).toContainText('The saved token was removed');
    await expect(fy(page).locator('[data-lf-id]')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toBeNull();
  });

  test('a 404 says the server has no For You, shows the demo, and never uses the plain home route', async ({ page }) => {
    let have = false;
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => have ? pg([fyStatus(9)]) : { status: 404, json: {} }, 'GET /api/v1/timelines/home': () => pg([status(99)]) });
    await page.goto(liveUrl());
    await openForYou(page);
    const bar = fy(page).locator('[data-lf-bar]');
    await expect(bar).toContainText('This server does not have For You yet.');
    await expect(bar).toContainText('Demo data');
    await expect(fy(page).locator('article').first()).toBeVisible();
    await expect(fy(page).locator('[data-lf-id]')).toHaveCount(0);
    expect(calls.filter(c => c.path === '/api/v1/timelines/home')).toHaveLength(0);
    expect(calls.filter(c => c.path === HOME).every(c => c.search.includes('segment=subscriptions'))).toBe(true);
    have = true;
    await bar.getByRole('button', { name: 'Retry' }).click();
    await expect(fyItem(page, '9')).toBeVisible();
    expect(calls.filter(c => c.path === FY)).toHaveLength(2);
  });

  test('a 429 reads like Subscriptions and ends in demo data with a Retry', async ({ page }) => {
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: () => ({ status: 429, json: {}, headers: { 'Retry-After': '0' } }) });
    await page.goto(liveUrl());
    await openForYou(page);
    const bar = fy(page).locator('[data-lf-bar]');
    await expect(bar).toContainText('The server is rate limiting this page.', { timeout: 10000 });
    await expect(bar).toContainText('Demo data');
    await expect(bar.getByRole('button', { name: 'Retry' })).toBeVisible();
    expect(calls.filter(c => c.path === FY)).toHaveLength(3);
  });

  test('a 500 is tried again with a wait, and a later success shows the posts', async ({ page }) => {
    const stamps = [];
    let n = 0;
    mockEmissary(page, { ...base, ['GET ' + FY]: () => { stamps.push(Date.now()); return ++n < 3 ? { status: 500, json: {} } : pg([fyStatus(6)]); } });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect(fyItem(page, '6')).toBeVisible({ timeout: 10000 });
    expect(stamps).toHaveLength(3);
    expect(stamps[1] - stamps[0]).toBeGreaterThanOrEqual(240);
    expect(stamps[2] - stamps[1]).toBeGreaterThanOrEqual(480);
    await expect(fy(page).locator('[data-lf-bar]').getByText('Demo data')).toHaveCount(0);
  });

  test('a server that keeps failing ends in demo data and the 5xx words, then Retry works', async ({ page }) => {
    let ok = false;
    mockEmissary(page, { ...base, ['GET ' + FY]: () => ok ? pg([fyStatus(6)]) : { status: 503, json: {} } });
    await page.goto(liveUrl());
    await openForYou(page);
    const bar = fy(page).locator('[data-lf-bar]');
    await expect(bar).toContainText('The server had a problem (503).', { timeout: 10000 });
    await expect(bar).toContainText('Demo data');
    ok = true;
    await bar.getByRole('button', { name: 'Retry' }).click();
    await expect(fyItem(page, '6')).toBeVisible();
  });

  test('a late refusal of an old token does not clear the new token', async ({ page }) => {
    let release;
    const gate = new Promise(r => { release = r; });
    const calls = mockEmissary(page, { ...base, ['GET ' + FY]: async c => { if (c.auth === 'Bearer ' + TOKEN) { await gate; return { status: 401, json: {} }; } return pg([fyStatus(5)]); } });
    await page.goto(liveUrl());
    await openForYou(page);
    await expect.poll(() => calls.filter(c => c.path === FY).length).toBe(1);
    // The person pastes another token while the first request is still out, then the old answer arrives
    await logic(page, c => { QwertyLive.setToken(c.lf.sess, 'new_token_12345678'); });
    release();
    await expect(fy(page).locator('[data-lf-bar]')).toContainText('The server refused the token.');
    expect(await logic(page, c => c.lf.sess.token)).toBe('new_token_12345678');
    expect(await page.evaluate(() => sessionStorage.getItem('qwerty-live-token'))).toContain('new_token_12345678');
    await expect(fy(page).locator('[data-lf-bar]')).not.toContainText('The saved token was removed');
    await fy(page).getByRole('button', { name: 'Retry' }).click();
    await expect(fyItem(page, '5')).toBeVisible();
  });
});

test.describe('For You: living beside Subscriptions', () => {
  test('switching tabs keeps each list as it was, and loaded tabs make no extra request', async ({ page }) => {
    const calls = mockEmissary(page, { ['GET ' + HOME]: () => pg(Array.from({ length: 20 }, (_, i) => status(100 - i))), ['GET ' + FY]: () => pg(Array.from({ length: 20 }, (_, i) => fyStatus(200 - i))) });
    await page.goto(liveUrl());
    await expect(subs(page).locator('[data-lf-id="100"]')).toBeVisible();
    await openForYou(page);
    await expect(fyItem(page, '200')).toBeVisible();
    // The three Home tabs share one scroller and the page resets it on every tab change (the demo does too), so what is kept is
    // each list itself: the same nodes, nothing reloaded.
    const marks = () => page.evaluate(() => [...document.querySelectorAll('[data-lf-id]')].map(e => e.closest('[data-lf]').dataset.lf + e.dataset.lfId).join());
    const before = await marks();
    await page.locator('a[href="#home-subs"]').first().click();
    await expect(subs(page).locator('[data-lf-id="100"]')).toBeVisible();
    await openForYou(page);
    await expect(fyItem(page, '200')).toBeVisible();
    await page.locator('a[href="#home-subs"]').first().click();
    expect(await marks()).toBe(before);
    // Each list holds only its own posts
    expect(await subs(page).locator('[data-lf-why]').count()).toBe(0);
    expect(await fy(page).locator('[data-lf-id]').count()).toBe(20);
    expect(await subs(page).locator('[data-lf-id]').count()).toBe(20);
    expect(calls.filter(c => c.path === FY)).toHaveLength(1);
    expect(calls.filter(c => c.path === HOME)).toHaveLength(1);
  });

  test('a For You failure leaves Subscriptions as it was', async ({ page }) => {
    mockEmissary(page, { ...base, ['GET ' + FY]: () => ({ status: 404, json: {} }) });
    await page.goto(liveUrl());
    await expect(subs(page).locator('[data-lf-id="1"]')).toBeVisible();
    await openForYou(page);
    await expect(fy(page).locator('[data-lf-bar]')).toContainText('This server does not have For You yet.');
    await expect(subs(page).locator('[data-lf-id="1"]')).toHaveCount(1);
    await expect(subs(page).locator('[data-lf-bar]')).not.toContainText('For You');
  });

  test('without live= For You is the demo and nothing calls a server', async ({ page }) => {
    const calls = mockEmissary(page, {});
    await page.goto(PATH);
    await openForYou(page);
    await expect(page.locator('[data-feed="home-foryou"] article[data-note]').first()).toBeVisible();
    await expect(page.locator('[data-lf]')).toHaveCount(0);
    expect(calls).toHaveLength(0);
  });
});
