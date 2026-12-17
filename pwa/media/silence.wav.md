# silence.wav

A 50 millisecond clip of silence (444 bytes: 8-bit mono PCM, 8000 Hz, 400 samples of the middle value 0x80). Both reader pages
play it once on the first tap, so iOS Safari lets the page start the real episode audio later without another tap.

It is a file and not a `data:` address because the reader pages send `media-src 'self' blob: https:`, and `data:` stays out of that
list on purpose. The file is generated, so there is no author or license to credit. To make it again, from `pwa/`:

```sh
node -e "
const n = 400, b = Buffer.alloc(44 + n, 0x80);
b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12);
b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24);
b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
require('fs').writeFileSync('media/silence.wav', b)"
```

`tests/escaping.spec.js` checks that tapping a reader page does not raise a CSP violation, and `tests/headers.spec.js` that the
file is served.
