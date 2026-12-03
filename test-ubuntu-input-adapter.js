'use strict';

const assert = require('node:assert/strict');
const { createUbuntuInputAdapter } = require('./companion/ubuntu/input-adapter');
const calls = [];
const robot = new Proxy({}, { get: (_t, name) => (...args) => calls.push([name, ...args]) });
const input = createUbuntuInputAdapter(robot);
input.apply({ type:'keyboard', modifiers:8, keys:[0x50] });
input.apply({ type:'keyboard', modifiers:0, keys:[] });
input.apply({ type:'mouse', buttons:2, dx:3, dy:4, wheel:1 });
assert.deepEqual(calls, [
  ['keyToggle','super','down'], ['keyToggle','left','down'],
  ['keyToggle','super','up'], ['keyToggle','left','up'],
  ['moveMouseRelative',3,4], ['mouseToggle','down','right'], ['scrollMouse',0,1]
]);
console.log('Ubuntu input adapter tests passed');
