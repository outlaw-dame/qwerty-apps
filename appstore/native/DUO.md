# iPhone Duo checklist (checked 3 Nov 2026)

Sources: developer.apple.com/iphone-duo/prepare, HIG "Designing for iPhone Duo", Tech Talks 111461–111466.

## SDK
- iOS 26 SDK builds run letterboxed in the middle of the inner display. iOS 27 fills most of it but avoids the status bar on the right. **iOS 27.1+** goes edge to edge, with toolbars and tab bars running vertically under the status bar. → We build with Xcode 27.1.
- App Store minimum is still the Xcode 26 / iOS 26 SDK (since 28 Apr 2026). Submitting Duo screenshots in App Store Connect adds an "optimized for iPhone Duo" badge to the product page.

## Rules followed in this codebase
- [x] No `UIScreen.main`, idiom checks, fixed device sizes or orientation checks. Layout is decided by size classes, `GeometryReader` and width > height (VideoPlayerView).
- [x] "Regular width" isn't treated as iPad. The inner display gets the same `NavigationSplitView` as iPad, and it collapses to a single stack when closed.
- [x] Navigation state lives in `AppModel`, so folding mid-session keeps the person's place.
- [x] Only system bars are used (`TabView`, `NavigationSplitView`, `.toolbar`), which the system makes vertical. Every toolbar item has a title and an icon. Close uses `.cancellationAction` (top slot) and compose/post use `.topBarPinnedTrailing`. Overflow goes in a standard ellipsis `Menu`.
- [x] The video player turns off vertical toolbars (`.toolbarVerticalBehavior(.disabled)`), which Apple allows for full-screen video.
- [x] `ArrangementView` (split) pairs Now Playing artwork with the transcript, and (overlay/split) the video with its controls. It falls back to `ViewThatFits`.
- [x] Reserved regions: the video transport moves as one group away from the fold (division) and the inner camera (occlusion). Scrolling lists are never displaced.
- [x] The hinge angle is only used for an optional artwork effect, never for layout.
- [x] Hero media uses fill on compact width and fit on regular width, so nothing important is cropped.
- [x] `UIApplicationSupportsMultipleScenes` plus a "Post" window scene, for side-by-side multitasking on the inner display.

## To test (Xcode 27.1, iPhone Duo simulator in Device Hub)
Launch on the outer display, go three screens deep, then unfold. Pause at several hinge angles (⌥ slider). Rotate both folded and unfolded. Try Split View next to another app. Open sheets, alerts, menus and the keyboard. Play a video in book pose.

Still needs a real device: camera, reachability when partly folded, haptics and performance.
