# qwerty-apps

Applications for Qwerty, the open social web alternative to Substack built on Emissary and Qwertylicious.

| Folder | What it is |
| --- | --- |
| [`appstore/native/`](appstore/native/) | The native SwiftUI app for iPhone, iPhone Duo, iPad and Mac (Mac Catalyst). Start with its [README](appstore/native/README.md), [PLAN](appstore/native/PLAN.md) and [Duo checklist](appstore/native/DUO.md). |
| [`appstore/`](appstore/) | The App Store web wrapper (Capacitor): `www/index.html` and `www/onboarding.html` with every media file they use. The fallback build. |
| [`playstore/`](playstore/) | The Play Store web wrapper (Capacitor and a Trusted Web Activity manifest), with the same `www/`. |
| [`backups/`](backups/) | Earlier copies of the design pages (October 2026), kept for reference. |

These folders moved here from the Qwerty design project, which keeps only the designs. The `www/` bundles are built from the design pages `AniF7v4.dc.html` and `Onboarding.dc.html`.

## Media licences

The sample media are placeholders under open licences, credited in `appstore/www/media/CREDITS.md`, `appstore/www/media/photos/credits.tsv` and `appstore/native/Qwerty/Resources/Media/CREDITS.md`: Sintel (CC BY, Blender Foundation), LibriSpeech (CC BY 4.0), Kevin MacLeod (CC BY), stock photos via Lorem Picsum (Unsplash licence), and DiceBear avatars (CC0). Replace them with real assets before shipping. The code is GPL-3.0 (see [LICENSE](LICENSE)).
