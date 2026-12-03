// TCL Android TV Remote — bridge server.
// Browsers can't open raw TLS sockets, so this small server speaks the Android TV
// Remote v2 protocol (pairing :6467, remote :6466) and exposes it to the web UI over WebSocket.
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const os = require('os');
const express = require('express');
const { WebSocketServer } = require('ws');
const { AndroidRemote, RemoteKeyCode, RemoteDirection } = require('androidtv-remote');
const { Bonjour } = require('bonjour-service');
const { HidRelay } = require('../wifi-hid/relay');
const { MirrorRelay } = require('../mirror/relay');

const PORT = Number(process.env.PORT || 8787);
const USE_HTTPS = process.env.HTTPS === '1'; // needed for browser mic on a LAN address
const CERT_FILE = path.join(__dirname, '..', 'data', 'certs.json');
const TLS_FILE = path.join(__dirname, '..', 'data', 'web-tls.json');

// ---- allowed keys (client sends the name without the KEYCODE_ prefix) ----
const KEYS = ['DPAD_UP','DPAD_DOWN','DPAD_LEFT','DPAD_RIGHT','DPAD_CENTER','HOME','BACK','MENU',
  'VOLUME_UP','VOLUME_DOWN','VOLUME_MUTE','POWER','WAKEUP','SETTINGS','INFO','GUIDE','TV','TV_INPUT',
  'SEARCH','VOICE_ASSIST','ASSIST','CHANNEL_UP','CHANNEL_DOWN',
  'MEDIA_PLAY_PAUSE','MEDIA_STOP','MEDIA_NEXT','MEDIA_PREVIOUS','MEDIA_REWIND','MEDIA_FAST_FORWARD',
  'TV_INPUT_HDMI_1','TV_INPUT_HDMI_2','TV_INPUT_HDMI_3','TV_INPUT_HDMI_4','DEL','ENTER',
  '0','1','2','3','4','5','6','7','8','9'];

const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
const writeJson = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2), { mode: 0o600 }); };

// ---- per-client TV session ----
class Session {
  constructor(ws) { this.ws = ws; this.tv = null; this.host = null; this.mock = false; }
  send(o) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }

  async connect(host) {
    this.close();
    this.host = host;
    if (host === 'demo') {
      this.mock = true;
      this.send({ type: 'state', state: 'ready', host, demo: true });
      return;
    }
    if (!/^[\d.]+$|^[\w.-]+$/.test(host)) return this.send({ type: 'error', message: 'Invalid address' });
    const certs = readJson(CERT_FILE);
    const tv = new AndroidRemote(host, { service_name: 'TCL Remote Web', cert: certs[host] });
    this.tv = tv;
    tv.on('secret', () => this.send({ type: 'state', state: 'need_code', host }));
    tv.on('ready', () => {
      const all = readJson(CERT_FILE); all[host] = tv.getCertificate(); writeJson(CERT_FILE, all);
      this.send({ type: 'state', state: 'ready', host });
    });
    tv.on('powered', (powered) => this.send({ type: 'powered', powered }));
    tv.on('volume', (v) => this.send({ type: 'volume', ...v }));
    tv.on('current_app', (app) => this.send({ type: 'current_app', app }));
    tv.on('error', (e) => this.send({ type: 'error', message: String(e && e.message || e) }));
    tv.on('unpaired', () => this.send({ type: 'state', state: 'unpaired' }));
    this.send({ type: 'state', state: 'connecting', host });
    try { await tv.start(); } catch (e) { this.send({ type: 'error', message: 'Could not reach TV: ' + (e.message || e) }); }
  }

  key(name, dir) {
    if (!KEYS.includes(name)) return;
    const d = RemoteDirection[dir] !== undefined ? RemoteDirection[dir] : RemoteDirection.SHORT;
    if (this.mock) return console.log('[demo] key', name);
    if (this.tv) this.tv.sendKey(RemoteKeyCode['KEYCODE_' + name], d);
  }
  app(link) {
    if (typeof link !== 'string' || !/^(https?|market|intent):/.test(link)) return;
    if (this.mock) return console.log('[demo] app', link);
    if (this.tv) this.tv.sendAppLink(link);
  }
  code(c) { if (this.tv && typeof c === 'string') this.tv.sendCode(c.trim().toUpperCase()); }
  close() {
    try { this.tv && this.tv.stop && this.tv.stop(); } catch {}
    this.tv = null; this.mock = false;
  }
}

// ---- discovery via mDNS (_androidtvremote2._tcp) ----
function discover(ms = 4000) {
  return new Promise((resolve) => {
    const found = new Map();
    const b = new Bonjour();
    const br = b.find({ type: 'androidtvremote2' }, (s) => {
      const ip = (s.addresses || []).find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a)) || s.host;
      found.set(ip, { name: s.name, host: ip });
    });
    setTimeout(() => { try { br.stop(); b.destroy(); } catch {} resolve([...found.values()]); }, ms);
  });
}

// ---- web server ----
const app = express();
app.use(express.static(path.join(__dirname, '..', 'public')));
app.get('/api/discover', async (_q, r) => r.json(await discover()));

function tlsOptions() {
  let t = readJson(TLS_FILE);
  if (!t.key) {
    const forge = require('node-forge');
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const c = forge.pki.createCertificate();
    c.publicKey = keys.publicKey; c.serialNumber = '01';
    c.validity.notBefore = new Date(); c.validity.notAfter = new Date(Date.now() + 3650 * 864e5);
    const attrs = [{ name: 'commonName', value: 'tcl-remote' }];
    c.setSubject(attrs); c.setIssuer(attrs); c.sign(keys.privateKey, forge.md.sha256.create());
    t = { key: forge.pki.privateKeyToPem(keys.privateKey), cert: forge.pki.certificateToPem(c) };
    writeJson(TLS_FILE, t);
  }
  return t;
}

const server = USE_HTTPS ? https.createServer(tlsOptions(), app) : http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const hidRelay = new HidRelay();
const mirrorRelay = new MirrorRelay();
wss.on('connection', (ws) => {
  const s = new Session(ws);
  ws.on('message', async (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    switch (m.type) {
      case 'connect': return s.connect(String(m.host || '').trim());
      case 'code': return s.code(m.code);
      case 'key': return s.key(m.key, m.dir);
      case 'app': return s.app(m.link);
      case 'discover': return s.send({ type: 'discovered', tvs: await discover() });
      case 'disconnect': return s.close();
      case 'hid:join':
        try { hidRelay.join(ws, m.sessionId, m.role); ws.send(JSON.stringify({ type: 'hid:joined', sessionId: m.sessionId, role: m.role })); }
        catch (e) { ws.send(JSON.stringify({ type: 'error', message: e.message })); }
        return;
      case 'hid:event':
        try { hidRelay.route(ws, Buffer.from(JSON.stringify(m.event))); }
        catch (e) { ws.send(JSON.stringify({ type: 'error', message: e.message })); }
        return;
      case 'mirror:join':
        try { mirrorRelay.join(ws, m.sessionId, m.peerId, m.role); ws.send(JSON.stringify({ type: 'mirror:joined', peerId: m.peerId })); }
        catch (e) { ws.send(JSON.stringify({ type: 'error', message: e.message })); }
        return;
      case 'mirror:signal':
        try { mirrorRelay.route(ws, m.targetPeerId, m.signal); }
        catch (e) { ws.send(JSON.stringify({ type: 'error', message: e.message })); }
        return;
    }
  });
  ws.on('close', () => { s.close(); hidRelay.leave(ws); mirrorRelay.leave(ws); });
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
  const proto = USE_HTTPS ? 'https' : 'http';
  console.log(`TCL Remote bridge running. Open on your phone:`);
  ips.forEach((ip) => console.log(`  ${proto}://${ip}:${PORT}`));
  console.log(`  ${proto}://localhost:${PORT}`);
});
