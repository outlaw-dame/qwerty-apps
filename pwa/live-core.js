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

  // What a browser gets when the server refuses a write because the page is on another origin (Emissary's CrossOriginProtection).
  // The token is fine in that case, so nothing about it is blamed.
  const CROSS_ORIGIN_WORDS = 'qwerty.social would not accept this from here, so it was not saved. Nothing was changed.';

  // True when a 403 body is that refusal. Emissary sends {"error":"Cross-origin request blocked"} or, from its own error
  // writer, {"message":"Cross-origin request blocked", ...}. Anything else, a missing scope included, is not matched.
  function crossOriginBody(txt) {
    if (typeof txt !== 'string' || txt.length > 4096) return false;
    try {
      const j = JSON.parse(txt);
      return !!j && typeof j === 'object' && [j.error, j.message].some(v => typeof v === 'string' && v.trim().toLowerCase() === 'cross-origin request blocked');
    } catch (e) { return false; }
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
  // request still goes only to the session's own server. A 401 or 403 calls `onAuthFail(status, token)` (except a write refused as cross-origin, which keeps the token and fails with `crossOrigin: true`) with the token this request
  // used, so the page can tell a refusal of the current token from a late answer to an older one. Resolves { json, headers }. Nothing from the
  // request, token included, is ever logged. `path` must be a path on that server; it can never name another host.
  async function request(s, path, { method = 'GET', timeout = 10000, tries = 3, idempotent = method === 'GET', okStatus = [], gone = () => false, auth = true, onAuthFail } = {}) {
    if (typeof path !== 'string' || path[0] !== '/' || path[1] === '/' || path.indexOf('\\') >= 0) throw Object.assign(new Error(words(0)), { status: 0 });
    let status = 0, used = '', crossOrigin = false;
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
        // A refused write from another origin says nothing about the token, so it is told apart from a real 403 by its body.
        if (status === 403 && auth && method !== 'GET') crossOrigin = crossOriginBody(await r.text().catch(() => ''));
        if (status !== 429 && status < 500) break;
        const ra = parseInt(r.headers.get('Retry-After'), 10);
        wait = ra > 0 ? Math.min(ra, 5) * 1000 : 0;
      } catch (e) {
        status = 0;
        if (e instanceof SyntaxError) break;
      } finally { clearTimeout(timer); }
      if (i < tries - 1) await new Promise(res => setTimeout(res, Math.max(wait, Math.min(4000, 500 * 2 ** i) * (0.5 + Math.random() / 2))));
    }
    if (crossOrigin) throw Object.assign(new Error(CROSS_ORIGIN_WORDS), { status, crossOrigin: true });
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

  // ---- Sign in with qwerty.social (OAuth 2 authorization code with PKCE) ----
  // Production talks to one server only. The page is a public client: no secret, no app registration from the browser. Its
  // client_id is the address of pwa/oauth/client.json, which the server fetches. Nothing is stored except the one-hour access
  // token (per tab); the refresh token the server also sends is never kept, so when the token runs out the person signs in again.
  const QWERTY_CONFIG = Object.freeze({
    instance: 'https://qwerty.social',
    scope: 'read write',
    // The app is served from https://qwerty.social/app/, the same origin as the server, because Emissary refuses cross-origin
    // writes (follow, unfollow, profile changes). This is also the client_id of the store wrappers, whose own page address is not
    // one the server could fetch a client document from.
    appClientId: 'https://qwerty.social/app/oauth/client.json',
    // Exactly the redirect_uris in oauth/client.json. The server matches them exactly, and so does begin(), so a page at any
    // other address on the production origin cannot start a sign-in. The callback page is the return address of the iOS app.
    redirectUris: Object.freeze(['https://qwerty.social/app/Onboarding.dc.html', 'https://qwerty.social/app/oauth/callback.html']),
    // Where a new person registers. 'next' brings them back to the authorize request once the account exists.
    registerPath: '/register',
    clientDocument: 'oauth/client.json',
    // The address the real app is served from. Demo, frame, embed, step and si flags are for design review hosts and mean
    // nothing here. This list is the only place that says which hosts those are.
    productionOrigins: Object.freeze(['https://qwerty.social']),
    // Other origins that may receive the embed message (exact origins, https only). Empty: only a parent on this page's own origin.
    embedParents: Object.freeze([]),
    attemptMs: 10 * 60 * 1000,
    // Creating an account goes through an emailed link, which lasts 24 hours on the server and usually opens in a new tab, so a
    // sign-up attempt waits that long and in localStorage (see begin).
    signUpAttemptMs: 24 * 60 * 60 * 1000,
    tokenTimeout: 15000,
    revokeTimeout: 5000
  });

  const ATTEMPT_KEY = 'qwerty-oauth-attempt';
  // The sign-up attempt, in localStorage. Same contents, read and deleted the same way.
  const SIGNUP_KEY = 'qwerty-oauth-signup';
  // Set by takeCallback, used once by exchange. It lives in memory only, so a reload during sign-in just starts over.
  let waiting = null;

  const canOAuth = loc => loc.protocol === 'https:' || (loc.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname));

  const isProductionOrigin = loc => QWERTY_CONFIG.productionOrigins.includes(loc.origin);

  // The page flags that only make sense on a design review host. Everything else a page reads (theme, accent, mode) is cosmetic.
  const DEMO_FLAGS = ['demo', 'frame', 'embed', 'step', 'si'];

  // 'dev' (?live=, the old token paste), 'demo' (design review, no server) or 'production' (the default). `live` wins so the
  // developer tools keep working with `step=` in the address; nothing reaches dev mode without it. Flags are read from the query
  // only, never the fragment, and not at all on a production origin, so a link to the real app cannot switch the page into a demo.
  function mode(loc = location) {
    const q = new URLSearchParams(loc.search);
    if (q.get('live')) return 'dev';
    if (isProductionOrigin(loc)) return 'production';
    if (!canOAuth(loc) || q.get('demo') === '1' || q.get('frame') === '1' || q.get('embed') === '1' || q.has('step') || q.has('si')) return 'demo';
    return 'production';
  }

  // The one place a page reads its settings from. Query only. In production mode only the cosmetic ones survive, so no flag can
  // reach a production page whatever the address says.
  function params(loc = location) {
    const q = new URLSearchParams(loc.search);
    if (mode(loc) !== 'production') return q;
    const keep = new URLSearchParams();
    for (const k of ['theme', 'mode', 'accent']) if (q.has(k)) keep.set(k, q.get(k));
    return keep;
  }

  // True when this page sits inside another page (or when that cannot be told, which is treated the same).
  function framed() { try { return window.top !== window.self; } catch (e) { return true; } }

  // Where the embed message may go: this page's own origin, and the configured parents. Never '*', so a page that frames
  // this one from somewhere else is not sent anything.
  function embedTargets(loc = location) {
    const out = new Set([loc.origin]);
    for (const o of QWERTY_CONFIG.embedParents) { try { const u = new URL(o); if (u.protocol === 'https:' && u.origin === o) out.add(o); } catch (e) { /* not an origin */ } }
    return [...out].filter(o => /^https?:\/\//.test(o));
  }

  const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const randomB64 = n => b64url(crypto.getRandomValues(new Uint8Array(n)));
  // RFC 7636 S256: base64url(SHA-256(verifier)).
  const challenge = async verifier => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));

  // Where this page lives is where the server sends the person back, and where it fetches the client document from.
  const here = () => location.origin + location.pathname;
  const clientId = () => canOAuth(location) ? new URL(QWERTY_CONFIG.clientDocument, here()).href : QWERTY_CONFIG.appClientId;

  const readOne = (store, key, maxAge) => { try { const a = JSON.parse(store().getItem(key) || 'null'); return a && typeof a === 'object' ? { ...a, maxAge } : null; } catch (e) { return null; } };
  // The attempt whose state the server sent back: this tab's sign-in, else the browser's sign-up. Its age limit comes from where it
  // was kept, never from what is stored in it.
  const readAttempt = state => [readOne(() => sessionStorage, ATTEMPT_KEY, QWERTY_CONFIG.attemptMs), readOne(() => localStorage, SIGNUP_KEY, QWERTY_CONFIG.signUpAttemptMs)].find(a => a && a.s === state) || null;
  const dropAttempt = () => {
    try { sessionStorage.removeItem(ATTEMPT_KEY); } catch (e) { /* nothing stored */ }
    try { localStorage.removeItem(SIGNUP_KEY); } catch (e) { /* nothing stored */ }
  };

  // True when `redirect` is an address this page may ask the server to return to. On the production origin that is one of the
  // registered redirect_uris and nothing else. Elsewhere (a developer machine) it is this page, since the client document is
  // served next to it.
  const redirectOk = redirect => isProductionOrigin(location) ? QWERTY_CONFIG.redirectUris.includes(redirect) : redirect === here();

  // The sign-up address for an authorize address this file built: /register with the authorize path and query as `next`.
  // Emissary only follows a `next` that is a path on its own host, so this refuses anything that is not exactly the authorize
  // endpoint of the one server, or that has a backslash, a fragment or a length the server would drop.
  function signUpAddress(authorize) {
    let u;
    try { u = new URL(String(authorize)); } catch (e) { throw new Error('Sign-up could not start. Try again.'); }
    const next = u.pathname + u.search;
    if (u.origin !== QWERTY_CONFIG.instance || u.pathname !== '/oauth/authorize' || u.hash || u.username || u.password || next.indexOf('\\') >= 0 || next.length > 1800) throw new Error('Sign-up could not start. Try again.');
    return QWERTY_CONFIG.instance + QWERTY_CONFIG.registerPath + '?next=' + encodeURIComponent(next);
  }

  // Makes the address to send the person to. The caller navigates (location.assign). The verifier and state wait in sessionStorage.
  // With `create: true` the address is the server's sign-up page, which returns to the same authorize request afterwards. That
  // return usually arrives in the tab the confirmation email opened, so then the attempt waits in localStorage instead, for at most
  // a day, and is deleted on first read like the other. The verifier is useless without the code, which only qwerty.social hands
  // out, to a registered address.
  async function begin({ create = false } = {}) {
    if (mode() === 'production' && framed()) throw new Error('Sign-in cannot start inside another page. Open qwerty. in its own tab.');
    const verifier = randomB64(32), state = randomB64(16), redirect = here(), id = clientId();
    if (!redirectOk(redirect)) throw new Error('Sign-in cannot start from this address. Open qwerty. from qwerty.social/app.');
    try { dropAttempt(); (create ? localStorage : sessionStorage).setItem(create ? SIGNUP_KEY : ATTEMPT_KEY, JSON.stringify({ v: verifier, s: state, r: redirect, c: id, t: Date.now() })); } catch (e) { throw new Error('This browser will not keep the sign-in step. Turn off private storage limits and try again.'); }
    const q = new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: redirect, scope: QWERTY_CONFIG.scope, state, code_challenge: await challenge(verifier), code_challenge_method: 'S256' });
    const authorize = QWERTY_CONFIG.instance + '/oauth/authorize?' + q;
    return create ? signUpAddress(authorize) : authorize;
  }

  const DENIED = { access_denied: 'Sign-in was cancelled. You can try again whenever you like.', temporarily_unavailable: 'qwerty.social is busy right now. Try again in a moment.', server_error: 'qwerty.social had a problem. Try again in a moment.' };

  // Reads the answer from the address (code, state, iss, error), removes those from the address bar at once, and checks them.
  // Returns null when this is not a sign-in return, else { code } or { error }. The attempt is deleted on first read, so the
  // same address cannot be used twice. On success the verifier moves to memory for exchange().
  function takeCallback() {
    waiting = null;
    let got;
    try {
      const u = new URL(location.href), keys = ['code', 'state', 'iss', 'error', 'error_description', 'error_uri'];
      if (!keys.some(k => u.searchParams.has(k))) return null;
      got = {}; for (const k of keys) got[k] = u.searchParams.get(k);
      for (const k of keys) u.searchParams.delete(k);
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { return null; }
    const a = readAttempt(got.state);
    dropAttempt();
    // `kind` lets a page word the result its own way: 'invalid' (not checked, so not used), 'cancelled', 'unavailable' or 'failed'.
    const fail = { error: 'That sign-in did not check out, so it was ignored. Start again.', kind: 'invalid' };
    if (!a || typeof a.s !== 'string' || typeof a.v !== 'string') return fail;
    if (!(Date.now() - a.t < a.maxAge) || a.t > Date.now() + 60000) return { error: 'That sign-in took too long. Start again.', kind: 'invalid' };
    // Compared as plain strings; both are short random values this page made.
    if (typeof got.state !== 'string' || got.state !== a.s) return fail;
    // An error answer may arrive without iss (RFC 9207 only needs it to tell servers apart, and no code is in it), but one that
    // carries a different iss is refused. A code is never taken without the right iss.
    if (got.error) {
      if (got.iss !== null && got.iss !== QWERTY_CONFIG.instance) return fail;
      return { error: DENIED[got.error] || 'Sign-in did not finish. Try again.', kind: got.error === 'access_denied' ? 'cancelled' : DENIED[got.error] ? 'unavailable' : 'failed' };
    }
    if (got.iss !== QWERTY_CONFIG.instance) return fail;
    if (typeof got.code !== 'string' || !/^[\x21-\x7E]{1,512}$/.test(got.code)) return fail;
    if (!redirectOk(a.r)) return fail;
    waiting = { code: got.code, verifier: a.v, redirect: a.r, id: a.c };
    return { code: got.code };
  }

  const ERRORS = { invalid_grant: 'That sign-in has expired or was already used. Start again.', invalid_client: 'qwerty.social does not know this app. Try again later.', invalid_request: 'Sign-in could not be completed. Start again.', unauthorized_client: 'This app is not allowed to sign in.', invalid_scope: 'This app asked for access that qwerty.social would not give.' };

  // The session for the one production server: a person who signed in earlier in this tab has their token back, otherwise none.
  function session() {
    const s = open(QWERTY_CONFIG.instance);
    if (s) s.pending = '';
    return s;
  }

  // Trades the code for the access token. A code works once, so there is no retry: a failure means starting again. The request
  // is a plain form POST with no custom headers (the server allows no preflight), without cookies. Resolves { session } or { error }.
  async function exchange() {
    const w = waiting; waiting = null;
    if (!w) return { error: 'There is no sign-in to finish. Start again.' };
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), QWERTY_CONFIG.tokenTimeout);
    try {
      const r = await fetch(QWERTY_CONFIG.instance + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: w.code, redirect_uri: w.redirect, client_id: w.id, code_verifier: w.verifier }), signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
      let j = {};
      try { j = JSON.parse((await r.text()).slice(0, 20000)) || {}; } catch (e) { /* not JSON */ }
      if (!r.ok) return { error: ERRORS[j && j.error] || 'Sign-in did not finish (' + r.status + '). Start again.' };
      if (typeof j.token_type !== 'string' || j.token_type.toLowerCase() !== 'bearer' || !tokenOk(j.access_token)) return { error: 'qwerty.social sent an answer this app cannot use. Start again.' };
      const s = session();
      confirm(s);
      setToken(s, j.access_token);
      return { session: s };
    } catch (e) {
      return { error: words(0) };
    } finally { clearTimeout(timer); }
  }

  // Asks the server to cancel the token, then forgets it here. The server may be unreachable or may not know the token
  // (it answers 404 then), and either way the person is signed out here.
  async function signOut(s) {
    const t = s && s.token;
    if (t) {
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), QWERTY_CONFIG.revokeTimeout);
      try { await fetch(QWERTY_CONFIG.instance + '/oauth/revoke', { method: 'POST', body: new URLSearchParams({ token: t, token_type_hint: 'access_token', client_id: clientId() }), signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' }); }
      catch (e) { /* signing out here does not wait on the server */ }
      finally { clearTimeout(timer); }
    }
    if (s) forget(s);
    dropAttempt();
    waiting = null;
  }

  root.QwertyAuth = Object.freeze({ mode, params, framed, embedTargets, isProductionOrigin, begin, signUpAddress, takeCallback, exchange, session, signOut, challenge });
  root.QWERTY_CONFIG = QWERTY_CONFIG;

  root.QwertyLive = Object.freeze({ origin, tokenOk, open, confirm, setToken, forget, words, request, nextPath, text, plain, url, list });
})(window);
