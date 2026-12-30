// Serves the pwa/ folder (one level up) for the browser checks. Read-only, localhost only, no directory listings.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { headersFor } from '../deploy/headers.mjs';
import { LIVE } from './mock-emissary.js';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.avif': 'image/avif', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.woff': 'font/woff', '.png': 'image/png', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.webm': 'video/webm', '.avif': 'image/avif' };

// With QWERTY_TEST_CSP=1 every file carries the headers deploy/headers.mjs sets for it, as a real host would, so the whole suite
// doubles as a policy check. The one difference: the developer mode tests talk to the mock server at LIVE, so connect-src also lists
// it. tests/csp.spec.js serves with `csp: true`, which adds nothing. A file no rule covers is refused, so a new kind of file cannot
// go out without a header rule.
const wantCsp = () => process.env.QWERTY_TEST_CSP === '1' && 'suite';

export const staticHandler = (req, res) => serveFile(req, res, wantCsp());

async function serveFile(req, res, csp) {
  try {
    const asked = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    // Like the hosts, "/" is the entry page. Its headers are looked up under "/", as Caddy sees it.
    const urlPath = asked === '/' ? '/index.html' : asked;
    const path = normalize(join(root, urlPath));
    if (path !== root && !path.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    if (path.includes(sep + 'node_modules' + sep) || path.includes(sep + 'tests' + sep)) { res.writeHead(404).end(); return; }
    const body = await readFile(path);
    const rules = csp ? headersFor(asked, csp === true ? {} : { connect: [LIVE] }) : {};
    if (!rules) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': types[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store', ...rules }).end(body);
  } catch { res.writeHead(404).end(); }
}

export function serve(port = 0, { csp } = {}) {
  const server = createServer(csp === undefined ? staticHandler : (req, res) => serveFile(req, res, csp));
  return new Promise(ok => server.listen(port, '127.0.0.1', () => ok(server)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve(Number(process.env.PORT) || 8099);
  console.log('Serving ' + root + ' at http://127.0.0.1:' + server.address().port);
}
