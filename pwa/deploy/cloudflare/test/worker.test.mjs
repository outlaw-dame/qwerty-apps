import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fallbackHeaders, headersFor } from '../../headers.mjs';
import { decodeAppPath } from '../handler.mjs';
import { builtSite, fakeAssets, run, HOST, VALID_ENV } from './helpers.mjs';

const site = builtSite();
const complete = site.config;
const env = (opts) => ({ ASSETS: fakeAssets(site.out, opts) });
const hdr = res => Object.fromEntries([...res.headers].filter(([k]) => Object.keys(fallbackHeaders).map(x => x.toLowerCase()).includes(k)));
const lower = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k.toLowerCase(), v]));

test('every published file is served with exactly the headers headersFor() gives, byte for byte', async () => {
  const paths = Object.keys(complete.headers);
  assert.ok(paths.length > 100, 'expected the whole app to be published, got ' + paths.length);
  for (const p of paths) {
    const url = HOST + '/app' + p.split('/').map((s, i) => (i ? encodeURIComponent(s) : s)).join('/');
    const { res, origin } = await run(complete, env(), url);
    assert.equal(res.status, 200, p);
    assert.deepEqual(hdr(res), lower(headersFor(p) ?? fallbackHeaders), p);
    assert.deepEqual(origin, [], p);
  }
});

test('the header table is generated from headers.mjs, one entry per published file', () => {
  for (const [p, h] of Object.entries(complete.headers)) assert.deepEqual(h, headersFor(p) ?? fallbackHeaders, p);
  assert.deepEqual(complete.fallback, fallbackHeaders);
});

test('the three header-bearing files keep the policies that differ between pages', async () => {
  const a = (await run(complete, env(), HOST + '/app/AniF7v4.dc.html')).res.headers;
  const o = (await run(complete, env(), HOST + '/app/Onboarding.dc.html')).res.headers;
  assert.match(a.get('content-security-policy'), /img-src [^;]*https:/);
  assert.equal(a.get('x-frame-options'), 'DENY');
  assert.equal(o.get('x-frame-options'), 'SAMEORIGIN');
});

const ENTRY_HEADERS = lower(headersFor('/index.html'));

test('/app/ and /app/index.html both serve the entry page with the locked-down headers', async () => {
  const wanted = readFileSync(join(site.out, 'assets', 'app', 'index.html'), 'utf8');
  assert.match(wanted, /<script src="index\.js">/);
  for (const path of ['/app/', '/app/index.html', '/app/?x=1', '/app/#top']) {
    const e = env();
    const { res, origin } = await run(complete, e, HOST + path);
    assert.equal(res.status, 200, path);
    assert.equal(await res.text(), wanted, path);
    assert.deepEqual(hdr(res), ENTRY_HEADERS, path);
    assert.equal(e.ASSETS.log.length, 1, path);
    assert.equal(e.ASSETS.log[0].path, '/app/index.html', path);
    assert.deepEqual(origin, [], path);
    assert.equal(res.headers.get('set-cookie'), null, path);
  }
  const csp = ENTRY_HEADERS['content-security-policy'];
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /unsafe-eval/);
  assert.equal(ENTRY_HEADERS['x-frame-options'], 'DENY');
  assert.equal(ENTRY_HEADERS['cache-control'], 'no-cache');
});

test('/app/index.js is served with the same policy as the entry page', async () => {
  const { res } = await run(complete, env(), HOST + '/app/index.js');
  assert.equal(res.status, 200);
  assert.deepEqual(hdr(res), ENTRY_HEADERS);
});

test('HEAD on /app/ and /app/index.html works and has no body', async () => {
  for (const path of ['/app/', '/app/index.html']) {
    const { res } = await run(complete, env(), HOST + path, { method: 'HEAD' });
    assert.equal(res.status, 200, path);
    assert.equal(await res.text(), '', path);
    assert.deepEqual(hdr(res), ENTRY_HEADERS, path);
  }
});

test('POST to /app/ is refused and never reaches the asset store or the origin', async () => {
  const e = env();
  const { res, origin } = await run(complete, e, HOST + '/app/', { method: 'POST', body: 'x' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD');
  assert.equal(e.ASSETS.log.length, 0);
  assert.deepEqual(origin, []);
});

test('/app/ does not fall through to the origin when the asset store fails', async () => {
  for (const mode of ['throw', 'status']) {
    const { res, origin } = await run(complete, env({ mode }), HOST + '/app/');
    assert.equal(res.status, 500, mode);
    assert.deepEqual(origin, [], mode);
  }
});

test('HEAD works and has no body', async () => {
  const { res } = await run(complete, env(), HOST + '/app/support.js', { method: 'HEAD' });
  assert.equal(res.status, 200);
  assert.equal(await res.text(), '');
});

test('/app redirects to /app/ with 308 and keeps the query string', async () => {
  for (const [from, to] of [['/app', '/app/'], ['/app?a=1&b=%20x', '/app/?a=1&b=%20x'], ['/app?', '/app/']]) {
    const { res, origin } = await run(complete, env(), HOST + from);
    assert.equal(res.status, 308, from);
    assert.equal(res.headers.get('location'), to, from);
    assert.deepEqual(origin, []);
  }
});

test('/app/* accepts only GET and HEAD, others get 405 with an Allow header', async () => {
  for (const method of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
    for (const path of ['/app/support.js', '/app/nothing', '/app', '/app/', '/app/index.html']) {
      const e = env();
      const { res, origin } = await run(complete, e, HOST + path, { method, body: ['GET', 'HEAD', 'OPTIONS'].includes(method) ? undefined : 'x' });
      assert.equal(res.status, 405, method + ' ' + path);
      assert.equal(res.headers.get('allow'), 'GET, HEAD');
      assert.equal(res.headers.get('content-security-policy'), fallbackHeaders['Content-Security-Policy']);
      assert.deepEqual(origin, []);
      assert.equal(e.ASSETS.log.length, 0);
    }
  }
});

const MISSING = [
  '/app/nothing.html', '/app/index.html/', '/app/INDEX.html', '/app/index.htm', '/app//', '/app/Onboarding.dc.htm', '/app/Onboarding.dc.html/', '/app/ONBOARDING.dc.html',
  '/app/tests/headers.spec.js', '/app/deploy/headers.mjs', '/app/deploy/.well-known/assetlinks.json', '/app/node_modules/x/index.js',
  '/app/.git/config', '/app/.env', '/app/vendor/.hidden.js', '/app/README.md', '/app/NOTES.md', '/app/run.sh', '/app/noext', '/app/live-core.js.map'
];
const MALFORMED = [
  '/app//support.js', '/app/vendor//x.js', '/app/vendor/..%2fsupport.js',
  '/app/vendor%2f..%2fsupport.js', '/app/vendor/%2e/support.js', '/app/support.js%00', '/app/support%00.js', '/app/vendor%5c..%5csupport.js', '/app/%5csupport.js',
  '/app/support.js%0a', '/app/%25', '/app/%E0%A4%A', '/app/%c0%ae%c0%ae/support.js', '/app/vendor%2fframework7-9.4.0/framework7-bundle.min.js',
  '/app/' + 'a/'.repeat(2000) + 'x.js'
];
test('unknown, refused and malformed paths are 404 with the locked-down default headers and never reach the origin', async () => {
  for (const path of [...MISSING, ...MALFORMED]) {
    const e = env();
    const { res, origin } = await run(complete, e, HOST + path);
    assert.equal(res.status, 404, path);
    assert.deepEqual(hdr(res), lower(fallbackHeaders), path);
    assert.deepEqual(origin, [], path);
    assert.equal(e.ASSETS.log.length, 0, 'asset store was asked for ' + path);
  }
});

test('dot segments, however they are spelled, never become a file path', async () => {
  // The URL parser already folds %2e%2e into the path, so these leave /app (and reach the origin as what they are) or land on a 404.
  // decodeAppPath() is checked on the raw string as well, in case a runtime ever hands the Worker an unnormalised path.
  for (const raw of ['/..', '/%2e%2e', '/%2E%2E/support.js', '/a/../b', '/./support.js', '/vendor/%2e/x.js', '/.%2e/x.js', '/%2e./x.js']) assert.equal(decodeAppPath(raw), null, raw);
  for (const p of ['/app/%2e%2e/support.js', '/app/vendor/%2e%2e/%2e%2e/support.js']) {
    const e = env();
    const { res } = await run(complete, e, HOST + p);
    assert.equal(e.ASSETS.log.length, 0, p);
    assert.notEqual(res.headers.get('content-security-policy'), headersFor('/support.js')['Content-Security-Policy'], p);
  }
});

test('decodeAppPath refuses empty segments and accepts a clean path', () => {
  for (const raw of ['/', '//x.js', '/vendor//x.js', '/vendor/', '/x.js/']) assert.equal(decodeAppPath(raw), null, raw);
  assert.equal(decodeAppPath('/AniF7v4%20Newsfeed.dc.html'), '/AniF7v4 Newsfeed.dc.html');
});

test('a file that is on disk but not in the header table is not served (the table is the allow-list)', async () => {
  const thin = { ...complete, headers: {} };
  const { res } = await run(thin, env(), HOST + '/app/support.js');
  assert.equal(res.status, 404);
});

test('prototype names are not paths', async () => {
  for (const p of ['/app/__proto__', '/app/constructor', '/app/toString', '/app/hasOwnProperty']) {
    const { res } = await run(complete, env(), HOST + p);
    assert.equal(res.status, 404, p);
  }
});

test('nothing under /app/* is ever passed to the origin, even when the asset store fails', async () => {
  for (const mode of ['throw', 'status']) {
    for (const path of ['/app/support.js', '/app/nothing', '/app/Onboarding.dc.html']) {
      const { res, origin } = await run(complete, env({ mode }), HOST + path);
      assert.deepEqual(origin, [], mode + path);
      assert.ok([404, 500].includes(res.status), mode + path + ' gave ' + res.status);
      assert.notEqual(await res.text(), 'origin');
    }
  }
  const { res } = await run(complete, env({ mode: 'throw' }), HOST + '/app/support.js');
  assert.equal(res.status, 500);
  assert.equal(res.headers.get('content-security-policy'), fallbackHeaders['Content-Security-Policy']);
});

test('a missing binding is a 500, not a pass-through', async () => {
  const { res, origin } = await run(complete, {}, HOST + '/app/support.js');
  assert.equal(res.status, 500);
  assert.deepEqual(origin, []);
});

test('cookies and internal headers from the asset store are stripped, and request cookies are not forwarded', async () => {
  const e = env();
  const { res } = await run(complete, e, HOST + '/app/support.js', { headers: { Cookie: 'session=abc', Authorization: 'Bearer x', 'If-None-Match': '"abc"', Range: 'bytes=0-9' } });
  assert.equal(res.headers.get('set-cookie'), null);
  assert.equal(res.headers.get('x-asset-internal'), null);
  assert.equal(res.headers.get('cache-control'), headersFor('/support.js')['Cache-Control']);
  const sent = e.ASSETS.log[0].headers;
  assert.equal(sent.cookie, undefined);
  assert.equal(sent.authorization, undefined);
  assert.equal(sent['if-none-match'], '"abc"');
  assert.equal(sent.range, 'bytes=0-9');
  assert.equal(e.ASSETS.log[0].path, '/app/support.js');
});

test('a file name with a space is looked up in one canonical encoding', async () => {
  const e = env();
  const { res } = await run(complete, e, HOST + '/app/AniF7v4%20Newsfeed.dc.html');
  assert.equal(res.status, 200);
  assert.equal(e.ASSETS.log[0].path, '/app/AniF7v4%20Newsfeed.dc.html');
  const again = await run(complete, env(), HOST + '/app/AniF7v4%20Newsfeed%2Edc.html');
  assert.equal(again.res.status, 200);
});

test('association files: application/json, 200, no redirect, five-minute cache, both methods', async () => {
  for (const p of ['/.well-known/apple-app-site-association', '/.well-known/assetlinks.json']) {
    for (const method of ['GET', 'HEAD']) {
      const { res, origin } = await run(complete, env(), HOST + p + '?x=1', { method });
      assert.equal(res.status, 200, p);
      assert.equal(res.headers.get('content-type'), 'application/json');
      assert.equal(res.headers.get('cache-control'), 'public, max-age=300');
      assert.equal(res.headers.get('location'), null);
      assert.equal(res.headers.get('set-cookie'), null);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.deepEqual(origin, []);
      if (method === 'GET') JSON.parse(await res.text());
    }
    const post = await run(complete, env(), HOST + p, { method: 'POST', body: 'x' });
    assert.equal(post.res.status, 405);
    assert.equal(post.res.headers.get('allow'), 'GET, HEAD');
  }
});

test('association files carry the values from the environment', async () => {
  const aasa = JSON.parse(await (await run(complete, env(), HOST + '/.well-known/apple-app-site-association')).res.text());
  assert.deepEqual(aasa.webcredentials.apps, ['ABCDE12345.social.qwerty.app']);
  const links = JSON.parse(await (await run(complete, env(), HOST + '/.well-known/assetlinks.json')).res.text());
  assert.equal(links[0].target.package_name, VALID_ENV.QWERTY_ANDROID_PACKAGE_NAME);
  assert.deepEqual(links[0].target.sha256_cert_fingerprints, [VALID_ENV.QWERTY_ANDROID_CERT_SHA256]);
});

test('association files with placeholders left are 404, never served and never proxied', async () => {
  const bare = builtSite({});
  assert.deepEqual(bare.config.wellKnown, { aasa: false, assetlinks: false });
  for (const p of ['/.well-known/apple-app-site-association', '/.well-known/assetlinks.json']) {
    const e = { ASSETS: fakeAssets(bare.out) };
    const { res, origin } = await run(bare.config, e, HOST + p);
    assert.equal(res.status, 404);
    assert.deepEqual(origin, []);
    assert.equal(e.ASSETS.log.length, 0);
    assert.doesNotMatch(readFileSync(join(bare.out, 'worker-config.json'), 'utf8'), /REPLACE_/);
  }
});

test('every other path is passed through untouched', async () => {
  for (const p of ['/', '/signin', '/@alice', '/application', '/apps', '/appx/y', '/.well-known/webfinger', '/.well-known/assetlinks.json/', '/.well-known/apple-app-site-association/x', '/.well-known/']) {
    const e = env();
    const { res, origin } = await run(complete, e, HOST + p);
    assert.equal(await res.text(), 'origin', p);
    assert.deepEqual(origin, [p], p);
    assert.equal(e.ASSETS.log.length, 0);
  }
});
