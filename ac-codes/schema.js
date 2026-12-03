'use strict';

const BUTTONS = Object.freeze([
  'power', 'tempUp', 'tempDown', 'cool', 'heat', 'fan', 'dry', 'auto',
  'fanLow', 'fanMid', 'fanHigh', 'sleep', 'timer'
]);

function validateCodeFile(value) {
  const errors = [];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return ['file must be an object'];
  if (!Number.isInteger(value.frequency) || value.frequency < 10000 || value.frequency > 100000) errors.push('frequency must be an integer from 10000 to 100000 Hz');
  if (!value.buttons || typeof value.buttons !== 'object' || Array.isArray(value.buttons)) return [...errors, 'buttons must be an object'];
  for (const key of Object.keys(value.buttons)) {
    if (!BUTTONS.includes(key)) errors.push(`unknown button: ${key}`);
    const pattern = value.buttons[key];
    if (!Array.isArray(pattern) || pattern.length < 2 || pattern.length % 2 !== 0 || pattern.some((n) => !Number.isInteger(n) || n <= 0 || n > 100000)) {
      errors.push(`${key} must be an even-length array of positive integer mark/space microseconds`);
    }
  }
  if (value.status !== undefined && !['verified', 'community-untested', 'unverified'].includes(value.status)) errors.push('status must be verified, community-untested, or unverified');
  if (value.source !== undefined && value.source !== null && typeof value.source !== 'string') errors.push('source must be a string or null');
  return errors;
}

module.exports = { BUTTONS, validateCodeFile };
