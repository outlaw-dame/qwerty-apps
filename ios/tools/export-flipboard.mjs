#!/usr/bin/env node
// Exports the Flipboard data from the PWA files into ios/Qwerty/Resources/flipboard.json.
//
//   node ios/tools/export-flipboard.mjs            write the file
//   node ios/tools/export-flipboard.mjs --check    exit 1 if the file is out of date (used by the test)
//
// Sources (read only, nothing is fetched):
//   pwa/Onboarding.dc.html   CREATORS (Flipboard accounts, desks, magazines), PACKS (plat 'Flipboard'), MAGS
//   pwa/AniF7v4.dc.html      W entries with `flipboard: true` (Mike McCue and the five magazines)
// The JSON is generated. Do not edit it by hand; change the PWA and re-run this script.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '..', '..');
const OUT = path.join(repo, 'ios', 'Qwerty', 'Resources', 'flipboard.json');
const HANDLE = /^@[A-Za-z0-9_.-]+@(flipboard\.com|flipboard\.social)$/;

/** Text of the bracketed literal that starts at `open` (index of [ or {), respecting quotes. */
export function balanced(src, open) {
  const pairs = { '[': ']', '{': '}' };
  let depth = 0, quote = null;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === '\\') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') { depth--; if (depth === 0) return src.slice(open, i + 1); }
  }
  throw new Error('unbalanced literal at ' + open);
}

function literal(src, name, open = '[') {
  const m = new RegExp('^\\s*' + name + ' = ', 'm').exec(src);
  if (!m) throw new Error(name + ' not found');
  const start = src.indexOf(open, m.index + m[0].length - 1);
  const text = balanced(src, start);
  return vm.runInNewContext('(' + text + ')', Object.create(null), { timeout: 2000 });
}

/** "media/avatars/dicebear/initials/NY-33456e-ffffff.svg" -> drawn in the app, so nothing is downloaded. */
function avatar(a) {
  const m = /\/initials\/([^/-]+)-([0-9a-f]{6})-([0-9a-f]{6})\.svg$/i.exec(a || '');
  if (m) return { initials: decodeURIComponent(m[1]), bg: '#' + m[2], fg: '#' + m[3] };
  if (/^media\/[\w./-]+$/.test(a || '')) return { media: a };
  return null;
}

/** Plain text: the PWA writes ’ and … as characters, so only tags and stray entities need guarding. */
function text(s) {
  return String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
}

/** A pack shows its creator and nothing else. A source label like "Flipboard federated accounts" is not a creator, so it becomes "". */
const creator = (by) => (/^@[A-Za-z0-9_.-]+@[A-Za-z0-9.-]+$/.test(text(by)) ? text(by) : '');

const handleOf = (pub) => (/@[A-Za-z0-9_.-]+@[A-Za-z0-9.-]+/.exec(pub || '') || [''])[0];

/** The app indexes these by id, so a repeated id is a mistake in the PWA data. Stop here instead of shipping it. */
export function assertUnique(label, items) {
  const seen = new Set(), dupes = new Set();
  for (const it of items) { if (seen.has(it.id)) dupes.add(it.id); seen.add(it.id); }
  if (dupes.size) throw new Error('duplicate ' + label + ' id in the PWA data: ' + [...dupes].join(', '));
  return items;
}

export function build() {
  const onb = fs.readFileSync(path.join(repo, 'pwa', 'Onboarding.dc.html'), 'utf8');
  const app = fs.readFileSync(path.join(repo, 'pwa', 'AniF7v4.dc.html'), 'utf8');

  const creators = literal(onb, 'CREATORS')
    .filter((c) => HANDLE.test(handleOf(c.pub)))
    .map((c) => ({
      id: c.k, kind: c.kind, name: text(c.name), handle: handleOf(c.pub), bio: text(c.desc),
      avatar: avatar(c.av), tags: c.tags || [],
      magazine: !!c.mag, verified: !!c.ver, desk: /^Flipboard · /.test(c.pub || ''),
    }));
  const mags = [...literal(onb, 'MAGS', '[')];
  const packs = literal(onb, 'PACKS')
    .filter((p) => p.plat === 'Flipboard')
    .map((p) => ({
      id: p.id, name: text(p.name), by: creator(p.by), bio: text(p.desc), tags: p.tags || [],
      members: p.who, total: p.n ?? p.who.length,
    }));

  // W entries (AniF7v4): one line each, `key: { ... },`, inside the class field W.
  const accounts = [];
  const re = /^\s{4}(fb\w+): \{/gm;
  for (let m; (m = re.exec(app));) {
    const o = vm.runInNewContext('(' + balanced(app, m.index + m[0].length - 1) + ')', Object.create(null), { timeout: 2000 });
    if (!o.flipboard) continue;
    accounts.push({
      id: m[1], name: text(o.name), handle: o.handle, bio: text(o.bio), avatar: avatar(o.avatar),
      magazine: !!o.mag, curator: o.curator || null, curatorHandle: o.curatorHandle || null,
      noFeaturePolicy: !!o.noFeaturePolicy, since: o.since || null,
    });
  }
  assertUnique('creator', creators); assertUnique('pack', packs); assertUnique('account', accounts);
  return { generatedFrom: ['pwa/Onboarding.dc.html', 'pwa/AniF7v4.dc.html'], magazineHandles: mags, accounts, creators, packs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = JSON.stringify(build(), null, 1) + '\n';
  if (process.argv.includes('--check')) {
    const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (have !== out) { console.error('flipboard.json is out of date. Run: node ios/tools/export-flipboard.mjs'); process.exit(1); }
    console.log('flipboard.json is up to date');
  } else {
    fs.writeFileSync(OUT, out);
    console.log('wrote ' + path.relative(repo, OUT));
  }
}
