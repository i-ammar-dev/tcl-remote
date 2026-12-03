'use strict';

const VERSION = 1;
const MAX_FRAME_BYTES = 4096;
const KEY_CODES = new Set(Array.from({ length: 0x66 }, (_, i) => i));

function encode(event) {
  const frame = normalize(event);
  const data = Buffer.from(JSON.stringify(frame), 'utf8');
  if (data.length > MAX_FRAME_BYTES) throw new RangeError('HID frame exceeds size limit');
  return data;
}

function decode(input) {
  const data = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (data.length > MAX_FRAME_BYTES) throw new RangeError('HID frame exceeds size limit');
  let parsed;
  try { parsed = JSON.parse(data.toString('utf8')); } catch { throw new TypeError('Malformed HID JSON'); }
  return normalize(parsed);
}

function normalize(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e) || e.v !== VERSION) throw new TypeError('Unsupported HID frame');
  if (e.type === 'keyboard') {
    if (!Number.isInteger(e.modifiers) || e.modifiers < 0 || e.modifiers > 255 || !Array.isArray(e.keys) || e.keys.length > 6 || e.keys.some((k) => !Number.isInteger(k) || !KEY_CODES.has(k))) throw new TypeError('Invalid keyboard report');
    return { v: VERSION, type: 'keyboard', modifiers: e.modifiers, keys: e.keys };
  }
  if (e.type === 'mouse') {
    if (!Number.isInteger(e.buttons) || e.buttons < 0 || e.buttons > 7 || !['dx','dy','wheel'].every((k) => Number.isInteger(e[k]) && e[k] >= -127 && e[k] <= 127)) throw new TypeError('Invalid mouse report');
    return { v: VERSION, type: 'mouse', buttons: e.buttons, dx: e.dx, dy: e.dy, wheel: e.wheel };
  }
  if (e.type === 'consumer') {
    if (!Number.isInteger(e.usage) || e.usage < 0 || e.usage > 0x03ff) throw new TypeError('Invalid consumer report');
    return { v: VERSION, type: 'consumer', usage: e.usage };
  }
  throw new TypeError('Unknown HID event type');
}

module.exports = { VERSION, MAX_FRAME_BYTES, encode, decode };
