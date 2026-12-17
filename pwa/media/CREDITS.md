# Media credits

Openly licensed sample media used in Qwerty's pages and the native app. CC BY requires credit "in any reasonable manner": keep this file with the media, and show the same credit in the app (episode/video details) before release.

| File(s) | Work | Author | License | Source | Changes |
|---|---|---|---|---|---|
| `audio/open/librispeech-198-209-0000.*` | *Northanger Abbey*, ch. 12 (Jane Austen), opening lines, read aloud (corrected Nov 2026: earlier listed as *Sense and Sensibility*; identified from the recording and checked against the text) | Heather Barnett, LibriVox volunteer (reader name not yet re-checked against LibriSpeech SPEAKERS.TXT) | CC BY 4.0 (LibriSpeech SLR12) | openslr.org/12 via github.com/librosa/data | Loudness-normalised (EBU R128, −16 LUFS), Opus + AAC; ALAC copy decoded from the AAC |
| `audio/open/librispeech-3436-172162-0000.*` | *The Age of Chivalry*, ch. IX "The Adventure of the Cart" (Thomas Bulfinch), opening, read aloud (corrected Nov 2026: earlier listed as ch. 18 "Perceval") | Anders Lankford, LibriVox volunteer (reader name not yet re-checked against LibriSpeech SPEAKERS.TXT) | CC BY 4.0 (LibriSpeech SLR12) | openslr.org/12 via github.com/librosa/data | Same |
| `audio/open/librispeech-5703-47212-0000.*` | *The Ashiel Mystery* (Marion Bryce), ch. XVI, read aloud | Garth Comira, LibriVox volunteer (reader name not yet re-checked against LibriSpeech SPEAKERS.TXT) | CC BY 4.0 (LibriSpeech SLR12) | openslr.org/12 via github.com/librosa/data | Same |
| `audio/open/kevin-macleod-vibe-ace-30s.*` | "Vibe Ace" | Kevin MacLeod (incompetech.com) | CC BY 3.0 | Free Music Archive via github.com/librosa/data | First 30 s, 4 s fade-out, −16 LUFS |
| `video/sintel-dialogue-52s.*`, `video/sintel-dialogue-52s.en.vtt`, `photos/sintel-dialogue-1280x720.*` | *Sintel* (short version) | © Blender Foundation, durian.blender.org | CC BY 3.0 | github.com/mdn/shared-assets | 0:16–1:08 excerpt, H.264/AAC 720×306; captions shifted −16 s; poster frame at 0:26.5; AV1/Opus (.av1.webm) and HEVC (.hevc.mp4, original AAC) re-encodes of that excerpt |
| `video/sintel-tent-16s.*`, `video/sintel-city-11s.*`, `photos/sintel-tent-1280x720.*`, `photos/sintel-city-1280x720.*` | *Sintel* (short version) | © Blender Foundation, durian.blender.org | CC BY 3.0 | cut from `video/sintel-dialogue-52s.mp4` above | 0:24–0:40.5 and 0:41–0:52 of that excerpt; H.264 + HEVC (AAC) and AV1 (Opus), stereo downmix; posters are frames at 0:27 and 0:48 |
| `video/flower.*`, `video/friday.*` | MDN sample videos | Mozilla MDN contributors | CC0 | MDN cc0-videos | .mp4 unchanged; .av1.webm (AV1/Opus) and .hevc.mp4 (HEVC, original AAC) re-encoded from it; `photos/ani-flower-*` is a frame of `flower.mp4` at 0:04.9 |
| `audio/podcasts/*` | Transcript-line narration | Synthesised with Kokoro-82M (Apache-2.0 model) | Project's own | — | Stand-ins for episodes without real recordings |

Excluded on purpose: two librosa tracks under CC BY-NC (non-commercial), and MDN's "voices around a fire" (no stated source or license).

## Code and fonts that ship with the app

| Folder | What | License | Source |
|---|---|---|---|
| `vendor/react-18.3.1/` | React and ReactDOM 18.3.1 (UMD, production builds). Checked against the npm registry: the packages match the published SHA-512 and the files match the SHA-384 `support.js` pins | MIT | npmjs.com/package/react, react-dom |
| `vendor/roboto-flex-5.3.2/` | Roboto Flex, variable, Latin and Latin Extended | SIL OFL 1.1 (`OFL.txt`) | @fontsource-variable/roboto-flex |
| `vendor/material-symbols-rounded-5.3.13/` | Material Symbols Rounded, variable (weight and fill) | SIL OFL 1.1 as packaged by fontsource (`LICENSE`); Google publishes the icons under Apache 2.0 | @fontsource-variable/material-symbols-rounded |

These replace the copies the pages used to load from unpkg.com and fonts.googleapis.com.

