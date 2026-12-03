'use strict';

const assert = require('node:assert/strict');
const { HidSender } = require('./wifi-hid/sender');

const sent = [];
const sender = new HidSender({ readyState: 1, send: (s) => sent.push(JSON.parse(s)) });
sender.keyboard(2, [4]);
sender.mouse(1, -4, 5, 0);
sender.consumer(0xe9);
assert.deepEqual(sent.map((x) => x.event), [
  { v: 1, type: 'keyboard', modifiers: 2, keys: [4] },
  { v: 1, type: 'mouse', buttons: 1, dx: -4, dy: 5, wheel: 0 },
  { v: 1, type: 'consumer', usage: 0xe9 }
]);
assert.throws(() => new HidSender({ readyState: 0 }).keyboard(0, []), /not connected/);
assert.throws(() => sender.mouse(0, 1000, 0), /Invalid mouse/);
console.log('Wi-Fi HID sender tests passed');
