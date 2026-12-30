import { mkdtempSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from '../../build-cloudflare.mjs';
import { createWorker } from '../handler.mjs';

export const VALID_ENV = {
  QWERTY_APPLE_TEAM_ID: 'ABCDE12345',
  QWERTY_ANDROID_PACKAGE_NAME: 'social.qwerty.app',
  QWERTY_ANDROID_CERT_SHA256: Array.from({ length: 32 }, (_, i) => (i * 7 % 256).toString(16).padStart(2, '0')).join(':').toUpperCase()
};

// Builds the real pwa/ into a temp folder and returns what the Worker needs.
export function builtSite(env = VALID_ENV, root) {
  const out = join(mkdtempSync(join(tmpdir(), 'qwerty-cf-')), 'dist-test');
  const result = build({ out, env, ...(root ? { root } : {}) });
  const config = JSON.parse(readFileSync(join(out, 'worker-config.json'), 'utf8'));
  return { out, config, result };
}

// A stand-in for the Static Assets binding with html_handling and not_found_handling set to none: exact files only.
// It adds a Set-Cookie and a made-up header on purpose, so the tests can see the Worker drop them. `mode` can make it fail,
// and `status` makes it answer every request with that status.
// It always sends Content-Length and ETag like the real binding. `honorRange: true` makes it answer a single "bytes=a-b" Range with 206,
// the way a binding that supports ranges would; by default it ignores Range, which is what Cloudflare's does today.
export function fakeAssets(out, { mode = 'ok', status, log = [], honorRange = false, body } = {}) {
  return {
    log,
    async fetch(request) {
      const url = new URL(request.url);
      log.push({ method: request.method, path: url.pathname, headers: Object.fromEntries(request.headers) });
      if (mode === 'throw') throw new Error('asset store down');
      if (mode === 'status') return new Response('boom', { status: 503 });
      if (status !== undefined) return new Response([204, 205, 304].includes(status) ? null : 'boom', { status, headers: { 'Set-Cookie': 'sid=leak', Location: 'https://evil.example/' } });
      let rel;
      try { rel = decodeURIComponent(url.pathname); } catch { return new Response('no', { status: 404 }); }
      const file = join(out, 'assets', rel);
      if (rel.includes('..') || !existsSync(file) || !statSync(file).isFile()) return new Response('no', { status: 404 });
      const type = rel.endsWith('.json') || rel.includes('/wk/') ? 'application/octet-stream' : rel.endsWith('.html') ? 'text/html' : rel.endsWith('.js') ? 'application/javascript' : 'application/octet-stream';
      const data = body ?? readFileSync(file);
      const headers = { 'Content-Type': type, 'Content-Length': String(data.length), 'Set-Cookie': 'sid=leak; Path=/', 'X-Asset-Internal': 'secret', 'Cache-Control': 'public, max-age=1', ETag: '"abc"' };
      const m = honorRange && /^bytes=(\d+)-(\d+)$/.exec(request.headers.get('range') ?? '');
      if (m) {
        const a = Number(m[1]), b = Math.min(Number(m[2]), data.length - 1);
        return new Response(data.subarray(a, b + 1), { status: 206, headers: { ...headers, 'Content-Length': String(b - a + 1), 'Content-Range': `bytes ${a}-${b}/${data.length}` } });
      }
      return new Response(data, { status: 200, headers });
    }
  };
}

// Runs the Worker with global fetch replaced, so a request that reaches the origin is recorded instead of leaving the machine.
export async function run(config, env, url, init = {}) {
  const worker = createWorker(config);
  const origin = [];
  const real = globalThis.fetch;
  globalThis.fetch = async req => { origin.push(new URL(req.url).pathname); return new Response('origin', { status: 200 }); };
  try {
    const res = await worker.fetch(new Request(url, init), env);
    return { res, origin };
  } finally {
    globalThis.fetch = real;
  }
}

export const HOST = 'https://qwertysns.com';
