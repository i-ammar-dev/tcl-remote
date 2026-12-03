'use strict';

const { VERSION, encode } = require('./protocol');

class HidSender {
  constructor(socket) { this.socket = socket; }
  send(event) {
    if (!this.socket || this.socket.readyState !== 1) throw new Error('Wi-Fi HID is not connected');
    const frame = encode({ v: VERSION, ...event });
    this.socket.send(JSON.stringify({ type: 'hid:event', event: JSON.parse(frame.toString('utf8')) }));
  }
  keyboard(modifiers, keys) { this.send({ type: 'keyboard', modifiers, keys }); }
  mouse(buttons, dx, dy, wheel = 0) { this.send({ type: 'mouse', buttons, dx, dy, wheel }); }
  consumer(usage) { this.send({ type: 'consumer', usage }); }
}

module.exports = { HidSender };
