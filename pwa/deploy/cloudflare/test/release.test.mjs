// From pwa/deploy/cloudflare on the revision being qualified:
// QWERTY_CHECK_PUBLIC=1 node --test test/release.test.mjs
// GET only. A match proves the sampled files, not a backend revision or a successful sign-in.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fallbackHeaders, headersFor } from '../../headers.mjs';
import { createWorker } from '../handler.mjs';

const origin = 'https://qwertysns.com';
const files = [
  'index.html', 'index.js', 'Onboarding.dc.html', 'live-core.js', 'live-app.js',
  'oauth/client.json', 'oauth/callback.html', 'oauth/callback.js', 'AniF7v4 Newsfeed.dc.html',
];
const source = file => readFileSync(new URL('../../../' + file, import.meta.url));

async function checkRelease(get) {
  const root = await get('/?release=check');
  assert.equal(root.status, 302, 'root redirect');
  assert.equal(new URL(root.headers.get('location'), origin).href, origin + '/app/?release=check');

  for (const file of files) {
    const path = '/app/' + (file === 'index.html' ? '' : encodeURI(file));
    const response = await get(path);
    assert.equal(response.status, 200, path);
    const expected = source(file);
    const headers = headersFor('/' + file) ?? fallbackHeaders;
    assert.equal(response.headers.get('content-security-policy'), headers['Content-Security-Policy'], path + ' CSP');

    // Stop on oversized responses and never print returned HTML, tokens or other body data.
    let offset = 0;
    for await (const chunk of response.body) {
      assert.ok(expected.subarray(offset, offset + chunk.length).equals(chunk), path + ' differs from checkout');
      offset += chunk.length;
    }
    assert.equal(offset, expected.length, path + ' truncated');
  }
}

function localWorker(stale) {
  const headers = Object.fromEntries(files.map(file => ['/' + file, headersFor('/' + file) ?? fallbackHeaders]));
  const worker = createWorker({ headers, fallback: fallbackHeaders });
  const ASSETS = {
    fetch(request) {
      const file = decodeURIComponent(new URL(request.url).pathname.slice('/app/'.length));
      if (!files.includes(file)) return new Response(null, { status: 404 });
      return new Response(file === stale ? 'old release' : source(file));
    },
  };
  return path => worker.fetch(new Request(origin + path), { ASSETS });
}

test('release check accepts the Worker serving this checkout', () => checkRelease(localWorker()));

for (const file of ['live-app.js', 'oauth/callback.js', 'AniF7v4 Newsfeed.dc.html']) {
  test('release check rejects stale ' + file + ' even with HTTP 200', async () => {
    await assert.rejects(checkRelease(localWorker(file)), error =>
      error.message === '/app/' + encodeURI(file) + ' differs from checkout');
  });
}

if (process.env.QWERTY_CHECK_PUBLIC === '1') {
  test('public app entry, sign-in assets and OAuth metadata match this checkout', async () => {
    await checkRelease(path => fetch(origin + path, {
      redirect: 'manual', credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000),
    }));
  });
}
