import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, assertUnique } from '../../ios/tools/export-flipboard.mjs';

// Data-level checks for ios/Qwerty/Resources/flipboard.json. No browser or network is used.
const rel = p => fileURLToPath(new URL(p, import.meta.url));
const generated = JSON.parse(readFileSync(rel('../../ios/Qwerty/Resources/flipboard.json'), 'utf8'));
const onboarding = readFileSync(rel('../Onboarding.dc.html'), 'utf8');
const HANDLE = /^@[A-Za-z0-9_.-]+@(flipboard\.com|flipboard\.social)$/;
const plain = s => typeof s === 'string' && !/[<>]|&[a-z#0-9]+;/i.test(s);

test('flipboard.json matches what the export script reads from the PWA now', () => {
  expect(generated).toEqual(JSON.parse(JSON.stringify(build())));
});

test('every `fb: true` creator, desk and magazine in Onboarding is exported once', () => {
  const inSource = [...onboarding.matchAll(/\{ k: ["'](fb\w+)["']/g)].map(m => m[1]);
  const exported = generated.creators.map(c => c.id);
  for (const k of inSource) expect(exported, k).toContain(k);
  expect(exported.filter(k => k.startsWith('fbx_')).length).toBe(174);
  expect(new Set(exported).size).toBe(exported.length);
  expect(generated.creators.filter(c => c.magazine).map(c => c.id).sort())
    .toEqual(['fbmag_aieco', 'fbmag_fedi', 'fbmag_tvguides', 'fbmag_tvnews', 'fbmag_tvplaces', 'fbmag_tvtips']);
  expect(generated.creators.filter(c => c.desk).length).toBe(4);
});

test('a pack carries its creator only: a handle or nothing, never a source label', () => {
  for (const p of generated.packs) expect(p.by, p.id).toMatch(/^(@[A-Za-z0-9_.-]+@[A-Za-z0-9.-]+)?$/);
});

test('handles are @name@flipboard.com (or .social for the desks) and text is plain', () => {
  const people = [...generated.creators, ...generated.accounts];
  for (const p of people) {
    expect(p.handle, p.id).toMatch(HANDLE);
    expect(p.name.length, p.id).toBeGreaterThan(0);
    expect(plain(p.name), p.id).toBe(true);
    expect(plain(p.bio), p.id).toBe(true);
    expect(p.avatar, p.id).toBeTruthy();
  }
  for (const p of generated.packs) {
    expect(plain(p.name) && plain(p.bio) && plain(p.by), p.id).toBe(true);
    for (const h of p.members) expect(h, p.id).toMatch(HANDLE);
    expect(p.members.length, p.id).toBeLessThanOrEqual(25);
    expect(p.total, p.id).toBeGreaterThanOrEqual(p.members.length);
  }
});

test('magazines carry the magazine fields, the curators resolve, and packs list them', () => {
  const mags = generated.accounts.filter(a => a.magazine);
  expect(mags.map(a => a.id).sort()).toEqual(['fbaieco', 'fbfedi', 'fbtvguides', 'fbtvnews', 'fbtvplaces', 'fbtvtips']);
  const ids = new Set(generated.accounts.map(a => a.id));
  for (const a of generated.accounts) {
    expect(a.noFeaturePolicy, a.id).toBe(true);
    if (a.magazine) {
      expect(a.curator || a.curatorHandle, a.id).toBeTruthy();
      if (a.curator) expect(ids.has(a.curator), a.id).toBe(true);
    }
  }
  expect(generated.magazineHandles.sort()).toEqual(mags.map(a => a.handle).sort());
  const members = new Set(generated.packs.flatMap(p => p.members));
  for (const h of generated.magazineHandles) expect(members.has(h), h).toBe(true);
  const packIds = generated.packs.map(p => p.id);
  expect(packIds).toContain('fbdesks');
  expect(packIds.filter(i => i.startsWith('fb_')).length).toBe(34);
  expect(packIds.length).toBe(35);
});

test('avatars never point at another server: initials are drawn, photos are bundled paths', () => {
  for (const p of [...generated.creators, ...generated.accounts]) {
    const a = p.avatar;
    if (a.initials) {
      expect(a.initials, p.id).toMatch(/^[^\s/]{1,3}$/);
      expect(a.bg, p.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(a.fg, p.id).toMatch(/^#[0-9a-f]{6}$/i);
    } else {
      expect(a.media, p.id).toMatch(/^media\/[\w./-]+$/);
    }
  }
  expect(JSON.stringify(generated)).not.toMatch(/https?:\/\//);
});

test('the exporter stops on a repeated id, and the real data has none', () => {
  expect(() => assertUnique('account', [{ id: 'a' }, { id: 'b' }, { id: 'a' }, { id: 'b' }])).toThrow(/duplicate account id.*a, b/);
  expect(() => assertUnique('pack', [{ id: 'a' }, { id: 'b' }])).not.toThrow();
  for (const list of [generated.accounts, generated.creators, generated.packs]) expect(new Set(list.map(x => x.id)).size).toBe(list.length);
});

test('the Flipboard topic packs in Onboarding are all there: 34 unique fb_ ids, accessibility included', () => {
  const ids = [...onboarding.matchAll(/\{ id: "(fb_\w+)"/g)].map(m => m[1]);
  expect(ids.length).toBe(34);
  expect(new Set(ids).size).toBe(34);
  const exported = generated.packs.map(p => p.id);
  for (const id of ids) expect(exported, id).toContain(id);
  const a = generated.packs.find(p => p.id === 'fb_accessibility');
  expect(a.name).toBe('Inclusive & accessible');
  expect(a.members).toEqual(['@StyleCaster@flipboard.com', '@NowYouKnow@flipboard.com']);
  expect(a.total).toBe(2);
});
