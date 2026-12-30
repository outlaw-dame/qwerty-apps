import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, readAssociationValues, listPublishable, MAX_FILES, MAX_FILE_BYTES } from '../../build-cloudflare.mjs';
import { SERVED_EXTENSIONS, headersFor } from '../../headers.mjs';
import { VALID_ENV, builtSite } from './helpers.mjs';

const tmp = () => mkdtempSync(join(tmpdir(), 'qwerty-cf-b-'));
// A small stand-in for pwa/ with the templates the build reads.
function fakeRoot(files = {}) {
  const root = tmp();
  const put = (p, c = 'x') => { mkdirSync(join(root, p, '..'), { recursive: true }); writeFileSync(join(root, p), c); };
  put('deploy/.well-known/apple-app-site-association', '{"a":["REPLACE_APPLE_TEAM_ID.social.qwerty.app"]}');
  put('deploy/.well-known/assetlinks.json', '[{"p":"REPLACE_ANDROID_PACKAGE_NAME","f":["REPLACE_SHA256_CERT_FINGERPRINT"]}]');
  put('support.js'); put('vendor/a/b.css');
  for (const [p, c] of Object.entries(files)) put(p, c);
  return root;
}
const names = r => r.files.map(f => f.path);

test('only publishable files are copied: refused folders, dot files, unlisted extensions and symlinks are left out', () => {
  const root = fakeRoot({ 'tests/a.js': 'x', 'node_modules/x/i.js': 'x', '.env': 'x', 'vendor/.hidden.js': 'x', '.git/config': 'x', 'NOTES.md': 'x', 'run.sh': 'x', 'noext': 'x', 'a.map': 'x', 'media/ok.PNG': 'x' });
  symlinkSync('/etc/hostname', join(root, 'link.txt'));
  symlinkSync(join(root, 'vendor'), join(root, 'linkdir'));
  const r = listPublishable(root);
  assert.deepEqual(names(r).sort(), ['/media/ok.PNG', '/support.js', '/vendor/a/b.css']);
  assert.deepEqual(r.skippedSymlinks.sort(), ['/link.txt', '/linkdir']);
});

test('the real pwa/ build includes the entry page and its script, with the entry headers', () => {
  const { out, config } = builtSite();
  for (const f of ['index.html', 'index.js']) assert.ok(existsSync(join(out, 'assets', 'app', f)), f);
  for (const p of ['/index.html', '/index.js']) assert.deepEqual(config.headers[p], headersFor(p), p);
});

test('every extension in SERVED_EXTENSIONS is published', () => {
  const root = fakeRoot(Object.fromEntries(SERVED_EXTENSIONS.map(e => ['m/f.' + e, 'x'])));
  const got = names(listPublishable(root)).filter(p => p.startsWith('/m/'));
  assert.equal(got.length, SERVED_EXTENSIONS.length);
});

test('the real pwa/ publishes no private, dot or unlisted file', () => {
  const { files } = listPublishable(new URL('../../../', import.meta.url).pathname);
  assert.ok(files.length > 100);
  for (const { path } of files) {
    assert.doesNotMatch(path, /^\/(tests|deploy|node_modules)\//, path);
    assert.doesNotMatch(path, /\/\./, path);
    assert.match(path, new RegExp('\\.(' + SERVED_EXTENSIONS.join('|') + ')$', 'i'), path);
  }
});

test('a file over 25 MiB fails the build, and the file count limit is 20,000', () => {
  const root = fakeRoot();
  writeFileSync(join(root, 'big.wasm'), Buffer.alloc(MAX_FILE_BYTES + 1));
  assert.throws(() => build({ root, out: join(tmp(), 'dist-x'), env: {} }), /25 MiB/);
  assert.equal(MAX_FILE_BYTES, 25 * 1024 * 1024);
  assert.equal(MAX_FILES, 20000);
});

test('the file count limit includes the two association files', () => {
  const root = fakeRoot(); // support.js and vendor/a/b.css: two files, so four with the association files
  assert.doesNotThrow(() => build({ root, out: join(tmp(), 'dist-a'), env: {}, maxFiles: 4 }));
  assert.throws(() => build({ root, out: join(tmp(), 'dist-b'), env: {}, maxFiles: 3 }), /Too many files.*limit 3/);
  // Nothing is written when the build is refused.
  const out = join(tmp(), 'dist-c');
  assert.throws(() => build({ root, out, env: {}, maxFiles: 1 }));
  assert.ok(!existsSync(out));
});

test('a deploy with the association variables unset or empty still builds, and a malformed one stops the build', () => {
  const empty = { QWERTY_APPLE_TEAM_ID: '', QWERTY_ANDROID_PACKAGE_NAME: '', QWERTY_ANDROID_CERT_SHA256: '' };
  const r = build({ root: fakeRoot(), out: join(tmp(), 'dist-e'), env: empty });
  assert.deepEqual(r.wellKnown, { aasa: false, assetlinks: false });
  assert.ok(r.files > 0);
  const out = join(tmp(), 'dist-f');
  assert.throws(() => build({ root: fakeRoot(), out, env: { ...empty, QWERTY_APPLE_TEAM_ID: 'nope' } }), /QWERTY_APPLE_TEAM_ID/);
  assert.ok(!existsSync(out));
});

test('a name the Worker could never route fails the build instead of being published unreachable', () => {
  const root = fakeRoot({ 'a\\b.js': 'x' });
  assert.throws(() => build({ root, out: join(tmp(), 'dist-x'), env: {} }), /Cannot publish/);
});

test('a name that is not in NFC fails the build, because the Worker refuses to look it up', () => {
  const root = fakeRoot({ 'e\u0301.js': 'x' });
  assert.throws(() => build({ root, out: join(tmp(), 'dist-x'), env: {} }), /Cannot publish/);
});

test('association values are format-checked', () => {
  assert.deepEqual(readAssociationValues({}), {});
  assert.deepEqual(readAssociationValues({ QWERTY_APPLE_TEAM_ID: '  ' }), {});
  assert.equal(readAssociationValues(VALID_ENV).QWERTY_APPLE_TEAM_ID, 'ABCDE12345');
  for (const bad of ['abcde12345', 'ABCDE1234', 'ABCDE123456', 'ABCDE-2345', 'ABCDE12345"]']) assert.throws(() => readAssociationValues({ QWERTY_APPLE_TEAM_ID: bad }), /QWERTY_APPLE_TEAM_ID/, bad);
  for (const bad of ['social', '.social.app', 'social..app', '1social.app', 'social.app"', 'a b.c']) assert.throws(() => readAssociationValues({ QWERTY_ANDROID_PACKAGE_NAME: bad }), /PACKAGE_NAME/, bad);
  const fp = VALID_ENV.QWERTY_ANDROID_CERT_SHA256;
  for (const bad of [fp.slice(3), fp + ':00', fp.replaceAll(':', ''), fp.replace(/^../, 'ZZ'), 'REPLACE_SHA256_CERT_FINGERPRINT']) assert.throws(() => readAssociationValues({ QWERTY_ANDROID_CERT_SHA256: bad }), /CERT_SHA256/, bad);
  assert.equal(readAssociationValues({ QWERTY_ANDROID_CERT_SHA256: fp.toLowerCase() }).QWERTY_ANDROID_CERT_SHA256, fp);
});

test('a value cannot change the structure of the association files', () => {
  assert.throws(() => build({ root: fakeRoot(), out: join(tmp(), 'dist-x'), env: { ...VALID_ENV, QWERTY_APPLE_TEAM_ID: 'A","x":"1' } }));
});

test('each association file is published only when none of its placeholders remain', () => {
  const onlyApple = build({ root: fakeRoot(), out: join(tmp(), 'dist-a'), env: { QWERTY_APPLE_TEAM_ID: 'ABCDE12345' } });
  assert.deepEqual(onlyApple.wellKnown, { aasa: true, assetlinks: false });
  const onlyAndroid = build({ root: fakeRoot(), out: join(tmp(), 'dist-b'), env: { QWERTY_ANDROID_PACKAGE_NAME: 'social.qwerty.app' } });
  assert.deepEqual(onlyAndroid.wellKnown, { aasa: false, assetlinks: false });
  const all = build({ root: fakeRoot(), out: join(tmp(), 'dist-c'), env: VALID_ENV });
  assert.deepEqual(all.wellKnown, { aasa: true, assetlinks: true });
  assert.ok(existsSync(join(all.out, 'assets/wk/apple-app-site-association')));
  assert.ok(!existsSync(join(onlyAndroid.out, 'assets/wk/assetlinks.json')));
});

test('--require-well-known refuses to build while a placeholder remains', () => {
  assert.throws(() => build({ root: fakeRoot(), out: join(tmp(), 'dist-x'), env: { QWERTY_APPLE_TEAM_ID: 'ABCDE12345' }, requireWellKnown: true }), /REPLACE_/);
  assert.doesNotThrow(() => build({ root: fakeRoot(), out: join(tmp(), 'dist-y'), env: VALID_ENV, requireWellKnown: true }));
});

test('the build output folder is rebuilt clean, and an unrelated folder is never emptied', () => {
  const out = join(tmp(), 'dist-z');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'stale.txt'), 'old');
  build({ root: fakeRoot(), out, env: {} });
  assert.ok(!existsSync(join(out, 'stale.txt')));
  const other = tmp();
  writeFileSync(join(other, 'precious.txt'), 'keep');
  assert.throws(() => build({ root: fakeRoot(), out: other, env: {} }), /Refusing/);
  assert.deepEqual(readdirSync(other), ['precious.txt']);
});

test('npm run deploy ships the app without the association files, deploy:strict refuses an incomplete build', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.doesNotMatch(pkg.scripts.deploy, /--require-well-known/);
  assert.match(pkg.scripts.deploy, /build-cloudflare\.mjs && wrangler deploy$/);
  assert.match(pkg.scripts['deploy:strict'], /--require-well-known && wrangler deploy$/);
  for (const k of ['test', 'build', 'smoke', 'deploy', 'deploy:strict', 'dry-run']) assert.ok(pkg.scripts[k], k);
  assert.equal(pkg.scripts.postinstall, undefined);
  assert.equal(pkg.scripts.preinstall, undefined);
  assert.match(pkg.devDependencies.wrangler, /^\d+\.\d+\.\d+$/);
});
