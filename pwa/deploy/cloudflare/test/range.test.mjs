import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRange } from '../handler.mjs';
import { builtSite, fakeAssets, run, HOST } from './helpers.mjs';

const site = builtSite();
// A body with a different value in every position, in several chunks of the response stream.
const DATA = Buffer.from(Array.from({ length: 1000 }, (_, i) => i % 251));
const URL_ = HOST + '/app/support.js';
const get = async (headers, { honorRange = false, method = 'GET', url = URL_, body = DATA } = {}) => {
  const e = { ASSETS: fakeAssets(site.out, { honorRange, body }) };
  const { res } = await run(site.config, e, url, { method, headers });
  return { res, e, bytes: Buffer.from(await res.arrayBuffer()) };
};

test('parseRange handles single ranges, suffixes, open ends and bad input', () => {
  assert.deepEqual(parseRange('bytes=0-9', 100), { start: 0, end: 9 });
  assert.deepEqual(parseRange('bytes=90-', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=90-500', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 });
  assert.deepEqual(parseRange('bytes=-500', 100), { start: 0, end: 99 });
  assert.equal(parseRange('bytes=100-', 100), 'unsatisfiable');
  assert.equal(parseRange('bytes=-0', 100), 'unsatisfiable');
  assert.equal(parseRange('bytes=0-0', 0), 'unsatisfiable');
  for (const bad of ['bytes=5-2', 'bytes=-', 'bytes=', 'bytes=a-b', 'items=0-1', 'bytes=0-1,5-6', 'bytes=0-1, 5-6', '0-1', 'bytes=1234567890123456-', 'bytes=0-9'.padEnd(200, ' x'), undefined, null]) {
    assert.equal(parseRange(bad, 100), null, String(bad));
  }
});

test('parseRange ignores a header over the length cap even when the rest is valid', () => {
  assert.deepEqual(parseRange('bytes=0-9' + ' '.repeat(100), 100), { start: 0, end: 9 });
  assert.equal(parseRange('bytes=0-9' + ' '.repeat(300), 100), null);
});

test('a weak response ETag never satisfies If-Range', async () => {
  const e = { ASSETS: { async fetch() { return new Response(DATA, { status: 200, headers: { 'Content-Length': '1000', ETag: 'W/"abc"' } }); } } };
  for (const v of ['W/"abc"', '"abc"']) {
    const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=0-9', 'If-Range': v } });
    assert.equal(res.status, 200, v);
  }
});

test('a file over the counting limit, or encoded on the second read, is sent whole', async () => {
  const mib = new Uint8Array(1024 * 1024);
  for (const second of ['huge', 'encoded']) {
    let n = 0;
    const e = { ASSETS: { async fetch() {
      n++;
      if (n === 1) return new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(10)); c.close(); } }), { status: 200 });
      if (second === 'encoded') return new Response(new Uint8Array(10), { status: 200, headers: { 'Content-Encoding': 'gzip' } });
      let sent = 0;
      return new Response(new ReadableStream({ pull(c) { if (sent++ >= 40) return c.close(); c.enqueue(mib); } }), { status: 200 });
    } } };
    const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=0-4' } });
    assert.equal(res.status, 200, second);
    assert.equal((await res.arrayBuffer()).byteLength, 10, second);
  }
});

test('a plain 200 now says Accept-Ranges: bytes', async () => {
  const { res, bytes } = await get({});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(bytes, DATA);
});

for (const honorRange of [false, true]) {
  const label = honorRange ? 'binding honors Range' : 'binding ignores Range';
  test(`${label}: bytes=0-9 is a 206 with the first ten bytes`, async () => {
    const { res, bytes } = await get({ Range: 'bytes=0-9' }, { honorRange });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-range'), 'bytes 0-9/1000');
    assert.equal(res.headers.get('content-length'), '10');
    assert.equal(res.headers.get('accept-ranges'), 'bytes');
    assert.equal(res.headers.get('set-cookie'), null);
    assert.deepEqual(bytes, DATA.subarray(0, 10));
  });
}

test('binding ignores Range: a middle range, open end, suffix and over-long end are cut correctly', async () => {
  const cases = [['bytes=100-299', 100, 299], ['bytes=990-', 990, 999], ['bytes=-5', 995, 999], ['bytes=-5000', 0, 999], ['bytes=998-5000', 998, 999], ['bytes=0-', 0, 999], ['bytes=999-999', 999, 999]];
  for (const [h, a, b] of cases) {
    const { res, bytes } = await get({ Range: h });
    assert.equal(res.status, 206, h);
    assert.equal(res.headers.get('content-range'), `bytes ${a}-${b}/1000`, h);
    assert.equal(res.headers.get('content-length'), String(b - a + 1), h);
    assert.deepEqual(bytes, DATA.subarray(a, b + 1), h);
  }
});

test('a range across many source chunks is cut correctly and stops reading the source', async () => {
  const chunks = 50, size = 20;
  const big = Buffer.from(Array.from({ length: chunks * size }, (_, i) => i % 253));
  let pulled = 0;
  const e = { ASSETS: { async fetch() {
    let i = 0;
    const body = new ReadableStream({ pull(c) { if (i >= chunks) return c.close(); pulled++; c.enqueue(new Uint8Array(big.subarray(i * size, ++i * size))); } });
    return new Response(body, { status: 200, headers: { 'Content-Length': String(big.length), 'Content-Type': 'video/mp4' } });
  } } };
  const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=35-104' } });
  assert.equal(res.status, 206);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), big.subarray(35, 105));
  assert.ok(pulled < chunks / 2, 'read ' + pulled + ' of ' + chunks + ' chunks');
});

test('an unsatisfiable range is a 416 with Content-Range: bytes */size', async () => {
  for (const h of ['bytes=1000-', 'bytes=5000-6000', 'bytes=-0']) {
    const { res, bytes } = await get({ Range: h });
    assert.equal(res.status, 416, h);
    assert.equal(res.headers.get('content-range'), 'bytes */1000', h);
    assert.equal(res.headers.get('accept-ranges'), 'bytes', h);
    assert.equal(bytes.length, 0, h);
    assert.ok(res.headers.get('content-security-policy'), h);
    assert.equal(res.headers.get('cache-control'), 'no-store', h);
    // The asset's own length (1000) must not ride along on an empty body.
    assert.equal(res.headers.get('content-length'), null, h);
  }
});

// A source stream that records whether it was cancelled and how many chunks were pulled.
const watched = () => {
  const s = { pulled: 0, cancelled: 0, reason: undefined };
  const chunks = 50, size = 20;
  const e = { ASSETS: { async fetch() {
    let i = 0;
    const body = new ReadableStream({
      pull(c) { if (i >= chunks) return c.close(); s.pulled++; i++; c.enqueue(new Uint8Array(size).fill(i)); },
      cancel(r) { s.cancelled++; s.reason = r; }
    });
    return new Response(body, { status: 200, headers: { 'Content-Length': String(chunks * size), 'Content-Type': 'video/mp4' } });
  } } };
  return { s, e };
};

test('the source stream is cancelled once the requested range has been sent', async () => {
  const { s, e } = watched();
  const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=0-44' } });
  assert.equal((await res.arrayBuffer()).byteLength, 45);
  assert.equal(s.cancelled, 1);
  assert.ok(s.pulled < 10, 'pulled ' + s.pulled);
});

test('the source stream is cancelled, with the reason, when the client goes away mid-range', async () => {
  const { s, e } = watched();
  const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=0-999' } });
  const reader = res.body.getReader();
  await reader.read();
  await reader.cancel('client gone');
  assert.equal(s.cancelled, 1);
  assert.equal(s.reason, 'client gone');
  assert.ok(s.pulled < 50, 'pulled ' + s.pulled);
});

test('multi-range, malformed, other-unit and over-long Range headers get the whole file as 200', async () => {
  for (const h of ['bytes=0-1,5-6', 'bytes=5-2', 'bytes=abc', 'items=0-5', 'bytes=0-9' + ' '.repeat(300) + 'x', 'bytes=-']) {
    const { res, bytes } = await get({ Range: h });
    assert.equal(res.status, 200, h);
    assert.equal(res.headers.get('content-range'), null, h);
    assert.equal(res.headers.get('accept-ranges'), 'bytes', h);
    assert.deepEqual(bytes, DATA, h);
  }
});

test('If-Range: a matching strong ETag keeps the range, anything else sends the whole file', async () => {
  const ok = await get({ Range: 'bytes=0-9', 'If-Range': '"abc"' });
  assert.equal(ok.res.status, 206);
  for (const v of ['"other"', 'W/"abc"', 'abc', 'Wed, 21 Oct 2015 07:28:00 GMT', 'x'.repeat(300)]) {
    const r = await get({ Range: 'bytes=0-9', 'If-Range': v });
    assert.equal(r.res.status, 200, v);
    assert.equal(r.bytes.length, 1000, v);
  }
});

test('HEAD with a range has headers only', async () => {
  const { res, bytes } = await get({ Range: 'bytes=10-19' }, { method: 'HEAD' });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), 'bytes 10-19/1000');
  assert.equal(res.headers.get('content-length'), '10');
  assert.equal(bytes.length, 0);
});

// workerd's Static Assets binding sends no Content-Length (not even for HEAD), so the Worker counts the file with a second read.
const streaming = (calls, { etag = '"v1"', failSecond = false, changed = false, encoded = false } = {}) => ({ ASSETS: { async fetch(req) {
  calls.push(req.method + ' ' + (req.headers.get('range') ?? '-'));
  const n = calls.length;
  if (failSecond && n === 2) throw new Error('down');
  const headers = { 'Content-Type': 'video/mp4', ETag: n === 2 && changed ? '"v2"' : etag };
  if (encoded) headers['Content-Encoding'] = 'gzip';
  return new Response(req.method === 'HEAD' ? null : new ReadableStream({ start(c) { c.enqueue(new Uint8Array(DATA.subarray(0, 400))); c.enqueue(new Uint8Array(DATA.subarray(400))); c.close(); } }), { status: 200, headers });
} } });

test('no Content-Length: the size is counted with a second plain read and the range is served', async () => {
  const calls = [];
  const { res } = await run(site.config, streaming(calls), URL_, { headers: { Range: 'bytes=390-409' } });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get('content-range'), 'bytes 390-409/1000');
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), DATA.subarray(390, 410));
  assert.deepEqual(calls, ['GET bytes=390-409', 'GET -']);
  const bad = await run(site.config, streaming([]), URL_, { headers: { Range: 'bytes=2000-' } });
  assert.equal(bad.res.status, 416);
  assert.equal(bad.res.headers.get('content-range'), 'bytes */1000');
});

test('a ranged HEAD with no Content-Length gets the plain 200 headers and the file is not read to count it', async () => {
  const calls = [];
  const { res } = await run(site.config, streaming(calls), URL_, { method: 'HEAD', headers: { Range: 'bytes=-10' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-range'), null);
  assert.equal(res.headers.get('accept-ranges'), 'bytes');
  assert.deepEqual(calls, ['HEAD bytes=-10']);
});

test('Bytes= is accepted in any case', async () => {
  for (const h of ['Bytes=0-9', 'BYTES=0-9', 'bYtEs=0-9']) {
    const { res, bytes } = await get({ Range: h });
    assert.equal(res.status, 206, h);
    assert.deepEqual(bytes, DATA.subarray(0, 10), h);
  }
  assert.deepEqual(parseRange('Bytes=-10', 100), { start: 90, end: 99 });
});

test('nothing is counted when the range header would be ignored anyway', async () => {
  for (const headers of [{}, { Range: 'bytes=0-1,4-5' }, { Range: 'bytes=0-9', 'If-Range': '"other"' }]) {
    const calls = [];
    const { res } = await run(site.config, streaming(calls), URL_, { headers });
    assert.equal(res.status, 200);
    assert.equal((await res.arrayBuffer()).byteLength, 1000);
    assert.equal(calls.length, 1, JSON.stringify(headers));
  }
});

test('if counting fails, the file changed in between, or it is encoded, the whole file is sent', async () => {
  for (const opts of [{ failSecond: true }, { changed: true }, { encoded: true }]) {
    const { res } = await run(site.config, streaming([], opts), URL_, { headers: { Range: 'bytes=0-9' } });
    assert.equal(res.status, 200, JSON.stringify(opts));
    assert.equal(res.headers.get('content-range'), null);
    assert.equal(res.headers.get('accept-ranges'), 'bytes');
    assert.equal((await res.arrayBuffer()).byteLength, 1000, JSON.stringify(opts));
  }
  const e = { ASSETS: { async fetch() { return new Response(DATA, { status: 200, headers: { 'Content-Length': '1000', 'Content-Encoding': 'gzip' } }); } } };
  const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=0-9' } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-range'), null);
});

test('a 304 and a missing file are not turned into ranges, and the security headers stay', async () => {
  const e = { ASSETS: fakeAssets(site.out, { status: 304 }) };
  const { res } = await run(site.config, e, URL_, { headers: { Range: 'bytes=0-9', 'If-None-Match': '"abc"' } });
  assert.equal(res.status, 304);
  const nf = await get({ Range: 'bytes=0-9' }, { url: HOST + '/app/nope.mp4' });
  assert.equal(nf.res.status, 404);
  assert.equal(nf.res.headers.get('content-range'), null);
  const ok = await get({ Range: 'bytes=0-9' });
  assert.equal(ok.res.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(ok.res.headers.get('content-security-policy'));
});

test('a ranged request never reaches the origin and POST with Range is refused', async () => {
  const e = { ASSETS: fakeAssets(site.out) };
  const { res, origin } = await run(site.config, e, URL_, { method: 'POST', body: 'x', headers: { Range: 'bytes=0-9' } });
  assert.equal(res.status, 405);
  assert.deepEqual(origin, []);
});
