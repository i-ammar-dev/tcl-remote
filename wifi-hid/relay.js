'use strict';

const { decode } = require('./protocol');

class HidRelay {
  constructor() { this.sessions = new Map(); this.membership = new WeakMap(); }

  join(ws, sessionId, role) {
    if (typeof sessionId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) throw new TypeError('Invalid HID session id');
    if (role !== 'phone' && role !== 'receiver') throw new TypeError('Invalid HID role');
    this.leave(ws);
    let session = this.sessions.get(sessionId);
    if (!session) this.sessions.set(sessionId, session = { phone: null, receivers: new Set() });
    if (role === 'phone') {
      if (session.phone && session.phone !== ws) throw new Error('HID phone already connected');
      session.phone = ws;
    } else session.receivers.add(ws);
    this.membership.set(ws, { sessionId, role });
  }

  route(ws, raw) {
    const member = this.membership.get(ws);
    if (!member || member.role !== 'phone') return false;
    const event = decode(Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw)));
    const session = this.sessions.get(member.sessionId);
    if (!session) return false;
    const payload = JSON.stringify({ type: 'hid:event', event });
    for (const receiver of session.receivers) if (receiver.readyState === 1) receiver.send(payload);
    return true;
  }

  leave(ws) {
    const member = this.membership.get(ws);
    if (!member) return;
    const session = this.sessions.get(member.sessionId);
    if (session) {
      if (member.role === 'phone' && session.phone === ws) session.phone = null;
      if (member.role === 'receiver') session.receivers.delete(ws);
      if (!session.phone && session.receivers.size === 0) this.sessions.delete(member.sessionId);
    }
    this.membership.delete(ws);
  }
}

module.exports = { HidRelay };
