# qwerty. — the PWA (canonical source)

This folder is the source of truth for Qwerty's apps. The native app in [`../ios/`](../ios/) is ported from it, and the store wrappers in [`../wrappers/`](../wrappers/) are bundles built from it.

## The pages

| File | What it is |
| --- | --- |
| `index.html`, `index.js` | The entry page at `/app/`. It sends a signed-out visitor to `Onboarding.dc.html` and a visitor with a stored session to `AniF7v4 Newsfeed.dc.html`. See `NOTES.md`, "Entry page". |
| `AniF7v4.dc.html` | The app: home, newsfeed, profiles, articles, Casts (podcast player), compose, activity, settings and the rest, in one page. Framework7 UI with iOS, Material and other themes. |
| `AniF7v4 Newsfeed.dc.html` | A variant of the app built around the Newsfeed proposal (see `NOTES.md`, "Newsfeed proposal"). |
| `Onboarding.dc.html` | The first-run flow: sign up or sign in (Mastodon / Bluesky), pick topics and accounts to follow, then hand over to the app. |
| `support.js` | The page runtime that renders `.dc.html` pages (see below). |
| `NOTES.md` | The project's design notes: decisions, what is built, platform rules and where assets live. Read it before changing anything. |
| `vendor/` | Third-party libraries with their licences: Framework7 9.4.0, Framework7 Icons 5.0.5, Phosphor 2.1.1, Newsreader 5.3.0 (OFL), nav icons (Iconoir, Phosphor), onnxruntime-web 1.31.1, plus Qwerty's own `qwerty-ai/` (bring-your-own-key AI clients) and `qwerty-topics/` (on-device topic filters; the model loads only when topic filters are turned on). |
| `media/` | Every photo, avatar, emoji, GIF, video and audio clip the pages use, with their format siblings. `media/README.md` explains the formats, `media/media-sources.js` and `media/audio/audio-sources.js` pick one per device, and `media/CREDITS.md` and `media/photos/credits.tsv` credit them. |
| `_ds/bookwyrm-pwa-design-system-…/` | The design system the pages link: `colors_and_type.css` (colour and type tokens), `_ds_bundle.js`, its manifest and README. |

## Opening it

Serve this folder with any static web server and open a page, for example:

```sh
cd pwa
python3 -m http.server 8000
# then open http://localhost:8000/AniF7v4.dc.html
```

Opening the files straight from disk (`file://`) does not work reliably, because `support.js` fetches the page's own source and the media scripts fetch files next to it.

### What `.dc.html` needs

A `.dc.html` page is not plain HTML: its markup sits inside an `<x-dc>` element and its logic in a `<script data-dc-script>` block, and `support.js` (a generated runtime, "dc-runtime") parses that and renders it with React. So:

- **`support.js` is required.** Every page loads it with `<script src="./support.js">`. Without it the page shows nothing useful.
- **It needs no outside host to load.** React, ReactDOM and the fonts are in `vendor/`. The one thing a page may still fetch on its own is a picture or video from a feed's server (AniF7v4 pages), and the AI settings call the provider the person types in. Host headers are in `NOTES.md`, "Host headers".
- **With those, it runs standalone** from any static server; no build step and no claude.ai viewer are needed. Some behaviour that talks to the design tool's host (`parent.postMessage`) simply has no listener outside it. This was checked by reading `support.js`, not by running the pages in a browser here.

## Fonts

`colors_and_type.css` declares Graphik, Graphik Super and Fakt, which are commercial faces. Their font files are **not** in this public repository. Without them the type falls back along each stack (`SF Pro` / `-apple-system` / `system-ui`), which is how the pages look on most machines anyway. To use them, add a licensed copy as `_ds/bookwyrm-pwa-design-system-…/fonts/` with the file names the CSS lists. Newsreader is included (OFL) in `vendor/newsreader-5.3.0/`.

## Not included

- `media/originals/` (the full-size JPEG, GIF and PNG masters that `media/photos/` and `media/gifs/` were cut from) and `media/review/`: no page references them. `tools/` (the encode and check scripts `media/README.md` and `NOTES.md` mention) is not here either.
- Phosphor's `.ttf` and `.svg` fallbacks named in `vendor/phosphor-2.1.1/*/style.css` were never in the project; browsers use the `.woff2` / `.woff` files, which are included.

## The wrappers are built from these pages

`../wrappers/appstore/www/index.html` and `onboarding.html`, and `../wrappers/playstore/www/` likewise, are single-file bundles built from `AniF7v4.dc.html` and `Onboarding.dc.html` (App Store locked to `theme=ios`, Play Store to `theme=md`), with the media they use copied beside them. The bundle script (`build_bundles.py`, see `NOTES.md`, "Bundles") is not in this repository yet, so after changing a page here the bundles have to be rebuilt outside it and checked in.
