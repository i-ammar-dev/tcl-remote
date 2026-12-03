'use strict';

const { BUTTONS } = require('./schema');

function normalizeOverride(value) {
  if (!value || !Number.isInteger(value.frequency) || value.frequency < 10000 || value.frequency > 100000 || !Array.isArray(value.pattern) || value.pattern.length < 2 || value.pattern.length % 2 || value.pattern.some((n)=>!Number.isInteger(n)||n<=0||n>100000)) throw new TypeError('Override needs a valid frequency and even-length raw pattern');
  return { frequency:value.frequency, pattern:[...value.pattern] };
}

function mergeButtons(bundle, overrides={}) {
  const result={ frequency:bundle.frequency, buttons:{...bundle.buttons}, buttonFrequencies:{} };
  for(const button of Object.keys(bundle.buttons))result.buttonFrequencies[button]=bundle.frequency;
  for(const [button,value] of Object.entries(overrides)) {
    if(!BUTTONS.includes(button))throw new TypeError(`Unknown AC button: ${button}`);
    const item=normalizeOverride(value);
    result.buttons[button]=item.pattern;
    result.buttonFrequencies[button]=item.frequency;
  }
  return result;
}

function createOverrideStore(storage,key='acOverrides') {
  const read=()=>{try{return JSON.parse(storage.getItem(key)||'{}');}catch{return {};}};
  return {
    get(brand){return read()[brand]||{};},
    set(brand,button,value){if(!BUTTONS.includes(button))throw new TypeError('Unknown AC button');const all=read();all[brand]={...(all[brand]||{}),[button]:normalizeOverride(value)};storage.setItem(key,JSON.stringify(all));},
    remove(brand,button){const all=read();if(all[brand]){delete all[brand][button];storage.setItem(key,JSON.stringify(all));}}
  };
}

module.exports={normalizeOverride,mergeButtons,createOverrideStore};
