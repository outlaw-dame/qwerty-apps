// Request handling for the qwertysns.com /app/* Worker. worker.mjs wires it to the generated header table; the tests build their own.
//
// The route in wrangler.jsonc sends the whole host here. The Worker answers / (sent on to /app/), /app, /app/* and the two
// Apple/Google association files.
// Everything under /app/* is answered from the Static Assets binding or with an error. It is never handed to an
// origin server behind the domain, not even when the asset store fails, because that would answer with something else.
// Any other path is passed through untouched.

const PREFIX = '/app';
const ALLOW = 'GET, HEAD';
const ENTRY = '/index.html';
const WELL_KNOWN = {
  '/.well-known/apple-app-site-association': { key: 'aasa', asset: '/wk/apple-app-site-association' },
  '/.well-known/assetlinks.json': { key: 'assetlinks', asset: '/wk/assetlinks.json' }
};
// Only these request headers reach the asset store. Cookies and Authorization never do.
const FORWARD_REQUEST = ['if-none-match', 'if-modified-since', 'range', 'if-range', 'accept-encoding'];
// Only these asset response headers are kept. The rest (Set-Cookie included) is dropped, the security headers come from the table.
const KEEP_RESPONSE = ['content-type', 'content-length', 'content-range', 'content-encoding', 'accept-ranges', 'etag', 'last-modified', 'vary'];
const PASS_STATUS = new Set([200, 206, 304, 416]);
// Safari only plays a video or audio file when the server answers byte ranges. The asset store answers 200 with the whole file, so the
// piece is cut here. The media files are small (a few MB), so holding one in memory is fine; a bigger one is passed on whole.
const RANGED = /^(video|audio)\//;
const RANGE_MAX = 40 * 1024 * 1024;

// The first and last byte a Range header asks for in a file of `size` bytes, 'bad' when it asks for something outside the file, or null
// when there is no single, well-formed byte range (the whole file is the right answer then).
export function byteRange(value, size) {
  const m = /^bytes=(\d{0,15})-(\d{0,15})$/.exec((value || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  if (m[1] === '') { const n = Number(m[2]); return n === 0 || size === 0 ? 'bad' : [Math.max(0, size - n), size - 1]; }
  const from = Number(m[1]), to = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  if (m[2] !== '' && Number(m[2]) < from) return null;
  return from >= size ? 'bad' : [from, to];
}

const WELL_KNOWN_CACHE = 'public, max-age=300';

// Turns the path after /app into the file path the table is keyed by, or null when it is not a clean path.
// Rejects empty segments (double slashes), "." and ".." in any spelling, backslashes, NUL and other control characters,
// encoded slashes, and bad percent-escapes. `rest` is the raw (still encoded) pathname minus the prefix, starting with "/".
export function decodeAppPath(rest) {
  if (typeof rest !== 'string' || !rest.startsWith('/') || rest.length > 2048) return null;
  const parts = rest.slice(1).split('/');
  const out = [];
  for (const raw of parts) {
    let seg;
    try { seg = decodeURIComponent(raw); } catch { return null; }
    if (seg === '' || seg === '.' || seg === '..') return null;
    // eslint-disable-next-line no-control-regex
    if (/[\\/\u0000-\u001f\u007f]/.test(seg)) return null;
    if (seg !== seg.normalize('NFC')) return null;
    out.push(seg);
  }
  return '/' + out.join('/');
}

// The same path, encoded one canonical way, for the asset lookup. Two spellings of one file ask the store for the same thing.
export const encodeAppPath = path => path.split('/').map((s, i) => (i === 0 ? s : encodeURIComponent(s))).join('/');

const plain = (status, text, headers, extra = {}) => {
  const h = new Headers({ ...headers, 'Content-Type': 'text/plain; charset=utf-8', ...extra });
  return new Response(text, { status, headers: h });
};

export function createWorker(config) {
  const fallback = config.fallback;
  const notFound = () => plain(404, 'Not found\n', fallback);

  // Asks the asset store for `assetPath`. Returns a Response, never throws, never touches the origin.
  async function fromAssets(request, env, assetPath, headers) {
    const url = new URL(request.url);
    const req = new Request(new URL(assetPath, url.origin), { method: request.method });
    for (const n of FORWARD_REQUEST) { const v = request.headers.get(n); if (v) req.headers.set(n, v); }
    let res;
    try {
      res = await env.ASSETS.fetch(req);
    } catch {
      return plain(500, 'Something went wrong\n', fallback);
    }
    if (res.status === 404) return notFound();
    if (!PASS_STATUS.has(res.status)) return plain(500, 'Something went wrong\n', fallback);
    const out = new Headers();
    for (const n of KEEP_RESPONSE) { const v = res.headers.get(n); if (v !== null) out.set(n, v); }
    for (const [k, v] of Object.entries(headers)) out.set(k, v);
    if (res.status === 200 && RANGED.test(out.get('content-type') || '') && !out.has('content-encoding')) {
      let all = null, size = out.has('content-length') ? Number(out.get('content-length')) : NaN;
      if (!Number.isInteger(size) && request.method === 'GET' && request.headers.has('range')) { all = await res.arrayBuffer(); size = all.byteLength; }
      out.set('Accept-Ranges', 'bytes');
      if (Number.isInteger(size) && size <= RANGE_MAX) {
        const cond = request.headers.get('if-range');
        const part = request.method === 'GET' && (!cond || cond === out.get('etag')) ? byteRange(request.headers.get('range'), size) : null;
        if (part === 'bad') { out.delete('content-length'); out.set('Content-Range', 'bytes */' + size); return new Response(null, { status: 416, headers: out }); }
        if (part) {
          if (!all) all = await res.arrayBuffer();
          out.set('Content-Range', 'bytes ' + part[0] + '-' + part[1] + '/' + size);
          out.set('Content-Length', String(part[1] - part[0] + 1));
          return new Response(all.slice(part[0], part[1] + 1), { status: 206, headers: out });
        }
      }
      if (all) return new Response(all, { status: 200, headers: out });
    }
    return new Response(request.method === 'HEAD' || res.status === 304 ? null : res.body, { status: res.status, headers: out });
  }

  async function wellKnown(request, env, entry) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Method not allowed\n', fallback, { Allow: ALLOW });
    if (!config.wellKnown || config.wellKnown[entry.key] !== true) return notFound();
    const res = await fromAssets(request, env, entry.asset, { ...fallback, 'Cache-Control': WELL_KNOWN_CACHE });
    if (res.status === 200 || res.status === 304) res.headers.set('Content-Type', 'application/json');
    return res;
  }

  async function app(request, env, url) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Method not allowed\n', fallback, { Allow: ALLOW });
    if (url.pathname === PREFIX) return new Response(null, { status: 308, headers: { ...fallback, Location: PREFIX + '/' + url.search } });
    // html_handling is none, so the store never picks index.html for a folder. /app/ is mapped here, and only /app/ exactly.
    const path = url.pathname === PREFIX + '/' ? ENTRY : decodeAppPath(url.pathname.slice(PREFIX.length));
    const headers = path && Object.hasOwn(config.headers, path) ? config.headers[path] : null;
    if (!headers) return notFound();
    return fromAssets(request, env, PREFIX + encodeAppPath(path), headers);
  }

  return {
    async fetch(request, env) {
      let url;
      try { url = new URL(request.url); } catch { return notFound(); }
      const p = url.pathname;
      if (p === PREFIX || p.startsWith(PREFIX + '/')) {
        try { return await app(request, env, url); } catch { return plain(500, 'Something went wrong\n', fallback); }
      }
      // The bare domain opens the app. Temporary (302), so a server can take over / later without a cached redirect in the way.
      if (p === '/') {
        if (request.method !== 'GET' && request.method !== 'HEAD') return plain(405, 'Method not allowed\n', fallback, { Allow: ALLOW });
        return new Response(null, { status: 302, headers: { ...fallback, Location: PREFIX + '/' + url.search } });
      }
      const entry = Object.hasOwn(WELL_KNOWN, p) ? WELL_KNOWN[p] : null;
      if (entry) {
        try { return await wellKnown(request, env, entry); } catch { return plain(500, 'Something went wrong\n', fallback); }
      }
      return fetch(request);
    }
  };
}
