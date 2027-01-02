/* Live mode, the parts every page shares (Onboarding.dc.html and "AniF7v4 Newsfeed.dc.html").
   `?live=<server address>` points a page at an Emissary server. This file holds what must be the same everywhere:
   which address is accepted, where the token may come from and live, the one-time "use this server" confirmation,
   and the request with its retry and backoff. Pages keep their own state and screens.

   Rules kept here so a page cannot get them wrong:
   - The token is read from the address fragment only, removed from the address bar at once, and kept in sessionStorage
     (this tab) next to the server it belongs to. On qwertysns.com that is shared with every page of the site that opens in
     the same tab (see NOTES.md, "Same origin as Emissary"), so it also carries the time the server says it ends. It is sent only as a Bearer header to the confirmed origin, never in a
     URL, and nothing here logs it.
   - Every server answer is untrusted. The helpers below turn it into short plain text or an http(s) address, or nothing. */
(function (root) {
  'use strict';

  const TOKEN_KEY = 'qwerty-live-token';
  // The one server address the person has confirmed in this tab. A token is only taken for a server that is confirmed.
  const HOST_KEY = 'qwerty-live-host';
  const IGNORED_KEY = 'qwerty-link-ignored';
  const IGNORED_MS = 60000; // the entry page forwards a visitor to another page, so the flag has to outlive one navigation, not more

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

  // `x` is when the server says the token ends (ms since 1970), or absent for a token pasted in developer mode, whose age is unknown.
  const save = (o, t, sc = '', x = 0) => { try { sessionStorage.setItem(TOKEN_KEY, JSON.stringify(x ? { o, t, sc, x } : { o, t, sc })); } catch (e) { /* storage is off: the token lives in memory */ } };
  // Who a stored token belongs to ("qwertysns.com/<account id>"), as noteAccount() recorded it after asking the server. A token
  // has no account until then, and a new token (setToken) starts without one, so one person's account is never read for another's token.
  const ACCOUNT_KEY = /^[A-Za-z0-9.-]{1,100}\/[A-Za-z0-9_.:-]{1,128}$/;

  // A token that came in the address was dropped on purpose. The page that shows the sign-in may be the next one (the entry page
  // forwards), so this is also left in tab storage for a minute. Only the fact is kept, never the token.
  let linkIgnored = false;
  function noteIgnored() {
    linkIgnored = true;
    try { sessionStorage.setItem(IGNORED_KEY, String(Date.now())); } catch (e) { /* this page view still knows */ }
  }
  // True once if a link's token was dropped on this page or just before it. Reading it clears it.
  function takeIgnored() {
    let was = linkIgnored;
    linkIgnored = false;
    try {
      const t = Number(sessionStorage.getItem(IGNORED_KEY));
      sessionStorage.removeItem(IGNORED_KEY);
      if (Number.isFinite(t) && t > 0 && Date.now() - t >= 0 && Date.now() - t < IGNORED_MS) was = true;
    } catch (e) { /* storage is off */ }
    return was;
  }

  // Starts a live session from the `live` parameter. Returns null when there is none, { bad: true } when it is not an allowed
  // address, else the session. A token that came in the address waits in `pending` until the person confirms the server.
  // `fragmentToken: false` still removes a token from the address bar but never uses it (the production session, see session()).
  function open(raw, fragmentToken = true) {
    const got = takeToken();
    if (!fragmentToken && got.token) noteIgnored();
    if (!raw) return null;
    const o = origin(raw);
    if (!o) return { bad: true };
    let ok = false, token = '', scope = '', account = '', pending = fragmentToken && tokenOk(got.token) ? got.token : '';
    try {
      ok = sessionStorage.getItem(HOST_KEY) === o;
      if (ok && pending) { token = pending; pending = ''; save(o, token); }
      else if (ok) {
        const sv = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null');
        // A token past its end is useless, so it is not handed back and not left lying in storage.
        if (sv && typeof sv.x === 'number' && !(Date.now() < sv.x)) forget({});
        else if (sv && sv.o === o && tokenOk(sv.t)) { token = sv.t; scope = typeof sv.sc === 'string' ? sv.sc.slice(0, 200) : ''; account = typeof sv.a === 'string' && ACCOUNT_KEY.test(sv.a) ? sv.a : ''; }
      }
    } catch (e) { /* no stored state */ }
    return { origin: o, host: new URL(o).host, ok, pending, token, scope, account, note: got.inQuery ? 'A token in the address before the # was ignored, since addresses end up in history and logs. Paste it below, or put it after the #.' : '' };
  }

  // The person said yes to this server. Returns the token that was waiting, if any, now in use.
  function confirm(s) {
    s.ok = true;
    try { sessionStorage.setItem(HOST_KEY, s.origin); } catch (e) { /* remembered for this page view only */ }
    const t = s.pending; s.pending = '';
    if (t) { s.token = t; save(s.origin, t); }
    return t;
  }

  // `lifetime` is the server's expires_in in seconds, when it gave one. It is capped at an hour, so the stored copy never outlives what Emissary issues.
  // A token set here is not the kept sign-in (exchange() ties the new one to it afterwards), so the session stops using the kept one.
  function setToken(s, t, scope = '', lifetime = 0) { s.token = t; s.scope = scope; s.account = ''; s.keep = false; save(s.origin, t, scope, lifetime > 0 ? Date.now() + Math.min(lifetime, 3600) * 1000 : 0); }

  function forget(s) {
    // Only this session's own kept sign-in. Another tab may have signed in as somebody else since.
    if (s.keep) { s.keep = false; if ((readKeep() || {}).g === s.gid) dropKeep(); }
    s.token = ''; s.scope = ''; s.account = '';
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) { /* nothing stored */ }
  }

  // ---- Staying signed in (production only) ----
  // The access token lasts an hour. The refresh token that comes with it gets the next one, so a person stays signed in across tabs and
  // visits until they sign out, or do not come back for KEEP_DAYS. Both are kept in localStorage, which only pages of the app's own
  // origin can read. The server swaps the refresh token on every use and cancels the whole sign-in when an old one is used again,
  // so only one tab may refresh at a time (a Web Lock), and the new pair is stored before it is used.
  // `g` names one sign-in and stays the same through every refresh. A page only ever uses tokens of the sign-in it opened with, so a tab
  // left open while another tab switched accounts cannot act as the new person.
  const KEEP_KEY = 'qwerty-keep', KEEP_DAYS = 60, EARLY_MS = 60000;
  function readKeep() {
    try {
      const k = JSON.parse(localStorage.getItem(KEEP_KEY) || 'null');
      if (!k) return null;
      if (k.o === QWERTY_CONFIG.instance && tokenOk(k.t) && tokenOk(k.r) && typeof k.x === 'number' && typeof k.c === 'string' && typeof k.g === 'string' && k.g && typeof k.u === 'number' && k.u <= Date.now() + 60000 && Date.now() - k.u < KEEP_DAYS * 86400000) return k;
      localStorage.removeItem(KEEP_KEY);
    } catch (e) { /* storage is off or unreadable: nothing is kept */ }
    return null;
  }
  // False when the browser will not store it. The sign-in then lasts for this tab and this hour, as without a refresh token.
  function writeKeep(k) { try { localStorage.setItem(KEEP_KEY, JSON.stringify(k)); return true; } catch (e) { return false; } }
  function dropKeep() { try { localStorage.removeItem(KEEP_KEY); } catch (e) { /* nothing stored */ } }
  const endOf = secs => Date.now() + Math.min(Number.isFinite(secs) && secs > 0 ? secs : 3600, 3600) * 1000;

  // The kept sign-in with an access token that is good for a request, or { status } when there is none: 401 when the sign-in is over,
  // 0 when the server could not be reached. `gid` is the sign-in the page belongs to. `refused` is a token the server just turned down, so it is not handed out again.
  let renewing = null;
  async function renew(gid, refused) {
    const mine = () => { const k = readKeep(); return k && k.g === gid ? k : null; };
    const good = k => k && k.t !== refused && k.x - Date.now() > EARLY_MS;
    let k = mine();
    if (!k) return { status: 401 };
    if (good(k)) return k;
    const work = async () => {
      k = mine();
      if (!k) return { status: 401 };
      if (good(k)) return k; // another tab was faster
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), QWERTY_CONFIG.tokenTimeout);
      try {
        const r = await fetch(k.o + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: k.r, client_id: k.c }), headers: { Accept: 'application/json' }, signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
        let j = {};
        try { j = JSON.parse((await r.text()).slice(0, 20000)) || {}; } catch (e) { /* not JSON */ }
        if (r.status === 400 || r.status === 401 || r.status === 403) { if (mine()) dropKeep(); return { status: 401 }; }
        if (!r.ok || typeof j.token_type !== 'string' || j.token_type.toLowerCase() !== 'bearer' || !tokenOk(j.access_token)) return { status: r.ok ? 0 : r.status };
        // Signed out, or signed in as somebody else, in another tab while this was under way: leave that as it is.
        if (!mine()) return { status: 401 };
        const n = { ...k, t: j.access_token, r: tokenOk(j.refresh_token) ? j.refresh_token : k.r, x: endOf(j.expires_in), sc: typeof j.scope === 'string' ? j.scope.slice(0, 200) : k.sc, u: Date.now() };
        writeKeep(n);
        return n;
      } catch (e) { return { status: 0 }; } finally { clearTimeout(timer); }
    };
    if (!renewing) renewing = (navigator.locks ? navigator.locks.request('qwerty-renew', work) : work()).finally(() => { renewing = null; });
    return renewing;
  }

  // What a browser gets when the server refuses a write because the page is on another origin (Emissary's CrossOriginProtection).
  // The token is fine in that case, so nothing about it is blamed.
  const CROSS_ORIGIN_WORDS = 'qwertysns.com would not accept this from here, so it was not saved. Nothing was changed.';

  // True when a 403 body is that refusal. Emissary sends {"error":"Cross-origin request blocked"} or, from its own error
  // writer, {"message":"Cross-origin request blocked", ...}. Anything else, a missing scope included, is not matched.
  function crossOriginBody(txt) {
    if (typeof txt !== 'string' || txt.length > 4096) return false;
    try {
      const j = JSON.parse(txt);
      return !!j && typeof j === 'object' && [j.error, j.message].some(v => typeof v === 'string' && v.trim().toLowerCase() === 'cross-origin request blocked');
    } catch (e) { return false; }
  }

  // What a server said about a refused request, as short plain text: the "error" or "message" of a JSON answer, else nothing.
  function serverWords(txt) {
    if (typeof txt !== 'string' || txt.length > 4096) return '';
    try { const j = JSON.parse(txt); return j && typeof j === 'object' ? text(j.error, 200) || text(j.message, 200) : ''; } catch (e) { return ''; }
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
  // request still goes only to the session's own server. A write passes `body` (a JSON string or FormData). A 422 puts the server's own words, as plain text, in `error.detail`. A 401 or 403 calls `onAuthFail(status, token)` (except a write refused as cross-origin, which keeps the token and fails with `crossOrigin: true`) with the token this request
  // used, so the page can tell a refusal of the current token from a late answer to an older one. Resolves { json, headers }. Nothing from the
  // request, token included, is ever logged. `path` must be a path on that server; it can never name another host.
  async function request(s, path, { method = 'GET', body, timeout = 10000, tries = 3, idempotent = method === 'GET', okStatus = [], gone = () => false, auth = true, onAuthFail } = {}) {
    if (typeof path !== 'string' || path[0] !== '/' || path[1] === '/' || path.indexOf('\\') >= 0) throw Object.assign(new Error(words(0)), { status: 0 });
    let status = 0, used = '', crossOrigin = false, detail = '', refused = '';
    if (!auth && method !== 'GET') throw Object.assign(new Error(words(0)), { status: 0 });
    if (!idempotent) tries = 1;
    for (let i = 0; i < tries; i++) {
      if (gone()) break;
      if (auth && s.keep) {
        const k = await renew(s.gid, refused);
        if (gone()) break;
        if (k.t) { s.token = k.t; s.scope = k.sc; }
        else { status = k.status; used = s.token; if (status !== 401 && i < tries - 1) { await new Promise(res => setTimeout(res, 500 * 2 ** i)); continue; } break; }
      }
      used = s.token;
      if (auth && !used) { status = 401; break; }
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), timeout);
      let wait = 0;
      try {
        const r = await fetch(s.origin + path, { method, headers: { Accept: 'application/json', ...(auth ? { Authorization: 'Bearer ' + used } : {}), ...(typeof body === 'string' ? { 'Content-Type': 'application/json' } : {}) }, body, signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
        status = r.status;
        if (okStatus.includes(status)) return { json: {}, headers: r.headers };
        if (r.ok) { const txt = await r.text(); return { json: txt ? JSON.parse(txt) : {}, headers: r.headers }; }
        // The server turned down a token this page thought was good. It did nothing with the request, so once, with a new token, any
        // method may be sent again.
        if (status === 401 && s.keep && auth && !refused) { refused = used; i--; continue; }
        // A refused write from another origin says nothing about the token, so it is told apart from a real 403 by its body.
        if (status === 403 && auth && method !== 'GET') crossOrigin = crossOriginBody(await r.text().catch(() => ''));
        if (status === 422 && method !== 'GET') detail = serverWords(await r.text().catch(() => ''));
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
    throw Object.assign(new Error(words(status)), { status, detail });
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
  // Zero-width characters are removed (not turned into spaces) so they cannot make two different names look the same. U+200C and
  // U+200D (the joiners that emoji and Persian need) stay.
  // Zero-width characters that only hide text. LRM, RLM and the Arabic letter mark (U+200E, U+200F, U+061C) stay: Hebrew and Arabic
  // names that mix in Latin text need them to display in the right order. Bidi overrides, embeddings and isolates are removed below.
  const INVISIBLE = /[\u200B\u2060\uFEFF]/g;
  const text = (x, max) => typeof x === 'string' ? x.replace(INVISIBLE, '').replace(/[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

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

  // ---- Profile (PATCH /api/v1/accounts/update_credentials) ----
  // The limits are Emissary's own (model/user_accessors.go: displayName 64 runes, statusMessage 8192): a display name up to 64 characters with no HTML, a bio up to 8192,
  // and pictures that are really images and no larger than 8 MiB. Pictures are held to 5 MiB here, which is allowed to be stricter.
  const PROFILE = Object.freeze({ nameMax: 64, noteMax: 8192, pictureMax: 5 * 1024 * 1024 });

  // The display name as it would be sent: control and direction-override characters turned into spaces, spaces collapsed and trimmed.
  // `problem` says why it cannot be sent as it is; it is never cut short, because a silently shortened name is a surprise.
  function cleanName(x) {
    const value = text(x, 100000);
    if (/[<>]/.test(value)) return { value, problem: 'A display name cannot contain < or >.' };
    if (Array.from(value).length > PROFILE.nameMax) return { value, problem: 'A display name can be up to ' + PROFILE.nameMax + ' characters.' };
    return { value, problem: '' };
  }

  // The bio as it would be sent. Line breaks stay; other control and direction-override characters go.
  function cleanNote(x) {
    const value = typeof x === 'string' ? x.replace(/\r\n?/g, '\n').replace(INVISIBLE, '').replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g, '').trim() : '';
    return { value, problem: Array.from(value).length > PROFILE.noteMax ? 'A bio can be up to ' + PROFILE.noteMax + ' characters.' : '' };
  }

  // An SVG picture is held to Emissary's own limit for the document (tools/svgraster: 1 MiB). It is a drawing, not a photograph, and the server
  // draws it as a PNG, so a bigger file is never useful.
  const SVG_MAX = 1024 * 1024;

  // True when the start of a text file (a BOM, spaces, an XML declaration, comments and a plain DOCTYPE are skipped) opens an <svg> element.
  // This only says what the file claims to be. Emissary reads the whole document, refuses anything that can run or fetch, and stores a PNG.
  function opensSvg(head) {
    let t = head.replace(/^\uFEFF/, '');
    for (let n = 0; n < 8; n++) {
      t = t.replace(/^\s+/, '');
      const skip = /^<\?xml[^>]*\?>|^<!--[\s\S]*?-->|^<!doctype[^>[\]]*>/i.exec(t);
      if (!skip) break;
      t = t.slice(skip[0].length);
    }
    return /^<svg(?=[\s/>])/i.test(t);
  }

  // Looks at the first bytes of a picked file, not at its name or the type the browser guessed. Resolves { problem: '', type } for a PNG, JPEG,
  // GIF, WebP or SVG of an allowed size, where `type` is the real media type, else { problem } with a sentence for the person.
  async function pictureCheck(file) {
    if (!file || typeof file.size !== 'number' || typeof file.slice !== 'function') return { problem: 'Choose a picture from your device.' };
    if (file.size === 0) return { problem: 'That file is empty.' };
    if (file.size > PROFILE.pictureMax) return { problem: 'Pictures can be up to ' + PROFILE.pictureMax / 1048576 + ' MB.' };
    let b;
    try { b = new Uint8Array(await file.slice(0, 512).arrayBuffer()); } catch (e) { return { problem: 'That file could not be read.' }; }
    const at = (i, s) => [...s].every((c, k) => b[i + k] === c.charCodeAt(0));
    if (b[0] === 0x89 && at(1, 'PNG')) return { problem: '', type: 'image/png' };
    if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return { problem: '', type: 'image/jpeg' };
    if (at(0, 'GIF87a') || at(0, 'GIF89a')) return { problem: '', type: 'image/gif' };
    if (at(0, 'RIFF') && at(8, 'WEBP')) return { problem: '', type: 'image/webp' };
    if (opensSvg(new TextDecoder('utf-8').decode(b))) {
      if (file.size > SVG_MAX) return { problem: 'An SVG picture can be up to ' + SVG_MAX / 1048576 + ' MB.' };
      return { problem: '', type: 'image/svg+xml' };
    }
    return { problem: 'Use a PNG, JPEG, GIF, WebP or SVG picture.' };
  }

  const pictureProblem = async file => (await pictureCheck(file)).problem;

  // Granted scopes are only known for a token this tab got from the server. A token without a recorded scope is left for the server to judge.
  const canWrite = s => !s.scope || s.scope.split(/[\s,]+/).some(x => x === 'write' || x === 'write:accounts');

  const PROFILE_FIELDS = ['display_name', 'note', 'avatar', 'header'];

  // Saves the fields in `change` (display_name, note, avatar and header, as cleaned above; a File for the pictures). Only these four
  // names are ever sent. Nothing is sent, and the error says so with `local: true`, unless this is the production session of a person
  // who is signed in and whose token may write. Repeating the same change is harmless (every field is set to a value, not added to), so
  // a network failure or 5xx is tried again by request(). Resolves { json } with the server's account, or { skipped: true } when
  // there was nothing to send.
  async function updateProfile(s, change, { gone, onAuthFail } = {}) {
    const keys = PROFILE_FIELDS.filter(k => change && change[k] !== undefined && change[k] !== null);
    if (!s || !s.ok || !s.token || s.origin !== QWERTY_CONFIG.instance || mode() !== 'production') throw Object.assign(new Error('Sign in to save your profile.'), { status: 0, local: true });
    if (!canWrite(s)) throw Object.assign(new Error('qwertysns.com did not give this app permission to change your profile.'), { status: 403, local: true });
    if (!keys.length) return { skipped: true };
    const files = keys.some(k => k === 'avatar' || k === 'header');
    let body;
    if (files) { body = new FormData(); keys.forEach(k => body.append(k, change[k])); }
    else body = JSON.stringify(Object.fromEntries(keys.map(k => [k, change[k]])));
    return request(s, '/api/v1/accounts/update_credentials', { method: 'PATCH', body, idempotent: true, timeout: files ? 30000 : 10000, gone, onAuthFail });
  }

  // ---- Sign in with qwertysns.com (OAuth 2 authorization code with PKCE) ----
  // Production talks to one server only. The page is a public client: no secret, no app registration from the browser. Its
  // client_id is the address of pwa/oauth/client.json, which the server fetches. The tokens are kept so the person stays signed in
  // (see "Staying signed in" above) until they sign out.
  const QWERTY_CONFIG = Object.freeze({
    instance: 'https://qwertysns.com',
    scope: 'read write',
    // The PWA and issuer share an origin. Installed wrappers use this public client document too.
    appClientId: 'https://qwertysns.com/app/oauth/client.json',
    // Exactly the redirect_uris in oauth/client.json. The server matches them exactly, and so does begin(), so a page at any
    // other address on the production origin cannot start a sign-in. The callback page is the return address of the iOS app.
    redirectUris: Object.freeze(['https://qwertysns.com/app/Onboarding.dc.html', 'https://qwertysns.com/app/oauth/callback.html']),
    // Where a new person registers. 'next' brings them back to the authorize request once the account exists.
    registerPath: '/register',
    clientDocument: 'oauth/client.json',
    // The address the real app is served from. Demo, frame, embed, step and si flags are for design review hosts and mean
    // nothing here. This list is the only place that says which hosts those are.
    productionOrigins: Object.freeze(['https://qwertysns.com']),
    // Other origins that may receive the embed message (exact origins, https only). Empty: only a parent on this page's own origin.
    embedParents: Object.freeze([]),
    attemptMs: 10 * 60 * 1000,
    // Creating an account goes through an emailed link that usually opens in a new tab, where this tab's sessionStorage is not
    // there. So a sign-up attempt waits in localStorage (see begin), for an hour instead of the link's 24, because every
    // page of the app's origin can read localStorage. Someone who comes back later signs in; the account exists by then.
    signUpAttemptMs: 60 * 60 * 1000,
    tokenTimeout: 15000,
    infoTimeout: 6000,
    signUpProbeTimeout: 6000,
    revokeTimeout: 5000
  });

  const ATTEMPT_KEY = 'qwerty-oauth-attempt';
  // The sign-up attempt, in localStorage. Same contents, read and deleted the same way. Unlike the sign-in attempt it can outlive
  // its tab, so purgeAttempts() clears it when it is stale.
  const SIGNUP_KEY = 'qwerty-oauth-signup';
  // Set by takeCallback, used once by exchange. It lives in memory only, so a reload during sign-in just starts over.
  let waiting = null;

  const canOAuth = loc => loc.protocol === 'https:' || (loc.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname));

  const isProductionOrigin = loc => QWERTY_CONFIG.productionOrigins.includes(loc.origin);

  // The page flags that only make sense on a design review host. Everything else a page reads (theme, accent, mode) is cosmetic.
  const DEMO_FLAGS = ['demo', 'frame', 'embed', 'step', 'si'];

  // 'dev' (?live=, the old token paste), 'demo' (design review, no server) or 'production' (the default). A production origin
  // is decided first and always answers 'production': no flag, `live` included, is looked at there, so a link to the real app
  // cannot switch the page into a demo or point it at another server. Elsewhere `live` wins, so the developer tools keep working
  // with `step=` in the address, and nothing reaches dev mode without it. Flags are read from the query only, never the fragment.
  function mode(loc = location) {
    if (isProductionOrigin(loc)) return 'production';
    const q = new URLSearchParams(loc.search);
    if (q.get('live')) return 'dev';
    if (!canOAuth(loc) || q.get('demo') === '1' || q.get('frame') === '1' || q.get('embed') === '1' || q.has('step') || q.has('si')) return 'demo';
    return 'production';
  }

  // True when this page is the real app, whichever host it is on (qwertysns.com, or any other host that is not showing the demo or developer tools).
  // Every page asks this one question, so the Newsfeed, the demo shell and the onboarding page agree on which host is which.
  const isLiveApp = (loc = location) => mode(loc) === 'production';

  // The one place a page reads its settings from. Query only. In production mode only the cosmetic ones survive, so no flag can
  // reach a production page whatever the address says.
  function params(loc = location) {
    const q = new URLSearchParams(loc.search);
    if (mode(loc) !== 'production') return q;
    const keep = new URLSearchParams();
    for (const k of ['theme', 'mode', 'accent']) if (q.has(k)) keep.set(k, q.get(k));
    // Where the onboarding page opens for someone who is already signed in. Only these three values, nothing else.
    if (['back', 'interests', 'feed'].includes(q.get('go'))) keep.set('go', q.get('go'));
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

  const readOne = (store, key, maxAge, kind) => { try { const a = JSON.parse(store().getItem(key) || 'null'); return a && typeof a === 'object' ? { ...a, maxAge, kind } : null; } catch (e) { return null; } };
  // The attempt whose state the server sent back: this tab's sign-in, else the browser's sign-up. Its age limit comes from where it
  // was kept, never from what is stored in it.
  const readAttempt = state => [readOne(() => sessionStorage, ATTEMPT_KEY, QWERTY_CONFIG.attemptMs, 'signin'), readOne(() => localStorage, SIGNUP_KEY, QWERTY_CONFIG.signUpAttemptMs, 'signup')].find(a => a && a.s === state) || null;
  // Removes one kind of attempt (sign-in lives in sessionStorage, sign-up in localStorage), or both with no argument. A flow only
  // clears the kind it replaces or finishes, so starting a sign-in does not cancel a sign-up whose email is still unopened.
  const dropAttempt = kind => {
    if (kind !== 'signup') { try { sessionStorage.removeItem(ATTEMPT_KEY); } catch (e) { /* nothing stored */ } }
    if (kind !== 'signin') { try { localStorage.removeItem(SIGNUP_KEY); } catch (e) { /* nothing stored */ } }
  };

  // Deletes an attempt that is past its age limit, unreadable, or from the future, so one that was never finished (the email was never
  // opened) does not stay in storage for other pages of the site to read. A live attempt is left for its own return.
  function purgeAttempts() {
    for (const [store, key, maxAge] of [[() => sessionStorage, ATTEMPT_KEY, QWERTY_CONFIG.attemptMs], [() => localStorage, SIGNUP_KEY, QWERTY_CONFIG.signUpAttemptMs]]) {
      try {
        const raw = store().getItem(key);
        if (raw === null) continue;
        const a = readOne(store, key, maxAge, '');
        if (!a || a.issuer !== QWERTY_CONFIG.instance || typeof a.t !== 'number' || !(Date.now() - a.t < maxAge) || a.t > Date.now() + 60000) store().removeItem(key);
      } catch (e) { /* storage is off, so nothing was kept */ }
    }
  }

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
  // an hour (QWERTY_CONFIG.signUpAttemptMs), and is deleted on first read like the other. The verifier is useless without the code, which only qwertysns.com hands
  // out, to a registered address.
  async function begin({ create = false } = {}) {
    if (mode() === 'production' && framed()) throw new Error('Sign-in cannot start inside another page. Open qwerty. in its own tab.');
    const verifier = randomB64(32), state = randomB64(16), redirect = here(), id = clientId();
    if (!redirectOk(redirect)) throw new Error('Sign-in cannot start from this address. Open qwerty. from qwertysns.com/app.');
    try { dropAttempt(create ? 'signup' : 'signin'); (create ? localStorage : sessionStorage).setItem(create ? SIGNUP_KEY : ATTEMPT_KEY, JSON.stringify({ issuer: QWERTY_CONFIG.instance, v: verifier, s: state, r: redirect, c: id, t: Date.now() })); } catch (e) { throw new Error('This browser will not keep the sign-in step. Turn off private storage limits and try again.'); }
    const q = new URLSearchParams({ response_type: 'code', client_id: id, redirect_uri: redirect, scope: QWERTY_CONFIG.scope, state, code_challenge: await challenge(verifier), code_challenge_method: 'S256' });
    const authorize = QWERTY_CONFIG.instance + '/oauth/authorize?' + q;
    return create ? signUpAddress(authorize) : authorize;
  }

  // Whether qwertysns.com's sign-up page is there, and brings the person back, before they are sent to it. Sign-up needs Emissary's
  // /register?next= change (outlaw-dame/emissary#63, deploy it first). A server without it answers 404, something that is not a page,
  // or, on Emissary before that change, a page that ignores `next` and leaves the new account on its profile. The page that honors
  // `next` carries it in a hidden form field, so the look asks for /register?next=/oauth/authorize and wants that field back with the
  // same value. Only on the production origin. The server is on another origin than the app, so the look only succeeds if the server
  // lets this origin read /register; without that, sign-up is reported as not available and signing in still works. Any failure counts
  // as "not there". Nothing is sent but the request.
  async function signUpReachable() {
    if (!isProductionOrigin(location)) return true;
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), QWERTY_CONFIG.signUpProbeTimeout);
    try {
      const r = await fetch(QWERTY_CONFIG.instance + QWERTY_CONFIG.registerPath + '?next=' + encodeURIComponent(PROBE_NEXT), { headers: { Accept: 'text/html' }, signal: ac.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (!r.ok || !/^text\/html\b/i.test(r.headers.get('Content-Type') || '') || new URL(r.url).pathname !== QWERTY_CONFIG.registerPath) { try { if (r.body) r.body.cancel(); } catch (e) { /* the page body is not needed */ } return false; }
      // The parsed document is inert: no script runs and nothing is fetched from it.
      const doc = new DOMParser().parseFromString((await r.text()).slice(0, 1 << 20), 'text/html');
      return [...doc.querySelectorAll('input[type="hidden"][name="next"]')].some(i => i.value === PROBE_NEXT);
    } catch (e) { return false; } finally { clearTimeout(timer); }
  }
  const PROBE_NEXT = '/oauth/authorize';

  const DENIED = { access_denied: 'Sign-in was cancelled. You can try again whenever you like.', temporarily_unavailable: 'qwertysns.com is busy right now. Try again in a moment.', server_error: 'qwertysns.com had a problem. Try again in a moment.' };

  const RETURN_KEYS = ['code', 'state', 'iss', 'error', 'error_description', 'error_uri'];

  // Reads the answer from the address (code, state, iss, error), removes those from the address bar at once, and checks them.
  // Returns null when this is not a sign-in return, else { code } or { error }. The attempt is deleted on first read, so the
  // same address cannot be used twice. On success the verifier moves to memory for exchange().
  function takeCallback() {
    waiting = null;
    let got;
    try {
      const u = new URL(location.href), keys = RETURN_KEYS;
      if (!keys.some(k => u.searchParams.has(k))) { purgeAttempts(); return null; }
      got = {}; for (const k of keys) got[k] = u.searchParams.get(k);
      for (const k of keys) u.searchParams.delete(k);
      history.replaceState(history.state, '', u.pathname + u.search + u.hash);
    } catch (e) { return null; }
    const a = readAttempt(got.state);
    // Only the attempt this answer belongs to is consumed. A different pending attempt stays for its own return.
    dropAttempt(a ? a.kind : 'signin');
    purgeAttempts();
    // `kind` lets a page word the result its own way: 'invalid' (not checked, so not used), 'cancelled', 'unavailable' or 'failed'.
    const fail = { error: 'That sign-in did not check out, so it was ignored. Start again.', kind: 'invalid' };
    if (!a || a.issuer !== QWERTY_CONFIG.instance || typeof a.s !== 'string' || typeof a.v !== 'string') return fail;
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

  const ERRORS = { invalid_grant: 'That sign-in has expired or was already used. Start again.', invalid_client: 'qwertysns.com does not know this app. Try again later.', invalid_request: 'Sign-in could not be completed. Start again.', unauthorized_client: 'This app is not allowed to sign in.', invalid_scope: 'This app asked for access that qwertysns.com would not give.' };

  // The session for the one production server: a person who signed in earlier in this tab has their token back, otherwise none.
  function session() {
    // A token in the address is never taken here: a link must not be able to swap in someone else's token for a signed-in person.
    // Never reuse credentials issued by the former server, even on the same app origin.
    try {
      if (sessionStorage.getItem(HOST_KEY) === 'https://qwerty.social') {
        sessionStorage.removeItem(TOKEN_KEY);
        sessionStorage.removeItem(HOST_KEY);
      }
    } catch (e) { /* storage is unavailable */ }
    const s = open(QWERTY_CONFIG.instance, false);
    if (s) s.pending = '';
    // A sign-in kept from an earlier visit or another tab. Its access token may be old; request() gets a new one before it is used.
    const k = s && readKeep();
    // The account comes with the kept sign-in too. What this tab stored may belong to someone another tab has since replaced.
    if (k) { s.ok = true; s.token = k.t; s.scope = k.sc; s.keep = true; s.gid = k.g; s.account = typeof k.a === 'string' && ACCOUNT_KEY.test(k.a) ? k.a : ''; }
    return s;
  }

  // ---- Who is signed in, and whether setup was offered to them ----
  // The server's own id for the account, tied to the token it was read with. noteAccount() is called with what verify_credentials
  // said, learnAccount() asks when nobody has yet. Both give '' when there is no usable id, and then no setup state is read or written.
  const accountKey = id => typeof id === 'string' && /^[A-Za-z0-9_.:-]{1,128}$/.test(id) ? new URL(QWERTY_CONFIG.instance).host + '/' + id : '';
  function noteAccount(s, id) {
    const key = accountKey(id);
    if (!s || !s.token || !key) return '';
    try {
      const sv = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null');
      // Only the record of this very token is touched, so a late answer cannot label a newer token with an older person.
      if (sv && sv.t === s.token && sv.o === s.origin) { sv.a = key; sessionStorage.setItem(TOKEN_KEY, JSON.stringify(sv)); }
    } catch (e) { /* the account is kept for this page view only */ }
    // A kept sign-in changes its token on every refresh, so its account is tied to the sign-in (g) rather than to one token. One
    // sign-in is one person, so an account already recorded for it is never replaced.
    // It is written under the refresh lock and read fresh there, so it can never put back a token pair a refresh has just replaced.
    if (s.keep) {
      const gid = s.gid, put = () => { const k = readKeep(); if (k && k.g === gid && !k.a) writeKeep({ ...k, a: key }); };
      if (navigator.locks) navigator.locks.request('qwerty-renew', put).catch(() => { /* the account is looked up again next time */ }); else put();
    }
    s.account = key;
    return key;
  }
  // Which sign-in a session is on: the kept one by its id, otherwise the token itself.
  const signInOf = s => s.keep ? 'g:' + s.gid : 't:' + s.token;
  async function learnAccount(s) {
    if (!s || !s.token) return '';
    if (s.account) return s.account;
    const used = signInOf(s);
    try {
      const r = await request(s, '/api/v1/accounts/verify_credentials', { tries: 2 });
      return s.token && signInOf(s) === used ? noteAccount(s, r.json && r.json.id) : '';
    } catch (e) { return ''; }
  }

  // Setup state lives in one localStorage key, a small map from account to 'o' (offered) or 'd' (done or skipped), at most SETUP_MAX
  // accounts, oldest dropped first. It is never cleared on sign-out. An account only ever reads its own entry, so one person
  // finishing setup says nothing about the next person to sign in on this browser. The ANON entry is for someone with no account
  // (browsing without signing in): it only stops the first-visit redirect. The older flag was a bare '1' for the whole browser; it still
  // counts as "this browser has seen onboarding", and state() hands it to the first account that asks.
  const SETUP_KEY = 'qwerty-onboarded', SETUP_MAX = 20, ANON = '-';
  function readSetup() {
    let raw;
    try { raw = localStorage.getItem(SETUP_KEY); } catch (e) { return null; }
    const out = { map: new Map(), legacy: false, old: raw === '1' };
    if (raw === null) return out;
    try {
      const j = JSON.parse(raw);
      if (!j || typeof j !== 'object' || Array.isArray(j)) { out.legacy = true; return out; }
      for (const k of Object.keys(j)) if (k.length <= 200 && (j[k] === 'd' || j[k] === 'o')) out.map.set(k, j[k]);
    } catch (e) { out.legacy = true; }
    return out;
  }
  function storageWritable() {
    try { localStorage.setItem('qwerty-probe', '1'); localStorage.removeItem('qwerty-probe'); return true; } catch (e) { return false; }
  }
  const setup = Object.freeze({
    ANON,
    // True when this browser has been through or past onboarding, or cannot remember anything (so sending it to onboarding could only loop).
    seen() { const r = readSetup(); return !r || !!(r.legacy || r.map.size) || !storageWritable(); },
    // 'd', 'o' or '' for this account key (from noteAccount); '' for anyone unknown. The old browser-wide flag (a bare '1') counts
    // as done for the first account that asks and is replaced by that account's own entry, so people who finished setup before the
    // per-account map are not sent through it again. Accounts after that start from nothing.
    state(key) {
      const r = readSetup();
      if (!r || typeof key !== 'string' || !key) return '';
      if (r.old && key !== ANON) { setup.mark(key, 'd'); return 'd'; }
      return r.map.get(key) || '';
    },
    // Records the state and says whether it was really stored. A finished setup is never turned back into an offer.
    mark(key, st) {
      const r = readSetup();
      if (!r || !key || (st !== 'd' && st !== 'o') || String(key).length > 200) return false;
      // Someone finishing without an account on a browser that still has the old flag: the flag already stops the first-visit
      // redirect, and it is kept for the account that signs in next.
      if (r.old && key === ANON) return true;
      const was = r.map.get(key);
      r.map.delete(key); r.map.set(key, was === 'd' ? 'd' : st);
      while (r.map.size > SETUP_MAX) r.map.delete(r.map.keys().next().value);
      const text = JSON.stringify(Object.fromEntries(r.map));
      try { localStorage.setItem(SETUP_KEY, text); return localStorage.getItem(SETUP_KEY) === text; } catch (e) { return false; }
    }
  });

  // ---- What qwertysns.com says about itself ----
  // GET /api/v1/instance and /nodeinfo/2.0, both public and sent no credentials. Only what the server reports is passed on, as short
  // plain text or a number, and a number only when it is above zero (Emissary reports 0 users in /api/v1/instance, which is not a count).
  // Resolves { name, description, users, open } where users is 0 and open is null when the server did not say, or null when
  // neither answer could be read. One load per page view, shared by every caller.
  const infoObj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
  async function infoGet(path) {
    for (let i = 0; i < 2; i++) {
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), QWERTY_CONFIG.infoTimeout);
      try {
        const r = await fetch(QWERTY_CONFIG.instance + path, { headers: { Accept: 'application/json' }, signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
        if (r.ok) { const t = await r.text(); return t.length > 300000 ? null : JSON.parse(t); }
        if (r.status < 500 && r.status !== 429) return null;
      } catch (e) { if (e instanceof SyntaxError) return null; } finally { clearTimeout(timer); }
      if (i === 0) await new Promise(res => setTimeout(res, 400 + Math.random() * 400));
    }
    return null;
  }
  let infoP = null;
  function instanceInfo() {
    if (!infoP) infoP = (async () => {
      const [v1, ni] = await Promise.all([infoGet('/api/v1/instance'), infoGet('/nodeinfo/2.0')]);
      if (!v1 && !ni) return null;
      const a = infoObj(v1), n = infoObj(ni), md = infoObj(n.metadata), cnt = x => Number.isSafeInteger(x) && x > 0 ? x : 0;
      // /api/v1/instance says registrations as a flag (the v2 shape is an object with `enabled`); nodeinfo says openRegistrations.
      let open = typeof a.registrations === 'boolean' ? a.registrations : infoObj(a.registrations).enabled;
      if (typeof open !== 'boolean') open = typeof n.openRegistrations === 'boolean' ? n.openRegistrations : null;
      return {
        name: text(a.title, 60) || text(md.nodeName, 60),
        description: plain(a.short_description, 200) || plain(a.description, 200) || plain(md.nodeDescription, 200),
        users: cnt(infoObj(infoObj(n.usage).users).total) || cnt(infoObj(a.stats).user_count),
        open
      };
    })();
    return infoP;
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
      if (typeof j.token_type !== 'string' || j.token_type.toLowerCase() !== 'bearer' || !tokenOk(j.access_token)) return { error: 'qwertysns.com sent an answer this app cannot use. Start again.' };
      const s = session();
      confirm(s);
      const sc = typeof j.scope === 'string' ? j.scope.slice(0, 200) : '';
      // A new sign-in replaces whatever was kept, also when it comes without a refresh token.
      const gid = randomB64(12);
      dropKeep(); s.keep = false;
      setToken(s, j.access_token, sc, Number.isFinite(j.expires_in) ? j.expires_in : 0);
      if (tokenOk(j.refresh_token) && writeKeep({ o: s.origin, t: j.access_token, r: j.refresh_token, x: endOf(j.expires_in), sc, c: w.id, g: gid, u: Date.now() })) { s.keep = true; s.gid = gid; }
      return { session: s };
    } catch (e) {
      return { error: words(0) };
    } finally { clearTimeout(timer); }
  }

  // Asks the server to cancel the token, then forgets it here. The server may be unreachable or may not know the token
  // (it answers 404 then), and either way the person is signed out here.
  async function signOut(s) {
    const kept = s && s.keep ? readKeep() : null, k = kept && kept.g === s.gid ? kept : null;
    // The server ends the whole sign-in for either token. The refresh token is the one that still works after an hour.
    const t = k ? k.r : s && s.token;
    if (t) {
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), QWERTY_CONFIG.revokeTimeout);
      try { await fetch(QWERTY_CONFIG.instance + '/oauth/revoke', { method: 'POST', body: new URLSearchParams({ token: t, token_type_hint: k ? 'refresh_token' : 'access_token', client_id: k ? k.c : clientId() }), signal: ac.signal, credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' }); }
      catch (e) { /* signing out here does not wait on the server */ }
      finally { clearTimeout(timer); }
    }
    if (s) forget(s);
    dropAttempt();
    waiting = null;
  }

  // ---- Framework7 text ----
  // Framework7 puts the text of a toast, an action sheet, a dialog or a notification into the page as HTML, and the app puts names
  // and typed words into that text. guardF7 wraps the calls that make those so every string is shown as text. The app calls it once
  // right after it makes Framework7, so no call site has to remember to escape (and none escapes first: that would show &amp;).
  // Icons (`icon`) are markup the app writes itself and stay as they are.
  const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const escHtml = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => HTML_ESC[c]);
  const SAFE = Symbol('qwerty-escaped');
  const textOf = (o, keys) => { if (!o || typeof o !== 'object') return o; const c = { ...o }; for (const k of keys) if (typeof c[k] === 'string') c[k] = escHtml(c[k]); return c; };
  const buttonsOf = list => Array.isArray(list) ? list.map(b => Array.isArray(b) ? b.map(x => textOf(x, ['text'])) : textOf(b, ['text'])) : list;
  const paramFix = (keys, withButtons) => a => { const p = textOf(a[0], keys); if (withButtons && p && p.buttons) p.buttons = buttonsOf(p.buttons); return [p, ...a.slice(1)]; };
  const argFix = idx => a => a.map((x, i) => idx.includes(i) && typeof x === 'string' ? escHtml(x) : x);
  const F7_CALLS = {
    toast: { create: paramFix(['text', 'closeButtonText']), show: paramFix(['text', 'closeButtonText']) },
    actions: { create: paramFix([], true) },
    dialog: { create: paramFix(['title', 'text', 'afterText'], true), alert: argFix([0, 1]), confirm: argFix([0, 1]), prompt: argFix([0, 1, 4]), login: argFix([0, 1]), password: argFix([0, 1]), preloader: argFix([0]), progress: argFix([0]) },
    notification: { create: paramFix(['title', 'subtitle', 'text', 'titleRightText']), show: paramFix(['title', 'subtitle', 'text', 'titleRightText']) }
  };
  function guardF7(app) {
    for (const [group, calls] of Object.entries(F7_CALLS)) {
      const o = app && app[group];
      if (!o) continue;
      for (const [name, fix] of Object.entries(calls)) {
        const orig = o[name];
        if (typeof orig !== 'function' || orig[SAFE]) continue;
        const wrapped = function (...a) { return orig.apply(this, fix(a)); };
        wrapped[SAFE] = true;
        o[name] = wrapped;
      }
    }
    return app;
  }

  // Text for a RegExp that has to match literally (a tag or handle that came from an address or a server).
  const reEsc = x => String(x).replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&');

  root.QwertyUI = Object.freeze({ guardF7, reEsc });
  root.QwertyAuth = Object.freeze({ mode, isLiveApp, params, framed, embedTargets, isProductionOrigin, begin, signUpAddress, takeCallback, exchange, session, takeIgnored, signOut, signUpReachable, challenge, noteAccount, learnAccount, setup, instanceInfo });
  root.QWERTY_CONFIG = QWERTY_CONFIG;

  // Every page that loads this file clears a sign-up attempt that was left to go stale, so one that was never finished does not wait in
  // localStorage for other pages of the site to read. A return address is left alone here: takeCallback reads it first, then purges.
  try { if (!RETURN_KEYS.some(k => new URL(location.href).searchParams.has(k))) purgeAttempts(); } catch (e) { /* no storage or address to look at */ }

  root.QwertyLive = Object.freeze({ origin, tokenOk, open, confirm, setToken, forget, words, request, nextPath, text, plain, url, list, PROFILE, cleanName, cleanNote, pictureProblem, pictureCheck, canWrite, updateProfile });
})(window);
