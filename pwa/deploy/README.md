# Deploy files

These two files tell iOS and Android that the qwerty. apps may open `https://qwerty.social/app/oauth/callback.html`. That is the address the server sends a person back to after sign-in, so the app can take it instead of the browser.

Both files hold placeholders that start with `REPLACE_`. They are not valid until the owner fills them in. Copy them out of this folder, do not serve this folder as it is.

## What to fill in

| Placeholder | Where | Where to find it |
| --- | --- | --- |
| `REPLACE_APPLE_TEAM_ID` | `apple-app-site-association` (twice) | Apple Developer account, Membership. Ten characters. |
| `social.qwerty.app` | `apple-app-site-association` (twice) | The bundle id in `ios/project.yml`. Change it only if the app ships under another one. |
| `REPLACE_ANDROID_PACKAGE_NAME` | `assetlinks.json` | `packageId` in `wrappers/playstore/twa-manifest.json`. |
| `REPLACE_SHA256_CERT_FINGERPRINT` | `assetlinks.json` | The release signing certificate. With Play App Signing, copy it from Play Console, App integrity, App signing key certificate. Add a second entry for a separate upload key if you test with one. |

## How to serve them

- At `https://qwerty.social/.well-known/apple-app-site-association` (no file extension) and `https://qwerty.social/.well-known/assetlinks.json`.
- With `Content-Type: application/json`.
- With no redirect on the way. Apple and Google both refuse a redirected file.
- Emissary has no route for these two names, so the reverse proxy or CDN in front of it has to answer them. It has to serve `/app/*` as well. See `NOTES.md`, "Where the app is served".

## Before you publish the Android app

`assetlinks.json` uses `delegate_permission/common.handle_all_urls`, and Digital Asset Links work for a whole domain, not a folder. Once it is live, Android can offer to open any `https://qwerty.social/...` link in the Play app, not only links under `/app`. The TWA starts at `/app/AniF7v4.dc.html`, so links to member pages and the Emissary web UI could end up in the app too. Test a profile link and a `/signin` link on a device with the release build before you publish, and tell the owner if the app takes them. The Apple file does not have this problem: it claims only `/app/oauth/callback.html`.

## Checking

After the files are live, `curl -sI https://qwerty.social/.well-known/apple-app-site-association` should show 200 and `application/json`. Apple caches the file through its CDN, so a change can take a day to reach phones. For Android, the Digital Asset Links tester in Google's documentation reads `assetlinks.json` for you.

## Header files

`Caddyfile.snippet`, `nginx.conf.snippet` and `_headers` set the Content-Security-Policy and the other security headers for the app. Do not edit them by hand. Change `headers.mjs`, run `node deploy/headers.mjs` from `pwa/`, and commit all four files; the tests fail if they disagree. `NOTES.md`, "Host headers", says what each rule is for and what is still permissive.

- Caddy: paste the block into the qwerty.social site. It mounts `pwa/` at `/app`, gives files without a rule a default policy, and answers 404 for `tests/`, `deploy/`, dot files and file types the app does not use.
- nginx: the four `map` blocks go in `http {}`, the commented `location` into the server (its `if ($qwerty_refused)` line is what returns the 404).
- Netlify or Cloudflare Pages: publish `pwa/` as the site root (without `deploy/`, `tests/`, `node_modules/` and the `.md` files, because `_headers` can neither refuse a path nor set a default for unlisted ones) and put `_headers` in it. The proxy in front of qwerty.social then maps `/app/*` onto that site.

