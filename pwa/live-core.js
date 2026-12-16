/* Live mode, the parts every page shares (Onboarding.dc.html and "AniF7v4 Newsfeed.dc.html").
   `?live=<server address>` points a page at an Emissary server. This file holds what must be the same everywhere:
   which address is accepted, where the token may come from and live, the one-time "use this server" confirmation,
   and the request with its retry and backoff. Pages keep their own state and screens.

   Rules kept here so a page cannot get them wrong:
   - The token is read from the address fragment only, removed from the address bar at once, and kept in sessionStorage
     (this tab) next to the server it belongs to. It is sent only as a Bearer header to the confirmed origin, never in a
     URL, and nothing here logs it.
   - Every server answer is untrusted. The helpers below turn it into short plain text or an http(s) address, or nothing. */
(function (root) {
  'use strict';

  const TOKEN_KEY = 'qwerty-live-token';
  // The one server address the person has confirmed in this tab. A token is only taken for a server that is confirmed.
  const HOST_KEY = 'qwerty-live-host';

  // Only an https address is accepted, or http for a server on this machine.
  function origin(raw) {
    try {
      const u = new URL(String(raw || '').trim());
      if (u.username || u.password) return '';
      if (u.protocol === 'https:' || (u.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) return u.origin;
    } catch (e) { /* not an address */ }
    return '';
  }

  const tokenOk = t => typeof t === 'string' && /^[A-Za-z0-9._~+\/=-]{8,4096}$/.test(t);

  // Reads a token from the address fragment (an OAuth redirect puts it there) and removes it, and anything beside it, from the
  // address bar. A token in the query string is never used, only removed (inQuery tells the page so it can say why).
  function takeToken() {
    let token = '', inQuery = false;
    try {
      const u = new URL(location.href), h = new URLSearchParams(u.hash.slice(1));
      token = h.get('access_token') || h.get('token') || '';
      const drop = (ps, ks) => ks.reduce((n, k) => { if (ps.has(k)) { ps.delete(k); n++; } return n; }, 0);
      const found = token ? ['access_token', 'token', 'token_type', 'iss', 'state'] : ['access_token', 'token'];
      const q = drop(u.searchParams, ['access_token', 'token']);
      inQuery = q > 0;
      if (drop(h, found) + q) { u.hash = h.toString(); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
    } catch (e) { /* the address stays as it is */ }
    return { token, inQuery };
  }

  const save = (o, t) => { try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ o, t })); } catch (e) { /* storage is off: the token lives in memory */ } };

  // Starts a live session from the `live` parameter. Returns null when there is none, { bad: true } when it is not an allowed
  // address, else the session. A token that came in the address waits in `pending` until the person confirms the server.
  function open(raw) {
    const got = takeToken();
    if (!raw) return null;
    const o = origin(raw);
    if (!o) return { bad: true };
    let ok = false, token = '', pending = tokenOk(got.token) ? got.token : '';
    try {
      ok = sessionStorage.getItem(HOST_KEY) === o;
      if (ok && pending) { token = pending; pending = ''; save(o, token); }
      else if (ok) { const sv = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null'); if (sv && sv.o === o && tokenOk(sv.t)) token = sv.t; }
    } catch (e) { /* no stored state */ }
    return { origin: o, host: new URL(o).host, ok, pending, token, note: got.inQuery ? 'A token in the address before the # was ignored, since addresses end up in history and logs. Paste it below, or put it after the #.' : '' };
  }

  // The person said yes to this server. Returns the token that was waiting, if any, now in use.
  function confirm(s) {
    s.ok = true;
    try { sessionStorage.setItem(HOST_KEY, s.origin); } catch (e) { /* remembered for this page view only */ }
    const t = s.pending; s.pending = '';
    if (t) { s.token = t; save(s.origin, t); }
    return t;
  }

  function setToken(s, t) { s.token = t; save(s.origin, t); }

  function forget(s) {
    s.token = '';
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* nothing stored */ }
  }

  function words(status) {
    if (status === 401) return 'The server refused the token. It may be wrong, revoked or missing a scope.';
    if (status === 403) return 'The token is missing a scope. It needs read and write.';
    if (status === 422) return 'The server would not use this request (422). A token for a person is needed.';
    if (status === 429) return 'The server is rate limiting this page. Try again in a moment.';
    if (status >= 500) return 'The server had a problem (' + status + ').';
    if (status >= 400) return 'The server refused the request (' + status + ').';
    return 'Could not reach the server, or it took too long.';
  }

  // One request with the Bearer token to the session's own server. A timeout, a network failure, 429 and 5xx are tried again
  // (three tries by default) after a jittered, doubling wait; anything else fails at once. Only a GET, or a call that passes
  // `idempotent: true` (the caller vouches that repeating it is harmless), is tried again; any other call gets one try, since a
  // repeated write could be applied twice. `auth: false` is for public endpoints (GET only): no token is needed and none is sent, but the
  // request still goes only to the session's own server. A 401 or 403 calls `onAuthFail(status, token)` with the token this request
  // used, so the page can tell a refusal of the current token from a late answer to an older one. Resolves { json, headers }. Nothing from the
  // request, token included, is ever logged. `path` must be a path on that server; it can never name another host.
  async function request(s, path, { method = 'GET', timeout = 10000, tries = 3, idempotent = method === 'GET', okStatus = [], gone = () => false, auth = true, onAuthFail } = {}) {
    if (typeof path !== 'string' || path[0] !== '/' || path[1] === '/' || path.indexOf('\\') >= 0) throw Object.assign(new Error(words(0)), { status: 0 });
    let status = 0, used = '';
    if (!auth && method !== 'GET') throw Object.assign(new Error(words(0)), { status: 0 });
    if (!idempotent) tries = 1;
    for (let i = 0; i < tries; i++) {
      if (gone()) break;
      used = s.token;
      if (auth && !used) { status = 401; break; }
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeout);
      let wait = 0;
      try {
        const r = await fetch(s.origin + path, { method, headers: auth ? { Authorization: 'Bearer ' + used, Accept: 'application/json' } : { Accept: 'application/json' }, signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
        status = r.status;
        if (okStatus.includes(status)) return { json: {}, headers: r.headers };
        if (r.ok) { const txt = await r.text(); return { json: txt ? JSON.parse(txt) : {}, headers: r.headers }; }
        if (status !== 429 && status < 500) break;
        const ra = parseInt(r.headers.get('Retry-After'), 10);
        wait = ra > 0 ? Math.min(ra, 5) * 1000 : 0;
      } catch (e) {
        status = 0;
        if (e instanceof SyntaxError) break;
      } finally { clearTimeout(timer); }
      if (i < tries - 1) await new Promise(res => setTimeout(res, Math.max(wait, Math.min(4000, 500 * 2 ** i) * (0.5 + Math.random() / 2))));
    }
    if (auth && (status === 401 || status === 403) && onAuthFail) onAuthFail(status, used);
    throw Object.assign(new Error(words(status)), { status });
  }

  // The `rel="next"` address of a Link header as a path on the session's own server, or '' when there is none or it is not an
  // address for `pathname`. Only the path, the paging parameters and the one allowed segment are kept, so a page of results can
  // never send the token anywhere else, whatever host the server wrote into the header.
  function nextPath(link, pathname) {
    if (typeof link !== 'string' || link.length > 4096) return '';
    for (const m of link.matchAll(/<([^>]*)>\s*;\s*rel="?([a-z]+)"?/gi)) {
      if (m[2].toLowerCase() !== 'next') continue;
      try {
        const u = new URL(m[1]);
        if (u.pathname !== pathname) return '';
        const out = new URLSearchParams();
        for (const k of ['limit', 'max_id', 'min_id', 'since_id', 'segment']) {
          const v = u.searchParams.get(k);
          if (v === null) continue;
          // The one feed filter a server may carry forward. Any other value means the header is not ours to follow.
          if (k === 'segment' && v !== 'subscriptions') return '';
          if (!/^[A-Za-z0-9_.-]{1,64}$/.test(v)) return '';
          out.set(k, v);
        }
        return pathname + (out.toString() ? '?' + out : '');
      } catch (e) { return ''; }
    }
    return '';
  }

  // Short plain text: control and direction-override characters become spaces, runs of spaces collapse, and the result is cut to `max`.
  const text = (x, max) => typeof x === 'string' ? x.replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

  function plain(html, max) {
    if (typeof html !== 'string') return '';
    const h = html.slice(0, 6000).replace(/<(br|\/p)\s*\/?>/gi, ' ');
    try { return text(new DOMParser().parseFromString(h, 'text/html').body.textContent, max); } catch (e) { return text(h.replace(/<[^>]*>/g, ' '), max); }
  }

  // An http(s) address without a user name or password, as a normalised string, or ''.
  function url(x) {
    try { const u = new URL(String(x)); if ((u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password) return u.href; } catch (e) { /* not an address */ }
    return '';
  }

  const list = (x, n, max) => Array.isArray(x) ? x.map(v => text(v, max)).filter(Boolean).slice(0, n) : [];

  root.QwertyLive = Object.freeze({ origin, tokenOk, open, confirm, setToken, forget, words, request, nextPath, text, plain, url, list });
})(window);
