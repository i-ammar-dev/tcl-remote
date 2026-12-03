'use strict';

const { createInputAdapter } = require('../windows/input-adapter');

function createUbuntuInputAdapter(robot) {
  return createInputAdapter(robot, ['ctrl', 'shift', 'alt', 'super']);
}

module.exports = { createUbuntuInputAdapter };
