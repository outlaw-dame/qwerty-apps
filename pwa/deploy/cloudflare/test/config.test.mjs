import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// wrangler.jsonc is JSON with comments. These checks keep the routes narrow so every other path stays free for a server behind the domain.
const text = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
const cfg = JSON.parse(text.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n'));

test('routes are exactly the five narrow patterns in the qwertysns.com zone', () => {
  assert.deepEqual(cfg.routes, [
    { pattern: 'qwertysns.com/', zone_name: 'qwertysns.com' },
    { pattern: 'qwertysns.com/app', zone_name: 'qwertysns.com' },
    { pattern: 'qwertysns.com/app/*', zone_name: 'qwertysns.com' },
    { pattern: 'qwertysns.com/.well-known/apple-app-site-association', zone_name: 'qwertysns.com' },
    { pattern: 'qwertysns.com/.well-known/assetlinks.json', zone_name: 'qwertysns.com' }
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

// The workflow is plain YAML. These checks read the deploy job as text, so no YAML parser is needed.
const workflow = readFileSync(new URL('../../../../.github/workflows/deploy-cloudflare.yml', import.meta.url), 'utf8');
const deployJob = workflow.slice(workflow.indexOf('\n  deploy:'));

test('the deploy job runs in the production environment and serializes deploys without cancelling one', () => {
  assert.match(deployJob, /\n    environment: production\n/);
  assert.match(deployJob, /\n    concurrency:\n      group: cloudflare-app-deploy\n      cancel-in-progress: false\n/);
  // The workflow-level group still cancels superseded pull request runs only.
  assert.match(workflow, /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/);
});

test('the token check runs before checkout, so it does not use a folder that is not there yet', () => {
  const step = deployJob.slice(deployJob.indexOf('- name: Check for a Cloudflare token'), deployJob.indexOf('- uses: actions/checkout'));
  assert.match(step, /\n        working-directory: \.\n/);
});

test('the deploy job ships without the association variables and only exports the account id when it has a value', () => {
  assert.doesNotMatch(deployJob, /require-well-known|deploy:strict/);
  assert.match(deployJob, /run: \|\n\s+#[^\n]*\n\s+if \[ -n "\$ACCOUNT_ID" \]; then export CLOUDFLARE_ACCOUNT_ID="\$ACCOUNT_ID"; fi\n\s+npm run deploy\n/);
  assert.doesNotMatch(deployJob, /\n\s+CLOUDFLARE_ACCOUNT_ID: /, 'the account id must not be passed as an env value, an unset secret would become an empty string');
  assert.match(deployJob, /::warning title=Association variable not set::/);
  for (const v of ['QWERTY_APPLE_TEAM_ID', 'QWERTY_ANDROID_PACKAGE_NAME', 'QWERTY_ANDROID_CERT_SHA256']) assert.match(deployJob, new RegExp(v + ': \\$\\{\\{ vars\\.' + v + ' \\}\\}'));
});
