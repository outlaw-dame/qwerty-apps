# qwerty-apps

Applications for Qwerty, the open social web alternative to Substack built on Emissary and Qwertylicious.

## Layout

| Folder | What it is |
| --- | --- |
| [`pwa/`](pwa/) | **The canonical app.** The progressive web app source: `AniF7v4.dc.html` (the app), `AniF7v4 Newsfeed.dc.html` (the Newsfeed variant), `Onboarding.dc.html` (first-run flow), the page runtime `support.js`, `vendor/`, `media/`, the design-system CSS, and the design notes in [`NOTES.md`](pwa/NOTES.md). See its [README](pwa/README.md). |
| [`ios/`](ios/) | The native SwiftUI app for iPhone, iPhone Duo, iPad and Mac (Mac Catalyst), ported from the PWA. Start with its [README](ios/README.md), [PLAN](ios/PLAN.md) and [Duo checklist](ios/DUO.md). |
| [`wrappers/appstore/`](wrappers/appstore/) | The App Store web wrapper (Capacitor): `www/index.html` and `www/onboarding.html` with every media file they use. The fallback build for Apple platforms. |
| [`wrappers/playstore/`](wrappers/playstore/) | The Play Store web wrapper (Capacitor and a Trusted Web Activity manifest), with its own `www/` (`index.html`, `onboarding.html` and media). |
| [`backups/`](backups/) | Earlier copies of the design pages (October 2026), kept for reference. |

## The PWA is canonical

Everything else derives from `pwa/`. Change behaviour, content and design there first, then carry the change to the other builds:

- `wrappers/*/www/index.html` and `wrappers/*/www/onboarding.html` are bundles **built from** `pwa/AniF7v4.dc.html` and `pwa/Onboarding.dc.html` (the App Store build locked to `theme=ios`, the Play Store build to `theme=md`). The bundle script is not in this repository yet, so the bundles are checked in as built.
- `ios/` is **ported from** the PWA by hand: native screens reuse the PWA's content and structure, and only the chrome is stock Apple. Its `Resources/sample.json` and `Resources/Media` are exported from the PWA's data and media.

These folders moved here from the Qwerty design project, which keeps only the designs.

## Media licences

The sample media are placeholders under open licences, credited in `pwa/media/CREDITS.md` and `pwa/media/photos/credits.tsv` (copied into `wrappers/appstore/www/media/`), and in `ios/Qwerty/Resources/Media/CREDITS.md`: Sintel (CC BY, Blender Foundation), LibriSpeech (CC BY 4.0), Kevin MacLeod (CC BY), stock photos via Lorem Picsum (Unsplash licence), and DiceBear avatars (CC0). Replace them with real assets before shipping. The code is GPL-3.0 (see [LICENSE](LICENSE)).
