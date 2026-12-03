'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sender = fs.readFileSync(path.join(__dirname,'public/mirror-sender.html'),'utf8');
const receiver = fs.readFileSync(path.join(__dirname,'public/mirror-receiver.html'),'utf8');
assert.match(sender,/getDisplayMedia/);
assert.match(sender,/mirror:join/);
assert.match(sender,/mirror:signal/);
assert.match(sender,/createOffer/);
assert.match(receiver,/createAnswer/);
assert.match(receiver,/ontrack/);
assert.match(receiver,/mirror:signal/);
console.log('Mirror page structure tests passed');
