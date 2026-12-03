'use strict';

const assert = require('node:assert/strict');
const { HidRelay } = require('./wifi-hid/relay');
const { encode } = require('./wifi-hid/protocol');

function socket() { return { readyState: 1, sent: [], send(x) { this.sent.push(x); } }; }
const relay = new HidRelay();
const phone = socket(), receiver = socket(), other = socket();
relay.join(phone, 'session_1234', 'phone');
relay.join(receiver, 'session_1234', 'receiver');
relay.join(other, 'other_1234', 'receiver');
assert.equal(relay.route(phone, encode({ v: 1, type: 'keyboard', modifiers: 0, keys: [4] })), true);
assert.equal(receiver.sent.length, 1);
assert.equal(other.sent.length, 0);
assert.equal(JSON.parse(receiver.sent[0]).event.keys[0], 4);
assert.equal(relay.route(receiver, encode({ v: 1, type: 'keyboard', modifiers: 0, keys: [] })), false);
assert.throws(() => relay.route(phone, '{'));
relay.leave(receiver);
relay.route(phone, encode({ v: 1, type: 'consumer', usage: 0 }));
assert.equal(receiver.sent.length, 1);
console.log('Wi-Fi HID relay tests passed');
