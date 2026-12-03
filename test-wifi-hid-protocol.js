'use strict';

const assert = require('node:assert/strict');
const { encode, decode } = require('./wifi-hid/protocol');

const reports = [
  { v: 1, type: 'keyboard', modifiers: 3, keys: [4, 40] },
  { v: 1, type: 'mouse', buttons: 5, dx: -127, dy: 127, wheel: 0 },
  { v: 1, type: 'consumer', usage: 0x00e9 }
];
for (const report of reports) assert.deepEqual(decode(encode(report)), report);
for (const bad of [
  { ...reports[0], v: 2 }, { ...reports[0], keys: [999] },
  { ...reports[1], dx: 128 }, { ...reports[1], buttons: 8 },
  { ...reports[2], usage: 0x400 }, { v: 1, type: 'nope' }
]) assert.throws(() => encode(bad));
assert.throws(() => decode('{'));
assert.throws(() => decode(Buffer.alloc(4097)));
console.log('Wi-Fi HID protocol tests passed');
