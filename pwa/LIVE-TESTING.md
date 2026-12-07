# Live testing the onboarding against an Emissary server

`Onboarding.dc.html` normally runs on demo data. Add `live=<server address>` and three steps use a real Emissary server instead. Without `live=` nothing changes.

| Step | What it shows | Calls |
| --- | --- | --- |
| Interests / topics | Nothing new on screen. After you agree to follow hashtags, each chosen topic is followed. | `POST /api/v1/tags/:name/follow` once per topic |
| Collections | Starter packs from the server. Remote packs credit their source and link to it. Language and topic show on each card. | `GET /api/v1/emissary/starter_packs?limit=20`, then `POST /api/v1/accounts/:id/follow` per member (there is no follow-all call, so "Follow all" sends one request per member) |
| Creators / People (and Your feed in Flow B) | Suggested accounts with the reason, who recommended them, and featured, pinned and listed counts. The X dismisses one. | `GET /api/v2/suggestions?include_interests=true&limit=20`, `POST /api/v1/accounts/:id/follow`, `DELETE /api/v1/suggestions/:id` |

If a call fails after three tries, or the server has nothing to suggest, that list falls back to the demo data with a "Demo data" label and a Retry button in the bar at the top. Retries (timeouts, network errors, 429, 5xx) wait with a doubling, jittered delay. A follow shows "Requested" when the server says the request is pending. Emissary's follow answer does not set `requested` today, so against Emissary you will see "Following".

## 1. Same origin (needed for follow and dismiss)

Emissary refuses browser requests that change data when they come from a different origin (`middleware.CrossOriginProtection` in `server.go`), and its CORS setup allows only GET. A page served from anywhere else can read lists but its follow, hashtag and dismiss calls fail. The proxy in `tests/` puts the page and the API on one origin:

```sh
cd pwa/tests && npm ci
TARGET=https://your-dev-server.example PORT=8787 node live-proxy.mjs
```

It serves `pwa/` and passes only `/api/` on to `TARGET`, dropping cookies and the origin headers. It listens on 127.0.0.1 only. `TARGET` may be `http://localhost:8080` for a local Emissary. (Alternatively serve the page from Emissary's own origin.)

## 2. Get an access token

These steps follow Emissary's routes (`POST /api/v1/apps` in toot-echo, `/oauth/authorize` and `/oauth/token` in `server.go`, `handler/oauth-server.go`). Use the real Emissary address, not the proxy, because you sign in there.

Register an app. `read write` covers every call above: `read` for the two lists, `write` for follows, hashtags and dismissal (it includes `write:follows` and `write:accounts`). `follow` is accepted but grants nothing in Emissary.

```sh
curl -s -X POST https://your-dev-server.example/api/v1/apps \
  -d client_name='Qwerty onboarding test' \
  -d redirect_uris='urn:ietf:wg:oauth:2.0:oob' \
  -d scopes='read write'
```

Copy `client_id` from the answer. Then, in a browser where you are signed in to that server, open:

```
https://your-dev-server.example/oauth/authorize?response_type=token&client_id=CLIENT_ID&redirect_uri=urn:ietf:wg:oauth:2.0:oob&scope=read%20write
```

Approve it. The next page is blank, and **the access token is its tab title**. Copy it. (`response_type=token` needs no client secret. To skip the copy step, register `redirect_uris` as the full page address, for example `http://localhost:8787/Onboarding.dc.html?live=http://localhost:8787`, and use that as `redirect_uri`. The token then arrives in the address fragment and the page removes it.)

The token must belong to a person. An app-only token is refused with 422.

## 3. Open the page

```
http://localhost:8787/Onboarding.dc.html?flow=a&theme=ios&live=http://localhost:8787
```

Paste the token into the bar at the top and press Connect. You can also put it in the address fragment, `...#token=<token>`, which the page reads and removes at once. A token in the query string is ignored and removed. The token is kept in `sessionStorage` for the tab only and is never logged or put in a URL.

`live` must be https, or http for localhost. Add `&step=topics`, `packs`, `creators` or `people` to jump to a step (Flow B: `interests`, `feed`).

## 4. What to check

1. **Interests.** Pick topics, Continue, agree to follow hashtags. The bar reads "Followed N hashtags." Check `GET /api/v1/followed_tags`. Decline instead and nothing is followed. The server stops at 100 followed hashtags (422), and the bar says so.
2. **Collections.** Packs come from the server, matched to the hashtags you just followed. Remote packs show "Open on <site>". "See who's in it" lists members; Follow sends one request each.
3. **Creators and people.** Each row shows the server's reason, and counts of collections, pins and directories. X removes it for good (`DELETE /api/v1/suggestions/:id`). Follow shows Following, or Requested.
4. **Failure.** Stop the server or revoke the token. Lists fall back to demo data with a label, and Retry loads them again.

## Not wired yet

The iOS app (`ios/`) and the store wrappers (`wrappers/`) do not use live mode. This works in the PWA only.

## Automated checks

```sh
cd pwa/tests && npm ci && npx playwright test --project=chromium
```

These run against mocked routes, offline, and cover the demo path, token handling, retries, fallback, escaping and the dev proxy.
