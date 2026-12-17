// The one place the response headers for the PWA are written down.
//
// deploy/Caddyfile.snippet, deploy/nginx.conf.snippet and deploy/_headers are generated from this file by
// `node deploy/headers.mjs`, and the test server (tests/static-server.mjs, QWERTY_TEST_CSP=1) sends the very same
// headers. tests/headers.spec.js fails when a generated file is out of date, so the three hosts cannot drift apart.
//
// Why the policy looks the way it does is explained in NOTES.md, "Host headers".
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const QWERTY = 'https://qwerty.social';

// Every address the AI settings in AniF7v4 can be pointed at (vendor/qwerty-ai/qwerty-ai.js). Nothing is called until someone
// types their own key or server address, and only the two AniF7v4 pages are allowed to reach these. The guided onboarding page is not.
export const AI_ORIGINS = [
  'https://api.openai.com', 'https://api.anthropic.com', 'https://generativelanguage.googleapis.com', 'https://api.mistral.ai',
  'https://api.cloudflare.com', 'https://api.x.ai', 'https://api.llama.com', 'https://api.voyageai.com',
  'https://api.deepl.com', 'https://api-free.deepl.com', 'https://libretranslate.com', 'http://localhost:11434'
];

const csp = d => Object.entries(d).map(([k, v]) => (v.length ? k + ' ' + v.join(' ') : k)).join('; ');

// The strict policy: this is what the onboarding page, the OAuth pages and everything else get.
//  - 'unsafe-eval' is still needed. support.js builds each page's logic with new Function (see NOTES.md).
//  - style-src keeps 'unsafe-inline' because the pages carry <style> blocks and style="" attributes.
//  - Pictures may only come from this site and qwerty.social. Remote avatars fall back to the built-in ones.
const STRICT = {
  'default-src': ["'none'"],
  'script-src': ["'self'", "'unsafe-eval'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'blob:', QWERTY],
  'font-src': ["'self'", 'data:'],
  'connect-src': ["'self'", QWERTY],
  'media-src': ["'self'", 'blob:'],
  'worker-src': ["'self'", 'blob:'],
  'manifest-src': ["'self'"],
  'frame-src': ["'self'"],
  'frame-ancestors': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'self'", QWERTY],
  'object-src': ["'none'"]
};

// The callback page and the two small documents never build code at run time, so they do not get 'unsafe-eval'. They sit on the
// same origin as Emissary's session cookie, so anything they can do without eval is worth keeping off the table.
const NO_EVAL = { ...STRICT, 'script-src': ["'self'"] };

// The Onboarding page is shown inside the AniF7v4 app (an iframe overlay with embed=1), so it may be framed by pages of this site, and by nobody else.
const ONBOARDING = { ...STRICT, 'frame-ancestors': ["'self'"] };

// The two AniF7v4 pages are the reader (nothing frames them). They show pictures and video from whichever servers a feed comes from, so img-src and
// media-src accept any https address, and the AI settings may reach the providers above. Scripts, styles and fonts stay strict.
const APP = {
  ...STRICT,
  'img-src': ["'self'", 'data:', 'blob:', 'https:'],
  'media-src': ["'self'", 'blob:', 'https:'],
  'connect-src': ["'self'", QWERTY, ...AI_ORIGINS]
};

export const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'accelerometer=(), bluetooth=(), camera=(), display-capture=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), midi=(), payment=(), serial=(), usb=()'
};

export const CACHE = {
  noCache: 'no-cache',
  immutable: 'public, max-age=31536000, immutable',
  short: 'public, max-age=300',
  day: 'public, max-age=86400'
};

// One rule per kind of file. The rules never overlap: Netlify and Cloudflare Pages add up every rule that matches a path
// instead of taking the first, so an overlapping catch-all would stack two Content-Security-Policy headers on top of each other.
// tests/headers.spec.js checks that every published file matches exactly one rule.
// A path is an exact file inside pwa/ (the app is mounted under PREFIX on the real host); a trailing * means "starts with".
// Headers that are the same for every file (SECURITY) are not repeated here.
export const RULES = [
  { paths: ['/Onboarding.dc.html'], csp: ONBOARDING, frame: 'SAMEORIGIN', cache: CACHE.noCache },
  { paths: ['/AniF7v4.dc.html', '/AniF7v4 Newsfeed.dc.html'], csp: APP, frame: 'DENY', cache: CACHE.noCache },
  { paths: ['/support.js', '/live-core.js'], csp: STRICT, frame: 'DENY', cache: CACHE.noCache },
  { paths: ['/oauth/callback.html', '/oauth/callback.js'], csp: NO_EVAL, frame: 'DENY', cache: CACHE.noCache },
  { paths: ['/oauth/client.json', '/manifest.webmanifest'], csp: NO_EVAL, frame: 'DENY', cache: CACHE.short },
  { paths: ['/vendor/*'], csp: STRICT, frame: 'DENY', cache: CACHE.immutable },
  { paths: ['/_ds/*', '/media/*'], csp: STRICT, frame: 'DENY', cache: CACHE.day }
];

const hit = (p, path) => (p.endsWith('*') ? path.startsWith(p.slice(0, -1)) : path === p);
const head = (rule) => ({ ...SECURITY, 'Content-Security-Policy': csp(rule.csp), 'X-Frame-Options': rule.frame, 'Cache-Control': rule.cache });

// The headers one request for `path` (decoded, no query) gets, or null when no rule covers it. The test server and the sync test use this.
// `connect` adds origins to connect-src, for the one test run that talks to a mock server (tests/static-server.mjs); hosts never pass it.
export function headersFor(path, { connect = [] } = {}) {
  const rule = RULES.find(r => r.paths.some(p => hit(p, path)));
  if (!rule) return null;
  const h = head(rule);
  if (connect.length) h['Content-Security-Policy'] = csp({ ...rule.csp, 'connect-src': [...rule.csp['connect-src'], ...connect] });
  return h;
}

// ---- generators ----------------------------------------------------------------------------------------------------

const PREFIX = '/app';
const NAMES = ['Content-Security-Policy', 'X-Frame-Options', 'Cache-Control', ...Object.keys(SECURITY)];
const NOTE = '# Generated by `node deploy/headers.mjs` from deploy/headers.mjs. Edit that file, not this one.';
const quote = v => '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';

// Caddy: paste the block into the site block for qwerty.social. handle_path strips /app, so the paths below are relative to pwa/.
export function caddy() {
  const out = [NOTE, '# Serves the pwa/ folder under ' + PREFIX + ' with the headers the pages are written for.', 'handle_path ' + PREFIX + '/* {', '\troot * /srv/qwerty-pwa', '\tfile_server', ''];
  RULES.forEach((r, i) => out.push('\t@r' + i + ' path ' + r.paths.map(quote).join(' ')));
  RULES.forEach((r, i) => {
    out.push('', '\theader @r' + i + ' {');
    const h = head(r);
    for (const n of NAMES) out.push('\t\t' + n + ' ' + quote(h[n]));
    out.push('\t}');
  });
  out.push('}', '');
  return out.join('\n');
}

// nginx: one map per header that differs between files, so the location needs no add_header of its own per file (nginx drops
// every inherited add_header as soon as a location sets one). $uri is already decoded, so the space in "AniF7v4 Newsfeed" is a plain space.
export function nginx() {
  const esc = p => p.replace(/[.]/g, '\\.');
  const rx = r => '~^' + PREFIX + '(' + r.paths.map(p => (p.endsWith('*') ? esc(p.slice(0, -1)) + '.*' : esc(p))).join('|') + ')$';
  const map = (variable, pick) => {
    const rows = RULES.map(r => '    ' + quote(rx(r)) + ' ' + quote(pick(head(r))) + ';');
    return ['map $uri ' + variable + ' {', '    default "";', ...rows, '}'].join('\n');
  };
  const fixed = Object.keys(SECURITY).map(n => '#       add_header ' + n + ' ' + quote(SECURITY[n]) + ' always;');
  return [
    NOTE,
    '# Put the three map blocks in the http {} context.',
    map('$qwerty_csp', h => h['Content-Security-Policy']),
    '',
    map('$qwerty_xfo', h => h['X-Frame-Options']),
    '',
    map('$qwerty_cache', h => h['Cache-Control']),
    '',
    '# Then the location that serves ' + PREFIX + '/ from the pwa/ folder:',
    '#   location ' + PREFIX + '/ {',
    '#       alias /srv/qwerty-pwa/;',
    '#       add_header Content-Security-Policy $qwerty_csp always;',
    '#       add_header X-Frame-Options $qwerty_xfo always;',
    '#       add_header Cache-Control $qwerty_cache always;',
    ...fixed,
    '#   }',
    ''
  ].join('\n');
}

// Netlify and Cloudflare Pages: _headers sits in the root of the published folder. Publish pwa/ as the site root; the proxy
// in front of qwerty.social maps /app/* onto it, so the paths here have no /app prefix. The space in "AniF7v4 Newsfeed" is written as %20.
export function headersFile() {
  const out = [NOTE];
  RULES.forEach(r => {
    const h = head(r);
    r.paths.forEach(p => {
      out.push('', p.replace(/ /g, '%20'));
      for (const n of NAMES) out.push('  ' + n + ': ' + h[n]);
    });
  });
  return out.join('\n') + '\n';
}

export const FILES = { 'Caddyfile.snippet': caddy, 'nginx.conf.snippet': nginx, _headers: headersFile };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, make] of Object.entries(FILES)) writeFileSync(fileURLToPath(new URL('./' + name, import.meta.url)), make());
  console.log('wrote ' + Object.keys(FILES).join(', '));
}
