// Runs the real Worker in wrangler's local runtime (workerd) with the real Static Assets binding. Needs `npm ci` here first.
// Nothing is sent to Cloudflare: `wrangler dev --local` uses no account and no network for the Worker itself.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVED_EXTENSIONS, fallbackHeaders, headersFor } from '../../headers.mjs';
import { VALID_ENV } from '../test/helpers.mjs';

const dir = fileURLToPath(new URL('..', import.meta.url));
const config = JSON.parse(readFileSync(new URL('../../dist-cloudflare/worker-config.json', import.meta.url), 'utf8').toString());
let child, base, log = '';

const freePort = () => new Promise((ok, no) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); s.on('error', no); });
const get = (path, init) => fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(10000), ...init });

before(async () => {
  // Rebuild with the association values set, so both files can be checked.
  const b = spawnSync(process.execPath, ['../build-cloudflare.mjs'], { cwd: dir, env: { ...process.env, ...VALID_ENV }, encoding: 'utf8' });
  assert.equal(b.status, 0, b.stderr);
  const home = mkdtempSync(join(tmpdir(), 'qwerty-wr-'));
  const port = await freePort();
  base = 'http://127.0.0.1:' + port;
  // wrangler dev rewrites the route host (qwertysns.com) to its own address inside response headers, which would hide the real values.
  // So the smoke run uses wrangler.jsonc with only the routes removed; the route list itself is checked by test/config.test.mjs.
  const real = JSON.parse(readFileSync(join(dir, 'wrangler.jsonc'), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'));
  delete real.routes;
  real.main = join(dir, real.main);
  real.assets.directory = join(dir, real.assets.directory);
  const conf = join(home, 'wrangler.smoke.json');
  writeFileSync(conf, JSON.stringify(real));
  child = spawn(join(dir, 'node_modules/.bin/wrangler'), ['dev', '--local', '--config', conf, '--ip', '127.0.0.1', '--port', String(port)], {
    // Its own process group, so stopping it can reach workerd, which wrangler starts as a child of its own.
    cwd: dir, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
    env: { ...process.env, XDG_CONFIG_HOME: home, WRANGLER_SEND_METRICS: 'false', CI: '1', NO_COLOR: '1', CLOUDFLARE_API_TOKEN: '', CLOUDFLARE_ACCOUNT_ID: '' }
  });
  child.stdout.on('data', d => { log += d; });
  child.stderr.on('data', d => { log += d; });
  const until = Date.now() + 90000;
  for (;;) {
    try { if ((await get('/app/support.js')).status === 200) break; } catch { /* not up yet */ }
    if (child.exitCode !== null) throw new Error('wrangler dev exited early:\n' + log);
    if (Date.now() > until) throw new Error('wrangler dev did not start in time:\n' + log);
    await new Promise(r => setTimeout(r, 500));
  }
});

// Stops wrangler and everything it started, then lets go of its pipes. Without this an open pipe or a leftover workerd keeps the
// test process alive after the last test has passed. The group gets SIGTERM first, SIGKILL if it is still there after a few seconds.
const signalGroup = sig => { try { process.kill(-child.pid, sig); } catch { /* already gone */ } };
after(async () => {
  if (!child) return;
  const gone = new Promise(done => { if (child.exitCode !== null || child.signalCode !== null) done(); else child.once('exit', done); });
  signalGroup('SIGTERM');
  const hard = setTimeout(() => signalGroup('SIGKILL'), 5000);
  await Promise.race([gone, new Promise(done => setTimeout(done, 7000))]);
  clearTimeout(hard);
  signalGroup('SIGKILL');
  child.stdout.destroy();
  child.stderr.destroy();
  child.unref();
});

test('every published file comes back with exactly the headers headersFor() gives', async () => {
  const paths = Object.keys(config.headers);
  for (const p of paths) {
    const res = await get('/app' + p.split('/').map((s, i) => (i ? encodeURIComponent(s) : s)).join('/'));
    assert.equal(res.status, 200, p);
    for (const [k, v] of Object.entries(headersFor(p) ?? fallbackHeaders)) assert.equal(res.headers.get(k), v, p + ' ' + k);
    assert.equal(res.headers.get('set-cookie'), null, p);
    await res.arrayBuffer();
  }
});

test('content types come from the asset store, and HEAD has no body', async () => {
  assert.match((await get('/app/support.js')).headers.get('content-type'), /javascript/);
  assert.match((await get('/app/Onboarding.dc.html')).headers.get('content-type'), /text\/html/);
  const head = await get('/app/support.js', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

// What workerd's Static Assets binding answers for each file type the app publishes. A new extension in headers.mjs fails the
// first test until it is listed here, so no type goes out unchecked.
const CONTENT_TYPES = {
  avif: /^image\/avif$/, css: /^text\/css\b/, html: /^text\/html\b/, js: /^(?:text|application)\/javascript\b/, json: /^application\/json\b/,
  mjs: /^(?:text|application)\/javascript\b/, mp4: /^(?:video|audio)\/mp4$/, png: /^image\/png$/, svg: /^image\/svg\+xml$/,
  tsv: /^text\/tab-separated-values\b/, ttf: /^font\/ttf$/, txt: /^text\/plain\b/, vtt: /^text\/vtt\b/, wasm: /^application\/wasm$/,
  wav: /^audio\/(?:x-)?wav$/, webm: /^(?:video|audio)\/webm$/, webmanifest: /^application\/manifest\+json\b/, webp: /^image\/webp$/,
  woff: /^font\/woff$/, woff2: /^font\/woff2$/
};

test('every published file type has a content type', async () => {
  assert.deepEqual(Object.keys(CONTENT_TYPES).sort(), [...SERVED_EXTENSIONS].sort());
  const paths = Object.keys(config.headers);
  for (const ext of SERVED_EXTENSIONS) {
    const found = paths.filter(p => p.toLowerCase().endsWith('.' + ext));
    assert.ok(found.length > 0, 'the app publishes no .' + ext + ' file to check');
    // First, last and (for the big groups) a middle file, so a type that only some files of an extension get is noticed.
    for (const p of new Set([found[0], found[Math.floor(found.length / 2)], found[found.length - 1]])) {
      const res = await get('/app' + p.split('/').map((s, i) => (i ? encodeURIComponent(s) : s)).join('/'));
      assert.equal(res.status, 200, p);
      assert.match(res.headers.get('content-type') ?? '', CONTENT_TYPES[ext], p);
      await res.arrayBuffer();
    }
  }
});

test('/app/ and /app/index.html serve the entry page in workerd, HEAD works and POST is refused', async () => {
  const want = headersFor('/index.html');
  const html = await (await get('/app/index.html')).text();
  assert.match(html, /<script src="index\.js">/);
  for (const p of ['/app/', '/app/index.html']) {
    const r = await get(p);
    assert.equal(r.status, 200, p);
    assert.match(r.headers.get('content-type'), /text\/html/, p);
    for (const [k, v] of Object.entries(want)) assert.equal(r.headers.get(k), v, p + ' ' + k);
    assert.equal(await r.text(), html, p);
    const h = await get(p, { method: 'HEAD' });
    assert.equal(h.status, 200, p);
    assert.equal(await h.text(), '', p);
    const post = await get(p, { method: 'POST', body: 'x' });
    assert.equal(post.status, 405, p);
    assert.equal(post.headers.get('allow'), 'GET, HEAD', p);
  }
});

test('/app is a 308 to /app/ and keeps the query', async () => {
  const r = await get('/app?x=1&y=2');
  assert.equal(r.status, 308);
  assert.equal(r.headers.get('location'), '/app/?x=1&y=2');
});

test('other methods get 405 with Allow', async () => {
  for (const path of ['/app/support.js', '/app/nope']) {
    const r = await get(path, { method: 'POST', body: 'x' });
    assert.equal(r.status, 405);
    assert.equal(r.headers.get('allow'), 'GET, HEAD');
  }
});

test('unknown, refused and malformed paths are 404 with the default headers', async () => {
  for (const p of ['/app/nope.html', '/app/tests/headers.spec.js', '/app/deploy/headers.mjs', '/app/node_modules/x.js', '/app/.env', '/app/NOTES.md',
    '/app//support.js', '/app/vendor%2f..%2fsupport.js', '/app/support.js%00', '/app/vendor%5c..%5csupport.js', '/app/%E0%A4%A']) {
    const r = await get(p);
    assert.equal(r.status, 404, p);
    assert.equal(r.headers.get('content-security-policy'), fallbackHeaders['Content-Security-Policy'], p);
    assert.equal(r.headers.get('x-frame-options'), 'DENY', p);
    await r.text();
  }
});

test('association files are application/json with a five-minute cache and no redirect', async () => {
  for (const p of ['/.well-known/apple-app-site-association', '/.well-known/assetlinks.json']) {
    const r = await get(p);
    assert.equal(r.status, 200, p);
    assert.equal(r.headers.get('content-type'), 'application/json');
    assert.equal(r.headers.get('cache-control'), 'public, max-age=300');
    JSON.parse(await r.text());
  }
});

// The real binding answers 200 with the whole file whatever Range says (checked on qwertysns.com), so the Worker has to cut the slice.
test('byte ranges on a real mp4 come back as 206, 416 or the whole file as the request calls for', async () => {
  const mp4 = Object.keys(config.headers).find(p => p.endsWith('.mp4'));
  assert.ok(mp4, 'the app publishes no mp4');
  const path = '/app' + mp4.split('/').map((s, i) => (i ? encodeURIComponent(s) : s)).join('/');
  const whole = await get(path);
  assert.equal(whole.status, 200);
  assert.equal(whole.headers.get('accept-ranges'), 'bytes');
  const all = Buffer.from(await whole.arrayBuffer());
  assert.ok(all.length > 20, 'file too small to slice');

  const first = await get(path, { headers: { Range: 'bytes=0-9' } });
  assert.equal(first.status, 206);
  assert.equal(first.headers.get('content-range'), `bytes 0-9/${all.length}`);
  assert.equal(first.headers.get('content-length'), '10');
  assert.equal(first.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), all.subarray(0, 10));

  const tail = await get(path, { headers: { Range: 'bytes=-10' } });
  assert.equal(tail.status, 206);
  assert.deepEqual(Buffer.from(await tail.arrayBuffer()), all.subarray(all.length - 10));

  const open = await get(path, { headers: { Range: 'bytes=10-' } });
  assert.equal(open.status, 206);
  assert.deepEqual(Buffer.from(await open.arrayBuffer()), all.subarray(10));

  const bad = await get(path, { headers: { Range: `bytes=${all.length}-` } });
  assert.equal(bad.status, 416);
  assert.equal(bad.headers.get('content-range'), `bytes */${all.length}`);
  await bad.arrayBuffer();

  const multi = await get(path, { headers: { Range: 'bytes=0-1,4-5' } });
  assert.equal(multi.status, 200);
  assert.equal((await multi.arrayBuffer()).byteLength, all.length);

  const etag = whole.headers.get('etag');
  if (etag) {
    const stale = await get(path, { headers: { Range: 'bytes=0-9', 'If-Range': '"stale"' } });
    assert.equal(stale.status, 200);
    await stale.arrayBuffer();
  }

  const head = await get(path, { method: 'HEAD', headers: { Range: 'bytes=0-9' } });
  // The binding sends no length for HEAD, so the Worker does not read the file to size a range and answers the plain headers.
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-range'), null);
  assert.equal(await head.text(), '');
});
