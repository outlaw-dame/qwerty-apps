/* media-sources.js — pick the best image, GIF and video format each device can show.
 * No dependencies. Load it in <head>, before the page renders; audio lives in
 * media/audio/audio-sources.js (same Apple / non-Apple split).
 *
 *   Images  AVIF is primary and what pages write. Where a browser can't decode AVIF, every
 *           <img src|srcset>, <source srcset> and <video poster> ending in .avif is swapped to
 *           its sibling: HEIC when the browser decodes HEIC (Safari 17+) and HEIC_HOSTED is on,
 *           else WebP. Made by tools/encode-images.py; a failed load also steps down a tier.
 *   GIFs    QwertyMedia.gifHtml(webpUrl, alt, style) -> a muted, looping, inline <video> of the
 *           VP9 WebM sibling where it plays, else the animated WebP <img> (the WebP is also the
 *           fallback if the WebM fails to load). Made by tools/encode-video.sh gif.
 *   Video   QwertyMedia.video('media/video/x.mp4') -> the best file for this device:
 *             Apple media stack (Safari on macOS / iOS / iPadOS, every iOS browser, WKWebView):
 *               HEVC  x.hevc.mp4  (hvc1, hardware decoded on every Apple device since 2017)
 *             everything else (Chrome, Edge, Firefox, Android, Linux):
 *               AV1   x.av1.webm
 *             then H.264 x.mp4 as the last resort. A <video> whose src is set to a plain
 *             media/video/*.mp4 is upgraded automatically, and a failed AV1/HEVC load falls back to
 *             the H.264 file. Made by tools/encode-video.sh video.
 *
 * Why Apple gets HEVC rather than AV1: Safari only decodes AV1 with a hardware decoder (A17 Pro,
 * M3 and later), while HEVC is hardware decoded on every Apple device that runs a current OS.
 *
 *   QwertyMedia.support()  what this browser was found to handle (for debugging / a settings row)
 */
(function (root) {
  'use strict';
  var doc = root.document;
  if (!doc) return;

  /* Apple's media stack: Safari and every browser on iOS/iPadOS (all WebKit) report this vendor,
     as do WKWebView apps (the Capacitor App Store build). Chrome on a Mac reports Google, so it
     takes the AV1 path, which it plays. Each choice is still gated on canPlayType. */
  var APPLE = (function () { try { return navigator.vendor === 'Apple Computer, Inc.'; } catch (e) { return false; } })();

  var VIDEO_TYPES = {
    av1: 'video/webm; codecs="av01.0.05M.08, opus"',      // AV1 Main 8-bit, level 3.1 (covers 960×540@30)
    hevc: 'video/mp4; codecs="hvc1.1.6.L93.B0, mp4a.40.2"', // HEVC Main, level 3.1
    h264: 'video/mp4; codecs="avc1.640028, mp4a.40.2"',
    gif: 'video/webm; codecs="vp09.00.10.08"'               // VP9 profile 0, 8-bit (GIF stand-ins, silent)
  };
  var VIDEO_EXT = { av1: '.av1.webm', hevc: '.hevc.mp4' };
  /* Which media/video/<name>.mp4 files have AV1 + HEVC siblings, and which media/gifs/<name>.webp
     have a WebM. Only these are rewritten, so a new file without siblings never 404s.
     Keep in step with tools/encode-video.sh (see media/README.md). */
  var VIDEOS = { 'flower': 1, 'friday': 1, 'sintel-dialogue-52s': 1, 'sintel-tent-16s': 1, 'sintel-city-11s': 1 };
  var GIFS = { 'Newtons_cradle_animation_book_2': 1, 'Rotating_earth_(large)': 1 };

  /* 2×2 probes, made with the same encoders as the real files. */
  var PROBE = {
    avif: 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADrbWV0YQAAAAAAAAAhaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAAAAAAAOcGl0bQAAAAAAAQAAAB5pbG9jAAAAAEQAAAEAAQAAAAEAAAETAAAAKAAAAChpaW5mAAAAAAABAAAAGmluZmUCAAAAAAEAAGF2MDFDb2xvcgAAAABqaXBycAAAAEtpcGNvAAAAFGlzcGUAAAAAAAAAAgAAAAIAAAAQcGl4aQAAAAADCAgIAAAADGF2MUOBAAwAAAAAE2NvbHJuY2x4AAEADQAGgAAAABdpcG1hAAAAAAAAAAEAAQQBAoMEAAAAMG1kYXQSAAoIGAA2iAhoNCAyGhlHh4Yhh5555oAAAJBAyRxhSytNj1FFTqSg',
    heic: 'data:image/heic;base64,AAAAHGZ0eXBoZWljAAAAAG1pZjFoZWljbWlhZgAAAXxtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAACJpbG9jAAAAAERAAAEAAQAAAAABoAABAAAAAAAAADQAAAAjaWluZgAAAAAAAQAAABVpbmZlAgAAAAABAABodmMxAAAAAA5waXRtAAAAAAABAAAA/GlwcnAAAADcaXBjbwAAAHVodmNDAQNwAAAAkAAAAAAAHvAA/P34+AAADwNgAAEAGEABDAH//wNwAAADAJAAAAMAAAMAHroCQGEAAQApQgEBA3AAAAMAkAAAAwAAAwAeoCCBBZbqrprm4CGgwIAAAAyAAAADAIRiAAEABkQBwXPBiQAAABNjb2xybmNseAABAA0ABoAAAAAUaXNwZQAAAAAAAABAAAAAQAAAAChjbGFwAAAAAgAAAAEAAAACAAAAAf///8IAAAAC////wgAAAAIAAAAQcGl4aQAAAAADCAgIAAAAGGlwbWEAAAAAAAAAAQABBYECAwWEAAAAPG1kYXQAAAAwKAGvEyFmY0D4EPdn/+u8Ff+Vaz/zN7HpzshHQMDSIICbQEiTXVALFhCAh3alVtz4'
  };

  /* ---------- capability checks ---------- */
  var vprobe = null, vcache = {};
  function canPlay(kind) {
    if (kind in vcache) return vcache[kind];
    var r = '';
    try { vprobe = vprobe || doc.createElement('video'); r = vprobe.canPlayType(VIDEO_TYPES[kind]) || ''; } catch (e) {}
    return (vcache[kind] = r);
  }
  function decodes(kind, cb) {
    var img = new Image(), done = false;
    function end(ok) { if (!done) { done = true; cb(ok); } }
    img.onload = function () { end(img.naturalWidth > 0); };
    img.onerror = function () { end(false); };
    setTimeout(function () { end(false); }, 3000);
    img.src = PROBE[kind];
  }

  /* ---------- images: AVIF -> HEIC -> WebP ---------- */
  /* HEIC_HOSTED: whether .heic siblings are deployed next to the AVIFs. The claude.ai viewer can't
     serve .heic, so it's off here and the chain is AVIF -> WebP. Turn it on for a server that serves
     image/heic (tools/encode-images.py writes the files), or set <html data-qm-heic> on a page. */
  var HEIC_HOSTED = false;
  try { if (doc.documentElement.hasAttribute('data-qm-heic')) HEIC_HOSTED = true; } catch (e) {}
  var IMG_ORDER = HEIC_HOSTED ? ['avif', 'heic', 'webp'] : ['avif', 'webp'];
  var img = { mode: 'avif', avif: null, heic: null };   // mode stays 'avif' until a probe says otherwise
  var AVIF_RE = /\.avif(?=$|[?#])/i;

  function swapExt(url, from, to) {
    return url.replace(new RegExp('\\.' + from + '(?=$|[?#])', 'i'), '.' + to);
  }
  function imageUrl(url) {
    if (!url || img.mode === 'avif' || !AVIF_RE.test(url)) return url;
    return swapExt(url, 'avif', img.mode);
  }
  function srcsetSwap(v) {
    return v.split(',').map(function (part) {
      var p = part.trim().split(/\s+/);
      p[0] = imageUrl(p[0]);
      return p.join(' ');
    }).join(', ');
  }
  function fixImageAttrs(el) {
    if (img.mode === 'avif') return;
    var tag = el.tagName, v;
    if (tag === 'IMG') {
      v = el.getAttribute('src'); if (v && AVIF_RE.test(v)) el.setAttribute('src', imageUrl(v));
      v = el.getAttribute('srcset'); if (v && v.indexOf('.avif') > -1) el.setAttribute('srcset', srcsetSwap(v));
    } else if (tag === 'SOURCE') {
      v = el.getAttribute('srcset'); if (v && v.indexOf('.avif') > -1) {
        el.setAttribute('srcset', srcsetSwap(v));
        if (el.getAttribute('type') === 'image/avif') el.setAttribute('type', 'image/' + img.mode);
      }
    } else if (tag === 'VIDEO') {
      v = el.getAttribute('poster'); if (v && AVIF_RE.test(v)) el.setAttribute('poster', imageUrl(v));
    }
  }

  /* ---------- video ---------- */
  var VIDEO_RE = /^(.*\bmedia\/video\/)([^\/?#]+)\.mp4((?:[?#].*)?)$/;
  function videoChoices(url) {
    var m = VIDEO_RE.exec(url || '');
    if (!m || /\.(hevc|av1)$/.test(m[2]) || !VIDEOS[m[2]]) return null;
    var list = APPLE ? ['hevc'] : ['av1'], out = [];
    list.forEach(function (k) { if (canPlay(k)) out.push(m[1] + m[2] + VIDEO_EXT[k] + m[3]); });
    out.push(url);   // H.264
    return out;
  }
  function video(url) { var c = videoChoices(url); return c ? c[0] : url; }
  function videoFallback(url) {
    var m = /^(.*\bmedia\/video\/[^\/?#]+)\.(?:hevc\.mp4|av1\.webm)((?:[?#].*)?)$/.exec(url || '');
    return m ? m[1] + '.mp4' + m[2] : null;
  }
  /* data-qm-h264: this element already failed AV1/HEVC once, so it stays on H.264 (no retry loop). */
  function fixVideo(el) {
    var s = el.getAttribute('src');
    if (s && !el.hasAttribute('data-qm-h264')) {
      var best = video(s);
      if (best !== s) el.setAttribute('src', best);
    }
    fixImageAttrs(el);
  }

  /* ---------- GIFs ---------- */
  var GIF_RE = /^(.*\bmedia\/gifs\/)([^\/?#]+)\.webp$/;
  function gifVideo(webp) {
    var m = GIF_RE.exec(webp || '');
    return m && GIFS[m[2]] && canPlay('gif') ? m[1] + m[2] + '.webm' : null;
  }
  function attr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
  /* The <video> is decorative-equivalent of the <img>: role="img" + aria-label carry the alt text. */
  function gifHtml(webp, alt, style) {
    var webm = gifVideo(webp), a = attr(alt || 'Animated GIF'), st = style ? ' style="' + attr(style) + '"' : '';
    if (!webm) return '<img src="' + attr(webp) + '" alt="' + a + '"' + st + '>';
    return '<video src="' + attr(webm) + '" data-qm-gif="' + attr(webp) + '" role="img" aria-label="' + a + '"' +
      ' autoplay muted loop playsinline disablepictureinpicture disableremoteplayback preload="auto"' + st + '></video>';
  }
  function gifToImg(v) {
    var im = doc.createElement('img');
    im.src = v.getAttribute('data-qm-gif');
    im.alt = v.getAttribute('aria-label') || 'Animated GIF';
    if (v.getAttribute('style')) im.setAttribute('style', v.getAttribute('style'));
    if (v.className) im.className = v.className;
    v.parentNode && v.parentNode.replaceChild(im, v);
  }

  /* ---------- load failures: step down a tier ---------- */
  doc.addEventListener('error', function (ev) {
    var el = ev.target, tag = el && el.tagName, s;
    if (tag === 'IMG') {
      s = el.getAttribute('src') || '';
      var cur = (/\.(avif|heic)(?=$|[?#])/i.exec(s) || [])[1];
      if (!cur) return;
      var i = IMG_ORDER.indexOf(cur.toLowerCase()), next = IMG_ORDER[i + 1];
      if (!next) return;
      if (next === 'heic' && img.heic === false) next = 'webp';
      el.setAttribute('src', swapExt(s, cur, next));
    } else if (tag === 'VIDEO') {
      if (el.hasAttribute('data-qm-gif')) { gifToImg(el); return; }
      var fb = videoFallback(el.getAttribute('src'));
      if (fb) { el.setAttribute('data-qm-h264', ''); el.setAttribute('src', fb); el.load(); }
    }
  }, true);

  /* A browser can claim a codec and still be unable to decode it: the file then loads as audio-only
     (videoWidth 0) with no error event. Treat that as a failure too. */
  function noPicture(el) {
    if (el.tagName !== 'VIDEO' || el.hasAttribute('data-qm-gif') || el.videoWidth > 0) return;
    var fb = videoFallback(el.getAttribute('src'));
    if (fb) { el.setAttribute('data-qm-h264', ''); el.setAttribute('src', fb); el.load(); }
  }
  doc.addEventListener('loadedmetadata', function (ev) { noPicture(ev.target); }, true);

  /* ---------- watch the page ---------- */
  var SEL_IMG = 'img[src*=".avif"],img[srcset*=".avif"],source[srcset*=".avif"],video[poster*=".avif"]';
  function sweep(node) {
    if (!node || node.nodeType !== 1) return;
    var t = node.tagName;
    if (t === 'VIDEO') fixVideo(node); else if (t === 'IMG' || t === 'SOURCE') fixImageAttrs(node);
    if (!node.firstElementChild) return;
    var vids = node.querySelectorAll('video[src]');
    for (var i = 0; i < vids.length; i++) fixVideo(vids[i]);
    if (img.mode !== 'avif') {
      var els = node.querySelectorAll(SEL_IMG);
      for (var j = 0; j < els.length; j++) fixImageAttrs(els[j]);
    }
  }
  if (root.MutationObserver) {
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var r = list[i];
        if (r.type === 'attributes') {
          if (r.target.tagName === 'VIDEO' && r.attributeName === 'src') fixVideo(r.target);
          else fixImageAttrs(r.target);
        } else for (var k = 0; k < r.addedNodes.length; k++) sweep(r.addedNodes[k]);
      }
    }).observe(doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'srcset', 'poster'] });
  }

  /* Image probes run once; the result applies to everything already on the page and to what follows. */
  decodes('avif', function (ok) {
    img.avif = ok;
    if (ok) return;
    decodes('heic', function (h) {
      img.heic = h;
      img.mode = h && HEIC_HOSTED ? 'heic' : 'webp';
      sweep(doc.documentElement);
    });
  });

  function support() {
    return {
      appleMediaStack: APPLE, image: img.mode, avif: img.avif, heic: img.heic, heicHosted: HEIC_HOSTED,
      video: APPLE ? (canPlay('hevc') ? 'hevc' : 'h264') : (canPlay('av1') ? 'av1' : 'h264'),
      gif: canPlay('gif') ? 'webm' : 'webp',
      canPlay: { av1: canPlay('av1'), hevc: canPlay('hevc'), h264: canPlay('h264'), vp9: canPlay('gif') }
    };
  }

  root.QwertyMedia = { APPLE: APPLE, TYPES: VIDEO_TYPES, VIDEOS: VIDEOS, GIFS: GIFS, image: imageUrl, video: video,
    videoChoices: videoChoices, gifHtml: gifHtml, gifVideo: gifVideo, support: support };
})(typeof window !== 'undefined' ? window : this);
