// Request handling for the qwertysns.com /app/* Worker. worker.mjs wires it to the generated header table; the tests build their own.
//
// The route in wrangler.jsonc sends the whole host here. The Worker answers / (sent on to /app/), /app, /app/* and the two
// Apple/Google association files.
// Everything under /app/* is answered from the Static Assets binding or with an error. It is never handed to an
// origin server behind the domain, not even when the asset store fails, because that would answer with something else.
// Any other path is passed through untouched.
//
// The preview Worker (worker.preview.mjs) uses the same code with `prefix` set to /app/preview. It owns that path and nothing else.

const DEFAULT_PREFIX = '/app';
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
const WELL_KNOWN_CACHE = 'public, max-age=300';
// A Range header longer than this is ignored (the file is sent whole). Offsets longer than 15 digits are not
// safe integers and are treated as an invalid header.
const MAX_RANGE_HEADER = 128;
// Static Assets allows files up to 25 MiB. A file bigger than this is never measured, only sent whole.
const MAX_MEASURE = 32 * 1024 * 1024;
// Range units are case-insensitive (RFC 9110), so Bytes= counts too.
const RANGE_RE = /^bytes=(\d{0,15})-(\d{0,15})$/i;

// Reads one byte range from a Range header for a file of `size` bytes. Returns
//   null              when the header is absent, malformed, in another unit or asks for several ranges: send the whole file (RFC 9110 allows this),
//   'unsatisfiable'   when no byte of the file is covered: answer 416,
//   { start, end }    (both inclusive) otherwise.
export function parseRange(header, size) {
  if (typeof header !== 'string' || header.length > MAX_RANGE_HEADER || !Number.isSafeInteger(size) || size < 0) return null;
  const m = RANGE_RE.exec(header.trim());
  if (!m) return null;
  const [, a, b] = m;
  if (a === '' && b === '') return null;
  if (a === '') {
    const n = Number(b);
    if (n === 0 || size === 0) return 'unsatisfiable';
    return { start: Math.max(size - n, 0), end: size - 1 };
  }
  const start = Number(a);
  const end = b === '' ? size - 1 : Number(b);
  if (b !== '' && end < start) return null;
  if (start >= size) return 'unsatisfiable';
  return { start, end: Math.min(end, size - 1) };
}

// True when If-Range lets the range apply. Only a strong ETag or an exact Last-Modified match counts; anything else means "send it all".
function ifRangeHolds(value, res) {
  if (value === null) return true;
  const v = value.trim();
  // A weak validator (W/...) never matches. The response ETag has to be equal to the strong one in full.
  if (v.startsWith('"')) return res.headers.get('etag') === v;
  if (v.startsWith('W/')) return false;
  const lm = res.headers.get('last-modified');
  return lm !== null && lm === v;
}

// Passes bytes start..end (inclusive) of `body` on without holding the file in memory, and stops reading the source after `end`.
function sliceBody(body, start, end) {
  const reader = body.getReader();
  let pos = 0;
  const slice = new ReadableStream({
    async pull(controller) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) { controller.close(); return; }
        const from = Math.max(start - pos, 0);
        const to = Math.min(end + 1 - pos, value.byteLength);
        pos += value.byteLength;
        if (to > from) controller.enqueue(value.subarray(from, to));
        if (pos > end) { controller.close(); await reader.cancel().catch(() => {}); return; }
        if (to > from) return;
      }
    },
    cancel(reason) { return reader.cancel(reason); }
  });
  // workerd needs the exact length up front for a streamed body with a Content-Length header.
  return typeof FixedLengthStream === 'function' ? slice.pipeThrough(new FixedLengthStream(end - start + 1)) : slice;
}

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
  const PREFIX = config.prefix ?? DEFAULT_PREFIX;
  const notFound = () => plain(404, 'Not found\n', fallback);

  // Counts the bytes of the file `req` asks for, reading it once and keeping nothing. Null when the count cannot be trusted:
  // the read failed, the file is not a plain 200, it is encoded, it is over MAX_MEASURE, or its ETag is not the one of the first read.
  async function measure(env, req, etag) {
    const plainReq = new Request(req.url, { method: 'GET' });
    let res;
    try {
      res = await env.ASSETS.fetch(plainReq);
      if (res.status !== 200 || res.headers.has('content-encoding') || res.headers.get('etag') !== etag) { await res.body?.cancel(); return null; }
      let n = 0;
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) return n;
        n += value.byteLength;
        if (n > MAX_MEASURE) { await reader.cancel(); return null; }
      }
    } catch {
      return null;
    }
  }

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
    // Safari plays video only from servers that say they do byte ranges.
    out.set('Accept-Ranges', 'bytes');
    const head = request.method === 'HEAD';
    const ranged = res.status === 200 ? await rangeResponse(request, res, out, head, etag => measure(env, req, etag)) : null;
    if (ranged) return ranged;
    return new Response(head || res.status === 304 ? null : res.body, { status: res.status, headers: out });
  }

  // The Static Assets binding sends the whole file with 200 even when asked for a range, so the slice is cut here.
  // Returns null when the file should go out whole: no usable Range header, a header this code does not handle, If-Range that does not
  // match, a file of unknown size, or a content-encoded one (ranges would then count encoded bytes the client cannot tell apart).
  async function rangeResponse(request, res, out, head, measureAgain) {
    const header = request.headers.get('range');
    if (header === null || out.has('content-encoding')) return null;
    // Cheap checks first: nothing is measured for a header that would be ignored anyway.
    if (parseRange(header, Number.MAX_SAFE_INTEGER) === null || !ifRangeHolds(request.headers.get('if-range'), res)) return null;
    const len = res.headers.get('content-length');
    let size = len !== null && /^\d{1,15}$/.test(len) ? Number(len) : null;
    // workerd's binding streams the file with no Content-Length (HEAD has none either), so the size comes from a second read that is counted and thrown away.
    // A HEAD has no body to cut, so it is not worth a full read of the file just to size it: it gets the plain 200 headers.
    if (size === null) {
      if (head) return null;
      size = await measureAgain(res.headers.get('etag'));
      if (size === null) return null;
    }
    const range = parseRange(header, size);
    if (range === null) return null;
    if (range === 'unsatisfiable') {
      res.body?.cancel().catch(() => {});
      out.set('Content-Range', 'bytes */' + size);
      out.delete('content-length');
      // An error must not be stored against the file's URL by a cache that ignores Range.
      out.set('Cache-Control', 'no-store');
      return new Response(null, { status: 416, headers: out });
    }
    const { start, end } = range;
    out.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size);
    out.set('Content-Length', String(end - start + 1));
    if (head || !res.body) { res.body?.cancel().catch(() => {}); return new Response(null, { status: 206, headers: out }); }
    return new Response(sliceBody(res.body, start, end), { status: 206, headers: out });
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
      // The preview owns its own folder only. Its route also matches names that merely start the same way, and those do not exist.
      if (PREFIX !== DEFAULT_PREFIX) return notFound();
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
