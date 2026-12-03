'use strict';

const KEY_NAMES = new Map();
for (let i = 0; i < 26; i++) KEY_NAMES.set(0x04 + i, String.fromCharCode(97 + i));
for (let i = 0; i < 9; i++) KEY_NAMES.set(0x1e + i, String(i + 1));
KEY_NAMES.set(0x27, '0');
Object.entries({ 0x28:'enter',0x29:'escape',0x2a:'backspace',0x2b:'tab',0x2c:'space',0x2d:'-',0x2e:'=',0x2f:'[',0x30:']',0x31:'\\',0x33:';',0x34:"'",0x35:'`',0x36:',',0x37:'.',0x38:'/',0x39:'capslock',0x4a:'home',0x4b:'pageup',0x4c:'delete',0x4d:'end',0x4e:'pagedown',0x4f:'right',0x50:'left',0x51:'down',0x52:'up' }).forEach(([k,v]) => KEY_NAMES.set(Number(k), v));
for (let i = 0; i < 12; i++) KEY_NAMES.set(0x3a + i, `f${i + 1}`);
const MODIFIERS = ['ctrl', 'shift', 'alt', 'win'];
const CONSUMER = new Map([[0xe9,'audio_vol_up'],[0xea,'audio_vol_down'],[0xe2,'audio_mute'],[0xcd,'play_pause'],[0xb5,'audio_next'],[0xb6,'audio_prev'],[0xb7,'audio_stop']]);

function createInputAdapter(robot, modifierNames = MODIFIERS) {
  const keysDown = new Set(); let buttonsDown = 0;
  return {
    apply(event) {
      if (event.type === 'keyboard') {
        const desired = new Set();
        modifierNames.forEach((name, i) => { if (event.modifiers & (1 << i)) desired.add(name); });
        event.keys.map((k) => KEY_NAMES.get(k)).filter(Boolean).forEach((name) => desired.add(name));
        for (const key of keysDown) if (!desired.has(key)) robot.keyToggle(key, 'up');
        for (const key of desired) if (!keysDown.has(key)) robot.keyToggle(key, 'down');
        keysDown.clear(); desired.forEach((key) => keysDown.add(key));
      } else if (event.type === 'mouse') {
        if (event.dx || event.dy) robot.moveMouseRelative(event.dx, event.dy);
        [1,2,4].forEach((mask, i) => { if ((buttonsDown & mask) !== (event.buttons & mask)) robot.mouseToggle(event.buttons & mask ? 'down' : 'up', ['left','right','middle'][i]); });
        buttonsDown = event.buttons;
        if (event.wheel) robot.scrollMouse(0, event.wheel);
      } else if (event.type === 'consumer') {
        const key = CONSUMER.get(event.usage); if (key) robot.keyTap(key);
      }
    },
    releaseAll() {
      for (const key of keysDown) robot.keyToggle(key, 'up');
      keysDown.clear();
      [1,2,4].forEach((mask, i) => { if (buttonsDown & mask) robot.mouseToggle('up', ['left','right','middle'][i]); });
      buttonsDown = 0;
    }
  };
}

module.exports = { createInputAdapter };
