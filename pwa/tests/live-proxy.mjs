// Dev helper for live testing. Serves pwa/ and passes /api/ calls on to an Emissary dev server, so the page and the
// API share one origin. Emissary refuses browser requests that change data when they come from another origin
// (middleware.CrossOriginProtection), and its CORS setup allows only GET, so the page cannot call it directly.
//
//   TARGET=https://dev.example.com PORT=8787 node live-proxy.mjs
//   open http://localhost:8787/Onboarding.dc.html?live=http://localhost:8787
//
// Only /api/ is passed on (dot segments, encoded or not, are refused), only to TARGET, and only for requests whose Host header is this machine and port. Browser headers that identify the page's origin
// and any cookies are dropped, so Emissary sees the Bearer token and nothing else.
import { request as httpsRequest } from 'node:https';
import { request as httpRequest, createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { staticHandler } from './static-server.mjs';

// The Host header must name this machine and the port the proxy listens on. A page on another site that is pointed at this
// address by DNS rebinding sends its own name as Host, so it is refused before anything is read or passed on.
export function hostOk(host, port) {
  const m = /^(localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/i.exec(String(host || ''));
  return !!m && Number(m[2]) === port;
}

const DROP = /^(origin|referer|cookie|host|connection|accept-encoding|x-forwarded-.*|forwarded|sec-fetch-.*)$/i;

// True when the request target stays under /api/ and has no dot segments, plain or percent-encoded. A path that merely
// resolves to somewhere inside /api/ is refused too, so what is sent upstream is always what was checked.
export function insideApi(target) {
  try {
    const u = new URL(target, 'http://x');
    if (u.host !== 'x' || !u.pathname.startsWith('/api/')) return false;
    const decoded = decodeURIComponent(target.split(/[?#]/)[0]);
    return decoded.startsWith('/api/') && !decoded.includes('\\') && !/(^|\/)\.\.?(\/|$)/.test(decoded);
  } catch (e) { return false; }
}

export function proxy(targetUrl) {
  const target = new URL(targetUrl);
  if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password) throw new Error('TARGET must be an http(s) address without credentials');
  const send = target.protocol === 'https:' ? httpsRequest : httpRequest;
  const server = createServer((req, res) => {
    if (!hostOk(req.headers.host, server.address() && server.address().port)) { res.writeHead(403, { 'Content-Type': 'application/json' }); return res.end('{"error":"Unexpected Host header"}'); }
    const path = req.url || '/';
    if (!path.startsWith('/api/')) return staticHandler(req, res);
    // The prefix check alone lets /api/../oauth/token through. Resolve the path the way a server would, and refuse anything
    // that leaves /api/ or hides a dot segment or a backslash behind encoding.
    if (!insideApi(path)) { res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end('{"error":"Only /api/ paths are passed on"}'); }
    const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !DROP.test(k)));
    headers.host = target.host;
    headers['accept-encoding'] = 'identity';
    const up = send({ protocol: target.protocol, hostname: target.hostname, port: target.port, method: req.method, path, headers, timeout: 15000 }, r => {
      const out = Object.fromEntries(Object.entries(r.headers).filter(([k]) => !/^(set-cookie|location)$/i.test(k)));
      res.writeHead(r.statusCode || 502, out);
      r.pipe(res);
    });
    up.on('timeout', () => up.destroy(new Error('timeout')));
    up.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' }); res.end('{"error":"The Emissary server could not be reached"}'); });
    req.pipe(up);
  });
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.TARGET) { console.error('Set TARGET to your Emissary dev server, for example TARGET=https://dev.example.com'); process.exit(1); }
  const port = Number(process.env.PORT) || 8787, server = proxy(process.env.TARGET);
  server.listen(port, '127.0.0.1', () => console.log('Open http://localhost:' + port + '/Onboarding.dc.html?live=http://localhost:' + port + '  (API calls go to ' + process.env.TARGET + ')'));
}
