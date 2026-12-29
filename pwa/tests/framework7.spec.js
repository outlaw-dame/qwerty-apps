import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Framework7 is vendored, so nothing checks it against npm at run time. These tests pin what we shipped (the files are the
// ones in the registry's framework7@9.4.0 tarball), keep every page pointing at that one folder, and cover the viewport and
// the web app manifest, which are the two places a Framework7 app on a phone goes wrong quietly.
const pwa = fileURLToPath(new URL('../', import.meta.url));
const F7_DIR = 'vendor/framework7-9.4.0';
const PAGES = ['AniF7v4.dc.html', 'AniF7v4 Newsfeed.dc.html', 'Onboarding.dc.html'];
const F7_PAGES = PAGES.slice(0, 2);
const read = rel => readFileSync(join(pwa, rel), 'utf8');
const sha512 = rel => createHash('sha512').update(readFileSync(join(pwa, rel))).digest('base64');

test.describe('vendored Framework7', () => {
  test('is 9.4.0, byte for byte, and the only Framework7 folder', () => {
    expect(readdirSync(join(pwa, 'vendor')).filter(d => /^framework7-\d/.test(d))).toEqual(['framework7-9.4.0']);
    // Hashes of the minified bundle files in the npm tarball for framework7@9.4.0.
    expect(sha512(F7_DIR + '/framework7-bundle.min.js')).toBe('8qqvAMvK89Mmjb+m0OZzJ6W/w5UKEomUCtk5Dxd+CQtgMHOfzEUF6gbd2AFdcXnbZw9e+u854h+Ottmd3SV7Ew==');
    expect(sha512(F7_DIR + '/framework7-bundle.min.css')).toBe('DlQjoO7l1m9RW2DrbWg8wfcxot2NaNVIJISWhi5PbetgVrQpcJdCuz9D4R+F+Ohphljcc3VulpoenaBqn5H6Ag==');
    expect(existsSync(join(pwa, F7_DIR, 'LICENSE.txt'))).toBe(true);
  });

  test('every page loads that folder and no other Framework7 path', () => {
    for (const p of F7_PAGES) {
      const refs = [...read(p).matchAll(/vendor\/framework7-(?!icons)[^/"']+\/[^"']+/g)].map(m => m[0]);
      expect(refs.sort(), p).toEqual([F7_DIR + '/framework7-bundle.min.css', F7_DIR + '/framework7-bundle.min.js']);
    }
    expect(read('Onboarding.dc.html')).not.toMatch(/vendor\/framework7-\d/);
  });

  test('the running page fetches the 9.4.0 files and starts Framework7 from them', async ({ page }) => {
    const got = [];
    page.on('response', r => { if (r.url().includes('/vendor/framework7-')) got.push(r.status() + ' ' + new URL(r.url()).pathname); });
    await page.goto('/AniF7v4.dc.html?theme=ios&demo=1');
    await page.waitForFunction(() => window.__aniF7 && window.Framework7, null, { timeout: 20000 });
    expect(got).toEqual(expect.arrayContaining(['200 /' + F7_DIR + '/framework7-bundle.min.css', '200 /' + F7_DIR + '/framework7-bundle.min.js']));
    expect(got.filter(g => !g.startsWith('200 ')).length).toBe(0);
  });
});

test.describe('viewport', () => {
  for (const p of PAGES) {
    test(p + ' allows pinch zoom', () => {
      const tag = /<meta name="viewport" content="([^"]*)"/.exec(read(p));
      expect(tag, 'viewport meta').not.toBeNull();
      expect(tag[1]).toMatch(/width=device-width/);
      expect(tag[1]).not.toMatch(/user-scalable\s*=\s*(no|0)/i);
      expect(tag[1]).not.toMatch(/maximum-scale/i);
    });
  }

  for (const p of F7_PAGES) {
    // Without viewport-fit=cover, env(safe-area-inset-*) is always 0, so the tab bar sits under the home indicator.
    test(p + ' extends under the notch so Framework7 safe areas work', () => {
      expect(/<meta name="viewport" content="([^"]*)"/.exec(read(p))[1]).toMatch(/viewport-fit=cover/);
    });
  }
});

test.describe('web app manifest', () => {
  const manifest = () => JSON.parse(read('manifest.webmanifest'));
  const pngSize = rel => { const b = readFileSync(join(pwa, rel)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

  test('is valid for an installable app under /app/', () => {
    const m = manifest();
    expect(m.name).toBeTruthy();
    expect(m.display).toBe('standalone');
    expect(m.scope).toBe('/app/');
    expect(m.start_url.startsWith(m.scope)).toBe(true);
    expect(m.id).toBe('/app/');
    expect(m.theme_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(m.background_color).toMatch(/^#[0-9A-Fa-f]{6}$/);
    // The page the manifest starts must exist inside pwa/ (the app is mounted at /app/).
    expect(existsSync(join(pwa, m.start_url.slice(m.scope.length)))).toBe(true);
  });

  test('icons exist at their stated size, with a 512 any icon and a 512 maskable icon', () => {
    const icons = manifest().icons;
    for (const i of icons) {
      expect(existsSync(join(pwa, i.src)), i.src).toBe(true);
      expect(pngSize(i.src).join('x'), i.src).toBe(i.sizes);
    }
    expect(icons.some(i => i.sizes === '512x512' && i.purpose === 'any')).toBe(true);
    expect(icons.some(i => i.sizes === '192x192' && i.purpose === 'any')).toBe(true);
    expect(icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  });

  test('every page links it and the server sends the right type', async ({ request }) => {
    for (const p of PAGES) expect(read(p), p).toMatch(/<link rel="manifest" href="manifest\.webmanifest">/);
    const res = await request.get('/manifest.webmanifest');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('application/manifest+json');
  });

  test('there is no service worker, so the app is not offline-installable yet', () => {
    for (const p of PAGES) expect(read(p), p).not.toMatch(/serviceWorker\.register/);
  });
});
