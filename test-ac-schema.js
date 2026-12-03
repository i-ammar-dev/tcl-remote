'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validateCodeFile } = require('./ac-codes/schema');

const empty = { frequency: 38000, buttons: {}, status: 'unverified', source: null };
assert.deepEqual(validateCodeFile(empty), []);
assert.deepEqual(validateCodeFile({ ...empty, buttons: { power: [9000, 4500, 560, 560] } }), []);
assert.ok(validateCodeFile({ ...empty, frequency: 0 }).length);
assert.ok(validateCodeFile({ ...empty, buttons: { power: [9000] } }).length);
assert.ok(validateCodeFile({ ...empty, buttons: { invalid: [1, 2] } }).length);

const dir = path.join(__dirname, 'ac-codes');
for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  const errors = validateCodeFile(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
  assert.deepEqual(errors, [], `${name}: ${errors.join('; ')}`);
}
console.log('AC schema tests passed');
