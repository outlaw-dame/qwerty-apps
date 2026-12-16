# qwerty. — native iOS / iPadOS / Mac (SwiftUI)

One SwiftUI app for iPhone, iPhone Duo, iPad and Mac (Mac Catalyst). Built against the **iOS 27.1 SDK / Xcode 27.1** so iPhone Duo gets the full native layout; deployment target **iOS 26** (Liquid Glass baseline). Duo-only APIs are behind `#available(iOS 27.1, *)`.

## Open
```
brew install xcodegen
cd ios && xcodegen generate && open Qwerty.xcodeproj
```
Add `Newsreader-Regular.ttf` / `Newsreader-Italic.ttf` to `Qwerty/Resources/` and an app icon (Icon Composer) before running. Set your team in `project.yml`.

## Structure
- `App/` — `QwertyApp` (main window + a "Post" window scene for multi-window), `AppModel` (all shared/navigation state).
- `Design/` — `Theme` (Light · Dim · Dark · Auto, 8 accents, values from the PWA), shared components.
- `Root/RootView` — `TabView` with `.sidebarAdaptable`, search tab, mini player in `tabViewBottomAccessory`, `SplitRoot` (list + detail per tab).
- `Features/` — Home, Read (article view in Newsreader, 640pt measure), Casts (audio Now Playing, video player, `PlayerModel` on AVFoundation), Activity, Profile, Compose, Onboarding (Flow B, OAuth via `ASWebAuthenticationSession`).
- `Features/Profile/ProfileView` — profiles ported from the PWA's `writerPage`: centred header (120pt avatar, Newsreader publication, mono handle, role · org pill, subscriber count, See tiers), capsule tabs. Creator: Overview (Top story, Start here guides, Who can see what tiers, Watch and listen, Recent posts; podcast overview for Jonah) · Posts · Notes · Chats · Shop. Professional: + Collections, About. Organisation: Overview · About · Posts · People. Data in `Model/Creator.swift` (mirrors `CX`).
- `Duo/DuoSupport` — `Arrangement` (ArrangementView with fallback), `foldSafe()` (reserved regions), `hingeTilt()` (onHingeChange), `AdaptiveFill`.
- `Model/` — data types + sample data. Next: replace with a Mastodon API client.

## Status
**Real:** sign-in and create account on qwerty.social (`Model/Auth/OAuthSession.swift`, `Features/Onboarding/OnboardingView.swift`). qwerty.social is the only instance offered. The app opens an `ASWebAuthenticationSession` with OAuth 2 authorization code and PKCE (S256), checks `state` and `iss`, trades the code at `/oauth/token`, keeps the access token in the Keychain (this device only, while unlocked) and revokes it on sign out. **Still sample data:** everything else, including the onboarding steps for interests, accounts to follow and appearance. They do not talk to the server, and following someone there does not follow them on qwerty.social. SwiftUI and the new file were **not compiled** (no Xcode here); each changed file only passed `swiftc -parse`. Build it in Xcode and try the sign-in on a device before shipping.

Sign-in needs two things outside this app: the hosted client document (`../pwa/oauth/client.json`, served at `https://app.qwerty.social/oauth/client.json`, which is the `client_id`) must list `qwerty://oauth` in `redirect_uris` (it does now), and qwerty.social must be able to fetch it. A custom scheme can be claimed by another app, so a universal link on qwerty.social (the app already has `applinks:qwerty.social`) is the safer production redirect. To switch, serve an association file for it, change `QwertyOAuth.redirectURI` and the `callback:` in `OAuthSession.signIn`, and list the new address in the client document. The sign-in uses the shared browser session (`.shared`) on purpose, so someone already signed in to qwerty.social in Safari goes straight to the consent screen. With the custom scheme the risk is that another app registers `qwerty://` and receives the return address. PKCE keeps a caught code useless without the verifier (it never leaves the app), and the return is checked for `state` and `iss`, so this is accepted for now and the universal link is the planned fix. The rules link on the instance card points at `https://qwerty.social/about`, which has not been checked against the live server.

Earlier scaffold status: scaffold of the six areas with real navigation, appearance and playback. Threads (Nov 2026): Cards (3c) is the default for posts and Footnote (3b) for article responses; Outline is kept for comparison (Settings → Appearance → Threads, separate pickers). Oldest first / Popular sort, full reply actions (Reply, Repost menu, Like, Bookmark, More), reply-policy icon by the time, subscriber rings, amber author cards, title kicker at the sheet's large detent. Foundation: `PostText` (Markdown + linkified @handles / #tags via qwerty:// → `AppModel.open`), `MediaView` (carousel, ALT panel, sensitive blur, GIF/duration badges) + `MediaViewer` (Immersive), `Toast` with Undo, `canSee`. See PLAN.md for what's next. Not yet ported from the PWA: moderation sheets, edit history, collections, creator tabs, follow requests list, downloads/history, full onboarding steps.

The PWA wrapper in `../wrappers/appstore/www` + `../wrappers/appstore/capacitor.config.json` stays as a fallback build.

See `DUO.md` for the iPhone Duo checklist.

## Caught up with the PWA and the mock (20 Nov 2026)
- **Data and media:** `Resources/sample.json` re-exported from the current PWA (new sample posts n46–n48, the fixed film clip and rail-line posts, all alt text). The PWA's media files the app uses ship in `Resources/media` (folder reference, same paths as the PWA; SVG avatars and favicons as PNG), so the feed works offline. `PWA.local()` resolves them; `Sample.pic()` / `memo()` prefer them too. Regenerate both with `swift_media.py` (not in this repository yet).
- **Newsfeed** is the first tab by default (notes and long reads in one feed: Subscriptions / For you / Saved, a lead story, then a story after every second note). Home + Read stays as the option: Settings → Appearance → Feed layout.
- **Save for later:** bookmark at the bottom right of every feed story and in the article toolbar; Saved segment; saved stories lead your profile's Bookmarks. Stored in `UserDefaults` (`qwerty-saved-stories`).
- **Link previews:** the three styles of the PWA: Mastodon-style (poster not on a qwerty server; "More from" footer), large qwerty card ("Written by" + Follow, discussion row), compact card.
- **Content warnings** show what they hide ("Text · 1 photo").
- **Media:** one see-through alt-text overlay (no blur, black scrim, outlined ALT chip, round close button); sensitive media says Show photo / video / GIF with the author's reason; the ALT badge stays (faint) while a photo is hidden.
- Not compiled here (no Xcode in the build sandbox); every file passes a Swift syntax parse. Build in Xcode 27.1 before shipping.


## Content matches its media (21 Nov 2026)
sample.json re-exported after the content fixes (see `../pwa/NOTES.md`, "Content matches its media"). `Creator.swift`: products are prints of their photos, Mara's media rail and Dami's collections use matching photos, and Dami's lead story / collections now use sample.json's article ids (a10, a9, a4). `SampleData.swift` fallbacks carry the main app's names and handles. Resources/media re-copied (139 files).

## Video and podcast sound (21 Nov 2026)
`Design/MediaView.swift` `VideoPage` and `Features/Casts/PlayerModel.swift` `play()` set `AVAudioSession` to `.playback` (video `.moviePlayback`, audio `.spokenAudio` with `.longFormAudio`) and activate it before playing, so the Ring/Silent switch no longer silences them; `VideoPage` pauses the podcast player first, and `PlayerModel` unmutes `av`. sample.json re-exported (n10 video has `silent: true`, unused here). Not compiled in the sandbox; build in Xcode to confirm. See `../pwa/NOTES.md`, "Video sound and podcast audio".

## Filters (23 Nov 2026)
Keyword and topic filters like the PWA's: `Model/ContentFilter.swift` (Mastodon `/api/v2/filters` model, `FilterMatcher` with the PWA's matching rules, `TopicIndex` on Apple's on-device `NLEmbedding` sentence embedding), `AppModel.filterHit(_:in:)`, `NoteRow(note:context:)` with `FilterCover` (Warn) and the sensitive cover (Blur media), Hide in Home / For you / hashtag feeds / profiles, Settings → Filters (`Features/Other/FiltersView.swift`). Topic thresholds were tuned on the PWA's model; re-tune for Apple's embedding in Xcode. Not compiled in the sandbox; build in Xcode to confirm. See `../pwa/NOTES.md`, "Filters (keyword and topic)".

## Flipboard data (Dec 2026)
`Resources/flipboard.json` (Flipboard accounts, desks, magazines and starter packs) is generated from the PWA by `node tools/export-flipboard.mjs` (`--check` to test it is current). `Model/Flipboard.swift` loads it; magazines show a Magazine pill, and onboarding has an "Accounts to follow" step. Initials avatars are drawn locally, so there are no network calls for them. Parsed with `swiftc -parse` and the model files type-checked and run on Linux; the SwiftUI screens were not compiled here, so build in Xcode. Details: `../pwa/NOTES.md`, "Flipboard data on iOS".

Build check in Xcode before merging (only `swiftc -parse` ran on the views; `Flipboard.swift` and `Models.swift` also type-check against a stub for `PWA.local`):
- Build the Qwerty scheme and run `FlipboardTests`.
- `Features/Onboarding/OnboardingView.swift`: the new "Accounts to follow" step (picks, follow order, skipping when the catalog is empty).
- `Features/Profile/ProfileView.swift`: the About rows and the curator shelf on a magazine profile.
- `Design/Components.swift`: the Magazine pill and the initials avatars.
- `SampleJSON.swift` (raw-string literal) and `SampleData.swift` still compile with the new `Models.swift`.
- Look at the onboarding step on a device or simulator at the largest text size.
