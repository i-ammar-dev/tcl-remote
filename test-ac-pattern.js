'use strict';

const assert=require('node:assert/strict');
const {rawToPattern,prontoToPattern,lircSpaceEncoded}=require('./ac-codes/ir-pattern');
assert.deepEqual(rawToPattern('9000,4500 560 560'),[9000,4500,560,560]);
assert.deepEqual(prontoToPattern('0000 006D 0001 0000 0157 00AC'),{frequency:38029,pattern:[9019,4523]});
const samsung=lircSpaceEncoded(0xfc);
assert.equal(samsung.length,44);
assert.equal(samsung[0],4576);assert.equal(samsung.at(-2),651);assert.equal(samsung.at(-1),59834);
assert.throws(()=>rawToPattern('9000 4500 560'));
assert.throws(()=>prontoToPattern('0000 006D 0003 0000 0157 00AC'));
assert.throws(()=>lircSpaceEncoded(256));
console.log('AC pattern tests passed');
