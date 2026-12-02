# Audio in Qwerty

Audio files live in this folder. Each clip is stored in up to four formats with the same base name. `audio-sources.js` chooses one per device (images, GIFs and video: `../README.md`).

| File | Codec / container | Role | Plays in |
|---|---|---|---|
| `<name>.alac.mp4` | Apple Lossless in MP4 (M4A brand; named .mp4 because the viewer does not serve .m4a) | Primary on Apple: Safari (macOS, iOS, iPadOS), every iOS browser, WKWebView, the native app | Apple's media stack only |
| `<name>.aac.mp4` | AAC-LC in MP4, fast start | Older Apple devices (WebKit that doesn't report ALAC), and everyone's last resort | All current browsers |
| `<name>.opus.webm` | Opus in WebM | Primary everywhere else: smallest at equal quality, royalty-free | Chrome, Edge, Firefox, Android (and Safari 17.5+, though Apple now gets ALAC) |
| `<name>.flac` | FLAC | Optional lossless tier off Apple, made only from lossless masters | Chrome 56+, Firefox 51+ |

Order on Apple: ALAC → AAC. Order elsewhere: (FLAC with `{ lossless: true }`) → Opus → AAC. Apple is detected by `navigator.vendor` (`Apple Computer, Inc.`), and every choice is still gated on `canPlayType`, so Chrome on a Mac takes the Opus path and an Apple device whose WebKit doesn't report ALAC gets AAC. An `<audio>` whose ALAC/Opus/FLAC file fails to load drops to the AAC copy (`QwertyAudio.fallback`).

## Encoding

`tools/encode-audio.sh <voice|podcast|music> <master> [out_dir] [--no-alac]` (writes ALAC by default)

| Profile | Loudness | Opus (mono / stereo) | AAC (mono / stereo) |
|---|---|---|---|
| voice | −16 LUFS | 32 / 48 kb/s, speech mode | 64 / 96 kb/s |
| podcast | −16 LUFS | 48 / 64 kb/s | 64 / 128 kb/s |
| music | −14 LUFS | 96 / 128 kb/s | 128 / 256 kb/s |

- **Loudness:** every output is normalised to EBU R128 in two passes, with a true-peak ceiling of −1.5 dBTP, so clips play at a consistent level.
- **Lossless copies:** from a lossless master, FLAC and ALAC are written at 24-bit, so the normalisation gain adds no rounding error. From a lossy master, ALAC is 16-bit and bit-exact to the decoded AAC: a stand-in that plays the Apple path, no better than the AAC.
- **Masters:** use WAV, AIFF, FLAC or ALAC. A lossy master (MP3, AAC, Opus) still gets the Opus, AAC and ALAC copies, but no FLAC.
- **Requirements:** ffmpeg with libopus. On macOS, `brew install ffmpeg`.

## Playback and recording

```js
QwertyAudio.attach(audioEl, 'media/audio/episode-12');                   // ALAC → AAC on Apple; Opus → AAC elsewhere
QwertyAudio.attach(audioEl, 'media/audio/episode-12', { lossless: true }); // FLAC first (off Apple)
QwertyAudio.pick('media/audio/voice-0412');                              // one URL, for players that set .src
QwertyAudio.pick('media/audio/voice-0412', { alac: false });             // a clip with no ALAC copy
QwertyAudio.fallback('media/audio/x.alac.mp4');                          // -> 'media/audio/x.aac.mp4' (for a detached <audio>'s error handler)
new MediaRecorder(stream, { mimeType: QwertyAudio.recorderMime() });     // voice notes: WebM/Opus, or MP4/AAC on Safari
QwertyAudio.support();                                                   // what this browser can play and record
```

## Podcast episodes in the app

`podcasts/<episode>-NN.alac.mp4`, `.opus.webm` and `.aac.mp4` are short stand-in clips, one per transcript line, voiced with the open-source Kokoro-82M model (Apache-2.0) and encoded with `tools/encode-audio.sh podcast`. Each show has its own voice. They play at their line's time in AniF7v4, its builds and Qwerty Native iOS (see the `AUDIO` map in each page). Their ALAC copies (Nov 2026) were made from the AAC files, because the Kokoro renders weren't kept: lossless containers of lossy audio, there so Apple devices exercise the ALAC path. They have no FLAC copy.

To use a real recording, encode it (`bash tools/encode-audio.sh podcast master.wav media/audio`) and set that episode's entry to `{ src: 'media/audio/<name>' }`. The whole file then drives the player's clock, so the scrubber, chapters, transcript highlight, speed and sleep timer follow the real audio.

## Real recordings (open licences)

`open/` holds openly licensed recordings (credits: `../CREDITS.md`): three LibriVox readings (CC BY 4.0, via LibriSpeech) open The Slow Hour and Field Notes episodes, and Kevin MacLeod's "Vibe Ace" (CC BY 3.0, first 30 s) is the Low Tide Radio theme. They're listed first in each episode's `AUDIO` clips with their own path, so they play from 0:00 and the transcript clips follow at their times. Their ALAC copies are also made from the AAC files. LibriSpeech's FLAC originals (openslr.org/12) would give true lossless copies: download them on your machine and re-run `encode-audio.sh` on them (this workspace can only reach GitHub).
