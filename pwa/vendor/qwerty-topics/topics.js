/* Qwerty topic filters: on-device sentence embeddings (all-MiniLM-L6-v2, int8 ONNX) run with onnxruntime-web (WebAssembly,
   one thread). Nothing leaves the device. Loaded only when someone turns topic filters on.
   window.QwertyTopics.load(base) -> Promise; .embed([text]) -> Promise<Float32Array[]> (unit length, 384 numbers each);
   .status: 'off' | 'loading' | 'ready' | 'error'; .error: message.
   The tokenizer reproduces Hugging Face's BertNormalizer (clean text, space around CJK ideographs, strip accents, lowercase),
   BertPreTokenizer (split on whitespace and punctuation) and WordPiece ('##' pieces, 100-character words, [UNK]). */
(function () {
  'use strict';
  const T = { status: 'off', error: '', dims: 384, maxLen: 128 };
  let vocab = null, session = null, loading = null;

  const isWS = c => c === ' ' || c === '\t' || c === '\n' || c === '\r' || /\p{Zs}/u.test(c);
  const isCtl = c => !(c === '\t' || c === '\n' || c === '\r') && /\p{C}/u.test(c);
  const isPunct = c => { const n = c.codePointAt(0); return (n >= 33 && n <= 47) || (n >= 58 && n <= 64) || (n >= 91 && n <= 96) || (n >= 123 && n <= 126) || /\p{P}/u.test(c); };
  const isCJK = n => (n >= 0x4E00 && n <= 0x9FFF) || (n >= 0x3400 && n <= 0x4DBF) || (n >= 0x20000 && n <= 0x2A6DF) || (n >= 0x2A700 && n <= 0x2B73F) ||
    (n >= 0x2B740 && n <= 0x2B81F) || (n >= 0x2B820 && n <= 0x2CEAF) || (n >= 0xF900 && n <= 0xFAFF) || (n >= 0x2F800 && n <= 0x2FA1F);

  function normalize(text) {
    let out = '';
    for (const c of text) {
      const n = c.codePointAt(0);
      if (n === 0 || n === 0xFFFD || isCtl(c)) continue;
      if (isWS(c)) { out += ' '; continue; }
      out += isCJK(n) ? ' ' + c + ' ' : c;
    }
    return out.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
  }
  function preTokenize(text) {
    const words = []; let cur = '';
    for (const c of text) {
      if (isWS(c)) { if (cur) words.push(cur); cur = ''; }
      else if (isPunct(c)) { if (cur) words.push(cur); words.push(c); cur = ''; }
      else cur += c;
    }
    if (cur) words.push(cur);
    return words;
  }
  function wordPiece(word, ids) {
    const chars = [...word];
    if (chars.length > 100) { ids.push(vocab.get('[UNK]')); return; }
    const pieces = []; let start = 0;
    while (start < chars.length) {
      let end = chars.length, found = null;
      while (start < end) {
        const sub = (start > 0 ? '##' : '') + chars.slice(start, end).join('');
        if (vocab.has(sub)) { found = vocab.get(sub); break; }
        end--;
      }
      if (found == null) { ids.push(vocab.get('[UNK]')); return; }
      pieces.push(found); start = end;
    }
    ids.push(...pieces);
  }
  function encode(text) {
    const ids = [vocab.get('[CLS]')];
    for (const w of preTokenize(normalize(text || ''))) { wordPiece(w, ids); if (ids.length >= T.maxLen - 1) break; }
    ids.length = Math.min(ids.length, T.maxLen - 1); ids.push(vocab.get('[SEP]'));
    return ids;
  }
  T.encode = t => { if (!vocab) throw new Error('not loaded'); return encode(t); };

  function addScript(src) {
    return new Promise((res, rej) => { if (window.ort) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Could not load ' + src)); document.head.appendChild(s); });
  }
  async function bytes(url) { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); }

  T.load = function (base) {
    if (loading) return loading;
    base = base || 'vendor/';
    T.status = 'loading';
    loading = (async () => {
      await addScript(base + 'onnxruntime-web-1.31.1/ort.wasm.min.js');
      const ort = window.ort;
      ort.env.wasm.numThreads = 1; ort.env.wasm.proxy = false;
      ort.env.wasm.wasmPaths = new URL(base + 'onnxruntime-web-1.31.1/', location.href).href;
      const [voc, p1, p2] = await Promise.all([fetch(base + 'qwerty-topics/vocab.txt').then(r => { if (!r.ok) throw new Error('vocab ' + r.status); return r.text(); }),
        bytes(base + 'qwerty-topics/model-int8.part1.wasm'), bytes(base + 'qwerty-topics/model-int8.part2.wasm')]);
      vocab = new Map(); voc.split('\n').forEach((w, i) => { w = w.replace(/\r$/, ''); if (w && !vocab.has(w)) vocab.set(w, i); });
      const model = new Uint8Array(p1.length + p2.length); model.set(p1, 0); model.set(p2, p1.length);
      session = await ort.InferenceSession.create(model, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      T.status = 'ready';
    })().catch(e => { T.status = 'error'; T.error = String(e && e.message || e); loading = null; throw e; });
    return loading;
  };

  T.embed = async function (texts) {
    if (T.status !== 'ready') throw new Error('Topic model is not loaded');
    const ort = window.ort, out = [], names = session.inputNames;
    for (const t of texts) {
      const ids = encode(t), L = ids.length;
      const feeds = {
        input_ids: new ort.Tensor('int64', BigInt64Array.from(ids.map(BigInt)), [1, L]),
        attention_mask: new ort.Tensor('int64', new BigInt64Array(L).fill(1n), [1, L])
      };
      if (names.includes('token_type_ids')) feeds.token_type_ids = new ort.Tensor('int64', new BigInt64Array(L), [1, L]);
      const res = await session.run(feeds), h = res[session.outputNames[0]].data, d = T.dims, v = new Float32Array(d);
      for (let i = 0; i < L; i++) for (let j = 0; j < d; j++) v[j] += h[i * d + j];
      let norm = 0; for (let j = 0; j < d; j++) { v[j] /= L; norm += v[j] * v[j]; }
      norm = Math.sqrt(norm) || 1; for (let j = 0; j < d; j++) v[j] /= norm;
      out.push(v);
    }
    return out;
  };
  T.cos = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
  window.QwertyTopics = T;
})();
