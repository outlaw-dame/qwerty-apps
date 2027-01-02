// Builds what the Cloudflare Worker serves: deploy/dist-cloudflare/ (gitignored).
//
//   assets/app/...                  the publishable files of pwa/, at the same paths the Worker is asked for
//   assets/wk/...                   the two app association files, filled in from the environment (only when complete)
//   worker-config.json              the header table the Worker reads, generated from deploy/headers.mjs
//
// Usage (from pwa/deploy/cloudflare): `npm run build`, or `node ../build-cloudflare.mjs [--require-well-known]`.
// QWERTY_APPLE_TEAM_ID, QWERTY_ANDROID_PACKAGE_NAME and QWERTY_ANDROID_CERT_SHA256 fill the association files. A file whose
// values are not all set is left out and the Worker answers 404 for it; --require-well-known turns that into an error.
import { lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fallbackHeaders, headersFor, servable } from './headers.mjs';
import { decodeAppPath, encodeAppPath } from './cloudflare/handler.mjs';

// Workers Static Assets limits (Cloudflare docs, "Limits").
export const MAX_FILES = 20000;
export const MAX_FILE_BYTES = 25 * 1024 * 1024;

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = resolve(here, '..');
export const DEFAULT_OUT = join(here, 'dist-cloudflare');
export const PREVIEW_OUT = join(here, 'dist-preview');

// The preview is the same app at https://qwertysns.com/app/preview/. It has to be on the app's own origin: Emissary refuses writes from
// any other one (middleware/crossOriginProtection.go), so a preview on another host could not save anything.
// The server matches client_id and redirect_uris exactly, so these files name the preview's own address. Nothing else is changed.
const LIVE_APP = 'https://qwertysns.com/app/';
const PREVIEW_PREFIX = '/app/preview';
const PREVIEW_APP = 'https://qwertysns.com' + PREVIEW_PREFIX + '/';
const PREVIEW_REWRITES = {
  '/live-core.js': t => t.replaceAll(LIVE_APP, PREVIEW_APP),
  '/oauth/client.json': t => t.replaceAll(LIVE_APP, PREVIEW_APP).replace('"client_name": "qwerty."', '"client_name": "qwerty. preview"'),
  '/manifest.webmanifest': t => t.replaceAll('"/app/"', '"' + PREVIEW_PREFIX + '/"').replaceAll('"qwerty."', '"qwerty. preview"')
};

// The text of `path` for the preview, or null when the file is copied as it is. A file that names the live app's address and is not
// in the list would send a tester to the live app, so it stops the build.
export function previewText(path, file) {
  if (!/\.(?:js|mjs|html|json|webmanifest)$/.test(path)) return null;
  const text = readFileSync(file, 'utf8');
  if (!Object.hasOwn(PREVIEW_REWRITES, path)) {
    if (text.includes(LIVE_APP)) throw new Error('The preview does not know how to rewrite ' + path + ', which names ' + LIVE_APP);
    return null;
  }
  const out = PREVIEW_REWRITES[path](text);
  if (out === text) throw new Error('The preview found nothing to rewrite in ' + path);
  return out;
}

const FORMATS = {
  QWERTY_APPLE_TEAM_ID: /^[A-Z0-9]{10}$/,
  QWERTY_ANDROID_PACKAGE_NAME: /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/,
  QWERTY_ANDROID_CERT_SHA256: /^[0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){31}$/
};
const FORMAT_HELP = {
  QWERTY_APPLE_TEAM_ID: 'ten uppercase letters or digits',
  QWERTY_ANDROID_PACKAGE_NAME: 'a dotted Android package name such as social.qwerty.app',
  QWERTY_ANDROID_CERT_SHA256: '32 colon-separated hex pairs (AA:BB:...)'
};

// Reads and checks the three values. An unset or empty variable is "not provided"; a set one that is malformed is an error.
export function readAssociationValues(env) {
  const out = {};
  for (const [name, re] of Object.entries(FORMATS)) {
    const v = (env[name] ?? '').trim();
    if (v === '') continue;
    if (!re.test(v)) throw new Error(name + ' is not valid, expected ' + FORMAT_HELP[name]);
    out[name] = name === 'QWERTY_ANDROID_CERT_SHA256' ? v.toUpperCase() : v;
  }
  return out;
}

const fill = (node, map) => {
  if (typeof node === 'string') return node.replace(/REPLACE_[A-Z0-9_]+/g, m => (Object.hasOwn(map, m) ? map[m] : m));
  if (Array.isArray(node)) return node.map(n => fill(n, map));
  if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, fill(v, map)]));
  return node;
};

// Fills the templates in deploy/.well-known/. The values are substituted into the parsed JSON, not into text, so a value can never change the structure.
export function buildWellKnown(deployDir, values) {
  const map = {
    REPLACE_APPLE_TEAM_ID: values.QWERTY_APPLE_TEAM_ID,
    REPLACE_ANDROID_PACKAGE_NAME: values.QWERTY_ANDROID_PACKAGE_NAME,
    REPLACE_SHA256_CERT_FINGERPRINT: values.QWERTY_ANDROID_CERT_SHA256
  };
  for (const k of Object.keys(map)) if (map[k] === undefined) delete map[k];
  const files = {};
  const missing = [];
  for (const [key, name] of [['aasa', 'apple-app-site-association'], ['assetlinks', 'assetlinks.json']]) {
    const template = JSON.parse(readFileSync(join(deployDir, '.well-known', name), 'utf8'));
    const text = JSON.stringify(fill(template, map), null, 2) + '\n';
    if (/REPLACE_/.test(text)) missing.push(name);
    else files[key] = { name, text };
  }
  return { files, missing };
}

// Every file of `root` the Worker may serve, as { path: '/vendor/x.js', file: absolute }. Symlinks are skipped, private folders,
// dot files and unlisted extensions are refused (headers.mjs decides), and a name the Worker could never route is an error.
export function listPublishable(root) {
  const out = [];
  const skipped = [];
  const walk = (dir, rel) => {
    for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = join(dir, e.name), p = rel + '/' + e.name;
      if (e.isSymbolicLink()) { skipped.push(p); continue; }
      if (e.isDirectory()) { if (!new RegExp('^/(?:tests|deploy|node_modules)$|/\\.[^/]*$').test(p)) walk(full, p); continue; }
      if (!e.isFile() || !servable(p)) continue;
      if (decodeAppPath(encodeAppPath(p)) !== p) throw new Error('Cannot publish ' + p + ': the Worker would refuse that name');
      out.push({ path: p, file: full });
    }
  };
  walk(root, '');
  return { files: out, skippedSymlinks: skipped };
}

export function build({ root = DEFAULT_ROOT, preview = false, out = preview ? PREVIEW_OUT : DEFAULT_OUT, env = process.env, requireWellKnown = false, maxFiles = MAX_FILES } = {}) {
  // The association files belong to the whole domain, so the preview never has them.
  const values = preview ? {} : readAssociationValues(env);
  const { files, skippedSymlinks } = listPublishable(root);
  if (files.length === 0) throw new Error('No publishable files found in ' + root);
  // The two association files count toward the limit too.
  if (files.length + 2 > maxFiles) throw new Error('Too many files for Workers Static Assets: ' + files.length + ' plus 2 association files (limit ' + maxFiles + ')');
  for (const f of files) {
    const size = lstatSync(f.file).size;
    if (size > MAX_FILE_BYTES) throw new Error(f.path + ' is ' + size + ' bytes, over the 25 MiB Static Assets limit');
  }
  const wk = buildWellKnown(join(root, 'deploy'), values);
  if (requireWellKnown && wk.missing.length) {
    throw new Error('Not deploying: ' + wk.missing.join(' and ') + ' still has REPLACE_ placeholders. Set QWERTY_APPLE_TEAM_ID, QWERTY_ANDROID_PACKAGE_NAME and QWERTY_ANDROID_CERT_SHA256.');
  }

  // Only ever empty a folder that is a build output (named dist-*) or is already empty, never an arbitrary path.
  const target = resolve(out);
  const emptyOrMissing = !existsSync(target) || readdirSync(target).length === 0;
  if (!emptyOrMissing && !/^dist-/.test(basename(target))) throw new Error('Refusing to clean ' + target);
  rmSync(target, { recursive: true, force: true });
  const headers = {};
  for (const f of files) {
    const dest = join(target, 'assets', ...(preview ? PREVIEW_PREFIX : '/app').slice(1).split('/'), ...f.path.slice(1).split('/'));
    mkdirSync(dirname(dest), { recursive: true });
    const text = preview ? previewText(f.path, f.file) : null;
    if (text === null) copyFileSync(f.file, dest); else writeFileSync(dest, text);
    headers[f.path] = headersFor(f.path) ?? fallbackHeaders;
    // Keep the preview out of search engines.
    if (preview) headers[f.path] = { ...headers[f.path], 'X-Robots-Tag': 'noindex' };
  }
  mkdirSync(join(target, 'assets', 'wk'), { recursive: true });
  for (const f of Object.values(wk.files)) writeFileSync(join(target, 'assets', 'wk', f.name), f.text);
  const config = { ...(preview ? { prefix: PREVIEW_PREFIX } : {}), fallback: fallbackHeaders, wellKnown: { aasa: Boolean(wk.files.aasa), assetlinks: Boolean(wk.files.assetlinks) }, headers };
  writeFileSync(join(target, 'worker-config.json'), JSON.stringify(config, null, 2) + '\n');
  return { files: files.length, wellKnown: config.wellKnown, missing: wk.missing, skippedSymlinks, out: target };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const preview = process.argv.includes('--preview');
    const r = build({ preview, requireWellKnown: process.argv.includes('--require-well-known') });
    console.log('built ' + r.files + ' files into ' + r.out);
    for (const s of r.skippedSymlinks) console.log('skipped symlink ' + s);
    if (preview) process.exit(0);
    console.log('apple-app-site-association: ' + (r.wellKnown.aasa ? 'published' : 'left out (placeholders remain)'));
    console.log('assetlinks.json: ' + (r.wellKnown.assetlinks ? 'published' : 'left out (placeholders remain)'));
  } catch (e) {
    console.error('build failed: ' + e.message);
    process.exit(1);
  }
}
