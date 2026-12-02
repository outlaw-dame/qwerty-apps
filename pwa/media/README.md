# Media formats in Qwerty

Every asset is stored in a few formats under one base name. Pages always write the primary
name; `media/media-sources.js` (images, GIFs, video) and `media/audio/audio-sources.js` (audio)
pick what each device actually loads. "Apple" below means Apple's media stack: Safari on macOS,
iOS and iPadOS, every browser on iOS/iPadOS (all WebKit), WKWebView apps (the Capacitor App Store
build) and the native SwiftUI app. Chrome on a Mac is not Apple's stack and takes the other path.

| Kind | Apple | Everyone else | Last resort | Files |
|---|---|---|---|---|
| Photos, avatars | AVIF | AVIF | HEIC (browsers that decode HEIC but not AVIF; only where `.heic` is hosted), then WebP | `x.avif`, `x.webp` here; `x.heic` on a server that serves it |
| GIFs | WebM (VP9) video | WebM (VP9) video | animated WebP | `media/gifs/x.webm`, `x.webp` |
| Video | HEVC / H.265 in MP4 (`hvc1`) | AV1 + Opus in WebM | H.264 + AAC in MP4 | `media/video/x.hevc.mp4`, `x.av1.webm`, `x.mp4` |
| Audio | ALAC (Apple Lossless) in MP4 | Opus in WebM | AAC-LC in MP4 (older Apple devices, and everyone's fallback) | `x.alac.mp4`, `x.opus.webm`, `x.aac.mp4` |

Each choice is also gated on the browser's own answer (`canPlayType`, or an image decode probe), so a
device never gets a format it can't play, and a file that fails to load steps down to the next one.

## Why this split

- **AVIF first for images.** Supported by Chrome 85+, Firefox 93+, Edge 121+ and Safari 16+ (iOS 16,
  macOS Ventura; Safari 16.4 on Monterey and Big Sur): about 93 % of users. HEIC only helps a browser
  that decodes HEIC but not AVIF (Safari 17 added HEIC), so in practice it is rarely served on the web;
  it matters more for iPhone photos people upload, which arrive as HEIC. WebP (Safari 14+, every other
  current browser) catches the rest.
- **HEIC hosting.** The claude.ai viewer refuses to serve `.heic` files, so this project ships only the
  `.webp` siblings and `media-sources.js` has `HEIC_HOSTED = false` (chain: AVIF → WebP). On a real
  deployment, run `tools/encode-images.py` (it writes `.heic` too), serve them as `image/heic`, and set
  `HEIC_HOSTED = true` or put `data-qm-heic` on the page's `<html>`.
- **HEVC on Apple, AV1 elsewhere.** Safari decodes AV1 only with a hardware decoder (A17 Pro, M3 and
  later), but decodes HEVC in hardware on every Apple device that runs a current OS. Chrome, Edge,
  Firefox and Android play AV1 in WebM (in software where there's no hardware decoder). H.264 stays for
  anything older.
- **GIFs as WebM video.** A looping, muted, inline VP9 video is a tenth the size of the GIF and a
  third of the animated WebP (Newton's cradle: 300 KB GIF, 100 KB WebP, 31 KB WebM). Safari plays WebM
  fully from iOS 17.4 / macOS Safari 16; anything that can't gets the animated WebP.
- **ALAC on Apple, Opus elsewhere.** As asked: Apple devices get Apple Lossless, older Apple devices
  (whose WebKit doesn't report ALAC) get AAC, and everything else gets Opus. Other browsers can't play
  ALAC, so it is never offered off Apple.

## Encoding (all open-source encoders)

| What | Command | Encoders |
|---|---|---|
| Image siblings | `python3 tools/encode-images.py` (every AVIF a page uses; `--no-heic` for WebP only, `--all` for every AVIF) | libheif + x265 (HEIC), libwebp |
| Video | `bash tools/encode-video.sh video media/video/<name>.mp4` | SVT-AV1 + libopus, x265, x264 |
| GIF | `bash tools/encode-video.sh gif media/originals/gifs/<name>.gif` | libvpx (VP9) |
| Audio | `bash tools/encode-audio.sh podcast <master.wav>` (see `audio/README.md`) | ALAC, AAC, libopus, FLAC (ffmpeg) |

After adding a video or GIF, add its name to `VIDEOS` or `GIFS` in `media-sources.js`: only listed
names are rewritten, so a file without siblings never points at a missing file.

Quality settings (Nov 2026, measured against the masters):

- **Images:** AVIF q60 (unchanged), HEIC q44, WebP q78, so the three match in fidelity (mean PSNR to the
  master within about 0.3 dB). HEIC ≈ 0.85× and WebP ≈ 1.05× the AVIF's bytes. Photo siblings are cut from
  `originals/photos/*.jpg` with the same cover + centre crop as the AVIF, not re-encoded from the AVIF.
- **Video:** AV1 CRF 38 (SVT-AV1 preset 4, 8-bit Main) and HEVC CRF 26 (x265 slow, Main, `hvc1`) both
  hold SSIM ≈ 0.988–0.992 / PSNR 44–47 dB to the H.264 master. The HEVC copy passes the master's AAC
  through untouched; AV1 gets Opus (96 kb/s stereo, 128 kb/s 5.1).

| Clip | H.264 (master) | AV1 WebM | HEVC MP4 |
|---|---|---|---|
| flower (960×540, 5 s) | 1,101 KB | 185 KB | 376 KB |
| friday (640×480, 6 s) | 503 KB | 334 KB | 394 KB |
| sintel-dialogue-52s (720×306, 52 s, 5.1 audio) | 1,790 KB | 1,517 KB (5.1 Opus is ~830 KB of it) | 1,714 KB |

The H.264 masters are themselves lossy, so the AV1/HEVC copies can't be better than them, only
smaller. With a better master (ProRes, a camera original) re-run `encode-video.sh` on that instead.
