# qwerty. — Play Store build

Targets: Android phones, tablets, foldables (Pixel Fold, Galaxy Z Fold), ChromeOS.

- `www/index.html` — the app, locked to `theme=md` (Material 3 Expressive, Roboto Flex, nav rail / list-detail on foldables). Rebuilt from [`../../pwa/AniF7v4.dc.html`](../../pwa/AniF7v4.dc.html), the canonical PWA.
- `capacitor.config.json` — native shell config (package `social.qwerty.app`).
- `twa-manifest.json` — alternative Trusted Web Activity build (Bubblewrap) if the PWA is hosted at qwerty.social.

## Build (Capacitor)
1. `npm i @capacitor/core @capacitor/cli @capacitor/android`
2. `npx cap add android && npx cap sync android`
3. Open `android/` in Android Studio, build a signed App Bundle (.aab).

## Build (TWA)
The hosted app lives at `https://qwerty.social/app/` (see `../../pwa/NOTES.md`, "Where the app is served"), and `twa-manifest.json` starts there. Run `npx @bubblewrap/cli init` with this manifest, then `bubblewrap build`. Android only opens it as a trusted app when `https://qwerty.social/.well-known/assetlinks.json` is live; the template and what to fill in are in `../../pwa/deploy/README.md`.

## Notes
- `CapacitorHttp` is on in `capacitor.config.json`: the app’s `fetch` calls go through the native HTTP stack, so the bring-your-own-key AI providers and DeepL (which refuses requests from web pages) work in the app. Requests still go straight from the device to the provider the person chose (Settings → Intelligence; see [`../../pwa/NOTES.md`](../../pwa/NOTES.md), Intelligence).
- Sign-in OAuth opens in a Custom Tab.
- Paid subscriptions must follow Play billing policy.
- Imagery is stock placeholders; swap in real assets before submission.
