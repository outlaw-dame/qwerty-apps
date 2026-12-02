/* audio-sources.js — pick the best audio format each device can play, and the best
 * format to record voice notes in. No dependencies. Pairs with tools/encode-audio.sh,
 * which writes <name>.opus.webm, <name>.aac.mp4, <name>.alac.mp4 and (from lossless
 * masters) <name>.flac.
 *
 *   QwertyAudio.attach(audioEl, 'media/audio/episode-12', { lossless: false })
 *       fills <audio> with <source> elements in preference order and loads it.
 *   QwertyAudio.pick('media/audio/episode-12')
 *       returns the single best URL (for players that set .src directly).
 *   QwertyAudio.recorderMime()
 *       MediaRecorder type for voice notes: WebM/Opus where supported, else MP4/AAC.
 *
 * Order on Apple's media stack (Safari on macOS / iOS / iPadOS, every iOS browser, WKWebView):
 *     ALAC (Apple Lossless in MP4), then AAC for older Apple devices whose WebKit doesn't
 *     report ALAC support.
 * Order everywhere else (Chrome, Edge, Firefox, Android, Linux, Chrome on a Mac):
 *     Opus/WebM, then AAC/MP4. With { lossless: true }, FLAC first where it plays
 *     (Chrome 56+, Firefox 51+).
 * Apple is detected by navigator.vendor ('Apple Computer, Inc.'), and every choice is still
 * gated on canPlayType, so a device that can't play a format never gets it.
 * Pass { alac: false } for a clip that has no ALAC copy.
 */
(function (root) {
  'use strict';
  var TYPES = {
    alac: 'audio/mp4; codecs="alac"',
    opus: 'audio/webm; codecs="opus"',
    aac: 'audio/mp4; codecs="mp4a.40.2"',
    flac: 'audio/flac'
  };
  // .alac.mp4 rather than .m4a: the claude.ai viewer only serves .mp4 (same bytes, M4A brand).
  var EXT = { alac: '.alac.mp4', opus: '.opus.webm', aac: '.aac.mp4', flac: '.flac' };
  var APPLE = (function () { try { return navigator.vendor === 'Apple Computer, Inc.'; } catch (e) { return false; } })();
  var probeEl = null;

  function canPlay(kind) {
    try {
      probeEl = probeEl || document.createElement('audio');
      return probeEl.canPlayType(TYPES[kind]) || '';   // 'probably' | 'maybe' | ''
    } catch (e) { return ''; }
  }

  function order(opts) {
    opts = opts || {};
    if (APPLE) return opts.alac !== false && canPlay('alac') ? ['alac', 'aac'] : ['aac'];
    var list = [];
    if (opts.lossless && canPlay('flac')) list.push('flac');
    list.push('opus', 'aac');
    return list;
  }

  /* [{ src, type, kind }] in preference order. */
  function sources(base, opts) {
    return order(opts).map(function (k) { return { src: base + EXT[k], type: TYPES[k], kind: k }; });
  }

  /* Best single URL: the first format in preference order with the strongest canPlayType
     answer ('probably' beats 'maybe'); AAC is the last resort. */
  function pick(base, opts) {
    var list = sources(base, opts), best = null, rank = { probably: 2, maybe: 1 };
    for (var i = 0; i < list.length; i++) {
      var r = rank[canPlay(list[i].kind)] || 0;
      if (r > (best ? best.r : 0)) best = { s: list[i], r: r };
    }
    return (best ? best.s : list[list.length - 1]).src;
  }

  /* Replace the element's sources and reload. Keeps autoplay/preload settings as they are. */
  function attach(el, base, opts) {
    el.removeAttribute('src');
    while (el.firstChild) el.removeChild(el.firstChild);
    sources(base, opts).forEach(function (s) {
      var node = document.createElement('source');
      node.src = s.src; node.type = s.type;
      el.appendChild(node);
    });
    el.load();
    return el;
  }

  /* An <audio> playing ALAC, Opus or FLAC that errors (a file missing on the server, a decoder
     that said 'maybe' and couldn't) drops to the AAC copy. AAC maps to nothing, so this can't loop.
     Players that seek after load (AniF7v4's clip player) keep their own pending seek. */
  function fallback(url) {
    var m = /^(.*)\.(alac\.mp4|opus\.webm|flac)((?:[?#].*)?)$/.exec(url || '');
    return m ? m[1] + EXT.aac + m[3] : null;
  }
  try {
    document.addEventListener('error', function (ev) {
      var el = ev.target;
      if (!el || el.tagName !== 'AUDIO') return;
      var fb = fallback(el.getAttribute('src'));
      if (fb) { el.src = fb; el.load(); }
    }, true);
  } catch (e) {}

  /* Voice-note recording: Opus where the browser records it, AAC in MP4 on Safari. */
  function recorderMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    var prefs = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4'];
    for (var i = 0; i < prefs.length; i++) if (MediaRecorder.isTypeSupported(prefs[i])) return prefs[i];
    return '';
  }

  /* What this browser can do, for a settings screen or debugging. */
  function support() {
    return { appleMediaStack: APPLE, order: order(), alac: canPlay('alac'), opus: canPlay('opus'), aac: canPlay('aac'),
             flac: canPlay('flac'), record: recorderMime() };
  }

  root.QwertyAudio = { APPLE: APPLE, TYPES: TYPES, EXT: EXT, sources: sources, pick: pick, attach: attach,
                       fallback: fallback, recorderMime: recorderMime, support: support };
})(typeof window !== 'undefined' ? window : this);
