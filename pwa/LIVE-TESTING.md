# Live testing the onboarding against an Emissary server

`Onboarding.dc.html` normally runs on demo data. Add `live=<server address>` and three steps use a real Emissary server instead. Without `live=` nothing changes.

| Step | What it shows | Calls |
| --- | --- | --- |
| Interests / topics | Nothing new on screen. After you agree to follow hashtags, each chosen topic is followed. | `POST /api/v1/tags/:name/follow` once per topic |
| Collections | Starter packs from the server. Remote packs credit their source and link to it. Language and topic show on each card. | `GET /api/v1/emissary/starter_packs?limit=20`, then `POST /api/v1/accounts/:id/follow` per member, `POST /api/v1/accounts/:id/unfollow` to undo one (there is no follow-all call, so "Follow all" sends one request per member) |
| Creators / People (and Your feed in Flow B) | Suggested accounts with the reason, who recommended them, and featured, pinned and listed counts. The X dismisses one. | `GET /api/v2/suggestions?include_interests=true&limit=20`, `POST /api/v1/accounts/:id/follow`, `POST /api/v1/accounts/:id/unfollow`, `DELETE /api/v1/suggestions/:id` |

If a call fails after three tries, or the server has nothing to suggest, that list falls back to the demo data with a "Demo data" label and a Retry button in the bar at the top. Retries (timeouts, network errors, 429, 5xx) wait with a doubling, jittered delay. The page believes the relationship the server returns. `requested: true` shows "Requested", `following: true` shows "Following", and neither goes back to "Follow". Emissary answers a follow with `requested: true` for a locked account and for a remote account that has not accepted yet. Pressing "Following" or "Requested" calls unfollow, which also cancels a pending request. Unfollow is safe to repeat, so Retry after a failure is fine.

## 1. Same origin (needed for follow and dismiss)

Emissary refuses browser requests that change data when they come from a different origin (`middleware.CrossOriginProtection` in `server.go`), and its CORS setup allows only GET. A page served from anywhere else can read lists but its follow, hashtag and dismiss calls fail. The proxy in `tests/` puts the page and the API on one origin:

```sh
cd pwa/tests && npm ci
TARGET=https://your-dev-server.example PORT=8787 node live-proxy.mjs
```

It serves `pwa/` and passes only `/api/` on to `TARGET`, dropping cookies and the origin headers. A path with a dot segment (`/api/../oauth/token`, or the same percent-encoded) is refused with a 400, even if it would resolve back inside `/api/`. It listens on 127.0.0.1 only. `TARGET` may be `http://localhost:8080` for a local Emissary. (Alternatively serve the page from Emissary's own origin.)

## 2. Get an access token

These steps follow Emissary's routes (`POST /api/v1/apps` in toot-echo, `/oauth/authorize` and `/oauth/token` in `server.go`, `handler/oauth-server.go`). Use the real Emissary address, not the proxy, because you sign in there.

Register an app. `read write` covers every call above: `read` for the two lists, `write` for follows, hashtags and dismissal (it includes `write:follows` and `write:accounts`). `follow` is accepted but grants nothing in Emissary: the follow and hashtag routes ask for `write:follows`, which only `write` or `write:follows` satisfies (toot-echo `verifyScope`).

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

The token must belong to a person. On the suggestions and starter pack routes (`handler/mastodon/suggestions.go`, `starter_packs.go`) an app-only token is refused with 422. Emissary does not apply that check on the follow and hashtag routes, so there such a token fails in some other way, and the page reports whatever status comes back.

## 3. Open the page

```
http://localhost:8787/Onboarding.dc.html?flow=a&theme=ios&live=http://localhost:8787
```

The first time a tab uses a server, the bar at the top shows its full address and asks "Yes, use this server". Nothing is sent, and a token from the link or the field is not used, until you confirm. Check that the address is the server you meant, because the token goes there. (A link with `live=` set to someone else's server is the way a token would leak.) The choice lasts for that tab only. Then paste the token into the bar and press Connect. You can also put it in the address fragment, `...#token=<token>`, which the page reads and removes at once. A token in the query string is ignored and removed. If the server answers 401 or 403, the page deletes the saved token, drops the live lists back to demo data and shows the token field again with a message. Paste a new token to go on. The token is kept in `sessionStorage` for the tab only and is never logged or put in a URL.

`live` must be https, or http for localhost. Add `&step=topics`, `packs`, `creators` or `people` to jump to a step (Flow B: `interests`, `feed`).

## 4. What to check

1. **Interests.** Pick topics, Continue, agree to follow hashtags. The bar reads "Followed N hashtags." Check `GET /api/v1/followed_tags`. Decline instead and nothing is followed. The server stops at 100 followed hashtags (422), and the bar says so.
2. **Collections.** Packs come from the server, matched to the hashtags you just followed. Remote packs show "Open on <site>". "See who's in it" lists members; Follow sends one request each.
3. **Creators and people.** Each row shows the server's reason, and counts of collections, pins and directories. X removes it for good (`DELETE /api/v1/suggestions/:id`). Emissary answers 200 even for an account that is already dismissed or unknown. The page also counts a 404 as done, because a retry after a lost answer should not look like a failure. Follow shows Following, or Requested.
4. **Locked account and cancel.** Follow an account that approves followers by hand. The button reads "Requested" (its accessible name adds "press to cancel the request"). Press it: the page calls `POST /api/v1/accounts/:id/unfollow`, the button goes back to "Follow", and the request is gone from that account's follow requests. Follow again and it is requested again.
5. **Unfollow.** Follow an open account, then press "Following". The button goes back to "Follow". In a collection, unfollowing one member also turns "Following all" back into "Follow all". If the call fails the button shows "Retry" and the follow is kept until the retry works.
6. **Failure.** Stop the server or revoke the token. Lists fall back to demo data with a label, and Retry loads them again.

## What was checked against Emissary

Read from the code, not run against a live server:

- Suggestions and starter packs need `read` or `read:accounts`, dismissal needs `write` or `write:accounts`. A wrong scope is a 403, a token with no person behind it is a 422, no Bearer header is a 401.
- The follow and hashtag routes go through toot-echo. A missing scope there comes back as 401 (not 403), which the page handles the same way.
- A dismissal of an unknown or already dismissed account is a 200 with `{}`.

## Not wired yet

The iOS app (`ios/`) and the store wrappers (`wrappers/`) do not use live mode. This works in the PWA only.

## Automated checks

```sh
cd pwa/tests && npm ci && npx playwright test --project=chromium
```

These run against mocked routes, offline, and cover the demo path, token handling, retries, fallback, escaping and the dev proxy.
