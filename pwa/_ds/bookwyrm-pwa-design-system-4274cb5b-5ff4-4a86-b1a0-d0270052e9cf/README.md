# Bookwyrm PWA — Design System

A PWA for reading & socializing on **Bookwyrm** (federated book tracking) and **Mastodon** (federated microblogging). The interface aims to feel like a **well-printed book in an Apple app**: warm paper, ink-on-page typography, generous whitespace, and Apple-HIG polish where it matters (haptics, materials, sheets, system semantics).

The design language sits at the intersection of three influences:

- **Oku.club** — minimalist, editorial, library-like. Beige paper, big book covers, restrained palette, serif accents.
- **Apple HIG** — clarity, deference, depth. SF-grade type discipline, system materials, soft inner shadows, generous tap targets, native-feeling motion.
- **The Fediverse** — Bookwyrm + Mastodon ActivityPub. Lightweight social, lots of text, federated identities (`@handle@server`), content warnings, accessible by default.

> Bookwyrm has no public REST API at the time of writing; integration is via ActivityPub + scraping a logged-in user's feed, or a thin server proxy. The PWA is designed to degrade gracefully when Bookwyrm endpoints are unstable, and Mastodon is the primary social spine.

---

## Sources & references

These were not provided as files — they are the inspiration corpus. Saved here in case a future agent has access.

- **Oku.club** — https://oku.club (visual reference)
- **Bookwyrm** — https://bookwyrm.social, GitHub: https://github.com/bookwyrm-social/bookwyrm
- **Mastodon** — https://joinmastodon.org, https://docs.joinmastodon.org/api
- **Apple HIG** — https://developer.apple.com/design/human-interface-guidelines

---

## Index

| File / folder | What's in it |
| --- | --- |
| `README.md` | This file — context, content rules, visual foundations, iconography. |
| `SKILL.md`  | Agent-Skills compatible manifest. |
| `colors_and_type.css` | All color and type tokens (CSS vars + semantic classes). Import this first. |
| `fonts/` | Graphik (display/UI), Fakt Pro (body). Serif (Newsreader) loads from Google Fonts as a **substitution** — see CAVEATS below. |
| `assets/` | Logos, mark, generic covers, background textures, icon sprites. |
| `preview/` | Self-contained cards that populate the **Design System** review tab. |
| `ui_kits/pwa/` | The book-tracking PWA shell — home, book detail, shelves, profile, composer. |
| `ui_kits/social/` | Mastodon-side timeline + post composer + book-share card. |

---

## Content fundamentals

The voice is **calm, literary, second-person, never breathless**. We are a quiet companion for readers, not a hype machine. We borrow editorial cadence (long thought, short follow-up) and apply Apple's plainspoken UI register to system copy.

### Tone

- **Calm. Specific. Slightly bookish.** "Slip a bookmark in" beats "Save your progress."
- **Second person, present tense.** "You're reading," "Add to your shelf," not "User adds to their shelf."
- **No emoji in product chrome.** Reserved for user-generated content (posts, reviews). The UI uses real iconography.
- **No exclamation marks in system copy.** A single "." carries the weight.
- **Sentence case.** Always. "Add to currently reading", not "Add To Currently Reading".
- **Numbers spelled out under ten** for body copy ("seven reviews"), digits for UI labels ("7").

### Verbs we use

| Action | We say | We don't say |
| --- | --- | --- |
| Start tracking a book | "Start reading" | "Add to library" |
| Mark complete | "Mark as finished" | "Mark as read" / "Complete" |
| Save for later | "Want to read" | "Wishlist" / "Save" |
| Stop without finishing | "Set down" | "Did not finish" / "Abandon" |
| Share a quick thought | "Note" | "Post" / "Status" |
| Share a long review | "Review" | "Article" |

### Example copy

> **Empty shelf**
> *"Nothing here yet. Add the book you're currently reading and we'll keep a quiet record of how it goes."*

> **Confirmation after finishing a book**
> *"Finished. Eleven days, two hundred and seventy pages. A short review?"*

> **Federation status**
> *"Posted to your shelf at @you@bookwyrm.social. Visible across the fediverse."*

> **Error — Bookwyrm unreachable**
> *"Your Bookwyrm instance isn't answering. We saved this locally and will sync when it's back."*

> **Microcopy — destructive**
> *"Set this book down? Your progress stays in your history."*

### Casing & punctuation rules

- **Sentence case** for headlines, buttons, menu items.
- **Title Case** only for proper nouns (book titles, author names, federated handles).
- **Curly quotes** in user-rendered text. Straight quotes in code.
- **En dashes** for ranges (`pp. 122–138`), em dashes — sparingly — for asides.
- Book titles set in *italic serif*. Author names in regular sans.

---

## Visual foundations

### Palette philosophy

A **two-temperature** system: **warm paper** for surfaces, **deep ink** for type, with a single **ochre/rust accent** that recalls a bookmark ribbon or buckram cloth. Status states borrow from a printer's drawer — a **claret spine** for *currently reading*, a **sage** for *finished*. Apple semantic colors (blue, red, green) appear only where the system expects them: links, destructive confirmations, success toasts.

We **do not** use bluish-purple gradients, neon, or any "tech startup" palette. If a surface needs energy, it gets a real photographic cover, not a color wash.

See `colors_and_type.css` and the preview cards for the full token list.

### Type

- **Display: Graphik Super** at 900, tracked tight (-2.5%). Used at section headers and the splash. Rare. Earns its place.
- **UI: Graphik** 400/500/600 — Apple-HIG-like clarity. This is most of the interface.
- **Body / reading: Fakt Pro** at 400. Slightly softer than Graphik for long status text and reviews.
- **Editorial: Newsreader** (italic) — for book titles in cards and in the reading view. The literary moment.
- **Mono: ui-monospace / SF Mono** — for ISBNs, federated handles, instance URLs.

Numerals use **tabular-nums** in any UI where they line up (page counts, ratings, dates).

### Spacing & layout

- **4pt grid.** All spacing is a multiple of 4.
- **Page padding**: 16 on mobile, 24 on tablet, 40 on desktop. Long-form reading caps at **640px** measure.
- **Density** is low. We prefer one calm row of information per 56–72px than three crammed rows.
- **Fixed elements**: the bottom tab bar on mobile (88pt incl. safe-area). A top large-title that shrinks on scroll, à la iOS.
- A **card** is the dominant container — 1px hairline + soft `--shadow-2`, never a heavy drop.

### Backgrounds & surfaces

- Default page = `--paper-50` (#FBF8F3). Never pure white in light mode.
- Cards = `--paper-100`, recessed wells = `--paper-200`.
- **No gradients on UI chrome.** Gradients appear only as **protection scrims** beneath text over a book cover (top + bottom 64px linear black-to-transparent at 40%).
- **Full-bleed imagery** is reserved for the book detail hero and the splash. Otherwise images sit inside a card with hairline + radius.
- A subtle paper-noise texture (1% opacity, ~120px tile) can be applied to the body in marketing surfaces. Not in app chrome.

### Materials & translucency (Apple-style)

- The bottom tab bar, top nav, and sheets use `--material-regular` (a paper-tinted translucency) with `backdrop-filter: saturate(180%) blur(20px)`.
- Sheets are presented with a 22px top radius, a 36×5 drag handle in `--fg4`, and a `--bg-overlay` scrim behind them.
- Modals fade + slight scale (0.97 → 1) over 220ms with `--ease-emphasized`.

### Motion

- **Easing**: `cubic-bezier(0.32, 0.72, 0, 1)` for everything that "lands" (sheets, modals, page transitions). `cubic-bezier(0.4, 0, 0.2, 1)` for everything else.
- **Durations**: 140 / 220 / 420ms. Nothing exceeds 500ms.
- **Hover**: opacity drops to 0.7 on text/icon, never a color change.
- **Press**: a 0.96 scale with `transform-origin: center`, no shadow change. Returns on release with the same curve.
- **No bounces.** No springs that overshoot. Things land.

### Borders & shadows

- **Hairline**: `1px solid rgba(26,23,20,0.08)`. The default separator.
- **Inset shadows** are used on pressed states ("letterpress on paper"): `inset 0 1px 0 rgba(74,32,8,0.04), inset 0 0 0 1px rgba(74,32,8,0.06)`.
- **Outer shadows** are warm (brown-tinted, never blue-gray). See `--shadow-1` through `--shadow-4`.
- **Book covers** use `--shadow-book` — a sharper, deeper shadow that gives the cover weight against paper.

### Radii

- 4 / 8 / 12 / 16 / 22 / 28 / 999.
- iOS-sheet radius = 22. Button radius = 12. Cover radius = 4 (a book is mostly square-cornered).
- We **continuous-corner** wherever possible (`border-radius` works; on Apple platforms, the actual rendering uses the squircle).

### Imagery vibe

- **Warm.** Book covers shot under daylight, soft contrast. Avoid cool/blue tints.
- A faint film grain is acceptable on hero imagery.
- No drop shadows on photographic content other than book covers (which get the book-shadow).
- We never put text in an image. Text overlays the image at the card level, with a protection gradient.

### Capsules vs. fills

- A **capsule** (`--radius-pill`) signals a *toggleable* or *filterable* state ("Currently reading", "By Ursula K. Le Guin").
- A **rectangle** signals a primary action ("Start reading", "Post review").
- A **plain text link** signals a tertiary navigation.

### Layout rules

- **Top nav** is sticky-translucent on mobile, with a large title that collapses to inline on scroll.
- **Bottom tab bar** has four to five items max: Home / Search / Compose / Shelves / Profile.
- **Compose** is a **center FAB-in-tab** (slightly larger, lifted, with the accent color). Not a free-floating FAB — anchored to the tab bar like Apple's emerging center-prominence pattern.

---

## Iconography

We use **Phosphor Icons** (regular weight, 1.5px strokes) as the system icon set. It pairs well with Graphik and reads as friendly-but-precise — closer to the SF Symbols feel than the harder Heroicons. Loaded via CDN from `unpkg.com/@phosphor-icons/web@2.1.1`.

- Default weight: **regular** (1.5px stroke).
- Tab bar uses **regular**, with **fill** on the active tab.
- All icons render at multiples of 4 (16, 20, 24, 28).
- Icons inherit `currentColor`.
- We **never** mix icon sets. Phosphor only.

### Emoji

- **Allowed** in user content (reviews, notes, Mastodon posts) — they're part of how people write.
- **Disallowed** in UI chrome, system messages, empty states, marketing copy.

### Unicode glyphs as icons

- `★` for filled rating (5-star), `☆` for empty, `½` accepted for half-star.
- `→` for "go to" in editorial pull-out links.
- That's it. Everything else is Phosphor.

### Logos / mark

- Project logo and Bookwyrm/Mastodon marks live in `assets/`.
- The Bookwyrm "snake" mark and Mastodon "M" are upstream brands — we use them as supplied and respect their guidelines. Our mark is a literary monogram (see `assets/mark.svg`).

> **CAVEATS / substitutions** noted in this README:
> - **No serif font supplied.** Newsreader is loaded from Google Fonts as the closest open-source match. Replace with the licensed serif of choice (the original Oku.club uses a custom serif; a paid alternative would be GT Sectra, Tiempos Text, or Söhne Schmal Halbfett).
> - **Phosphor Icons** is a CDN-loaded substitution — flag if you'd like a different set (Lucide, SF Symbols replicas, or a custom set).

---

## Using this system

Import the CSS once at the top of any HTML:

```html
<link rel="stylesheet" href="colors_and_type.css" />
<link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/regular/style.css" />
<link rel="stylesheet" href="https://unpkg.com/@phosphor-icons/web@2.1.1/src/fill/style.css" />
```

Then reach for semantic CSS vars (`var(--fg2)`, `var(--bg-card)`, `var(--shadow-2)`, etc.) rather than raw hex. New components should compose from the radius / shadow / spacing scales above.

See `ui_kits/pwa/index.html` for the canonical example.
