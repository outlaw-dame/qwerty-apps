# Live testing the onboarding against an Emissary server

`Onboarding.dc.html` has three ways to run:

- **Production (no query).** The guided onboarding. qwertysns.com is the only server. The person signs in or creates an account on qwertysns.com with OAuth 2 (authorization code, PKCE S256) and the page gets an access token for `read write`. There is no token field and no Connect button. See "Production sign-in" below.
- **Demo (`?demo=1`, `step=`, `frame=1`, `embed=1`).** The design on sample data. No server calls.
- **Developer mode (`?live=<server address>`).** Sections 1 to 4 below describe this mode: you paste an access token for any Emissary server you control. It is for testing against a dev server and is **not what people use**. It shows a "Developer mode: token paste. Not used in production." line. Without `?live=` none of it is reachable.

In production and developer mode the same three steps use real data. Without `live=` and without signing in they show demo data.

| Step | What it shows | Calls |
| --- | --- | --- |
| Interests / topics | Nothing new on screen. After you agree to follow hashtags, each chosen topic is followed. | `POST /api/v1/tags/:name/follow` once per topic |
| Collections | Starter packs from the server. A pack card shows its creator, language and topic, with no source name or link; the source of remote packs is credited in Settings > About > Data sources & credits. | `GET /api/v1/emissary/starter_packs?limit=20`, then `POST /api/v1/accounts/:id/follow` per member, `POST /api/v1/accounts/:id/unfollow` to undo one (there is no follow-all call, so "Follow all" sends one request per member) |
| Creators / People (and Your feed in Flow B) | Suggested accounts with the reason, who recommended them, and featured, pinned and listed counts. A staff pick says so ("Staff pick on <server>"). The X dismisses one. | `GET /api/v2/suggestions?include_interests=true&limit=20`, `POST /api/v1/accounts/:id/follow`, `GET /api/v1/accounts/relationships` (the follow-up check), `POST /api/v1/accounts/:id/unfollow`, `DELETE /api/v1/suggestions/:id` |

If a call fails after three tries, or the server has nothing to suggest, that list falls back to the demo data with a "Demo data" label and a Retry button in the bar at the top. Retries (timeouts, network errors, 429, 5xx) wait with a doubling, jittered delay. The page believes the relationship the server returns. `requested: true` shows "Requested", `following: true` shows "Following", and neither goes back to "Follow". Emissary answers every ActivityPub follow with `requested: true`, even for an open local account, because the other side's Accept arrives a moment later. So after a request the page asks `GET /api/v1/accounts/relationships?id[]=<id>` again, about 1, 2, 4 and 8 seconds later with some jitter, and moves the row to "Following" as soon as the server says `following: true`. A check is dropped if the person pressed the button in the meantime, if the token is gone or the page is closed. After the fourth check the row stays "Requested", which is right for a locked account. Pressing "Following" or "Requested" calls unfollow, which also cancels a pending request. Unfollow is safe to repeat, so Retry after a failure is fine.

## Production sign-in

The browser app now uses qwertysns.com for authorization, token exchange and API calls. Accounts on qwerty.social are separate. Users must sign in again with an existing account on the new server. Never forward a previous token or copy credentials between servers. Leave registration closed during acceptance.

Before rollout, open /app/ in a clean browser. Check the sign-in form, cancellation and return with a test member, then verify refresh, a second tab, sign-out and the absence of credentials in URLs and logs. Use disposable data for write tests. A successful Worker deployment alone cannot establish that the server accepted a sign-in.

The page is a public client. Its `client_id` is the address of `pwa/oauth/client.json` as served next to the page, and Emissary fetches that document at the consent screen, so nothing is registered and no secret is involved. The flow, step by step:

1. Get started goes to `https://qwertysns.com/register?next=...`, which returns to the authorize request below once the account exists. I already have an account opens `https://qwertysns.com/signin?next=...`. The form returns to `/oauth/authorize` with `response_type=code`, `scope=read write`, `state`, a PKCE S256 `code_challenge` and the page's own address as `redirect_uri`.
2. If the person is signed out, Emissary shows its own sign-in page and then the consent screen. The page never sees a password.
3. Emissary sends the browser back with `code`, `state` and `iss`. The page checks `state` and `iss`, removes them from the address bar, and trades the code at `POST /oauth/token` (one form POST, no custom headers, so no preflight). The access token is kept in `sessionStorage` for the tab. If the server issues a refresh token and storage is available, the app keeps the token pair in `localStorage` for up to 60 days of inactivity. Other pages on this origin can access that storage. Test only with a dedicated member and never paste storage contents into reports.
4. App sign-out calls `POST /oauth/revoke` and clears local tokens. Verify the separate server cookie session independently on shared devices.

To try it, the page has to be on https, or on localhost or 127.0.0.1 so that Emissary can fetch the client document from it. In production the page is served at `https://qwertysns.com/app/` and `oauth/client.json` already names those addresses; the `client_id` inside the file must be the exact address it is fetched from and each `redirect_uris` entry an exact return address. Create account goes to `/register?next=<the authorize request>` first. More in `NOTES.md`, "Guided onboarding (production)".

Checks that need no server: `tests/oauth-core.spec.js` (the exchange against a mock that checks PKCE the way Emissary does) and `tests/guided-production.spec.js` (the steps around it, with `page.route` standing in for qwertysns.com).

**Against a real Emissary.** The page's instance is fixed to `https://qwertysns.com`, so to point it at a local Emissary you need a copy of the page with `QWERTY_CONFIG.instance` set to the local address (for example `http://localhost:8080`) and a copy of `oauth/client.json` naming the address that copy is served from. Do not commit either. Create a user with a password through Emissary's admin and password-reset forms, since a default local server has no sign-up. Then walk through sign-in, consent, the return, a deny, a revoke (`POST /oauth/revoke`) and a reload. What happened on 16 Dec 2026 is in `NOTES.md`. One result matters for anyone testing this: **a POST from the page to Emissary on another origin is refused with 403**, so follow and unfollow only work when the page is served from the same origin as Emissary (section 1). Reads work.

## 1. Same origin (needed for follow and dismiss; developer mode and real-server checks)

Emissary refuses browser requests that change data when they come from a different origin (`middleware.CrossOriginProtection` in `server.go`), and its CORS setup allows only GET. A page served from anywhere else can read lists but its follow, hashtag and dismiss calls fail. The proxy in `tests/` puts the page and the API on one origin:

```sh
cd pwa/tests && npm ci
TARGET=https://your-dev-server.example PORT=8787 node live-proxy.mjs
```

It serves `pwa/` and passes only `/api/` on to `TARGET`, dropping cookies and the origin headers. A path with a dot segment (`/api/../oauth/token`, or the same percent-encoded) is refused with a 400, even if it would resolve back inside `/api/`. It listens on 127.0.0.1 only. `TARGET` may be `http://localhost:8080` for a local Emissary. (Alternatively serve the page from Emissary's own origin.)

## 2. Get an access token (developer mode only)

Production uses sign-in instead. Pasting a token is for testing against a dev server.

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

## 3. Open the page (developer mode)

```
http://localhost:8787/Onboarding.dc.html?flow=a&theme=ios&live=http://localhost:8787
```

The first time a tab uses a server, the bar at the top shows its full address and asks "Yes, use this server". Nothing is sent, and a token from the link or the field is not used, until you confirm. Check that the address is the server you meant, because the token goes there. (A link with `live=` set to someone else's server is the way a token would leak.) The choice lasts for that tab only. Then paste the token into the bar and press Connect. You can also put it in the address fragment, `...#token=<token>`, which the page reads and removes at once. A token in the query string is ignored and removed. If the server answers 401 or 403, the page deletes the saved token, drops the live lists back to demo data and shows the token field again with a message. Paste a new token to go on. The token is kept in `sessionStorage` for the tab only and is never logged or put in a URL.

`live` must be https, or http for localhost. Add `&step=topics`, `packs`, `creators` or `people` to jump to a step (Flow B: `interests`, `feed`).

## 4. What to check

1. **Interests.** Pick topics, Continue, agree to follow hashtags. The bar reads "Followed N hashtags." Check `GET /api/v1/followed_tags`. Decline instead and nothing is followed. The server stops at 100 followed hashtags (422), and the bar says so.
2. **Collections.** Packs come from the server, matched to the hashtags you just followed. Cards show the creator only (no source or link; fedidevs is credited in Settings > About). "See who's in it" lists members; Follow sends one request each.
3. **Creators and people.** Each row shows the server's reason, and counts of collections, pins and directories. X removes it for good (`DELETE /api/v1/suggestions/:id`). Emissary answers 200 even for an account that is already dismissed or unknown. The page also counts a 404 as done, because a retry after a lost answer should not look like a failure. Follow shows Following, or Requested.
4. **Locked account and cancel.** Follow an account that approves followers by hand. The button reads "Requested" (its accessible name adds "press to cancel the request"). Press it: the page calls `POST /api/v1/accounts/:id/unfollow`, the button goes back to "Follow", and the request is gone from that account's follow requests. Follow again and it is requested again.
5. **Unfollow.** Follow an open account, then press "Following". The button goes back to "Follow". In a collection, unfollowing one member also turns "Following all" back into "Follow all". If the call fails the button shows "Retry" and the follow is kept until the retry works.
6. **Failure.** Stop the server or revoke the token. Lists fall back to demo data with a label, and Retry loads them again.

## The Newsfeed (home timeline and saved collections)

`AniF7v4 Newsfeed.dc.html` takes the same `live=` address, token rules and confirmation as the onboarding (both share `live-core.js`). The token needs the scopes **read** (the timeline) and **write** (save and unsave).

```
http://localhost:8787/AniF7v4%20Newsfeed.dc.html?theme=ios&live=http://localhost:8787
```

The **Subscriptions** tab then shows `GET /api/v1/emissary/timelines/home?limit=20&segment=subscriptions`, which is the part of the home timeline that For You leaves out (publication posts and saved Collections). If that route answers 404 (an older Emissary) the page uses `GET /api/v1/timelines/home?limit=20` instead, with no segment and no labels. The next page keeps `segment=subscriptions`; any other segment value in a `Link` header is refused. A failure after three tries, a 401 or 403, or an empty timeline is handled as in the onboarding: "Demo data" with Retry, token removed and asked for again, or an empty-feed message. A 403 on save or unsave only shows the missing-scope message: the token still reads, so it is kept. A save that fails with a 401 for an old token, after a new one was pasted, is ignored.

The **For You** tab loads when you first open it, never at page load and never before the server is confirmed and a token exists. The scopes are the same (**read** is enough for this call).

| Tab | Call | When |
| --- | --- | --- |
| Subscriptions | `GET /api/v1/emissary/timelines/home?limit=20&segment=subscriptions`, then the `Link` rel=next path | page load, once confirmed and signed in |
| For You | `GET /api/v1/emissary/timelines/for_you?limit=20`, then the `Link` rel=next path | first time the tab is shown |

Each For You post has a reason line above the author ("From Mara Okafor, who you follow", "Boosted by Theo", "Liked by Theo", "From #writing, a hashtag you follow"). A 404 from For You says "This server does not have For You yet." and shows the demo For You with a Retry. It never falls back to the plain home route, since that is a different feed. A 401 or 403 from either tab removes the token and clears both tabs. Both tabs refresh when you come back after a minute, and pulling down refreshes the tab that is open.

What to check:

1. Posts from a saved collection read "via <name>" with a Save toggle that shows Saved. Other posts have no label.
2. "Load older posts" follows the `Link` header (`max_id` comes from the server, never from the page).
3. Scroll down, then press Refresh (or pull down at the top). New posts appear and the post you were reading stays where it is.
4. Press Saved on a label: it flips at once, then the posts of that collection leave the list and "Undo" appears. Undo saves it again and the posts return after the refresh.
5. A token without the write scope: the toggle goes back and the page asks for a new token.
6. Open For You. The first request happens then, not before. Each post shows why it is there. A post never appears in both tabs.
7. Boosts and likes by people you follow show as "Boosted by" and "Liked by". A followed hashtag shows its name. Nothing from publications, Collections or muted accounts shows.
8. A last page has no "Load older posts" button, and an empty For You says "This is your live For You on <server>. It has no posts yet."

Save and unsave are POST requests, so against a server on another origin they need the same-origin proxy described in section 1, as the onboarding's follow does. The timeline is a GET. The page reads the `Link` header, so the server must list it in `Access-Control-Expose-Headers` for a cross-origin run (through the proxy it is same-origin and needs nothing).

## Running a local Emissary for live testing

This is the setup used for the live run below. Nothing here is a real secret: use your own values for the angle-bracket parts.

1. Install Go 1.27 (or set `GOTOOLCHAIN=go1.27.4`) and MongoDB 7. Emissary needs a replica set, even on one machine:
   ```sh
   mkdir -p ~/emissary-db
   mongod --dbpath ~/emissary-db --replSet rs0 --bind_ip 127.0.0.1 --fork --logpath ~/emissary-db/mongod.log
   mongosh --eval 'rs.initiate({_id: "rs0", members: [{_id: 0, host: "127.0.0.1:27017"}]})'
   ```
2. Make a config from the demo one. Run this in the Emissary checkout. It reads `.docker/demo.json` and writes `~/emissary-local/config.json` with mode 600. The file holds the `masterKey`, so keep it outside any git checkout.
   ```sh
   python3 - <<'PY'
   import json, os, secrets
   home = os.path.expanduser("~/emissary-local")
   os.makedirs(home + "/uploads", exist_ok=True)
   with open(".docker/demo.json") as f:
       cfg = json.load(f)
   mongo = "mongodb://127.0.0.1:27017/?replicaSet=rs0"
   for domain in cfg["domains"]:
       domain["connectString"] = mongo
       domain["masterKey"] = secrets.token_hex(32)
   cfg["activityPubCache"]["connectString"] = mongo
   cfg["httpPort"] = 8080
   for key, name in [("attachmentOriginals", "originals"), ("attachmentCache", "cache"),
                     ("exportCache", "exports"), ("certificates", "certificates")]:
       cfg[key]["location"] = home + "/uploads/" + name
   cfg["allowPrivateIPs"] = True
   path = home + "/config.json"
   fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
   with os.fdopen(fd, "w") as f:
       json.dump(cfg, f, indent=2)
   os.chmod(path, 0o600)
   PY
   ```
   The demo config points the four folders at `/data/uploads/...`, which is usually not writable on a laptop, so the snippet moves them under `~/emissary-local/uploads/`. `allowPrivateIPs` is not in the demo config. Without it, a follow between two people on the same localhost server is refused by Emissary's address check when it is delivered, and the row stays "Requested" for good. Never turn it on for a server on the internet. The live run below used port 18080 and Mongo on 27117 only because 8080 and 27017 were busy in the sandbox.
3. Build and start it from the Emissary checkout:
   ```sh
   go build -o emissary . && ./emissary --config file://$HOME/emissary-local/config.json
   ```
   On a `localhost` domain Emissary creates the owner `demo` with password `demo` by itself.
4. Sign in at `http://localhost:8080/signin`. The collections and people lists need data. The API has no call for Recommends lists or profile hashtags, so make a few more people (Admin, People), give them hashtags and a Recommends list in the web interface, and mark some as discoverable.
5. Get a token as in section 2 (register the app with `read write`, open the authorize address, copy the tab title).
6. Start the proxy and open the page:
   ```sh
   cd pwa/tests && npm ci
   TARGET=http://localhost:8080 PORT=8787 node live-proxy.mjs
   ```
   Live address:
   ```
   http://localhost:8787/Onboarding.dc.html?flow=a&theme=ios&live=http://localhost:8787
   ```
   Demo address (no `live=`):
   ```
   http://localhost:8787/Onboarding.dc.html?flow=a&theme=ios
   ```

## What was run against Emissary

Run live on 2026-12-09 against Emissary `origin/main` (commit 2c03b2ab4) with MongoDB 7.0.14, a localhost domain and `allowPrivateIPs` on, through `live-proxy.mjs`, driven by Playwright:

- Registering an app with `read write` and authorizing it with `response_type=token` worked. The token is the tab title, about 290 characters long. The same works for scope `read`.
- The confirm bar, Connect, and the token kept in `sessionStorage` only (never in the address) behaved as described above.
- Topics: Photography and Science with consent called `POST /api/v1/tags/photography/follow` and `.../science/follow` (200), the bar read "Followed 2 hashtags.", and `GET /api/v1/followed_tags` listed both.
- Collections: `GET /api/v1/emissary/starter_packs?limit=20` answered in about 15 ms with three local packs. Following one member, "Follow all" (one request per remaining member) and cancelling with the Requested button all matched the server's following list.
- People: `GET /api/v2/suggestions?include_interests=true&limit=20` answered in about 25 ms. The staff pick with a related interest came first, then full interest matches, then related ones, then accounts only in collections. Accounts that are not discoverable, that opted out of recommendations, or that were already followed (a pending request counts) were left out. Dismissing (`DELETE /api/v1/suggestions/:id`) returned 200 and the account stayed gone.
- A follow answered `requested: true`, and the relationship turned `following: true` about a second or two later. The follow-up check moves the row to "Following" on both Collections and People.
- Failures: with the upstream stopped, three 502s and then "Demo data" with Retry, and Retry loaded live data once it was back. A bad token gave 401, the token was removed and the token field came back. A read-only token could read both lists but got 401 on follow and on hashtag follow, 403 on dismiss, and 401 with no Authorization header.

Scopes seen from the code, and confirmed by the read-only run above: suggestions and starter packs need `read` or `read:accounts`, dismissal needs `write` or `write:accounts`. The follow and hashtag routes go through toot-echo, where a missing scope is a 401 (not 403), which the page handles the same way. A dismissal of an unknown or already dismissed account is a 200 with `{}`.

Not tested: federation with remote servers (a `http://localhost` instance is refused by them, and following a hashtag relay returned 400), a locked account (Emissary has no locked local accounts), remote starter packs and remote suggestions.

Flow B was run live afterwards (`flow=b&step=feed&live=...`). Starter packs and suggestions loaded (200), the packs showed "Follow all N", and the staff pick showed "Staff pick on localhost:8787 · Featured in 3 collections · Opted in to discovery". Follow sent `POST .../follow` (200) and then `GET /api/v1/accounts/relationships`. The change from "Requested" to "Following" on the feed step was not confirmed by eye.

## Run against Emissary (Newsfeed)

Run live on 2026-12-14 against Emissary `origin/main` (25457bc7e) plus the two fixes on `qwerty/home-feed-fixes`, with MongoDB 7.0.14 (one-node replica set), one localhost server with `allowPrivateIPs` on, through `live-proxy.mjs`, with the real page opened in Chromium by a Playwright script. The script is not kept in the repo. The setup was one publication ("Reader Pub", Recommends list with two local members who had posted 5 and 25 public posts, one direct message), a saver, and a user who saved nothing. The saver used a token with `read write`. The reader cycle was started by adding the `SavedCollection-Index` task to the queue and setting `CollectionMember.nextFetch` to 0, which stands in for the hourly schedule. `savedCollectionMaxSaved` was set to 20 in the Domain record so one page could pass 20 posts.

What worked:

- `GET /api/v1/emissary/timelines/home?limit=20` answered 200 with `Link` (next and prev, absolute URLs on the Emissary host), `Cache-Control: private, no-store` and `collection: {id, name}` on each post. The page showed 20 posts labelled "via Reader Pub", each with a pressed Saved toggle, and no demo posts. The token was only in the `Authorization` header.
- "Load older posts" requested the path from the `Link` header (`max_id` from the server) and added 5 more posts without duplicates.
- Saved on a label sent `POST .../collections/<id>/unsave`, the 25 posts left the list and the server's timeline was empty. Undo sent `.../save`. After a reader cycle and Refresh the posts were back.
- A token the server does not know gave 401 and the page asked for a new token. A user with no saved collection got the "feed is quiet" message.
- The direct message never appeared. HEAD, `limit=0`, `limit=-1`, `limit=abc` and a junk `max_id` all answered 200 (a bad limit means the default). `max_id=0` gives an empty list. Unsave of a collection that was never saved is a 200 with `saved: false`. An unknown collection id is a 404.

What the run found in Emissary, fixed on `qwerty/home-feed-fixes`:

1. A browser on another origin could not read `Link`, because the CORS setup did not list it in `Access-Control-Expose-Headers`. Through `live-proxy.mjs` the page is same-origin, so it never showed. Now exposed.
2. Saving a collection again after unsaving it (or saving it after another user's save had been read) brought no old posts back. The reader keeps one stop point per account for everyone, and the page showed an empty feed after Undo. Before the fix, a resave plus a reader cycle left the page with 0 posts. Saving now clears the stop points of the collection's members. The posts arrive with the next scheduled read, not at once.

Not run or not checked:

- Federation with a remote server, so every post here came from a local member.
- A revoked token. The 401 case used an altered token.
- Cross-origin use of the page without the proxy. Save and unsave are POST requests, which Emissary refuses from another origin, so only the timeline GET can work that way, and that was tested only as a header check in Emissary's unit tests.
- The scheduled hourly tick (the task was queued by hand).
- A saved collection whose owner has no Recommends name: the label shows the owner's display name ("Reader Pub" here), which is the server's rule.

## Not wired yet

The iOS app (`ios/`) signs in on qwerty.social with the same OAuth flow but does not use live mode. The store wrappers (`wrappers/`) use neither: see `NOTES.md`, "Guided onboarding (production)". Live mode is in the PWA only.

## Automated checks

```sh
cd pwa/tests && npm ci && npx playwright test --project=chromium
```

These run against mocked routes, offline, and cover the demo path, token handling, retries, fallback, escaping and the dev proxy.
