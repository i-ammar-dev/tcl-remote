'use strict';

const assert=require('node:assert/strict');
const {createPhoneInput,charReport}=require('./wifi-hid/phone-adapter');
const events=[],timers=[];const sender={keyboard:(...x)=>events.push(['key',...x]),mouse:(...x)=>events.push(['mouse',...x]),consumer:(...x)=>events.push(['consumer',...x])};
const input=createPhoneInput(sender,(fn,ms)=>timers.push([fn,ms]));
assert.equal(input.key({name:'A',mods:['CTRL']}),true);
assert.equal(events[0][1],1);assert.equal(events[0][2][0],4);
timers.shift()[0]();assert.deepEqual(events[1],['key',0,[]]);
assert.deepEqual(charReport('?'),{modifiers:2,usage:0x38});
input.mouseButton({button:'left',action:'down'});input.mouseMove({dx:300,dy:-400});
assert.deepEqual(events.at(-1),['mouse',1,127,-127,0]);
input.consumer({name:'VOLUME_UP'});assert.deepEqual(events.at(-1),['consumer',0xe9]);
console.log('Wi-Fi phone input adapter tests passed');
