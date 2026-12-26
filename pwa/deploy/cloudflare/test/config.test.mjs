import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// wrangler.jsonc is JSON with comments. These checks keep the routes narrow so Emissary keeps every other path.
const text = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
const cfg = JSON.parse(text.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'));

test('routes are exactly the four narrow patterns in the qwerty.social zone', () => {
  assert.deepEqual(cfg.routes, [
    { pattern: 'qwerty.social/app', zone_name: 'qwerty.social' },
    { pattern: 'qwerty.social/app/*', zone_name: 'qwerty.social' },
    { pattern: 'qwerty.social/.well-known/apple-app-site-association', zone_name: 'qwerty.social' },
    { pattern: 'qwerty.social/.well-known/assetlinks.json', zone_name: 'qwerty.social' }
  ]);
  assert.equal(cfg.route, undefined);
});

test('the Worker is not reachable on workers.dev or preview URLs', () => {
  assert.equal(cfg.workers_dev, false);
  assert.equal(cfg.preview_urls, false);
});

test('assets are checked by the Worker first, with no HTML or 404 rewriting', () => {
  assert.equal(cfg.assets.run_worker_first, true);
  assert.equal(cfg.assets.html_handling, 'none');
  assert.equal(cfg.assets.not_found_handling, 'none');
  assert.equal(cfg.assets.binding, 'ASSETS');
  assert.equal(cfg.assets.directory, '../dist-cloudflare/assets');
});

test('no account id is committed, and a compatibility date is set', () => {
  assert.equal(cfg.account_id, undefined);
  assert.doesNotMatch(text, /account_id/);
  assert.match(cfg.compatibility_date, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(cfg.main, 'worker.mjs');
});
