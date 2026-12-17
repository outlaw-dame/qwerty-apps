import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { FILES, RULES, SECURITY, AI_ORIGINS, headersFor } from '../deploy/headers.mjs';

// deploy/headers.mjs is the single source. These checks read the three generated files back the way each host would, and
// compare what a request would get with headersFor(), so a hand edit to one file (or a rule that stops being generated) shows up here.
const deploy = new URL('../deploy/', import.meta.url);
const pwa = fileURLToPath(new URL('../', import.meta.url));
const read = name => readFileSync(new URL(name, deploy), 'utf8');

const PATHS = ['/Onboarding.dc.html', '/AniF7v4.dc.html', '/AniF7v4 Newsfeed.dc.html', '/support.js', '/live-core.js', '/oauth/callback.html', '/oauth/callback.js', '/oauth/client.json', '/vendor/react-18.3.1/react.production.min.js', '/vendor/framework7-9.4.0/framework7-bundle.min.js', '/_ds/x/colors_and_type.css', '/media/logo.png'];
const WATCHED = ['Content-Security-Policy', 'X-Frame-Options', 'Cache-Control', ...Object.keys(SECURITY)];

// Every file a host would publish, as a path inside pwa/. Documentation, the tests and this folder are not published.
function published(dir = pwa, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name), rel = '/' + relative(pwa, full).split(sep).join('/');
    if (e.isDirectory()) { if (!['tests', 'deploy', 'node_modules'].includes(e.name) || dir !== pwa) published(full, out); } else out.push(rel);
  }
  return out;
}

// ---- reading the three files back ----

// Caddy: "@rN path ..." matchers and "header @rN { Name "value" }" blocks.
function fromCaddy(path) {
  const text = read('Caddyfile.snippet'), unq = s => s.replace(/^"|"$/g, '').replace(/\\"/g, '"');
  const matchers = {};
  for (const m of text.matchAll(/^\t(@r\d+) path (.+)$/gm)) matchers[m[1]] = [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1]);
  for (const m of text.matchAll(/^\theader (@r\d+) \{\n([\s\S]*?)\n\t\}/gm)) {
    if (!matchers[m[1]].some(p => (p.endsWith('*') ? path.startsWith(p.slice(0, -1)) : p === path))) continue;
    return Object.fromEntries(m[2].split('\n').map(l => { const [, k, v] = /^\t\t(\S+) (.*)$/.exec(l); return [k, unq(v)]; }));
  }
  return null;
}

// nginx: the first map row whose regex matches $uri, per variable, then the add_header lines for the fixed headers.
function fromNginx(path) {
  const text = read('nginx.conf.snippet'), uri = '/app' + path, out = {};
  const names = { qwerty_csp: 'Content-Security-Policy', qwerty_xfo: 'X-Frame-Options', qwerty_cache: 'Cache-Control' };
  for (const m of text.matchAll(/^map \$uri \$(\w+) \{\n([\s\S]*?)\n\}/gm)) {
    for (const row of m[2].split('\n')) {
      const r = /^\s+"(~.*?)" "(.*)";$/.exec(row);
      if (r && new RegExp(r[1].slice(1).replace(/\\\\/g, '\\')).test(uri)) { out[names[m[1]]] = r[2].replace(/\\"/g, '"'); break; }
    }
  }
  for (const m of text.matchAll(/^#\s+add_header (\S+) "(.*)" always;$/gm)) out[m[1]] = m[2];
  return out;
}

// Netlify / Cloudflare: a block per path (spaces written %20), headers indented under it. Every block that matches is applied,
// so a path matched twice would send the header twice; fromHeadersFile() reports that as an error.
function fromHeadersFile(path) {
  const blocks = read('_headers').split(/\n\n/).slice(1).map(b => b.trim().split('\n'));
  const hits = blocks.filter(([p]) => (p.endsWith('*') ? path.startsWith(decodeURIComponent(p).slice(0, -1)) : decodeURIComponent(p) === path));
  if (hits.length !== 1) return { error: path + ' matched ' + hits.length + ' blocks' };
  return Object.fromEntries(hits[0].slice(1).map(l => { const m = /^\s+([^:]+): (.*)$/.exec(l); return [m[1], m[2]]; }));
}

const pick = h => Object.fromEntries(WATCHED.map(k => [k, h[k]]));

test.describe('the three header files', () => {
  for (const name of Object.keys(FILES)) {
    test(name + ' is what deploy/headers.mjs generates (run `node deploy/headers.mjs`)', () => {
      expect(read(name)).toBe(FILES[name]());
    });
  }

  for (const path of PATHS) {
    test('all three hosts send the same headers for ' + path, () => {
      const want = pick(headersFor(path));
      expect(pick(fromCaddy(path))).toEqual(want);
      expect(pick(fromNginx(path))).toEqual(want);
      expect(pick(fromHeadersFile(path))).toEqual(want);
    });
  }

  test('every published file matches exactly one rule', () => {
    const files = published().filter(f => !/^\/[^/]+\.md$/.test(f));
    expect(files.length).toBeGreaterThan(100);
    const loose = files.filter(f => RULES.filter(r => r.paths.some(p => (p.endsWith('*') ? f.startsWith(p.slice(0, -1)) : f === p))).length !== 1);
    expect(loose).toEqual([]);
  });
});

const directives = csp => Object.fromEntries(csp.split('; ').map(d => { const [k, ...v] = d.split(' '); return [k, v]; }));

test.describe('what the policy allows', () => {
  const onboarding = directives(headersFor('/Onboarding.dc.html')['Content-Security-Policy']);

  test('scripts come from this site only, and nothing inline or from a CDN', () => {
    for (const p of PATHS) {
      const d = directives(headersFor(p)['Content-Security-Policy']);
      // Only pages that build code at run time keep 'unsafe-eval'. The callback page and the two documents do not.
      expect(d['script-src']).toEqual(['/oauth/callback.html', '/oauth/callback.js', '/oauth/client.json'].includes(p) ? ["'self'"] : ["'self'", "'unsafe-eval'"]);
      expect(d['default-src']).toEqual(["'none'"]);
      expect(d['object-src']).toEqual(["'none'"]);
      expect(d['base-uri']).toEqual(["'none'"]);
    }
  });

  test('the onboarding page reaches qwerty.social and nobody else', () => {
    expect(onboarding['connect-src']).toEqual(["'self'", 'https://qwerty.social']);
    expect(onboarding['img-src']).toEqual(["'self'", 'data:', 'blob:', 'https://qwerty.social']);
    expect(onboarding['frame-ancestors']).toEqual(["'self'"]);
    expect(headersFor('/Onboarding.dc.html')['X-Frame-Options']).toBe('SAMEORIGIN');
  });

  test('only the reader pages may call an AI provider', () => {
    const app = directives(headersFor('/AniF7v4.dc.html')['Content-Security-Policy']);
    for (const o of AI_ORIGINS) expect(app['connect-src']).toContain(o);
    for (const p of PATHS.filter(x => !x.startsWith('/AniF7v4'))) {
      const d = directives(headersFor(p)['Content-Security-Policy']);
      for (const o of AI_ORIGINS) expect(d['connect-src']).not.toContain(o);
    }
  });

  test('only the onboarding page may be framed, and the frame headers agree with each other', () => {
    for (const p of PATHS) {
      const h = headersFor(p), fa = directives(h['Content-Security-Policy'])['frame-ancestors'];
      if (p === '/Onboarding.dc.html') continue;
      expect(fa).toEqual(["'none'"]);
      expect(h['X-Frame-Options']).toBe('DENY');
    }
  });

  test('versioned vendor files are immutable, pages are never cached without asking, the client document is short', () => {
    expect(headersFor('/vendor/react-18.3.1/react.production.min.js')['Cache-Control']).toContain('immutable');
    for (const p of ['/Onboarding.dc.html', '/AniF7v4.dc.html', '/support.js', '/live-core.js', '/oauth/callback.html']) expect(headersFor(p)['Cache-Control']).toBe('no-cache');
    expect(headersFor('/oauth/client.json')['Cache-Control']).toBe('public, max-age=300');
    expect(headersFor('/vendor/react-18.3.1/react.production.min.js')['Referrer-Policy']).toBe('no-referrer');
  });
});
