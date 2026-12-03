'use strict';

const { validateSignal } = require('./protocol');

class MirrorRelay {
  constructor() { this.sessions = new Map(); this.membership = new WeakMap(); }
  join(ws, sessionId, peerId, role) {
    if (typeof sessionId !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(sessionId)) throw new TypeError('Invalid mirror session id');
    if (typeof peerId !== 'string' || !/^[A-Za-z0-9_-]{4,64}$/.test(peerId)) throw new TypeError('Invalid mirror peer id');
    if (role !== 'sender' && role !== 'receiver') throw new TypeError('Invalid mirror role');
    this.leave(ws);
    let room = this.sessions.get(sessionId);
    if (!room) this.sessions.set(sessionId, room = new Map());
    if (room.has(peerId)) throw new Error('Mirror peer id already connected');
    room.set(peerId, ws); this.membership.set(ws, { sessionId, peerId });
  }
  route(ws, targetPeerId, signal) {
    const member = this.membership.get(ws);
    if (!member || typeof targetPeerId !== 'string') return false;
    validateSignal(signal);
    const peer = this.sessions.get(member.sessionId)?.get(targetPeerId);
    if (!peer || peer.readyState !== 1) return false;
    peer.send(JSON.stringify({ type: 'mirror:signal', from: member.peerId, signal }));
    return true;
  }
  leave(ws) {
    const member = this.membership.get(ws); if (!member) return;
    const room = this.sessions.get(member.sessionId);
    room?.delete(member.peerId); if (room?.size === 0) this.sessions.delete(member.sessionId);
    this.membership.delete(ws);
  }
}

module.exports = { MirrorRelay };
