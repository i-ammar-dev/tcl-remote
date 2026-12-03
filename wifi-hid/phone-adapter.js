'use strict';

const KEY = { ENTER:0x28, ESC:0x29, BACKSPACE:0x2a, TAB:0x2b, SPACE:0x2c, DELETE:0x4c, RIGHT:0x4f, LEFT:0x50, DOWN:0x51, UP:0x52, HOME:0x4a, END:0x4d, PAGEUP:0x4b, PAGEDOWN:0x4e };
for (let i=0;i<26;i++) KEY[String.fromCharCode(65+i)]=0x04+i;
for (let i=1;i<=9;i++) KEY[String(i)]=0x1d+i;
KEY['0']=0x27;
for (let i=1;i<=12;i++) KEY['F'+i]=0x39+i;
const MOD={ CTRL:1, SHIFT:2, ALT:4, META:8 };
const MEDIA={ VOLUME_UP:0xe9, VOLUME_DOWN:0xea, MUTE:0xe2, PLAY_PAUSE:0xcd, NEXT:0xb5, PREVIOUS:0xb6, STOP:0xb7, REWIND:0xb4, FAST_FORWARD:0xb3 };
const PUNCT={ '-':[0x2d,0], '_':[0x2d,2], '=':[0x2e,0], '+':[0x2e,2], '[':[0x2f,0], '{':[0x2f,2], ']':[0x30,0], '}':[0x30,2], '\\':[0x31,0], '|':[0x31,2], ';':[0x33,0], ':':[0x33,2], "'":[0x34,0], '"':[0x34,2], '`':[0x35,0], '~':[0x35,2], ',':[0x36,0], '<':[0x36,2], '.':[0x37,0], '>':[0x37,2], '/':[0x38,0], '?':[0x38,2], ')':[0x27,2], '!':[0x1e,2], '@':[0x1f,2], '#':[0x20,2], '$':[0x21,2], '%':[0x22,2], '^':[0x23,2], '&':[0x24,2], '*':[0x25,2], '(':[0x26,2] };

function charReport(ch) {
  if (/^[a-z]$/i.test(ch)) return { modifiers: ch === ch.toUpperCase() ? 2 : 0, usage: 0x04 + ch.toLowerCase().charCodeAt(0)-97 };
  if (/^[1-9]$/.test(ch)) return { modifiers:0, usage:0x1e+Number(ch)-1 };
  if (ch==='0') return { modifiers:0, usage:0x27 };
  if (ch===' ') return { modifiers:0, usage:0x2c };
  if (ch==='\n') return { modifiers:0, usage:0x28 };
  if (ch==='\t') return { modifiers:0, usage:0x2b };
  const p=PUNCT[ch]; return p ? { modifiers:p[1], usage:p[0] } : null;
}

function createPhoneInput(sender, schedule=setTimeout) {
  let buttons=0;
  const sendKey=(usage, modifiers=0) => { sender.keyboard(modifiers, [usage]); schedule(()=>sender.keyboard(0,[]), 35); };
  return {
    key({name,mods=[]}) {
      const usage=KEY[String(name).toUpperCase()]; if (!usage) return false;
      const modifiers=mods.reduce((n,m)=>n|(MOD[String(m).toUpperCase()]||0),0); sendKey(usage,modifiers); return true;
    },
    async text({text}) { let skipped=0; for(const ch of text){const r=charReport(ch);if(!r){skipped++;continue;}sendKey(r.usage,r.modifiers);await new Promise((resolve)=>schedule(resolve,40));}return {skipped}; },
    consumer({name}) { const usage=MEDIA[String(name).toUpperCase()]; if(usage===undefined)return false;sender.consumer(usage);return true; },
    mouseMove({dx=0,dy=0}) { sender.mouse(buttons,Math.max(-127,Math.min(127,Math.trunc(dx))),Math.max(-127,Math.min(127,Math.trunc(dy))),0); },
    mouseButton({button,action}) { const mask={left:1,right:2,middle:4}[button];if(!mask)return false;if(action==='down')buttons|=mask;else if(action==='up')buttons&=~mask;else if(action==='click'){buttons|=mask;sender.mouse(buttons,0,0,0);schedule(()=>{buttons&=~mask;sender.mouse(buttons,0,0,0);},35);return true;}else return false;sender.mouse(buttons,0,0,0);return true; },
    scroll({ticks}) { sender.mouse(buttons,0,0,Math.max(-127,Math.min(127,Math.trunc(ticks)))); }
  };
}

module.exports={ createPhoneInput, charReport };
