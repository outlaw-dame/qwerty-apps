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


## Cloudflare Worker

`cloudflare/` serves the app at `https://qwerty.social/app/` and the two association files from Cloudflare's edge, in front of Emissary. Nothing in this folder has been deployed yet. It needs a Cloudflare account, and the code was only run locally (tests, `wrangler deploy --dry-run` and `wrangler dev --local`).

What it does:

- Four routes reach the Worker: `qwerty.social/app`, `qwerty.social/app/*`, `/.well-known/apple-app-site-association` and `/.well-known/assetlinks.json`. Every other path goes to Emissary as before.
- `/app/` (and `/app/index.html`) serve the entry page `index.html`. Assets run with `html_handling: none`, so the Worker maps exactly `/app/` to `/index.html` itself. Caddy and nginx pick `index.html` for a folder on their own, and `headers.mjs` lists `/` next to `/index.html` so that case gets the same headers.
- `/app` answers 308 to `/app/` and keeps the query string. `/app/*` takes GET and HEAD only (405 with `Allow: GET, HEAD` otherwise).
- Files come from Workers Static Assets with the headers from `headers.mjs`. A path that is unknown, private (`tests/`, `deploy/`, `node_modules/`, dot files), has an unlisted extension or looks like traversal (encoded dots or slashes, `//`, backslash, NUL) gets a 404 with the locked-down default headers.
- Nothing the Worker reads as `/app/*` is ever sent on to Emissary, not even when the asset store fails (that returns 500). One edge case is by design: the URL parser folds dot segments before the Worker sees the path, so `/app/%2e%2e/foo` becomes `/foo`. That is outside `/app`, so it falls through to Emissary like any other path and never serves a file from the app. Whether Cloudflare matches the route on the raw or the normalized path was not checked offline; either way the result is a 404 from the Worker or whatever Emissary answers for `/foo`.
- The association files are `application/json`, never redirected, cached for 5 minutes. A file whose placeholders are not all filled in is not published and answers 404.

The header table is generated from `headers.mjs` by `build-cloudflare.mjs`, so Caddy, nginx, `_headers` and the Worker cannot drift apart. Change `headers.mjs`, run `node deploy/headers.mjs` from `pwa/`, and the next build picks it up.

### Deploy, step by step

1. **DNS.** In the Cloudflare dashboard, the `qwerty.social` record that points at Emissary must be proxied (orange cloud). Worker routes only run for proxied traffic. A grey-cloud record skips the Worker and `/app/` would hit Emissary directly.
2. **API token.** My Profile, API Tokens, Create Custom Token, with exactly these permissions and no others:
   - Account, Workers Scripts, Edit (limited to the one account)
   - Zone, Workers Routes, Edit (limited to the `qwerty.social` zone)
3. **Repository secrets** (Settings, Secrets and variables, Actions, Secrets): `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.
4. **Repository variables** (same page, Variables): `QWERTY_APPLE_TEAM_ID` (ten uppercase letters or digits), `QWERTY_ANDROID_PACKAGE_NAME` (for example `social.qwerty.app`) and `QWERTY_ANDROID_CERT_SHA256` (32 colon-separated hex pairs). See "What to fill in" above for where each comes from. They are optional for the first deploy: if one is unset, the app still deploys, the workflow prints a warning, and the association file that needs it answers 404 until it is set (redeploy after setting it). A variable that is set but malformed fails the build before anything is uploaded.
5. **Environment (recommended).** The deploy job runs in a GitHub environment named `production`. GitHub creates it on the first run. In Settings, Environments, production, add required reviewers and limit deployment branches to `main`, so a change to the workflow cannot ship without someone approving it. Secrets can live there instead of at repository level. Until you add reviewers the job runs without approval.
6. **Deploy.** Merge to `main`. The workflow `.github/workflows/deploy-cloudflare.yml` runs the tests and deploys, but only when `CLOUDFLARE_API_TOKEN` exists. Deploys run one at a time and are never cancelled part way, so a second push waits for the first. `CLOUDFLARE_ACCOUNT_ID` is only handed to wrangler when the secret has a value. To deploy by hand instead, from `pwa/deploy/cloudflare`:

   ```sh
   npm ci
   export CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=...
   export QWERTY_APPLE_TEAM_ID=... QWERTY_ANDROID_PACKAGE_NAME=... QWERTY_ANDROID_CERT_SHA256=...
   npm run deploy          # deploys the app, leaves out an association file whose values are not all set
   npm run deploy:strict   # the same, but stops before uploading if any of the three values is missing
   ```

The manual deploy needs `npm run deploy` or `deploy:strict`, not both. Other scripts in `cloudflare/`: `npm test` (Node tests, no network), `npm run build`, `npm run dry-run` (bundles and checks the config, needs no credentials) and `npm run smoke` (runs the Worker with the real Static Assets binding in `wrangler dev --local`); it stops wrangler and workerd when it finishes and exits non-zero if a test fails).

### Check it after deploying

```sh
curl -sI https://qwerty.social/app/Onboarding.dc.html   # 200, Content-Security-Policy, X-Frame-Options: SAMEORIGIN
curl -sI https://qwerty.social/app                      # 308, location: /app/
curl -sI 'https://qwerty.social/app?x=1'                # 308, location: /app/?x=1
curl -si -X POST https://qwerty.social/app/support.js   # 405, allow: GET, HEAD
curl -sI https://qwerty.social/app/tests/headers.spec.js  # 404
curl -sI https://qwerty.social/.well-known/apple-app-site-association  # 200, content-type: application/json, no redirect
curl -sI https://qwerty.social/.well-known/assetlinks.json             # 200, content-type: application/json
curl -sI https://qwerty.social/signin                   # still answered by Emissary
```

Range requests need a check in production after the first deploy. Safari will not play a `<video>` unless the server answers byte ranges with 206. In `wrangler dev --local`, a range request for an mp4 came back as 200 with the whole file and no `Content-Range`, so the local runtime does not prove anything here. The Worker forwards `Range` and passes 206 and 416 through, so the result depends on the Static Assets binding. Run:

```sh
curl -s -o /dev/null -D - -r 0-9 https://qwerty.social/app/media/video/flower.mp4
# expect: HTTP/2 206, content-range: bytes 0-9/<size>, accept-ranges: bytes
```

If it answers 200 with the full file, Safari video playback is broken in production. Do not treat the deploy as finished until this returns 206.

### Roll back

Delete the four routes (Cloudflare dashboard, `qwerty.social`, Workers Routes) or run `npx wrangler delete` in `pwa/deploy/cloudflare`. Traffic then goes straight to Emissary again, which has no `/app/` route, so `/app/` returns to whatever Emissary answers for it.
