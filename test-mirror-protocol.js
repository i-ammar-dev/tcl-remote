'use strict';

const assert = require('node:assert/strict');
const { validateSignal } = require('./mirror/protocol');
const { MirrorRelay } = require('./mirror/relay');

const offer = { type:'offer', sdp:{ type:'offer', sdp:'v=0\r\n' } };
assert.equal(validateSignal(offer), offer);
for (const signal of [
  offer,
  { type:'answer', sdp:{ type:'answer', sdp:'v=0\r\n' } },
  { type:'candidate', candidate:{ candidate:'candidate:1', sdpMid:'0', sdpMLineIndex:0 } },
  { type:'candidate', candidate:null },
  { type:'close' }
]) assert.equal(validateSignal(signal), signal);
assert.throws(() => validateSignal({ type:'offer', sdp:{} }));
assert.throws(() => validateSignal({ type:'candidate', candidate:{ candidate:'x'.repeat(4097) } }));
const relay = new MirrorRelay();
const socket = () => ({ readyState:1, sent:[], send(x){ this.sent.push(JSON.parse(x)); } });
const sender=socket(), receiver=socket(), other=socket();
relay.join(sender,'mirror_1234','sender1','sender');
relay.join(receiver,'mirror_1234','recv01','receiver');
relay.join(other,'different_1','recv02','receiver');
assert.equal(relay.route(sender,'recv01',offer),true);
assert.equal(receiver.sent[0].signal.sdp.sdp,'v=0\r\n');
assert.equal(other.sent.length,0);
assert.equal(relay.route(sender,'recv02',offer),false);
relay.leave(receiver);
assert.equal(relay.route(sender,'recv01',offer),false);
console.log('Mirror protocol tests passed');
