import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build, previewText } from '../../build-cloudflare.mjs';
import { fakeAssets, run, HOST, VALID_ENV } from './helpers.mjs';

const APP = HOST + '/app/preview/';
let out, config, env;
before(() => {
  out = join(mkdtempSync(join(tmpdir(), 'qwerty-pv-')), 'dist-test');
  build({ preview: true, out, env: VALID_ENV });
  config = JSON.parse(readFileSync(join(out, 'worker-config.json'), 'utf8'));
  env = { ASSETS: fakeAssets(out) };
});

test('the sign-in settings name the preview address and never the live one', async () => {
  const client = JSON.parse(readFileSync(join(out, 'assets/app/preview/oauth/client.json'), 'utf8'));
  assert.equal(client.client_id, APP + 'oauth/client.json');
  assert.deepEqual(client.redirect_uris, [APP + 'Onboarding.dc.html', APP + 'oauth/callback.html']);
  assert.equal(client.client_name, 'qwerty. preview');
  const core = readFileSync(join(out, 'assets/app/preview/live-core.js'), 'utf8');
  for (const u of [...client.redirect_uris, client.client_id]) assert.ok(core.includes("'" + u + "'"), u);
  assert.doesNotMatch(core, /qwertysns\.com\/app\/(?!preview\/)/);
  const manifest = JSON.parse(readFileSync(join(out, 'assets/app/preview/manifest.webmanifest'), 'utf8'));
  for (const k of ['id', 'start_url', 'scope']) assert.equal(manifest[k], '/app/preview/');
});

test('the preview serves its own folder, with the same security headers as the live app plus noindex', async () => {
  const { res, origin } = await run(config, env, APP);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), readFileSync(join(out, 'assets/app/preview/index.html'), 'utf8'));
  assert.equal(res.headers.get('x-robots-tag'), 'noindex');
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  const slash = await run(config, env, HOST + '/app/preview?x=1');
  assert.equal(slash.res.status, 308);
  assert.equal(slash.res.headers.get('location'), '/app/preview/?x=1');
  assert.deepEqual([...origin, ...slash.origin], []);
});

test('anything outside the folder is a 404 and is never passed to the server', async () => {
  for (const p of ['/app/previews', '/app/preview.html', '/app/preview-x/index.html', '/app/', '/app/live-core.js', '/', '/signin', '/.well-known/assetlinks.json', '/app/preview/tests/helpers.mjs', '/app/preview/%2e%2e/live-core.js']) {
    const { res, origin } = await run(config, env, HOST + p);
    assert.equal(res.status, 404, p);
    assert.deepEqual(origin, [], p);
  }
});

test('the association files are never part of a preview, even when their values are set', () => {
  assert.deepEqual(config.wellKnown, { aasa: false, assetlinks: false });
  assert.ok(!existsSync(join(out, 'assets/wk/assetlinks.json')));
});

test('a file that names the live app and has no rewrite stops the build', () => {
  const dir = mkdtempSync(join(tmpdir(), 'qwerty-pv-'));
  mkdirSync(join(dir, 'oauth'));
  const file = join(dir, 'new.js');
  writeFileSync(file, "location.assign('https://qwertysns.com/app/x')");
  assert.throws(() => previewText('/new.js', file), /does not know how to rewrite/);
  writeFileSync(file, 'nothing here');
  assert.equal(previewText('/new.js', file), null);
  assert.throws(() => previewText('/live-core.js', file), /nothing to rewrite/);
});

const json = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'));

test('the preview Worker has its own name and only its own route, and is otherwise set up like the live one', () => {
  const live = json('wrangler.jsonc'), pv = json('wrangler.preview.jsonc');
  assert.notEqual(pv.name, live.name);
  assert.deepEqual(pv.routes, [{ pattern: 'qwertysns.com/app/preview*', zone_name: 'qwertysns.com' }]);
  for (const k of ['compatibility_date', 'workers_dev', 'preview_urls']) assert.equal(pv[k], live[k]);
  assert.deepEqual({ ...pv.assets, directory: '' }, { ...live.assets, directory: '' });
  assert.equal(pv.assets.directory, '../dist-preview/assets');
  assert.equal(pv.account_id, undefined);
});

test('the preview workflow waits for the production approval and never deploys the live Worker', () => {
  const wf = readFileSync(new URL('../../../../.github/workflows/preview-cloudflare.yml', import.meta.url), 'utf8');
  assert.match(wf, /\n    environment: production\n/);
  assert.match(wf, /branches: \['preview\/\*\*'\]/);
  assert.doesNotMatch(wf, /npm run deploy|pull_request/);
});
