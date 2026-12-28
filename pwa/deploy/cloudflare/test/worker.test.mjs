import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fallbackHeaders, headersFor } from '../../headers.mjs';
import { byteRange, decodeAppPath, encodeAppPath } from '../handler.mjs';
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

test('the bare domain redirects to /app/ with a temporary 302, and never reaches the origin or the asset store', async () => {
  for (const [from, to] of [['/', '/app/'], ['/?x=1', '/app/?x=1']]) for (const method of ['GET', 'HEAD']) {
    const { res, origin } = await run(complete, env(), HOST + from, { method });
    assert.equal(res.status, 302, from);
    assert.equal(res.headers.get('location'), to);
    assert.deepEqual(origin, []);
  }
  const { res } = await run(complete, env(), HOST + '/', { method: 'POST' });
  assert.equal(res.status, 405);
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
  for (const p of ['/signin', '/@alice', '/application', '/apps', '/appx/y', '/.well-known/webfinger', '/.well-known/assetlinks.json/', '/.well-known/apple-app-site-association/x', '/.well-known/']) {
    const e = env();
    const { res, origin } = await run(complete, e, HOST + p);
    assert.equal(await res.text(), 'origin', p);
    assert.deepEqual(origin, [p], p);
    assert.equal(e.ASSETS.log.length, 0);
  }
});

test('names that are not in NFC are refused, so one file has one spelling', () => {
  // "é" as one character (NFC) is fine, "e" plus a combining accent (NFD) is not.
  assert.equal(decodeAppPath('/%C3%A9.js'), '/\u00e9.js');
  assert.equal(decodeAppPath('/e%CC%81.js'), null);
  assert.equal(decodeAppPath('/vendor/%E1%84%80%E1%85%A1.js'), null); // Hangul jamo that compose into a syllable
  assert.equal(decodeAppPath('/vendor/\uac00.js'), '/vendor/\uac00.js');
});

test('a Unicode name in NFD is a 404 even when its NFC twin is published', async () => {
  const root = tinyRoot({ '\u00e9.js': 'x' });
  const site2 = builtSite({}, root);
  const e = { ASSETS: fakeAssets(site2.out) };
  assert.equal((await run(site2.config, e, HOST + '/app/%C3%A9.js')).res.status, 200);
  const before = e.ASSETS.log.length;
  assert.equal((await run(site2.config, e, HOST + '/app/e%CC%81.js')).res.status, 404);
  assert.equal(e.ASSETS.log.length, before);
});

test('the asset path is encoded one canonical way, whichever way the request spelled it', async () => {
  assert.equal(encodeAppPath('/a b+c,d@e;f=g&h$i\u00e9.js'), '/a%20b%2Bc%2Cd%40e%3Bf%3Dg%26h%24i%C3%A9.js');
  assert.equal(encodeAppPath('/vendor/x y/z.js'), '/vendor/x%20y/z.js');
  const root = tinyRoot({ 'a+b,c@d \u00e9.js': 'x' });
  const site2 = builtSite({}, root);
  const asked = [];
  for (const spelling of ['a%2Bb%2Cc%40d%20%C3%A9.js', 'a%2bb%2cc%40d%20%c3%a9.js', 'a+b,c@d%20%C3%A9.js', 'a+b,c@d%20\u00e9.js']) {
    const e = { ASSETS: fakeAssets(site2.out) };
    const { res } = await run(site2.config, e, HOST + '/app/' + spelling);
    assert.equal(res.status, 200, spelling);
    asked.push(e.ASSETS.log[0].path);
  }
  assert.deepEqual(new Set(asked), new Set(['/app/a%2Bb%2Cc%40d%20%C3%A9.js']));
});

// A site with only the files named here (plus the association templates the build reads).
function tinyRoot(files) {
  const root = mkdtempSync(join(tmpdir(), 'qwerty-cf-tiny-'));
  const put = (p, c) => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), c); };
  put('deploy/.well-known/apple-app-site-association', '{"a":["REPLACE_APPLE_TEAM_ID.x"]}');
  put('deploy/.well-known/assetlinks.json', '[{"p":"REPLACE_ANDROID_PACKAGE_NAME","f":["REPLACE_SHA256_CERT_FINGERPRINT"]}]');
  for (const [p, c] of Object.entries(files)) put(p, c);
  return root;
}

test('only 200, 206, 304 and 416 from the asset store are passed on, every other status is a 500 without its body or headers', async () => {
  for (const status of [201, 202, 204, 205, 300, 301, 302, 303, 307, 308, 400, 401, 403, 405, 409, 429, 500, 502, 503]) {
    const { res, origin } = await run(complete, env({ status }), HOST + '/app/support.js');
    assert.equal(res.status, 500, 'asset status ' + status);
    assert.equal(await res.text(), 'Something went wrong\n', 'asset status ' + status);
    assert.equal(res.headers.get('set-cookie'), null, String(status));
    assert.equal(res.headers.get('location'), null, String(status));
    assert.equal(res.headers.get('content-security-policy'), fallbackHeaders['Content-Security-Policy'], String(status));
    assert.deepEqual(origin, [], String(status));
  }
  // The same filter guards the association files.
  const wk = await run(complete, env({ status: 403 }), HOST + '/.well-known/assetlinks.json');
  assert.equal(wk.res.status, 500);
  assert.equal(await wk.res.text(), 'Something went wrong\n');
});

test('200, 206, 304 and 416 from the asset store are passed on', async () => {
  for (const status of [200, 206, 304, 416]) {
    const { res } = await run(complete, env({ status }), HOST + '/app/support.js');
    assert.equal(res.status, status);
    assert.equal(res.headers.get('set-cookie'), null);
    assert.equal(res.headers.get('location'), null);
    assert.equal(res.headers.get('content-security-policy'), headersFor('/support.js')['Content-Security-Policy']);
    assert.equal(await res.text(), status === 304 ? '' : 'boom');
  }
});

test('byteRange reads one byte range and nothing else', () => {
  for (const [v, want] of [['bytes=0-9', [0, 9]], ['bytes=0-', [0, 99]], ['bytes=90-500', [90, 99]], ['bytes=-10', [90, 99]], ['bytes=-500', [0, 99]], ['bytes=100-', 'bad'], ['bytes=-0', 'bad'],
    ['bytes=5-2', null], ['bytes=-', null], ['bytes=0-1,4-5', null], ['items=0-1', null], ['', null], [null, null], ['bytes=a-b', null]]) assert.deepEqual(byteRange(v, 100), want, String(v));
});

// The real asset store answers a range request for a video with 200 and the whole file. Safari does not play that.
test('a video is served in pieces, whatever the asset store does with Range', async () => {
  const bytes = new Uint8Array(100).map((_, i) => i), path = HOST + '/app/media/video/flower.mp4';
  const store = (h = {}) => ({ ASSETS: { fetch: async () => new Response(bytes, { status: 200, headers: { 'Content-Type': 'video/mp4', ETag: '"v1"', ...h } }) } });
  for (const h of [{ 'Content-Length': '100' }, {}]) {
    const { res } = await run(complete, store(h), path, { headers: { Range: 'bytes=10-19' } });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-range'), 'bytes 10-19/100');
    assert.equal(res.headers.get('content-length'), '10');
    assert.equal(res.headers.get('accept-ranges'), 'bytes');
    assert.ok(res.headers.get('content-security-policy'));
    assert.deepEqual([...new Uint8Array(await res.arrayBuffer())], [...bytes.slice(10, 20)]);
  }
  const full = await run(complete, store({ 'Content-Length': '100' }), path);
  assert.equal(full.res.status, 200); assert.equal(full.res.headers.get('accept-ranges'), 'bytes');
  const past = await run(complete, store({ 'Content-Length': '100' }), path, { headers: { Range: 'bytes=200-' } });
  assert.equal(past.res.status, 416); assert.equal(past.res.headers.get('content-range'), 'bytes */100');
  const old = await run(complete, store({ 'Content-Length': '100' }), path, { headers: { Range: 'bytes=0-9', 'If-Range': '"other"' } });
  assert.equal(old.res.status, 200); assert.equal((await old.res.arrayBuffer()).byteLength, 100);
  // Pages and scripts are not cut
  assert.equal((await run(complete, env(), HOST + '/app/support.js', { headers: { Range: 'bytes=0-9' } })).res.status, 200);
});
