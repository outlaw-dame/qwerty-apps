import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createServer } from 'node:net';
import { FILES, RULES, SECURITY, AI_ORIGINS, DEFAULT_RULE, headersFor, servable } from '../deploy/headers.mjs';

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

  test('the readers keep data: out of media-src, and the audio unlock file is a published, tiny, silent WAV', () => {
    for (const p of ['/AniF7v4.dc.html', '/AniF7v4 Newsfeed.dc.html']) expect(directives(headersFor(p)['Content-Security-Policy'])['media-src'], p).not.toContain('data:');
    expect(servable('/media/silence.wav')).toBe(true);
    expect(caddyView('/media/silence.wav').refused).toBe(false);
    expect(nginxView('/media/silence.wav').refused).toBe(false);
    const wav = readFileSync(join(pwa, 'media', 'silence.wav'));
    expect(wav.length).toBeLessThan(1024);
    expect(wav.subarray(0, 4).toString()).toBe('RIFF');
    expect(wav.subarray(8, 12).toString()).toBe('WAVE');
    expect(wav.subarray(44).every(b => b === 0x80)).toBe(true);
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

test('no page can post a form anywhere, so an injected form has nowhere to go', () => {
  for (const p of PATHS) expect(directives(headersFor(p)['Content-Security-Policy'])['form-action'], p).toEqual(["'none'"]);
});

// ---- the files that are not listed ----
// The Caddy and nginx snippets serve everything in the folder, so a path nobody wrote a rule for needs headers of its own, and
// private or unknown files need a 404. These read each file back and decide for a path the way the host would.
const UNLISTED = ['/extra.html', '/oauth/other.html', '/stray/pic.svg', '/Onboarding.dc.html.bak.html', '/deep/er/page.html'];
const REFUSED = ['/NOTES.md', '/README.md', '/tests/oauth-core.spec.js', '/tests/package.json', '/deploy/headers.mjs', '/deploy/Caddyfile.snippet', '/node_modules/x/index.js', '/.git/config', '/.env', '/vendor/.hidden.js', '/media/.DS_Store', '/noext', '/run.sh', '/a.bak', '/live-core.js.map', '/live-core.js.orig', '/package-lock.json.lock', '/vendor/react-18.3.1/LICENSE'];
const SERVED = ['/Onboarding.dc.html', '/AniF7v4 Newsfeed.dc.html', '/oauth/client.json', '/manifest.webmanifest', '/vendor/x/y.woff2', '/media/logo.png', '/media/V.SVG', '/extra.html'];
const defaults = pick(Object.fromEntries(Object.entries({ ...SECURITY, 'Content-Security-Policy': Object.entries(DEFAULT_RULE.csp).map(([k, v]) => k + ' ' + v.join(' ')).join('; '), 'X-Frame-Options': DEFAULT_RULE.frame, 'Cache-Control': DEFAULT_RULE.cache })));

// Caddy: a path is refused when @private matches or the `not` matcher @unknown does; a path no @rN lists gets the @unlisted block.
function caddyView(path) {
  const text = read('Caddyfile.snippet');
  const re = name => { const src = text.match(new RegExp('@' + name + ' (?:not )?path_regexp `([^`]*)`'))[1]; return new RegExp(src.replace(/^\(\?i\)/, ''), src.startsWith('(?i)') ? 'i' : ''); };
  const listed = [...text.matchAll(/^\t\t?(?:@r\d+ path|not path) (.+)$/gm)].flatMap(m => [...m[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => x[1]));
  const block = /\theader @unlisted \{\n([\s\S]*?)\n\t\}/.exec(text)[1];
  const dflt = Object.fromEntries(block.split('\n').map(l => { const [, k, v] = /^\t\t(\S+) (.*)$/.exec(l); return [k, v.replace(/^"|"$/g, '')]; }));
  return { refused: re('private').test(path) || !re('unknown').test(path), unlisted: !listed.some(p => (p.endsWith('*') ? path.startsWith(p.slice(0, -1)) : p === path)), dflt };
}

// nginx: the $qwerty_refused map (first matching row wins, else default) and the default row of the three header maps.
function nginxView(path) {
  const text = read('nginx.conf.snippet'), uri = '/app' + path;
  const rows = name => new RegExp('^map \\$uri \\$' + name + ' \\{\\n([\\s\\S]*?)\\n\\}', 'm').exec(text)[1].split('\n').map(l => /^\s+(default|"(?:[^"\\]|\\.)*") (.*);$/.exec(l));
  const unq = v => v.replace(/^"|"$/g, '').replace(/\\(["\\])/g, '$1');
  const refusedRows = rows('qwerty_refused');
  let refused = refusedRows.find(r => r[1] === 'default')[2] === '1';
  for (const [, key, val] of refusedRows) {
    if (key === 'default') continue;
    const m = /^~(\*?)([\s\S]*)$/.exec(unq(key));
    if (new RegExp(m[2], m[1] ? 'i' : '').test(uri)) { refused = val === '1'; break; }
  }
  const dflt = {};
  for (const [v, name] of [['qwerty_csp', 'Content-Security-Policy'], ['qwerty_xfo', 'X-Frame-Options'], ['qwerty_cache', 'Cache-Control']]) dflt[name] = unq(rows(v).find(r => r[1] === 'default')[2]);
  return { refused, dflt };
}

test.describe('files nobody wrote a rule for', () => {
  test('Caddy refuses private folders, dot files and unknown types, and serves the rest', () => {
    // The matchers only count when something responds to them
    expect(read('Caddyfile.snippet')).toMatch(/^\trespond @private 404$/m);
    expect(read('Caddyfile.snippet')).toMatch(/^\trespond @unknown 404$/m);
    for (const p of REFUSED) expect(caddyView(p).refused, p).toBe(true);
    for (const p of SERVED) expect(caddyView(p).refused, p).toBe(false);
    for (const p of [...REFUSED, ...SERVED]) expect(caddyView(p).refused, p).toBe(!servable(p));
  });

  test('nginx refuses and serves the same paths as Caddy', () => {
    for (const p of [...REFUSED, ...SERVED]) expect(nginxView(p).refused, p).toBe(!servable(p));
  });

  test('a path with no rule gets the default headers from Caddy and nginx, and a listed path never does', () => {
    for (const p of UNLISTED) {
      expect(caddyView(p).unlisted, p).toBe(true);
      expect(pick(caddyView(p).dflt), p).toEqual(defaults);
      expect(pick(Object.fromEntries(Object.entries(nginxView(p).dflt).concat(Object.entries(SECURITY)))), p).toEqual(defaults);
    }
    for (const p of PATHS) expect(caddyView(p).unlisted, p).toBe(false);
    // No default may allow anything to load, be framed or post a form
    expect(defaults['Content-Security-Policy']).toBe("default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    expect(defaults['X-Frame-Options']).toBe('DENY');
    expect(defaults['X-Content-Type-Options']).toBe('nosniff');
    // The nginx location checks the refusing map before it serves anything
    expect(read('nginx.conf.snippet')).toMatch(/if \(\$qwerty_refused\) \{ return 404; \}/);
  });

  test('every file the app publishes has a type the snippets serve, and nothing else in the folder is expected to', () => {
    const odd = published().filter(f => !/\.md$/.test(f) && !/(^|\/)LICENSE[^/]*$/.test(f) && !servable(f));
    expect(odd).toEqual([]);
  });
});

// With a Caddy binary (CADDY_BIN, or `caddy` on the PATH) the snippet is also run for real: the config must validate, and requests
// must get what the readers above say. CI without Caddy skips this one test; the rest still read the files.
const CADDY = process.env.CADDY_BIN || 'caddy';
const hasCaddy = await new Promise(done => { const c = spawn(CADDY, ['version'], { stdio: 'ignore' }); c.on('error', () => done(false)); c.on('exit', code => done(code === 0)); });
const freePort = () => new Promise(ok => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); }); });

test('Caddy validates the snippet and sends the headers the readers promise', async () => {
  test.skip(!hasCaddy, 'no caddy binary (set CADDY_BIN)');
  const dir = mkdtempSync(join(tmpdir(), 'qwerty-caddy-')), root = join(dir, 'root'), port = await freePort();
  let proc;
  try {
    mkdirSync(join(root, 'oauth'), { recursive: true }); mkdirSync(join(root, 'vendor'), { recursive: true }); mkdirSync(join(root, 'tests'), { recursive: true });
    cpSync(join(pwa, 'oauth', 'client.json'), join(root, 'oauth', 'client.json'));
    for (const f of ['Onboarding.dc.html', 'extra.html', 'NOTES.md', '.secret', 'noext', 'run.sh', 'vendor/a.js', 'tests/a.js']) writeFileSync(join(root, f), 'x');
    const conf = join(dir, 'Caddyfile');
    writeFileSync(conf, '{\n\tadmin off\n\tauto_https off\n}\n:' + port + ' {\n' + read('Caddyfile.snippet').replace('/srv/qwerty-pwa', root) + '}\n');
    await new Promise((ok, no) => { const v = spawn(CADDY, ['validate', '--config', conf, '--adapter', 'caddyfile'], { stdio: 'ignore' }); v.on('exit', c => (c === 0 ? ok() : no(new Error('caddy validate failed')))); });
    proc = spawn(CADDY, ['run', '--config', conf, '--adapter', 'caddyfile'], { stdio: 'ignore' });
    const get = async p => { for (let i = 0; i < 50; i++) { try { return await fetch('http://127.0.0.1:' + port + '/app' + p); } catch (e) { await new Promise(r => setTimeout(r, 100)); } } throw new Error('caddy did not start'); };
    const seen = async p => { const r = await get(p); return { status: r.status, h: pick(Object.fromEntries(r.headers.entries().map(([k, v]) => [WATCHED.find(w => w.toLowerCase() === k) || k, v]))) }; };
    for (const p of ['/Onboarding.dc.html', '/oauth/client.json', '/vendor/a.js']) { const r = await seen(p); expect(r.status, p).toBe(200); expect(r.h, p).toEqual(pick(headersFor(p))); }
    const extra = await seen('/extra.html');
    expect(extra.status).toBe(200);
    expect(extra.h).toEqual(defaults);
    for (const p of ['/NOTES.md', '/.secret', '/noext', '/run.sh', '/tests/a.js', '/missing.html']) { const r = await seen(p); expect(r.status, p).toBe(404); expect(r.h, p).toEqual(defaults); }
  } finally {
    if (proc) proc.kill();
    rmSync(dir, { recursive: true, force: true });
  }
});
