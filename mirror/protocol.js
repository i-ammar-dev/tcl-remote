'use strict';

const TYPES = new Set(['offer', 'answer', 'candidate', 'close']);

function validateSignal(message) {
  if (!message || typeof message !== 'object' || Array.isArray(message) || !TYPES.has(message.type)) throw new TypeError('Invalid mirror signal type');
  if (message.type === 'offer' || message.type === 'answer') {
    if (!message.sdp || typeof message.sdp.type !== 'string' || typeof message.sdp.sdp !== 'string' || message.sdp.sdp.length > 200000) throw new TypeError('Invalid SDP description');
  } else if (message.type === 'candidate' && message.candidate !== null) {
    const c = message.candidate;
    if (!c || typeof c !== 'object' || typeof c.candidate !== 'string' || c.candidate.length > 4096) throw new TypeError('Invalid ICE candidate');
  }
  return message;
}

module.exports = { validateSignal };
