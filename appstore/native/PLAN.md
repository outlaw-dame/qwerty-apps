# Native iOS plan (Nov 2026)

Audit of the live app `AniF7v4` against the HTML mock `Qwerty Native iOS.dc.html` and the SwiftUI app `appstore/native/`.

**Where things stand**
- Swift: about 2,700 lines. Profiles (711) and threads (430) are real ports. Every other area is a single-screen stub of 40–120 lines. `Sample` holds about 10 writers and a few notes, while the PWA has `W`, `CX`, 45 notes, `A`, `SHOWS`, `EP` and `EV`.
- Mock: already covers Activity, Casts, moderation sheets, hashtags, edit history and Settings. Swift still lags it.
- Rule (CLAUDE.md): native screens reuse the PWA's content and structure; only the chrome is stock Apple.

Each phase lists what to build, then where it comes from (PWA = `AniF7v4`, mock = `Qwerty Native iOS.dc.html`).

## 0 · Foundation (blocks everything)
- **Data parity.** Port the full PWA dataset to `Model/SampleData.swift`, kept as JSON in `Resources/sample.json` so it diffs with the PWA: `W`, `CX`, notes, `A`, `EDITS`, `ALT`, `SHOWS`/`EP`/`VID`, `EV`/`EVS`/`FREQS`/`REQS`, `ACOLS`/`INCOLS`, `MOD`, `SUG`.
- **Shared services in `AppModel`.**
  - Toast with Undo (`toast()`).
  - Sheet router, replacing ad-hoc `.sheet`s.
  - Access gate: `canSee(note)`.
  - Moderation filters: `hides(k)`, `soft(k)`, muted words, plus `isPubAcct`/`hostsShow`.
- **Rich text.** One `PostText` renderer for HTML, Markdown and MFM, with linkified @handles and #tags that push `.writer`/`.tag`, custom emoji and the `::selection` tint.
- **Media.**
  - `MediaView`: photo, carousel (1 / N + dots), video, GIF.
  - Alt text: ALT badge with a flush glass panel.
  - Sensitive media: blur + "Show photo" pill.
  - Immersive viewer: `#101216`, swipe between items, caption = alt.
- **Dim contexts.** Editorial / Story / Immersive backgrounds as environment values.
- **Routes.** Add bio, edits, collection, collectionEdit, followRequests, settings(sub), search(q), freqs and nset.

## 1 · Feed and posts
- **Home feeds.** Subscriptions / For you with the `feed=empty|tags` scenarios (empty states, Your hashtags chips).
- **Suggested for you.** The carousel follows the `SUGRULE` reasons, with per-card dismiss and dismiss-all + Undo.
- **Actions.**
  - Repost menu: Repost / Quote post.
  - Quote cards: a quote of a CW post shows only the warning.
  - "· edited" and the private-audience icons.
- **Gated and filtered posts.**
  - Locked teaser for paid and followers-only posts.
  - Soft-mute rows ("Post from an account you muted · Show").
  - Muted-word card.
  - Bots left out of Subscriptions.
- **Note "…" menu.** Translate (Apple **Translation** framework, `translationPresentation` / `TranslationSession`, in place of `window.claude`), Show more / Not interested, Mute, Block, Block server, Report.
- **Hashtag feed.** Follow toggle, "N posts hidden · Manage" row, CW/sensitive handling.

## 2 · Threads and responses: picked designs
- Make **3c** (cards · post replies) the default for posts and **3b** (footnote sheet) the default for article responses. Keep Outline/Cards/Footnote behind Settings → Appearance → Threads for comparison.
- Port the 3a/3b rules:
  - Amber author thread.
  - Private-mention badge.
  - Reply-restriction icon by the time.
  - Domain only when the handle doesn't show it.
- Sorting and actions:
  - Sorts: Oldest first / Popular (likes + replies + quotes + reposts).
  - Full action set: Reply, Repost menu, Like, Bookmark, "…".
- Responses sheet:
  - Medium/large detents; at large, an author avatar + article-title kicker over "8 responses.".
  - Subscriber rings: paid `#4F9A68`, free `#8F96F5`.
- Edit history page: version timeline + word diff, private versions sealed.

## 3 · Moderation and safety
- **Mute sheet.** Durations, "Hide notifications", "Hide their posts completely".
- **Block sheet.** Billing and federation notes, "Block and report".
- **Block server.** Uses `MOD.servers`.
- **Report flow.** Reason → rules → note + forward → thanks.
- **Vanish animation.** Fade/blur/scale, then collapse; respects Reduce Motion.
- **Profile states.** Blocked (tabs hidden + Unblock) and Muted pill with time left.
- **Settings → Muted and blocked.** Accounts, servers, words, automated accounts.

## 4 · Activity
- **Grouped notifications.** Buckets New / Today / Yesterday / Earlier; avatar stacks; mixed reaction chips; expandable rows with Follow back.
- **Account types.** Reader, writer, creator, pro and org, with their third tab: Subscribers / Newsroom / Members.
- **Follow requests.** Banner + inline Accept/Decline rows + `/follow-requests/` page (pending + Handled).
- **Other rows.**
  - Filtered-notifications card.
  - Collection-feature consent (Accept/Decline).
  - Edit notifications with diff.
- **Row "…" menu and settings.** Mark read, mute conversation/person, turn off type; Notification settings page.

## 5 · Read
- **Article view.**
  - Story context hero.
  - Byline with exact date and time.
  - Co-authors + "Written by" / "Co-written by" cards.
  - Access: free / paid paywall / yours to keep.
- Subscribed / For you with suggestions (`publong` / `hasLong`).
- Guides g1–g3 open as articles.

## 6 · Casts
- **Search.** "Search shows, or ask a question": transcript moments with Play from, Clip, Transcript.
- **Continue listening.** Swipe up to remove, long-press menu, Undo.
- **Tabs.** New · Popular · For you · Liked · Paid · History · Downloads, using background `URLSession` downloads with a storage card.
- **Highlight cards.** Karaoke transcript on the most visible card; inline 16:9 video preview.
- **Now Playing.** Chapters, speed, sleep timer, Up next (reorder with `.onMove`), Keep playing, clip sheet → "Share as a note".
- **Video player.**
  - Form factors and landscape immersive.
  - Panels: Replies, Reposts, Up next.
  - Captions.
- **System integration.** Mini player swipe-away, `MPNowPlayingInfoCenter` + remote commands, AirPlay/Cast button.

## 7 · Profiles and collections
- Remaining profile types and parts:
  - Regular users (Follow; Notes + About).
  - Bio page with verified links.
  - About subscriber card + Manage sheet.
- Locked accounts:
  - Padlock + "Requested" state + Cancel request.
  - `reqNote` card.
- Badges and pinned posts:
  - Bot badge + sheet (`runBy`).
  - Own profile pinned post.
- **Collections.**
  - Account collection strips.
  - `/collection/:id/` page: Follow all, consent, pending.
  - Create/edit form (name ≤40, description ≤100, 25 members).
  - "Add to a collection" from the profile "…" menu.
  - Settings → Collections you're in.

## 8 · Compose
- **Modes.** Reply / quote / prefilled @handle (from the profile "…" menu).
- **Options.** Audience (public, followers, paid), CW, sensitive flag.
- **Attachments.** Media via `PhotosPicker` + alt text editor, GIF, emoji.
- **Formatting.** Markdown/MFM preview; article (long-form) mode with title and dek.
- **Sharing.** Clip attachments from Casts.

## 9 · Onboarding
- **Flow B in full:**
  - Welcome
  - Interests: topics + language + region, hashtag consent
  - Home server: recommended + fuzzy joinmastodon search, cached
  - Rules
  - Account: email suggestions, strength meter, passkey/strong-password autofill
  - Verify: one-time-code autofill
  - You: avatar, banner, name, handle availability, bio, I'm a writer, Approve followers, Automated account
  - Feed: packs / creators / people, blocked members left out
  - Safety
  - Notifications: real `UNUserNotificationCenter` prompt
  - Appearance
  - Done profile card
- **Sign-in paths.** The returning path skips setup. The OAuth variants (new / signedin / returning / relogin) use `ASWebAuthenticationSession`.
- Flow A (Setup Assistant) as a secondary option.

## 10 · Settings, Explore, Communities
- **Settings.**
  - Account: automated account + "Who runs it", Approve new followers.
  - Notifications as… (demo).
  - Appearance (exists).
  - Replay onboarding.
- **Explore.** Suggestions carousel, people / tags / servers sections.
- **Communities.** Coming-soon copy from the PWA.

## 11 · Real backend
- **API client.** `MastodonClient` (async/await, Codable) for timelines, statuses, accounts, relationships, follow_requests, notifications (grouped v2), filters, mutes/blocks, domain_blocks, reports, collections v1, media.
- **Accounts.** Tokens in Keychain; multi-account switcher.
- **Offline.** SwiftData cache for offline reading and drafts.
- **Push.** APNs via a Web Push relay.

## 12 · Platform and QA
- **iPhone Duo.** Run `DUO.md` per phase: trailing bars, fold-safe sheets, split on the inner display.
- **iPad and Mac.** Commands (⌘N compose, ⌘F search, J/K navigation), multi-window Post scene, hover states.
- **Accessibility.** VoiceOver labels and rotors (headings, links), Dynamic Type to AX5, Reduce Motion / Transparency, 44pt targets.
- **Tests.** Snapshot tests per screen in both themes, `canSee`/filter unit tests, UI tests for onboarding and moderation flows.

## Suggested order
0 → 2 → 1 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10, with 11 able to run in parallel from phase 3 onward. Phase 2 comes early because the designs were just picked and the Swift thread code exists, so it's the cheapest visible win.

## Progress
- Nov 2026: Phase 0 and Phase 2 done.
  - Data: `Resources/sample.json` is exported straight from AniF7v4's class fields (W, CR, A, N, MINE, CX, EDITS, ALT, SHOWS, EP, VID, EVS, FREQS, REQSET, ACOLS, INCOLS, MOD, SUG, SUGR, PAIDEP, HIST, FEEDS, EPR, …). `Model/SampleJSON.swift` (`JSON` tree + `PWA` mappers) builds Writer / Note / Article / Show / Episode / EditVersion. PWA data wins; the older native demo content only fills gaps. Home feeds follow `N.subs` / `N.popular`. HTML and MFM posts are reduced to inline Markdown (`PostText.normalize`; MFM blur → "(spoiler)").
  - Sheet router: `model.sheet: AppSheet`, presented once from RootView. Responses moved over; new sheets go in as cases.
  - Dim contexts: `.surface(.editorial | .story | .immersive)` sets the background and the `\.surface` environment.
  - Edit history: `Route.edits`, `EditedRow` under the post, `EditHistoryView` with `WordDiff`, sealed versions, plain text after a sealed one.
  - Pulled forward from Phase 1: repost rows ("X reposted"), quote cards (CW → warning only, locked/muted collapse), link cards (big/small, "By …"), article attachments, emoji-only notes.
- Next: rest of Phase 1 (feed empty/tags scenarios, SUGRULE suggestions, soft-mute rows, muted-word card, note "…" menu with the Translation framework, hashtag feed).
- Re-export sample.json after PWA data changes: evaluate the same field list from AniF7v4 and JSON.stringify it (functions drop out).
