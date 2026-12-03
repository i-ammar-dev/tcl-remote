// AI assistant: Gemini understands the request, YouTube Data API finds real results.
// Everything the model returns is validated against allowlists before it touches the TV.
(function (root) {
  const KEYS = ['DPAD_UP','DPAD_DOWN','DPAD_LEFT','DPAD_RIGHT','DPAD_CENTER','HOME','BACK','MENU',
    'VOLUME_UP','VOLUME_DOWN','VOLUME_MUTE','POWER','SETTINGS','INFO','GUIDE','TV_INPUT','CHANNEL_UP','CHANNEL_DOWN',
    'MEDIA_PLAY_PAUSE','MEDIA_STOP','MEDIA_NEXT','MEDIA_PREVIOUS','MEDIA_REWIND','MEDIA_FAST_FORWARD',
    'TV_INPUT_HDMI_1','TV_INPUT_HDMI_2','TV_INPUT_HDMI_3','TV_INPUT_HDMI_4','DEL','ENTER','0','1','2','3','4','5','6','7','8','9'];
  const APPS = ['youtube', 'netflix', 'prime', 'disney', 'spotify', 'tcl', 'photos', 'playstore'];
  const DEFAULT_MODEL = 'gemini-flash-latest';
  const SPONSOR_RX = /(#ad\b|#sponsored|#paidpartnership|\bsponsored\b|paid (promotion|partnership|placement)|\bad:|includes paid promotion|brought to you by|this video is sponsored)/i;

  // ---------- helpers ----------
  const numWords = { first:1, second:2, third:3, fourth:4, fifth:5, sixth:6, seventh:7, eighth:8, ninth:9, tenth:10, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10 };
  function ordinal(s) {
    s = String(s).toLowerCase();
    if (/^\d+$/.test(s)) return +s;
    const m = s.match(/^(\d+)(st|nd|rd|th)$/); if (m) return +m[1];
    return numWords[s] || null;
  }
  function isoSeconds(d) {
    const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || '');
    if (!m) return null;
    return (+(m[1] || 0)) * 86400 + (+(m[2] || 0)) * 3600 + (+(m[3] || 0)) * 60 + (+(m[4] || 0));
  }
  async function getJson(fetchFn, url, init, timeoutMs) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctl && setTimeout(() => ctl.abort(), timeoutMs || 8000);
    try {
      const r = await fetchFn(url, Object.assign({}, init || {}, ctl ? { signal: ctl.signal } : {}));
      const body = await r.json().catch(() => ({}));
      if (!r.ok) { const e = new Error((body.error && body.error.message) || ('HTTP ' + r.status)); e.status = r.status; throw e; }
      return body;
    } finally { if (t) clearTimeout(t); }
  }

  // ---------- local "play the 3rd result" parser (works without Gemini) ----------
  // "play the third result of lofi music" / "play 3rd video for x" / "play second result"
  function parsePlayNth(raw) {
    const t = String(raw || '').toLowerCase().replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim();
    let m = t.match(/^(?:play|open|watch|select|choose)(?: the| me the)? (\w+)(?: actual| real)? (?:result|video)(?: (?:of|for|on|about)? ?(.+))?$/);
    if (m) { const n = ordinal(m[1]); if (n) return { n, query: (m[2] || '').replace(/^(youtube )?/, '').trim() || null }; }
    m = t.match(/^(?:search|find|look up|play)(?: for)? (.+?) (?:on youtube )?and (?:play|open|watch) (?:the )?(\w+)(?: actual| real)? (?:result|video)$/);
    if (m) { const n = ordinal(m[2]); if (n) return { n, query: m[1].trim() }; }
    return null;
  }

  // ---------- YouTube Data API ----------
  function classify(v, minShortSec) {
    const sn = v.snippet || {}, cd = v.contentDetails || {};
    const text = (sn.title || '') + ' ' + (sn.description || '');
    const secs = isoSeconds(cd.duration);
    const reasons = [];
    if (sn.liveBroadcastContent === 'upcoming') reasons.push('upcoming');
    if (!reasons.length && (/#shorts?\b/i.test(text) || (secs !== null && secs > 0 && secs <= minShortSec))) reasons.push('short');
    const pp = v.paidProductPlacementDetails;
    if ((pp && pp.hasPaidProductPlacement === true) || SPONSOR_RX.test(text)) reasons.push('sponsored');
    return { id: v.id, title: sn.title || '', channel: sn.channelTitle || '', seconds: secs, reasons };
  }

  // Returns {items:[real results in API order], skipped:{short,sponsored,upcoming}}
  async function youtubeSearch(query, opts, fetchFn) {
    fetchFn = fetchFn || root.fetch.bind(root);
    const key = opts.youtubeKey; if (!key) throw new Error('No YouTube API key');
    const minShort = opts.minShort == null ? 60 : opts.minShort;
    const base = 'https://www.googleapis.com/youtube/v3/';
    const s = await getJson(fetchFn, base + 'search?part=snippet&type=video&maxResults=25&safeSearch=none&q=' + encodeURIComponent(query) + '&key=' + encodeURIComponent(key));
    const ids = (s.items || []).map((i) => i.id && i.id.videoId).filter(Boolean);
    if (!ids.length) return { items: [], skipped: { short: 0, sponsored: 0, upcoming: 0 } };
    const vurl = (parts) => base + 'videos?part=' + parts + '&id=' + ids.join(',') + '&key=' + encodeURIComponent(key);
    let v;
    try { v = await getJson(fetchFn, vurl('snippet,contentDetails,paidProductPlacementDetails')); }
    catch (e) { if (e.status === 400) v = await getJson(fetchFn, vurl('snippet,contentDetails')); else throw e; } // part not offered -> fall back
    const byId = {}; (v.items || []).forEach((x) => { byId[x.id] = x; });
    const items = [], skipped = { short: 0, sponsored: 0, upcoming: 0 };
    for (const id of ids) {
      if (!byId[id]) continue; // deleted/private
      const c = classify(byId[id], minShort);
      if (c.reasons.length) { c.reasons.forEach((r) => { skipped[r] = (skipped[r] || 0) + 1; }); continue; }
      c.skippedBefore = Object.assign({}, skipped);
      items.push(c);
    }
    return { items, skipped };
  }

  function pickNth(res, n) {
    if (!n || n < 1) return null;
    return res.items[n - 1] || null;
  }
  const watchUrl = (id) => 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
  function skippedText(sk) {
    const p = [];
    if (sk.short) p.push(sk.short + ' Short' + (sk.short > 1 ? 's' : ''));
    if (sk.sponsored) p.push(sk.sponsored + ' sponsored');
    if (sk.upcoming) p.push(sk.upcoming + ' upcoming');
    return p.length ? 'Skipped ' + p.join(', ') : '';
  }

  // ---------- Gemini ----------
  const SCHEMA = {
    type: 'object',
    properties: {
      intent: { type: 'string', enum: ['keys', 'open_app', 'youtube_play', 'chat'] },
      keys: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, repeat: { type: 'integer' } }, required: ['key'] } },
      app: { type: 'string' },
      query: { type: 'string' },
      n: { type: 'integer' },
      say: { type: 'string' },
    },
    required: ['intent', 'say'],
  };
  const SYSTEM = 'You are the brain of an Android TV remote. Convert the user request into JSON. ' +
    'intent "keys": remote key presses, using ONLY these key names: ' + KEYS.join(',') + '. repeat 1-30. ' +
    'intent "open_app": app is one of ' + APPS.join(',') + '. ' +
    'intent "youtube_play": user wants a YouTube video; query = search words; n = which real result to play (1 = first, "play the 3rd result" = 3; omit if not stated). ' +
    'intent "chat": anything else (questions, jokes); put a short answer in say. ' +
    '"say" is always a short spoken confirmation (max 12 words). Output JSON only.';

  async function askGemini(text, opts, fetchFn) {
    fetchFn = fetchFn || root.fetch.bind(root);
    if (!opts.geminiKey) throw new Error('No Gemini API key');
    const model = (opts.geminiModel || DEFAULT_MODEL).replace(/^models\//, '');
    const body = {
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents: [{ role: 'user', parts: [{ text }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: toOpenApi(SCHEMA), temperature: 0 },
    };
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent';
    const send = (b) => getJson(fetchFn, url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.geminiKey }, body: JSON.stringify(b) }, 6000);
    let r;
    try { r = await send(body); }
    catch (e) { // schema field not accepted by this model/version: retry with JSON mode only (prompt already specifies the shape)
      if (e.status !== 400) throw e;
      delete body.generationConfig.responseSchema;
      r = await send(body);
    }
    const part = r.candidates && r.candidates[0] && r.candidates[0].content && r.candidates[0].content.parts;
    const raw = part && part.map((p) => p.text || '').join('');
    return validate(raw);
  }
  // REST responseSchema uses upper-case OpenAPI type names
  function toOpenApi(s) {
    if (Array.isArray(s)) return s.map(toOpenApi);
    if (s && typeof s === 'object') { const o = {}; for (const k in s) o[k] = k === 'type' && typeof s[k] === 'string' ? s[k].toUpperCase() : toOpenApi(s[k]); return o; }
    return s;
  }

  // Never trust model output: reduce to a safe plan.
  function validate(raw) {
    let j; try { j = typeof raw === 'string' ? JSON.parse(raw.replace(/^```json|```$/g, '').trim()) : raw; } catch { return null; }
    if (!j || typeof j !== 'object') return null;
    const say = typeof j.say === 'string' ? j.say.slice(0, 160) : '';
    if (j.intent === 'keys' && Array.isArray(j.keys)) {
      const keys = j.keys.slice(0, 20).filter((k) => k && KEYS.includes(String(k.key).toUpperCase()))
        .map((k) => ({ key: String(k.key).toUpperCase(), repeat: Math.max(1, Math.min(30, parseInt(k.repeat, 10) || 1)) }));
      return keys.length ? { intent: 'keys', keys, say } : null;
    }
    if (j.intent === 'open_app' && APPS.includes(String(j.app).toLowerCase())) return { intent: 'open_app', app: String(j.app).toLowerCase(), say };
    if (j.intent === 'youtube_play' && typeof j.query === 'string' && j.query.trim()) {
      const n = parseInt(j.n, 10);
      return { intent: 'youtube_play', query: j.query.trim().slice(0, 120), n: n >= 1 && n <= 25 ? n : 1, say };
    }
    if (j.intent === 'chat' && say) return { intent: 'chat', say };
    return null;
  }

  const api = { KEYS, APPS, DEFAULT_MODEL, parsePlayNth, youtubeSearch, pickNth, watchUrl, skippedText, askGemini, validate, classify, isoSeconds, ordinal };
  if (typeof module !== 'undefined') module.exports = api; else root.Assistant = api;
})(typeof window !== 'undefined' ? window : globalThis);
