'use strict';

const assert = require('node:assert/strict');
const { createInputAdapter } = require('./companion/windows/input-adapter');
const calls = [];
const robot = new Proxy({}, { get: (_t, name) => (...args) => calls.push([name, ...args]) });
const input = createInputAdapter(robot);
input.apply({ type:'keyboard', modifiers:2, keys:[4,0x28] });
input.apply({ type:'keyboard', modifiers:0, keys:[] });
input.apply({ type:'mouse', buttons:1, dx:-7, dy:3, wheel:0 });
input.apply({ type:'mouse', buttons:0, dx:0, dy:0, wheel:-1 });
input.apply({ type:'consumer', usage:0xe9 });
assert.deepEqual(calls, [
  ['keyToggle','shift','down'], ['keyToggle','a','down'], ['keyToggle','enter','down'],
  ['keyToggle','shift','up'], ['keyToggle','a','up'], ['keyToggle','enter','up'],
  ['moveMouseRelative',-7,3], ['mouseToggle','down','left'], ['mouseToggle','up','left'],
  ['scrollMouse',0,-1], ['keyTap','audio_vol_up']
]);
console.log('Windows input adapter tests passed');
