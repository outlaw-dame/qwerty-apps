/* Qwerty AI: bring-your-own-key clients for chat, embeddings and translation, and the end-to-end encrypted key vault.
   Plain fetch, no SDKs. Requests go straight from the device to the provider the person chose; Qwerty's servers never
   see keys or prompts. Endpoints checked against each provider's docs, November 2026 (see CLAUDE.md, "Intelligence").
   window.QwertyAI = { PROVIDERS, TRANSLATORS, models(id, cfg), chat(id, cfg, system, user, opts), embed(id, cfg, texts),
     translate(id, cfg, text, target), test(id, cfg), vault: { newRecoveryKey, normalize, derive, seal, open, saveDeviceKey,
     loadDeviceKey, forgetDeviceKey } }.  cfg = { key, model, embedModel, account, url }.  Errors are AIError(code, message). */
(function () {
  'use strict';
  // kind: wire format. embed: default embedding model (null = the provider has no embeddings API).
  const PROVIDERS = {
    openai: { name: 'OpenAI', kind: 'openai', base: 'https://api.openai.com/v1', embed: 'text-embedding-3-small', keyHint: 'sk-…', site: 'platform.openai.com/api-keys' },
    gemini: { name: 'Google Gemini', kind: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta', embed: 'gemini-embedding-001', keyHint: 'AIza…', site: 'aistudio.google.com/apikey' },
    anthropic: { name: 'Anthropic (Claude)', kind: 'anthropic', base: 'https://api.anthropic.com/v1', embed: null, embedNote: 'Anthropic has no embedding model; it suggests Voyage AI.', keyHint: 'sk-ant-…', site: 'platform.claude.com' },
    mistral: { name: 'Mistral AI', kind: 'openai', base: 'https://api.mistral.ai/v1', embed: 'mistral-embed', keyHint: 'Mistral API key', site: 'console.mistral.ai' },
    cloudflare: { name: 'Cloudflare Workers AI', kind: 'openai', base: 'https://api.cloudflare.com/client/v4/accounts/{account}/ai/v1', account: true, embed: '@cf/baai/bge-m3', keyHint: 'API token with Workers AI access', site: 'dash.cloudflare.com' },
    ollama: { name: 'Ollama', kind: 'ollama', base: 'http://localhost:11434', url: true, noKey: true, embed: 'embeddinggemma', keyHint: '', site: 'ollama.com', note: 'Runs on your own computer or server. For the web app, start Ollama with OLLAMA_ORIGINS set to allow this page.' },
    xai: { name: 'xAI (Grok)', kind: 'openai', base: 'https://api.x.ai/v1', embed: 'list', keyHint: 'xai-…', site: 'console.x.ai' },
    meta: { name: 'Meta (Llama API)', kind: 'openai', base: 'https://api.llama.com/compat/v1', embed: null, embedNote: 'The Llama API has no embeddings.', keyHint: 'LLM|…', site: 'llama.developer.meta.com' },
    voyage: { name: 'Voyage AI', kind: 'voyage', base: 'https://api.voyageai.com/v1', embed: 'voyage-3.5', embedOnly: true, keyHint: 'pa-…', site: 'dashboard.voyageai.com', note: 'Embeddings only. Anthropic’s suggested partner for embeddings.' }
  };
  const TRANSLATORS = {
    deepl: { name: 'DeepL', keyHint: 'DeepL API key (Free keys end in :fx)', site: 'deepl.com/your-account/keys', note: 'DeepL doesn’t accept requests from web pages, so it works in the iOS and Android apps.' },
    libre: { name: 'LibreTranslate', url: true, keyHint: 'API key, if your server needs one', site: 'libretranslate.com', note: 'Open source (AGPL). Use libretranslate.com or your own server.' }
  };

  class AIError extends Error { constructor(code, message) { super(message); this.code = code; } }
  const P = id => { const p = PROVIDERS[id]; if (!p) throw new AIError('setup', 'Unknown provider'); return p; };
  const base = (id, cfg) => { const p = P(id); let b = p.url && cfg.url ? String(cfg.url).replace(/\/+$/, '') : p.base; if (p.account) { if (!cfg.account) throw new AIError('setup', 'Add your Cloudflare account ID.'); b = b.replace('{account}', encodeURIComponent(cfg.account.trim())); } return b; };
  function headers(id, cfg) {
    const p = P(id), h = { 'content-type': 'application/json' };
    if (!p.noKey && !cfg.key) throw new AIError('setup', 'Add your ' + p.name + ' key.');
    if (p.kind === 'anthropic') { h['x-api-key'] = cfg.key; h['anthropic-version'] = '2023-06-01'; h['anthropic-dangerous-direct-browser-access'] = 'true'; }
    else if (p.kind === 'gemini') h['x-goog-api-key'] = cfg.key;
    else if (cfg.key) h.authorization = 'Bearer ' + cfg.key;
    return h;
  }
  async function call(name, url, init, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 45000); let r;
    try { r = await fetch(url, { ...init, signal: ac.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); }
    catch (e) { throw new AIError(ac.signal.aborted ? 'timeout' : 'connect', ac.signal.aborted ? name + ' took too long to answer.' : 'Couldn’t reach ' + name + '. It may not accept requests from web pages; it works in the iOS and Android apps.'); }
    finally { clearTimeout(t); }
    let body = null; try { body = await r.json(); } catch (e) {}
    if (!r.ok) {
      const msg = body && (body.error && (body.error.message || body.error) || body.message || body.detail || (body.errors && body.errors[0] && body.errors[0].message));
      const code = r.status === 401 || r.status === 403 ? 'key' : r.status === 429 ? 'limit' : r.status === 404 ? 'model' : 'http';
      throw new AIError(code, (code === 'key' ? name + ' didn’t accept the key.' : code === 'limit' ? name + ': rate limit or no credit left.' : name + ' error ' + r.status + '.') + (typeof msg === 'string' ? ' ' + msg.slice(0, 200) : ''));
    }
    return body;
  }
  const get = (id, cfg, path) => call(P(id).name, base(id, cfg) + path, { method: 'GET', headers: headers(id, cfg) }, 20000);
  const post = (id, cfg, path, body, ms) => call(P(id).name, base(id, cfg) + path, { method: 'POST', headers: headers(id, cfg), body: JSON.stringify(body) }, ms);

  // Model lists come from the provider, so new models show up without an app update.
  const NOT_CHAT = /embed|whisper|tts|audio|realtime|transcri|dall-e|image|imagen|moderation|search|computer-use|davinci|babbage|guard|rerank|veo|lyria|aqa/i;
  async function models(id, cfg) {
    const p = P(id); let chat = [], emb = [];
    if (p.kind === 'gemini') { const b = await get(id, cfg, '/models?pageSize=1000'); (b.models || []).forEach(m => { const n = String(m.name || '').replace(/^models\//, ''), g = m.supportedGenerationMethods || []; if (g.includes('generateContent') && !NOT_CHAT.test(n)) chat.push(n); if (g.includes('embedContent')) emb.push(n); }); }
    else if (p.kind === 'ollama') { const b = await get(id, cfg, '/api/tags'); (b.models || []).forEach(m => (/embed|bge|minilm|nomic|e5|gte/i.test(m.name) ? emb : chat).push(m.name)); }
    else if (p.kind === 'voyage') { emb = ['voyage-3.5', 'voyage-3.5-lite', 'voyage-3-large', 'voyage-multilingual-2']; }
    else if (id === 'cloudflare') {
      const root = 'https://api.cloudflare.com/client/v4/accounts/' + encodeURIComponent((cfg.account || '').trim()) + '/ai/models/search?per_page=100&task=';
      const [a, b] = await Promise.all(['Text%20Generation', 'Text%20Embeddings'].map(t => call(p.name, root + t, { method: 'GET', headers: headers(id, cfg) }, 20000)));
      chat = (a.result || []).map(m => m.name); emb = (b.result || []).map(m => m.name);
    } else {
      const b = await get(id, cfg, '/models'); (b.data || b.models || []).forEach(m => { const n = m.id || m.name; if (!n) return; if (/embed/i.test(n)) emb.push(n); else if (!NOT_CHAT.test(n)) chat.push(n); });
      if (id === 'xai') { try { const e = await get(id, cfg, '/embedding-models'); emb = (e.models || e.data || []).map(m => m.id).filter(Boolean); } catch (e) { emb = []; } }
      if (!p.embed) emb = [];
    }
    return { chat: [...new Set(chat)].sort(), embed: [...new Set(emb)].sort() };
  }
  // A sensible first choice: a fast, inexpensive model; people can pick another.
  function pickChat(list) { const fast = /haiku|mini|flash|small|lite|luna|terra|8b|scout|fast/i; return list.find(m => fast.test(m) && !/preview|exp/i.test(m)) || list.find(m => fast.test(m)) || list[0] || ''; }

  async function chat(id, cfg, system, user, opts) {
    const p = P(id), model = cfg.model; opts = opts || {};
    if (p.embedOnly) throw new AIError('setup', p.name + ' only makes embeddings.');
    if (!model) throw new AIError('setup', 'Pick a model for ' + p.name + '.');
    const max = opts.max || 800;
    if (p.kind === 'anthropic') { const b = await post(id, cfg, '/messages', { model, max_tokens: max, system, messages: [{ role: 'user', content: user }] }); return (b.content || []).filter(c => c.type === 'text').map(c => c.text).join('').trim(); }
    if (p.kind === 'gemini') { const b = await post(id, cfg, '/models/' + encodeURIComponent(model) + ':generateContent', { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { maxOutputTokens: max } }); const c = b.candidates && b.candidates[0]; return ((c && c.content && c.content.parts) || []).map(x => x.text || '').join('').trim(); }
    if (p.kind === 'ollama') { const b = await post(id, cfg, '/api/chat', { model, stream: false, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }, 120000); return String(b.message && b.message.content || '').trim(); }
    const b = await post(id, cfg, '/chat/completions', { model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] });
    const c = b.choices && b.choices[0]; return String(c && c.message && c.message.content || '').trim();
  }
  // Unit-length vectors, in input order.
  async function embed(id, cfg, texts) {
    const p = P(id); let model = cfg.embedModel || (p.embed !== 'list' ? p.embed : '');
    if (!p.embed) throw new AIError('setup', p.embedNote || p.name + ' has no embeddings.');
    if (!model) throw new AIError('setup', 'Pick an embedding model for ' + p.name + '.');
    let out;
    if (p.kind === 'gemini') { const b = await post(id, cfg, '/models/' + encodeURIComponent(model) + ':batchEmbedContents', { requests: texts.map(t => ({ model: 'models/' + model, content: { parts: [{ text: t }] } })) }); out = (b.embeddings || []).map(e => e.values); }
    else if (p.kind === 'ollama') { const b = await post(id, cfg, '/api/embed', { model, input: texts }, 120000); out = b.embeddings; }
    else { const b = await post(id, cfg, '/embeddings', { model, input: texts }); out = (b.data || []).slice().sort((a, c) => (a.index || 0) - (c.index || 0)).map(d => d.embedding); }
    if (!out || out.length !== texts.length) throw new AIError('http', p.name + ' returned an unexpected answer.');
    return out.map(v => { const f = Float32Array.from(v); let n = 0; for (let i = 0; i < f.length; i++) n += f[i] * f[i]; n = Math.sqrt(n) || 1; for (let i = 0; i < f.length; i++) f[i] /= n; return f; });
  }
  async function translate(id, cfg, text, target) {
    if (id === 'deepl') {
      if (!cfg.key) throw new AIError('setup', 'Add your DeepL key.');
      const host = /:fx$/.test(cfg.key.trim()) ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
      const b = await call('DeepL', host + '/v2/translate', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'DeepL-Auth-Key ' + cfg.key.trim() }, body: JSON.stringify({ text: [text], target_lang: ({ en: 'EN-US', pt: 'PT-BR' })[target] || target.toUpperCase() }) });
      return b.translations && b.translations[0] && b.translations[0].text || '';
    }
    if (id === 'libre') {
      const url = String(cfg.url || 'https://libretranslate.com').replace(/\/+$/, '');
      const b = await call('LibreTranslate', url + '/translate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q: text, source: 'auto', target, format: 'text', api_key: cfg.key || undefined }) });
      return b.translatedText || '';
    }
    throw new AIError('setup', 'Unknown translator');
  }
  // A cheap check: lists models (no tokens spent). Voyage and translators get one tiny request.
  async function test(id, cfg) {
    if (id === 'deepl') { const host = /:fx$/.test((cfg.key || '').trim()) ? 'https://api-free.deepl.com' : 'https://api.deepl.com'; const b = await call('DeepL', host + '/v2/usage', { method: 'GET', headers: { authorization: 'DeepL-Auth-Key ' + (cfg.key || '').trim() } }, 15000); return { ok: true, note: b && b.character_limit ? (b.character_count || 0).toLocaleString() + ' of ' + b.character_limit.toLocaleString() + ' characters used' : 'Key works' }; }
    if (id === 'libre') { const url = String(cfg.url || 'https://libretranslate.com').replace(/\/+$/, ''); const b = await call('LibreTranslate', url + '/languages', { method: 'GET' }, 15000); return { ok: true, note: (b || []).length + ' languages' }; }
    if (PROVIDERS[id].kind === 'voyage') { await embed(id, cfg, ['test']); return { ok: true, note: 'Key works', models: await models(id, cfg) }; }
    const m = await models(id, cfg);
    return { ok: true, note: m.chat.length + (m.chat.length === 1 ? ' model' : ' models') + (m.embed.length ? ', ' + m.embed.length + ' for embeddings' : ''), models: m };
  }

  // ── Key vault ────────────────────────────────────────────────────────────────────────────────────────────
  // Keys are sealed on the device with AES-256-GCM under a key derived (PBKDF2-SHA-256, 600,000 rounds) from a
  // recovery key only the person holds. The account stores the sealed blob; Qwerty can't open it. Another device opens
  // it with the same recovery key. On this device the derived key is kept as a non-extractable CryptoKey in IndexedDB.
  const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', ITER = 600000;
  const b64 = u => { let s = ''; u.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); };
  const ub64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  function newRecoveryKey() { const r = crypto.getRandomValues(new Uint8Array(20)); let bits = 0, val = 0, out = ''; r.forEach(b => { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += CROCK[(val >>> (bits - 5)) & 31]; bits -= 5; } }); return out.match(/.{4}/g).join('-'); }
  function normalize(s) { const c = String(s || '').toUpperCase().replace(/[IL]/g, '1').replace(/O/g, '0').replace(/[^0-9A-Z]/g, ''); return c.length === 32 ? c.match(/.{4}/g).join('-') : ''; }
  async function derive(recovery, saltB64, iter) {
    const norm = normalize(recovery); if (!norm) throw new AIError('vault', 'That doesn’t look like a recovery key: 32 letters and numbers.');
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(norm), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: ub64(saltB64), iterations: iter || ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)));
  async function seal(key, obj, salt) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)))); return { v: 1, alg: 'AES-256-GCM', kdf: 'PBKDF2-SHA256', iter: ITER, salt, iv: b64(iv), ct: b64(ct), at: new Date().toISOString() }; }
  async function open(key, blob) { try { const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ub64(blob.iv) }, key, ub64(blob.ct)); return JSON.parse(new TextDecoder().decode(pt)); } catch (e) { throw new AIError('vault', 'That recovery key doesn’t open your keys.'); } }
  function idb() { return new Promise((res, rej) => { const r = indexedDB.open('qwerty-vault', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
  async function idbDo(mode, fn) { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('k', mode), st = tx.objectStore('k'), q = fn(st); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); }); }
  const saveDeviceKey = key => idbDo('readwrite', s => s.put(key, 'vault')).catch(() => null);
  const loadDeviceKey = () => idbDo('readonly', s => s.get('vault')).catch(() => null);
  const forgetDeviceKey = () => idbDo('readwrite', s => s.delete('vault')).catch(() => null);

  window.QwertyAI = { PROVIDERS, TRANSLATORS, AIError, models, pickChat, chat, embed, translate, test,
    vault: { newRecoveryKey, normalize, derive, newSalt, seal, open, saveDeviceKey, loadDeviceKey, forgetDeviceKey, ITER } };
})();
