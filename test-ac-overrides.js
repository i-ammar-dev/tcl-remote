'use strict';

const assert=require('node:assert/strict');
const {mergeButtons,createOverrideStore}=require('./ac-codes/overrides');
let value=null;const storage={getItem:()=>value,setItem:(_k,v)=>{value=v;}};
const store=createOverrideStore(storage);
store.set('orient','power',{frequency:38000,pattern:[9000,4500,560,560]});
store.set('orient','tempUp',{frequency:40000,pattern:[8500,4250,500,500]});
store.set('gree','power',{frequency:36000,pattern:[8000,4000]});
const merged=mergeButtons({frequency:38000,buttons:{power:[1,2],cool:[3,4]}},store.get('orient'));
assert.deepEqual(merged.buttons,{power:[9000,4500,560,560],cool:[3,4],tempUp:[8500,4250,500,500]});
assert.equal(merged.frequency,38000);
assert.equal(merged.buttonFrequencies.tempUp,40000);
assert.deepEqual(store.get('gree').power.pattern,[8000,4000]);
store.remove('orient','power');assert.equal(store.get('orient').power,undefined);
assert.throws(()=>store.set('orient','bad',{frequency:38000,pattern:[1,2]}));
assert.throws(()=>store.set('orient','fan',{frequency:38000,pattern:[1]}));
console.log('AC override tests passed');
