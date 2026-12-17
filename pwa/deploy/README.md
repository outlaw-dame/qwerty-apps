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

## Checking

After the files are live, `curl -sI https://qwerty.social/.well-known/apple-app-site-association` should show 200 and `application/json`. Apple caches the file through its CDN, so a change can take a day to reach phones. For Android, the Digital Asset Links tester in Google's documentation reads `assetlinks.json` for you.
