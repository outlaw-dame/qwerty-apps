# qwerty. — App Store build

**Native SwiftUI app: see [`../../ios/`](../../ios/) (primary).** The web wrapper below is the fallback. Both derive from the PWA in [`../../pwa/`](../../pwa/), which is canonical.

Targets: iPhone, iPad, Mac (Mac Catalyst / "Designed for iPad"), iPhone Duo.

- `www/index.html` — the app, locked to `theme=ios` (Apple Connect-style UI, SF type, glass tab bar). Rebuilt from [`../../pwa/AniF7v4.dc.html`](../../pwa/AniF7v4.dc.html).
- `www/onboarding.html` — first-launch onboarding (Flow B), bundled from [`../../pwa/Onboarding.dc.html`](../../pwa/Onboarding.dc.html) with React and its fonts inside.
- `www/media/` — every photo, avatar, video, GIF, emoji and audio clip the two pages use, with the format siblings (WebP, HEVC/AV1, WebM, ALAC/AAC/Opus). Nothing loads from the network except live data (the joinmastodon.org server list in onboarding).
- Rebuild all of `www/` (and `../playstore/www/`) with the bundle script `build_bundles.py` (see [`../../pwa/NOTES.md`](../../pwa/NOTES.md), Bundles). The script is not in this repository yet.
- `capacitor.config.json` — native shell config (bundle id `social.qwerty.app`).

## Build
1. `npm i @capacitor/core @capacitor/cli @capacitor/ios`
2. `npx cap add ios && npx cap sync ios`
3. Open `ios/App/App.xcworkspace` in Xcode, enable Mac Catalyst for the macOS target, set signing team, archive.

## Notes
- `CapacitorHttp` is on in `capacitor.config.json`: the app’s `fetch` calls go through the native HTTP stack, so the bring-your-own-key AI providers and DeepL (which refuses requests from web pages) work in the app. Requests still go straight from the device to the provider the person chose (Settings → Intelligence; see [`../../pwa/NOTES.md`](../../pwa/NOTES.md), Intelligence).
- Sign in with Mastodon/Bluesky uses ASWebAuthenticationSession ("Wants to Use … to Sign In").
- Paid subscriptions must follow App Store rules (in-app purchase or reader-app entitlement link-out).
- Imagery is stock placeholders (Unsplash via Lorem Picsum; authors and licences in `www/media/CREDITS.md` and `www/media/photos/credits.tsv`); swap in real assets before submission.
