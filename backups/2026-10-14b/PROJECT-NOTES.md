# qwerty. — project notes

App name is **qwerty.** (lowercase, with the period); renamed from Ani. File names and `ani-` CSS classes kept.

Open-source Substack alternative PWA. Framework7 v9.2, native fonts (SF on iOS, Roboto Flex on Android), Newsreader for articles. Apple Connect-style rounded/pill UI on iOS, Material You on Android. Bound design system: Bookwyrm PWA (Phosphor icons, warm paper palette).

## Files
- Workflow: after ANY onboarding change, end the turn with `Onboarding Screens.dc.html` open (ready_for_verification on it), never a single-step Onboarding URL.
- `AniF7v4.dc.html` — the live app (round 4+). Query params: `theme=ios|md`, `frame=1` (inside phone bezel), `layout=desktop` (force desktop), `mode=light|dark|auto`, `accent=…`, `route=/writer/mara/` (deep link).
- `AniPhone.dc.html` — presentation canvas. Newest first: round 6 desktop (6a/6b), round 5 creator profiles (5a–5d), round 4 phones, rounds 1–3 for reference.
- `Onboarding Screens.dc.html` — overview of every onboarding step (Flow A/B, new + sign-in) as live phone frames at 55% scale; `theme` prop ios|md.
- `AniF7.dc.html`, `AniApp*.dc.html` — older rounds, kept for reference.

## Built so far
- Six areas: Home (Subscriptions / For you), Read, Casts, Activity, Communities, Profile.
- Access: free, paid-only, "yours to keep".
- Posts: rich text, Markdown, Misskey MFM; equal-width action row; threaded replies with GIFs, emoji, quote posts.
- Author tags + verified badges + co-authors; "Written by" / "Co-written by" cards.
- Appearance: Light / Dark / Automatic + six accents.
- Creator profiles (`creator: true`, data in `CX`): tabs Overview · Posts · Notes · Chats · Shop. Mara = guides carousel + access explainer + mixed media + posts; Jonah = podcast-only overview. Guides g1–g3 open as articles.
- Bio field on every profile under the name; creators clamp to two lines with "more" → `/bio/:id/` page with Mastodon-style verified links. `verified: true` adds a check by the name.
- Navigation: views stack pages; `/` route restores each tab's root page; tapping the active tab pops to root.
- Desktop (≥1024px, not framed): sidebar replaces tab bar/FAB, 680px centred column, icon rail under 1280px, centred sheets.

## Platform rules
- iOS (HIG / iOS 26): floating glass tab bar with a separated trailing compose circle (no FAB); glass 44pt nav buttons; large titles; segmented capsules; sheets with grabber.
- Android (Material 3 Expressive, checked Oct 2026): surface top app bar; flexible navigation bar 64dp on surface-container, 56×32 secondary-container pill, active label in accent (not bold); 56dp FAB, 16dp radius; feed switch and profile sections use primary tabs (3dp indicator), not chips/segmented; navigation drawer is deprecated in M3E, so desktop uses an expanded navigation rail (240dp, 56dp items) collapsing to a 96dp rail under 1280px.
- Preview tip: params also read from the URL hash (`#theme=md&frame=1`).
- Round 7: user picked 7b. Android Home now defaults to the M3E search app bar; `mdbar=title` restores 7a.
- iPhone Duo checked Oct 2026 (announced Sep 9; HIG "Designing for iPhone Duo"): outer 466×678pt, compact width; inner ≈890×626 CSS px (simulator window 951×669pt), regular/regular, opens to landscape. HIG: bars (nav, tab, status, Dynamic Island) move to the trailing side on the outer display and on the inner display in landscape; content insets from that edge. Inner options: split view, reflow to two columns, or tab bar → sidebar. Fold is a 40pt reserved region only when partly folded; alerts/sheets move to the trailing half; scrolling content is not displaced. Built: `duo=1` (folded/unfolded) and `duo=fold` (half-open, 40pt crease reserved via simulated segments) on `theme=ios` add `ani-duo`: 84pt trailing column with vertical status/Dynamic Island, icon-only glass tab capsule, compose at bottom; views/detail inset 84px. Navbar titles + segmented stay horizontal. AniPhone 9a–9d.

## Foldables (round 8, built)
- `theme=md` only. Layout computed in `boot()` `desk()`: ≥600 → `ani-desk` rail (allowed when framed; 96dp collapsed rail with icon+label items, FAB at top); ≥840 or 2 horizontal viewport segments → `ani-split` list-detail. Master 360px (412 at ≥1200), or segment 0 minus rail under a hinge. `hinge=1` simulates two equal segments.
- Detail pane is a separate F7 view `#view-detail` (not F7 master-detail — custom '/' root routes made that fragile). In split mode, clicks on /article/, /writer/, /bio/ links outside the detail pane open there (`openDetail`, reloadAll); first detail page hides its back link; selected master link gets `data-sel`. `route=` deep links go to the detail pane when split.
- Book posture with segment 0 < 456px drops the rail and keeps the bottom nav bar in the left half.
- AniPhone round 8: 8a Pixel 10 Pro Fold open, 8b Z Fold 7 open (article a1), 8c Pixel Fold book posture (simulated, crease overlay).
- Hinge mode: sheets/actions sit in the right segment; dialogs and toasts centre on it. iOS split has no hinge mode.

## Foldable research (Oct 2026)
- Viewports (CSS px): Pixel 10 Pro Fold closed 444×970, open 755×783; Galaxy Z Fold 7 closed 412×960, open 984×1092 (portrait).
- M3 breakpoints: compact <600, medium 600–839, expanded ≥840, large ≥1200, extra-large ≥1600. Medium = single pane + collapsed nav rail (96dp, FAB at top of rail, icon+label items); expanded = list-detail two panes; 24dp window margins; no interactive content across the fold.
- Web APIs: Viewport Segments API shipped in Chrome/Edge 138 (`@media (horizontal-viewport-segments: 2)`, `env(viewport-segment-width 0 0)`, `window.viewport.segments`); Device Posture API Chromium/Samsung Internet only. Not in Firefox/Safari, so use progressive enhancement.
- Plan for AniF7v4: (1) on `theme=md`, switch to rail layout at ≥600px (reuse `ani-desk` styles, allow when framed); (2) at ≥840 use Framework7 master-detail (`/` route `master: true`, article/writer/bio as `detailRoutes`, view `masterDetailBreakpoint: 840`) with an empty-state in the detail pane; (3) when 2 horizontal segments are reported (or `hinge=1` to simulate), size the master pane to segment 0 and start the detail pane at segment 1's left edge; (4) AniPhone round 8 with Pixel 10 Pro Fold open, Z Fold 7 open and a book-posture hinge simulation.
- iPhone Duo (round 9, built; sizes provisional ~466×678 folded, ~890×626 unfolded): `theme=ios`, not desk, W ≥ 700 → `ani-split` with 375pt master; glass tab bar + compose circle confined to master; no segments/hinge on iOS. AniPhone 9a folded, 9b unfolded post, 9c unfolded profile.

## Professional accounts (built)
- Same as creator but for people who aren't "creators": journalists and staff, often on a server run by their employer (think a newspaper running its own instance). `pro: true` plus `creator: true`, `org`, `server`, `role` on W; Dami Adeyemi (Common Ground, @dami@social.commonground.news) is the example.
- Tabs: Overview (Top story `CX.lead` + tiers + recent posts; `start`/`media` are optional) · Posts · Notes · Collections (`CX.collections`: curated story sets) · About (organisation links to the org profile, server, standards link) · Shop. The header's role · org pill links to the org.

## Organisation accounts (built)
- `orgAcct: true` on W (plus `creator`, `kind`, `founded`, `server`, `staffKeys`); Common Ground (`/writer/commonground/`) is the example. Rounded-square avatar; `kind` replaces the publication line.
- Tabs: Overview (lead + tiers + recent staff posts) · About (type, founded, staff, server, website, standards + subscriber card) · Posts (all staff articles) · People (`CX.staff`).

## Account audit (Oct 2026)
- Every publication writer is a creator: Mara, Theo (Field Notes, $5), Noor (Marginalia, $5), Jonah (podcast), Inez (Small Rooms, free creator: no tiers button or paid rows).
- Common Ground staff Ruth, Marco, Priya are full `pro` W accounts (free, membership via the org). Creator tabs Chats / Shop / Collections only appear when the CX entry has that data.

## Content warnings & sensitive media (built)
- Notes take `cw` (warning text), `sensitive: true` and `sensReason`. CW = recessed card with label, warning, "Show post" capsule and a summary of what's hidden (Text · 2 photos · 1 video); it toggles body and media together. Sensitive media blurs (`mItem`) with a glass "Show photo/video" pill + reason; an eye-slash button re-hides. Quotes of CW posts show only the warning.
- Carousels mix photos and videos (`{ v, poster, dur }`), with a 1 / N counter and dots.
- New accounts: Luca Moretti (video creator, `luca`, article a11), regular users Sam, Keiko, Tomás (`regular: true`: Follow button, Notes + About tabs only).

## Alt text (built)
- `ALT` map keyed by note id (string, or array per carousel slide). `mItem`/`altBits` add an ALT badge bottom-left; tapping opens a glass description panel flush to the media's left/right/bottom edges (max 72% height, scrolls), tap again to close. GIF badge moved bottom-right. Descriptions are written for the intended photos, not the stock placeholders.

## Hybrid Dim (built)
- Appearance modes: Light · Dim · Dark · Auto (`mode=dim`; Auto on a dark OS resolves to Dim). `data-theme="dim"` + F7 dark mode.
- Three presentation contexts, not three themes: Editorial `#191C22` (feed, profiles, threads, article body), Story `#111A29` (`[data-story]` wraps article hero + byline/title/dek; body returns to Editorial), Immersive `#101216` (`viewer()` full-screen photo viewer, any mode). Inline feed media never changes the background.
- Viewer: tap a photo (`img[data-act=view]`); swipe/arrow keys between carousel items, tap to hide controls, Esc/close; alt text shown as caption; 220ms fade, reduced motion honoured; feed scroll untouched.
- Ink accent in Dim uses `#91B8F5` for links.
- Dim audit (Oct 2026): fg3 `#A0A3AB` (≥4.5:1 on raised `#30353F`); `--ani-ok` sage `#86BC95` in Dim/Dark; F7 filled buttons use `--ani-on-accent` text; tinted icon circles mix the tint 62% with fg1; neutral color-mix uses srgb (oklch tinted greys brown); iOS-only segmented track overrides; collapsed rail wordmark 20px.
- Text pass: bio clamp uses a solid-bg "… more" (no gradient); verified links use `--ani-ok`; placeholders use fg3 at full opacity; `::selection` tinted from `--ani-link`.

## Onboarding (round 10, built)
- `Onboarding.dc.html`: params `flow=a|b`, `theme`, `frame=1`, `mode`, `accent`, `step=<page>` (deep link, prefills demo data), `si=` (prefill sign-in), `embed=1` (posts `{type:'qwerty-onboarded', mode, handle}` to parent instead of navigating to the app). The preview strips `theme` from the query; use `#theme=md`.
- Flow A "Setup Assistant" (macOS/iOS): one question per page, icon + title, Set Up Later on optional pages; ≥840 splits into explanation pane + controls. Flow B "Guided" (Bluesky-like): editorial welcome, 6 grouped steps with progress bar (sidebar step list at ≥840), topics live-sort packs and writers.
- New-account pages: server (recommended qwerty.social + search/categories/custom address) → rules → account (email domain autosuggest, strength, strong-password chip) → verify (code + "From Mail" autofill) → profile (avatar, name, handle availability + suggestions) → bio + "I'm a writer" (publication, free/paid) → topics → collections → creators → notifications (system permission alert) → appearance (live) → done.
- Sign in: one smart field (Phanpy-style autosuggest) detects qwerty. email, fediverse @handle@server / server, or Bluesky handle; qwerty. reveals password inline; others show iOS "Wants to Use … to Sign In" alert then a server authorize sheet (Custom Tab style on Android) → Welcome back.
- Buttons are content-width capsules (iOS 48pt, Android 40dp, label weight 500 on md); welcome buttons sit side by side. Server card: header row (icon, name, meta, radio) with Recommended badge + description on a full-width second row.
- Standalone (not `frame`/`embed`, no `step`/`si`): current page + path persist in localStorage `qwerty-ob-pos-a|b` and restore on reload (demo data prefilled), so edits don't bounce back to Welcome.
- App hook: `AniF7v4` `onboard=a|b` param, or Appearance sheet → Replay onboarding A/B (iframe overlay, applies chosen look on finish).
- AniPhone round 10: 10a–10d flow A (iPhone, Android server, desktop sign-in, Duo profile), 10e–10h flow B (iPhone, Android feed, desktop account, Pixel Fold sign-in).

## Onboarding topics &amp; suggestions
- 34 topics in `TOPICS`. Every topic has ≥1 collection in `PACKS` and ≥1 account in `CREATORS` (writer/org, creator, person), all ranked by tag matches. New-topic collections are fictional `plat: 'qwerty.'` collections with qwerty.social members (no URL).
- Flipboard (Oct 2026): `plat: 'Flipboard'` packs (editorial desks @NewsDesk/@TechDesk/@ScienceDesk/@CultureDesk@flipboard.social, plus 33 `fb_<topic>` packs, one per topic except Accessibility, built from the full CSV in uploads/ (1,618 accounts) by keyword-matching name + bio. Up to 25 members each, `n` = total matches). Desks and 8 publishers (19th, Aeon, Ars, Afar, Allure, Anthropocene, All Rise, 90min) are `kind: 'org'` in CREATORS. Plus 174 `fb: true` CREATORS (`k: fbx_<handle>`) from the CSV: classified by bio as org/writer/creator/person, ≤2 of each per topic, initials avatars. `pickAcct` alternates own and Flipboard accounts when both match; `pickPacks` gives each platform a slot first and reserves one for Flipboard.

- Server directories (Oct 2026, live API pulls, NSFW/profanity filtered): packs `anisocial` (Lemmy communities, ani.social), `sakura` (sakurajima.moe), `otadon` (otadon.com, Japanese), `mastoart` (mastodon.art), `sunny` (sunny.garden), `microblog` (Micro.blog Discover). Packs may carry `avs` (real avatar URLs per `who`). 67 `dir: true` CREATORS (`k: dir_…`) with real avatars. write.as, inkwell.social, pixelfed.social, masto.art, vernissage and loops directories weren't reachable.

- Ghost + WordPress (Oct 2026): no public directory exists for either, so only handles confirmed in public sources are used. `ghost` pack (plat 'Ghost', 6 sites incl. @index@www.404media.co, @index@activitypub.ghost.org) and 12 CREATORS (`ghost: true` / `wpap: true`, `k: gh_…` / `wp_…`). WordPress pack `wp` gained @notes@idiolect.org.uk.

## Instance autocomplete (Phanpy-style)
- Modelled on Phanpy's login: domain list from `api.joinmastodon.org/servers` (live fetch, cached 24h in localStorage `qwerty-jm`; ~50-domain fallback `JM`), fuzzy match (`fz`: prefix › segment-start › substring › subsequence › one-typo), matched chars bolded (`hl`), popularity tie-break. Input is cleaned like Phanpy (protocol, trailing slash, `@user@`). A bare word like "hachy" resolves to the top match, so the button reads "Continue with hachyderm.io".
- Used in the sign-in field and the "Choose another server" search ("Matches/Popular on joinmastodon.org" section; picking one sets the signup server).

## Note threads
- Tapping a note (`article[data-note]`, outside links/buttons) opens `/note/:id/`: full note + Replies thread + reply field. In split mode it opens in the detail pane (`note` is in `DETAIL_RE`).

## About tab
- Used by standard and pro profiles: info rows, then a subscriber card showing the subscriber count, people you follow (avatar stack), and your subscription (since `subSince`, tier, Manage / Subscribe / Resubscribe; `data-act="manage"` opens an action sheet). The card re-renders through `syncSubs`.

## Open
- Imagery is now stock (picsum seeds) everywhere; swap in real assets later.
