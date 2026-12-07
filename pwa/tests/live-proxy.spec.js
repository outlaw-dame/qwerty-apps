import { test, expect } from '@playwright/test';
import { createServer } from 'node:http';
import { proxy } from './live-proxy.mjs';

const listen = server => new Promise(ok => server.listen(0, '127.0.0.1', () => ok(server.address().port)));

test('the dev proxy passes /api/ on with the token, and drops origin, cookies and the page headers', async () => {
  const seen = [];
  const upstream = createServer((req, res) => { seen.push({ method: req.method, url: req.url, headers: req.headers }); res.writeHead(200, { 'Content-Type': 'application/json', 'Set-Cookie': 'a=b' }); res.end('{"ok":true}'); });
  const upPort = await listen(upstream);
  const front = proxy('http://127.0.0.1:' + upPort), port = await listen(front);
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/v1/tags/essays/follow`, { method: 'POST', headers: { Authorization: 'Bearer abc12345', Origin: 'http://localhost:1', Cookie: 'sid=1', 'X-Forwarded-For': '9.9.9.9' } });
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get('set-cookie')).toBeNull();
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('/api/v1/tags/essays/follow');
    expect(seen[0].headers.authorization).toBe('Bearer abc12345');
    expect(seen[0].headers.host).toBe('127.0.0.1:' + upPort);
    for (const h of ['origin', 'cookie', 'x-forwarded-for']) expect(seen[0].headers[h]).toBeUndefined();
    // Nothing else is passed on: other paths are served from pwa/ or are a 404
    const other = await fetch(`http://127.0.0.1:${port}/oauth/token`, { method: 'POST' });
    expect(other.status).toBe(404);
    expect(seen).toHaveLength(1);
    // The page itself is served, but the tests folder and parent folders are not
    expect((await fetch(`http://127.0.0.1:${port}/Onboarding.dc.html`)).status).toBe(200);
    expect((await fetch(`http://127.0.0.1:${port}/tests/package.json`)).status).toBe(404);
    expect((await fetch(`http://127.0.0.1:${port}/..%2f..%2fREADME.md`)).status).toBe(403);
  } finally { front.close(); upstream.close(); }
});

test('the dev proxy answers 502 when the server is down and refuses a bad TARGET', async () => {
  const front = proxy('http://127.0.0.1:1'), port = await listen(front);
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/v2/suggestions`);
    expect(r.status).toBe(502);
  } finally { front.close(); }
  expect(() => proxy('ftp://example.com')).toThrow();
  expect(() => proxy('https://user:pw@example.com')).toThrow();
});
