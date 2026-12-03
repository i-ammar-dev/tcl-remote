(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const store = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  const S = { ws: null, state: 'idle', host: null, demo: false, listening: false, tab: 'tv', tvView: 'connect',
    tvStatus: { txt: 'Not connected', cls: '' }, btStatus: { txt: 'Not connected', cls: '' },
    opts: Object.assign({ haptic: true, speak: false, lang: 'en-US', bridge: '', tv: '', saved: [], mode: 'system', theme: 'blue', geminiKey: '', youtubeKey: '', geminiModel: '', minShort: 60, ai: true }, store.get('opts', {})) };
  const save = () => store.set('opts', S.opts);
  function applyTheme() {
    document.documentElement.setAttribute('data-mode', S.opts.mode || 'system');
    document.documentElement.setAttribute('data-theme', S.opts.theme || 'blue');
  }
  applyTheme();

  // ---------- icons (drawn, so they look the same on every phone) ----------
  const ICONS = {
    power: '<path d="M12 2v10"/><path d="M18.4 6.6a9 9 0 1 1-12.8 0"/>',
    back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    home: '<path d="m3 11 9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    input: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    mute: '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    play: '<path d="M3 5l9 7-9 7z"/><path d="M16 5v14M21 5v14"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    rew: '<path d="M11 6 3 12l8 6zM21 6l-8 6 8 6z"/>', ff: '<path d="m13 6 8 6-8 6zM3 6l8 6-8 6z"/>',
    prev: '<path d="M19 5 9 12l10 7z"/><path d="M5 5v14"/>', next: '<path d="m5 5 10 7-10 7z"/><path d="M19 5v14"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    tv: '<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8"/>',
    backspace: '<path d="M21 5H9l-6 7 6 7h12z"/><path d="m13 9 4 6M17 9l-4 6"/>',
    enter: '<path d="M20 5v7a3 3 0 0 1-3 3H5"/><path d="m9 11-4 4 4 4"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/>',
  };
  $$('i[data-i]').forEach((el) => { el.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[el.dataset.i] || '') + '</svg>'; });

  // ---------- UI helpers ----------
  let toastT;
  const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); };
  const buzz = (n = 12) => { if (S.opts.haptic && navigator.vibrate) navigator.vibrate(n); };
  function paintStatus() {
    const s = S.tab === 'km' ? S.btStatus : S.tvStatus;
    $('#statusText').textContent = s.txt; $('#dot').className = 'dot ' + (s.cls || '');
  }
  const setStatus = (txt, cls) => { S.tvStatus = { txt, cls: cls || '' }; paintStatus(); };
  const setBtStatus = (txt, cls) => { S.btStatus = { txt, cls: cls || '' }; $('#btPill').textContent = txt; $('#btPill').className = 'pill ' + (cls || ''); paintStatus(); };
  function render() {
    $$('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === S.tab));
    $('#connectView').classList.toggle('hidden', !(S.tab === 'tv' && S.tvView === 'connect'));
    $('#remoteView').classList.toggle('hidden', !(S.tab === 'tv' && S.tvView === 'remote'));
    $('#kmView').classList.toggle('hidden', S.tab !== 'km');
    paintStatus();
    if (S.tab === 'km') btEnter();
  }
  const showView = (v) => { S.tvView = v; render(); };
  $$('.tab').forEach((t) => t.addEventListener('click', () => { S.tab = t.dataset.tab; render(); buzz(8); }));

  // ---------- transport ----------
  // Inside the Android app the native plugins talk to the TV / Bluetooth directly.
  // In a normal browser the TV remote falls back to the bridge server over WebSocket.
  const Cap = window.Capacitor;
  const isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());
  const plugin = (name) => isNative ? (Cap.registerPlugin ? Cap.registerPlugin(name) : (Cap.Plugins && Cap.Plugins[name])) : null;
  const Native = plugin('TvRemote');
  const Bt = plugin('BtHid');

  // ---------- bridge connection ----------
  function wsUrl() {
    let b = (S.opts.bridge || '').trim();
    if (!b) b = location.host; // served by the bridge itself
    if (!b) return null;
    if (/^wss?:\/\//.test(b)) return b.replace(/\/?$/, '/ws');
    const secure = location.protocol === 'https:' ? 'wss' : 'ws';
    return `${secure}://${b.replace(/^https?:\/\//, '').replace(/\/$/, '')}/ws`;
  }
  function openWs() {
    if (Native) return Promise.resolve(true);
    return new Promise((res, rej) => {
      if (S.ws && S.ws.readyState === 1) return res(S.ws);
      const url = wsUrl(); if (!url) return rej(new Error('Enter the bridge server address'));
      let ws; try { ws = new WebSocket(url); } catch (e) { return rej(e); }
      const to = setTimeout(() => { try { ws.close(); } catch {} rej(new Error('Bridge not reachable')); }, 5000);
      ws.onopen = () => { clearTimeout(to); S.ws = ws; res(ws); };
      ws.onerror = () => { clearTimeout(to); rej(new Error('Bridge not reachable')); };
      ws.onmessage = (e) => onMsg(JSON.parse(e.data));
      ws.onclose = () => { if (S.ws === ws) { S.ws = null; if (S.state === 'ready') { S.state = 'idle'; setStatus('Bridge disconnected'); showView('connect'); } } };
    });
  }
  function txNative(o) {
    switch (o.type) {
      case 'connect': return Native.connect({ host: o.host }).catch((e) => toast(e.message || 'Connect failed'));
      case 'code': return Native.sendCode({ code: o.code }).then((r) => { if (!r.ok) toast('Wrong code, check the TV and try again'); }).catch(() => {});
      case 'key': return Native.key({ key: o.key });
      case 'app': return Native.app({ link: o.link });
      case 'discover': return Native.discover().catch((e) => { $('#scanList').textContent = ''; toast(e.message || 'Scan failed'); });
      case 'disconnect': return Native.disconnect();
    }
  }
  const tx = (o) => {
    if (Native) return txNative(o);
    if (S.ws && S.ws.readyState === 1) S.ws.send(JSON.stringify(o));
  };

  function onMsg(m) {
    switch (m.type) {
      case 'state':
        S.state = m.state; S.host = m.host || S.host; S.demo = !!m.demo;
        if (m.state === 'connecting') setStatus('Connecting…', 'wait');
        if (m.state === 'waiting') setStatus('TV is off or asleep, waiting to reconnect…', 'wait');
        if (m.state === 'need_code') { setStatus('Pairing…', 'wait'); $('#codeBox').classList.remove('hidden'); $('#codeInput').focus(); }
        if (m.state === 'ready') {
          $('#codeBox').classList.add('hidden');
          setStatus(S.demo ? 'Demo mode' : 'Connected · ' + S.host, 'on'); showView('remote');
          if (!S.demo && S.host && !S.opts.saved.includes(S.host)) { S.opts.saved.push(S.host); }
          S.opts.tv = S.demo ? S.opts.tv : S.host; save(); renderSaved();
        }
        if (m.state === 'unpaired') { setStatus('TV asked to pair again…', 'wait'); showView('connect'); }
        if (m.state === 'closed') { setStatus('Disconnected', ''); showView('connect'); }
        break;
      case 'discovered': renderScan(m.tvs); break;
      case 'error': toast(m.message); if (S.state !== 'ready') setStatus('Error', ''); break;
      case 'powered': toast(m.powered ? 'TV is on' : 'TV is off'); break;
    }
  }

  async function connect(host) {
    if (!host) return toast('Enter the TV IP address');
    $('#codeBox').classList.add('hidden');
    try { await openWs(); S.opts.tv = host; save(); tx({ type: 'connect', host }); }
    catch (e) { toast(e.message); setStatus('Not connected'); }
  }

  // ---------- sending TV keys ----------
  function key(name, repeat = 1) {
    if (!Native && !S.ws) return toast('Not connected');
    for (let i = 0; i < repeat; i++) setTimeout(() => tx({ type: 'key', key: name }), i * 120);
  }
  function launch(link) { tx({ type: 'app', link }); }

  // ---------- app buttons (editable, with presets for any Android TV) ----------
  const PRESETS = [
    { id: 'youtube', label: 'YouTube', link: 'https://www.youtube.com', cls: 'youtube' },
    { id: 'netflix', label: 'Netflix', link: 'https://www.netflix.com/browse', cls: 'netflix' },
    { id: 'prime', label: 'Prime Video', link: 'https://app.primevideo.com', cls: 'prime' },
    { id: 'disney', label: 'Disney+', link: 'https://www.disneyplus.com', cls: 'disney' },
    { id: 'spotify', label: 'Spotify', link: 'https://open.spotify.com', cls: 'spotify' },
    { id: 'photos', label: 'Google Photos', link: 'intent:#Intent;package=com.google.android.apps.photos;end', cls: 'photos' },
    { id: 'playstore', label: 'Play Store', link: 'market://search?q=', cls: 'playstore' },
    { id: 'tcl', label: 'TCL Channels', link: 'intent:#Intent;package=com.tcl.tvchannel;end', cls: 'tcl' },
    { id: 'tvsettings', label: 'TV Settings', link: 'intent:#Intent;action=android.settings.SETTINGS;end', cls: 'settings' },
  ];
  const byId = (id) => PRESETS.find((p) => p.id === id);
  const DEFAULT_APPS = ['tcl', 'youtube', 'photos', 'playstore'].map((id) => ({ ...byId(id) }));
  const apps = () => S.opts.apps && S.opts.apps.length === 4 ? S.opts.apps : DEFAULT_APPS;
  function renderApps() {
    const box = $('#apps'); box.innerHTML = '';
    apps().forEach((a) => { const b = document.createElement('button'); b.className = 'appbtn ' + (a.cls || ''); b.textContent = a.label; b.onclick = () => { launch(a.link); buzz(); }; box.appendChild(b); });
    const ed = $('#appEdit'); ed.innerHTML = '';
    apps().forEach((a, i) => {
      const wrap = document.createElement('div'); wrap.className = 'appedit';
      const sel = document.createElement('select');
      sel.innerHTML = PRESETS.map((p) => `<option value="${p.id}">${p.label}</option>`).join('') + '<option value="custom">Custom…</option>';
      sel.value = byId(a.id) ? a.id : 'custom';
      const l = document.createElement('input'); l.value = a.label; l.placeholder = 'Label';
      const k = document.createElement('input'); k.value = a.link; k.placeholder = 'https://… or intent:#Intent;package=…;end'; k.autocapitalize = 'off';
      const put = (obj) => { const n = apps().map((x) => ({ ...x })); n[i] = obj; S.opts.apps = n; save(); renderApps(); };
      sel.onchange = () => { const p = byId(sel.value); if (p) put({ ...p }); };
      const upd = () => put({ id: 'custom', cls: '', label: l.value.trim() || 'App', link: k.value.trim() });
      l.onchange = upd; k.onchange = upd; wrap.append(sel, l, k); ed.append(wrap);
    });
  }
  $('#appReset').onclick = () => { S.opts.apps = null; save(); renderApps(); toast('Reset'); };

  // ---------- TV wiring ----------
  $$('[data-key]').forEach((b) => {
    const k = b.dataset.key;
    if (b.hasAttribute('data-repeat')) {
      let t, iv;
      const stop = () => { clearTimeout(t); clearInterval(iv); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); key(k); buzz(); t = setTimeout(() => { iv = setInterval(() => key(k), 140); }, 450); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
    } else b.addEventListener('click', () => { key(k); buzz(); });
  });
  $('#moreBtn').onclick = () => { $('#morePanel').classList.remove('hidden'); $('#moreBtn').setAttribute('aria-expanded', 'true'); };
  const closeMore = () => { $('#morePanel').classList.add('hidden'); $('#moreBtn').setAttribute('aria-expanded', 'false'); };
  $('#moreClose').onclick = closeMore;
  $('#morePanel').addEventListener('click', (e) => { if (e.target === $('#morePanel')) closeMore(); });
  // segmented switchers: show one pane at a time (replaces scrolling)
  $$('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-p]'); if (!b) return;
    [...seg.querySelectorAll('button')].forEach((x) => x.classList.toggle('on', x === b));
    $('#' + seg.dataset.for).querySelectorAll(':scope > .pane').forEach((p) => p.classList.toggle('hidden', p.dataset.p !== b.dataset.p));
  }));

  // D-pad vs touchpad
  const pad = $('#touchpad'), dpad = $('#dpad');
  $('#padToggle').onclick = () => {
    const tp = pad.classList.toggle('hidden'); dpad.classList.toggle('hidden', !tp);
    $('#padToggle').textContent = tp ? 'Switch to touchpad' : 'Switch to D-pad';
  };
  (() => { // swipe = arrow keys, tap = OK  (the TV remote protocol has no pointer)
    let sx, sy, moved, down = false; const STEP = 48;
    pad.addEventListener('pointerdown', (e) => { down = true; moved = false; sx = e.clientX; sy = e.clientY; pad.setPointerCapture(e.pointerId); });
    pad.addEventListener('pointermove', (e) => {
      if (!down) return; const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < STEP) return;
      moved = true;
      key(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'DPAD_RIGHT' : 'DPAD_LEFT') : (dy > 0 ? 'DPAD_DOWN' : 'DPAD_UP')); buzz(8);
      sx = e.clientX; sy = e.clientY;
    });
    pad.addEventListener('pointerup', () => { if (down && !moved) { key('DPAD_CENTER'); buzz(); } down = false; });
  })();

  // connect view
  $('#connectBtn').onclick = () => connect($('#tvIp').value.trim());
  $('#demoBtn').onclick = () => connect('demo');
  $('#codeBtn').onclick = () => { const c = $('#codeInput').value.trim(); if (c.length >= 4) tx({ type: 'code', code: c }); };
  $('#bridgeUrl').onchange = (e) => { S.opts.bridge = e.target.value.trim(); save(); if (S.ws) { S.ws.close(); S.ws = null; } };
  $('#scanBtn').onclick = async () => {
    $('#scanList').innerHTML = '<small class="hint">Scanning…</small>';
    try { await openWs(); tx({ type: 'discover' }); } catch (e) { $('#scanList').textContent = ''; toast(e.message); }
  };
  function renderScan(tvs) {
    const el = $('#scanList'); el.innerHTML = '';
    if (!tvs.length) { el.innerHTML = '<small class="hint">No TVs found. Enter the IP manually.</small>'; return; }
    tvs.forEach((t) => { const b = document.createElement('button'); b.textContent = `${t.name} — ${t.host}`; b.onclick = () => { $('#tvIp').value = t.host; connect(t.host); }; el.appendChild(b); });
  }
  function renderSaved() {
    const el = $('#saved'); el.innerHTML = '';
    S.opts.saved.forEach((h) => { const b = document.createElement('button'); b.textContent = h; b.onclick = () => { $('#sheet').classList.add('hidden'); tx({ type: 'disconnect' }); connect(h); }; el.appendChild(b); });
    if (!S.opts.saved.length) el.innerHTML = '<small class="hint">None yet</small>';
  }

  // settings
  const closeSheet = () => $('#sheet').classList.add('hidden');
  $('#menuBtn').onclick = () => $('#sheet').classList.remove('hidden');
  $('#closeSheet').onclick = closeSheet; $('#closeX').onclick = closeSheet;
  $('#sheet').onclick = (e) => { if (e.target.id === 'sheet') closeSheet(); };
  $('#disconnectBtn').onclick = () => { tx({ type: 'disconnect' }); S.state = 'idle'; setStatus('Not connected'); showView('connect'); closeSheet(); };
  $('#optHaptic').onchange = (e) => { S.opts.haptic = e.target.checked; save(); };
  $('#optSpeak').onchange = (e) => { S.opts.speak = e.target.checked; save(); };
  $('#optLang').onchange = (e) => { S.opts.lang = e.target.value; save(); };
  $('#optMode').onchange = (e) => { S.opts.mode = e.target.value; save(); applyTheme(); };
  $('#optTheme').onchange = (e) => { S.opts.theme = e.target.value; save(); applyTheme(); };
  $('#optAI').onchange = (e) => { S.opts.ai = e.target.checked; save(); };
  $('#optModel').onchange = (e) => { S.opts.geminiModel = e.target.value.trim(); save(); toast('Model saved'); };
  $('#optShort').onchange = (e) => { const n = parseInt(e.target.value, 10); S.opts.minShort = isNaN(n) ? 60 : Math.max(0, Math.min(300, n)); save(); };
  $('#keyGemini').onchange = (e) => { S.opts.geminiKey = e.target.value.trim(); save(); toast('Gemini key saved'); };
  $('#keyYoutube').onchange = (e) => { S.opts.youtubeKey = e.target.value.trim(); save(); toast('YouTube key saved'); };
  $('#keyToggle').onclick = () => {
    const show = $('#keyGemini').type === 'password';
    $('#keyGemini').type = $('#keyYoutube').type = show ? 'text' : 'password';
    $('#keyToggle').textContent = show ? 'Hide keys' : 'Show keys';
  };

  // ---------- voice (TV commands) ----------
  // Browser: Web Speech API (Chrome/Edge/Safari; needs HTTPS or localhost).
  // Capacitor app: @capacitor-community/speech-recognition (native) is used when present.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const CapSR = Cap && Cap.Plugins && Cap.Plugins.SpeechRecognition;
  let rec;
  function say(text) { if (S.opts.speak && 'speechSynthesis' in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } }
  function setListening(on) { S.listening = on; $('#micBtn').classList.toggle('live', on); if (on) $('#voiceText').textContent = 'Listening…'; }
  const setMsg = (t) => { $('#voiceText').textContent = t; };
  function runActions(r) {
    let delay = 0;
    r.actions.forEach((a) => {
      if (a.link) { launch(a.link); const m = /youtube\.com\/results\?search_query=([^&]+)/.exec(a.link); if (m) S.lastQuery = decodeURIComponent(m[1]); }
      else if (a.key) { setTimeout(() => key(a.key, a.repeat || 1), delay); delay += 150 * (a.repeat || 1); }
    });
    setMsg('✓ ' + r.say); say(r.say); buzz(20);
  }
  const ytSearchLink = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
  async function playYoutube(query, n) {
    query = query || S.lastQuery;
    if (!query) { setMsg('Play which search? Say e.g. “play the 3rd result of lofi”'); return; }
    S.lastQuery = query;
    if (!S.opts.youtubeKey) { launch(ytSearchLink(query)); setMsg('Opened YouTube search. Add a YouTube API key in Settings → AI to pick the ' + n + 'th real result.'); return; }
    setMsg('Searching YouTube…');
    try {
      const res = await Assistant.youtubeSearch(query, S.opts);
      const v = Assistant.pickNth(res, n);
      if (!v) { setMsg('Only ' + res.items.length + ' real results for “' + query + '”'); say('Not enough results'); return; }
      launch(Assistant.watchUrl(v.id));
      const sk = Assistant.skippedText(v.skippedBefore || {});
      const msg = '▶ #' + n + ': ' + v.title + (sk ? ' · ' + sk + ' before it' : '');
      setMsg(msg); say('Playing result ' + n); buzz(20);
    } catch (e) { setMsg('YouTube: ' + e.message); toast('YouTube: ' + e.message); }
  }
  async function handleSpeech(text) {
    text = String(text || '').trim(); if (!text) return;
    setMsg('“' + text + '”');
    const r = VoiceParser.parse(text);
    if (r) return runActions(r);
    const pn = Assistant.parsePlayNth(text);
    if (pn) return playYoutube(pn.query, pn.n);
    if (S.opts.ai !== false && S.opts.geminiKey) {
      setMsg('Thinking…');
      try {
        const g = await Assistant.askGemini(text, S.opts);
        if (g) {
          if (g.intent === 'keys') return runActions({ actions: g.keys, say: g.say || 'Done' });
          if (g.intent === 'open_app') return runActions({ actions: [{ link: VoiceParser.APPS[g.app].link }], say: g.say || 'Opening ' + g.app });
          if (g.intent === 'youtube_play') return playYoutube(g.query, g.n);
          if (g.intent === 'chat') { setMsg(g.say); say(g.say); return; }
        }
      } catch (e) { toast('AI: ' + e.message); }
    }
    const m = /^(?:play|search|find)(?: for)? (.+)$/i.exec(text);
    if (m) return S.opts.youtubeKey ? playYoutube(m[1].trim(), 1) : runActions({ actions: [{ link: ytSearchLink(m[1].trim()) }], say: 'Searching YouTube' });
    setMsg("Didn't understand that"); say("Sorry, I didn't get that");
  }
  $('#cmdForm').addEventListener('submit', (e) => { e.preventDefault(); const v = $('#cmdInput').value; $('#cmdInput').value = ''; $('#cmdInput').blur(); handleSpeech(v); });
  async function startVoice() {
    if (S.listening) { try { rec && rec.stop(); CapSR && CapSR.stop(); } catch {} return setListening(false); }
    if (CapSR) {
      try {
        const p = await CapSR.requestPermissions(); if (p.speechRecognition !== 'granted') return toast('Microphone permission needed');
        setListening(true);
        const res = await CapSR.start({ language: S.opts.lang, maxResults: 1, partialResults: false, popup: false });
        setListening(false); if (res && res.matches && res.matches[0]) handleSpeech(res.matches[0]);
      } catch (e) { setListening(false); toast('Voice error'); }
      return;
    }
    if (!SR) return toast('Voice not supported in this browser. Use Chrome.');
    if (!window.isSecureContext) return toast('Mic needs HTTPS. Start bridge with HTTPS=1 npm start');
    rec = new SR(); rec.lang = S.opts.lang; rec.interimResults = true; rec.maxAlternatives = 1; rec.continuous = false;
    rec.onstart = () => setListening(true);
    rec.onresult = (e) => { const r = e.results[e.results.length - 1]; if (r.isFinal) handleSpeech(r[0].transcript); else $('#voiceText').textContent = r[0].transcript; };
    rec.onerror = (e) => { setListening(false); toast(e.error === 'not-allowed' ? 'Microphone blocked' : 'Voice: ' + e.error); };
    rec.onend = () => setListening(false);
    try { rec.start(); } catch {}
  }
  $('#micBtn').onclick = startVoice;

  // ================= Keyboard & Mouse over Bluetooth =================
  const BT = { started: false, connected: false, mods: new Set() };

  function btShowControls(on) { BT.connected = on; $('#kmControls').classList.toggle('hidden', !on); $('#kmConnect').classList.toggle('compact', on); }
  async function btEnter() {
    if (!Bt) { $('#kmUnsupported').classList.remove('hidden'); $('#kmConnect').classList.add('hidden'); $('#kmControls').classList.add('hidden'); setBtStatus('Android app only', ''); return; }
    $('#kmUnsupported').classList.add('hidden'); $('#kmConnect').classList.remove('hidden');
    if (BT.started) return;
    try { await Bt.start(); BT.started = true; setBtStatus('Ready: pick a device', 'wait'); await btLoadDevices(); }
    catch (e) { setBtStatus('Not ready', ''); toast(e.message || 'Bluetooth could not start'); }
  }
  async function btLoadDevices() {
    const el = $('#btList'); el.innerHTML = '';
    try {
      const r = await Bt.pairedDevices();
      if (!r.devices.length) { el.innerHTML = '<small class="hint">No paired devices yet. Pair this phone from the other device first.</small>'; return; }
      r.devices.forEach((d) => { const b = document.createElement('button'); b.innerHTML = '<i data-i="keyboard"></i><span></span>'; b.querySelector('span').textContent = d.name; b.querySelector('i').innerHTML = '<svg viewBox="0 0 24 24">' + ICONS.keyboard + '</svg>'; b.onclick = () => btConnect(d); el.appendChild(b); });
    } catch (e) { el.innerHTML = '<small class="hint">' + (e.message || 'Could not list devices') + '</small>'; }
  }
  async function btConnect(d) {
    setBtStatus('Connecting to ' + d.name + '…', 'wait');
    try { await Bt.connect({ address: d.address }); } catch (e) { setBtStatus('Not connected', ''); toast(e.message || 'Could not connect'); }
  }
  if (Bt) Bt.addListener('btstate', (m) => {
    if (m.state === 'connected') { setBtStatus('Connected · ' + (m.name || 'device'), 'on'); btShowControls(true); }
    else if (m.state === 'connecting') setBtStatus('Connecting…', 'wait');
    else if (m.state === 'disconnected') { setBtStatus('Not connected', ''); btShowControls(false); }
    else if (m.state === 'registered') setBtStatus('Ready: pick a device', 'wait');
    else if (m.state === 'unsupported') setBtStatus('Not supported on this phone', '');
  });
  $('#btRefresh').onclick = () => { if (!Bt) return; BT.started ? btLoadDevices() : btEnter(); };
  $('#btDisconnect').onclick = () => { if (Bt) Bt.disconnect().catch(() => {}); };

  // sticky modifiers (apply to the next key, then clear)
  $$('.chip').forEach((c) => c.addEventListener('click', () => { const m = c.dataset.mod; BT.mods.has(m) ? BT.mods.delete(m) : BT.mods.add(m); c.classList.toggle('on', BT.mods.has(m)); buzz(8); }));
  function takeMods() { const a = [...BT.mods]; BT.mods.clear(); $$('.chip').forEach((c) => c.classList.remove('on')); return a; }
  const kmKey = (name, mods) => Bt && Bt.key({ name, mods: mods || [] }).catch((e) => toast(e.message || 'Key failed'));

  $$('[data-km]').forEach((b) => b.addEventListener('click', () => {
    const extra = b.dataset.mods ? b.dataset.mods.split(',') : [];
    kmKey(b.dataset.km, [...new Set(extra.concat(takeMods()))]); buzz(10);
  }));
  $$('[data-kmc]').forEach((b) => b.addEventListener('click', () => { Bt && Bt.consumer({ name: b.dataset.kmc }).catch(() => {}); buzz(10); }));

  // typing: the phone keyboard writes into the box; every change is sent to the other device
  (() => {
    const inp = $('#kmInput'); let prev = '';
    inp.addEventListener('input', (e) => {
      const cur = inp.value; let i = 0; const m = Math.min(prev.length, cur.length);
      while (i < m && prev[i] === cur[i]) i++;
      const del = prev.length - i, add = cur.slice(i);
      for (let d = 0; d < del; d++) kmKey('BACKSPACE');
      if (add && Bt) {
        const mods = add.length === 1 ? takeMods() : [];
        if (mods.length && /^[a-z0-9]$/i.test(add)) kmKey(add, mods);
        else Bt.text({ text: add }).then((r) => { if (r && r.skipped) toast(r.skipped + ' character(s) can\'t be typed (only English letters, numbers and symbols)'); }).catch(() => {});
      }
      prev = cur;
      if (!e.isComposing && cur.length > 60) { inp.value = ''; prev = ''; }
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); kmKey('ENTER'); }
      else if (e.key === 'Backspace' && inp.value === '') kmKey('BACKSPACE');
    });
    $('#kmClear').onclick = () => { inp.value = ''; prev = ''; inp.focus(); };
  })();

  // trackpad: 1 finger = move, tap = left click, tap+hold = drag, 2 fingers = scroll, 2-finger tap = right click
  (() => {
    const tp = $('#trackpad'); const ptrs = new Map();
    let downT = 0, moved = 0, maxP = 0, lastTap = 0, dragging = false, scrollAcc = 0, pdx = 0, pdy = 0, raf = 0;
    const send = (o) => Bt && Bt.mouseMove(o);
    const flush = () => { raf = 0; const x = Math.trunc(pdx), y = Math.trunc(pdy); if (x || y) { pdx -= x; pdy -= y; send({ dx: x, dy: y }); } };
    tp.addEventListener('pointerdown', (e) => {
      tp.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (ptrs.size === 1) { downT = performance.now(); moved = 0; maxP = 1; scrollAcc = 0; if (downT - lastTap < 300) { dragging = true; Bt && Bt.mouseButton({ button: 'left', action: 'down' }); } }
      else maxP = Math.max(maxP, ptrs.size);
    });
    tp.addEventListener('pointermove', (e) => {
      const p = ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (ptrs.size === 1) {
        const k = 1.15 + Math.min(Math.hypot(dx, dy) / 10, 2.2);   // slow = precise, fast = far
        pdx += dx * k; pdy += dy * k; if (!raf) raf = requestAnimationFrame(flush);
      } else {
        scrollAcc += dy / 2; const t = Math.trunc(scrollAcc / 14);
        if (t) { scrollAcc -= t * 14; Bt && Bt.scroll({ ticks: -t }); }   // fingers down = scroll down
      }
    });
    const end = (e) => {
      if (!ptrs.delete(e.pointerId)) return;
      if (ptrs.size) return;
      const now = performance.now();
      if (dragging) { dragging = false; Bt && Bt.mouseButton({ button: 'left', action: 'up' }); }
      else if (moved < 10 && now - downT < 260) { Bt && Bt.mouseButton({ button: maxP >= 2 ? 'right' : 'left', action: 'click' }); buzz(8); if (maxP < 2) lastTap = now; }
    };
    tp.addEventListener('pointerup', end); tp.addEventListener('pointercancel', end);
    // click buttons: hold to drag
    const hold = (id, button) => { const el = $(id); const down = (e) => { e.preventDefault(); Bt && Bt.mouseButton({ button, action: 'down' }); buzz(8); }; const up = () => Bt && Bt.mouseButton({ button, action: 'up' }); el.addEventListener('pointerdown', down); ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => el.addEventListener(ev, up)); };
    hold('#clickL', 'left'); hold('#clickR', 'right');
  })();

  // ---------- init ----------
  window.__native = !!Native;
  if (Native) { Native.addListener('msg', onMsg); $$('.bridge-only').forEach((e) => e.classList.add('hidden')); }
  $('#bridgeUrl').value = S.opts.bridge || (location.protocol.startsWith('http') && location.host && !/^(localhost|127\.)/.test(location.hostname) ? '' : S.opts.bridge);
  $('#bridgeUrl').placeholder = location.host || '192.168.1.20:8787';
  $('#tvIp').value = S.opts.tv || ''; $('#optHaptic').checked = S.opts.haptic; $('#optSpeak').checked = S.opts.speak; $('#optLang').value = S.opts.lang; $('#optMode').value = S.opts.mode; $('#optTheme').value = S.opts.theme; $('#keyGemini').value = S.opts.geminiKey || ''; $('#optAI').checked = S.opts.ai !== false; $('#optModel').value = S.opts.geminiModel || ''; $('#optShort').value = S.opts.minShort; $('#keyYoutube').value = S.opts.youtubeKey || '';
  renderApps(); renderSaved(); showView('connect');
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (S.opts.tv && S.opts.tv !== 'demo') openWs().then(() => connect(S.opts.tv)).catch(() => {});
  window.__remote = { handleSpeech, S };
})();
