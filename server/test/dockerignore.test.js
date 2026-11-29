// The Docker build copies only whitelisted server files. A module left off the list is missing in the container
// and every feature importing it fails there (while all local tests still pass).
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

test('every server module is whitelisted in .dockerignore', () => {
  const root = path.join(__dirname, '..', '..');
  const allowed = new Set(fs.readFileSync(path.join(root, '.dockerignore'), 'utf8').split('\n').map(l => l.trim()));
  const missing = fs.readdirSync(path.join(root, 'server')).filter(f => /\.(js|mjs)$/.test(f) && !allowed.has(`!server/${f}`));
  assert.deepEqual(missing, [], `add to .dockerignore: ${missing.join(', ')}`);
});
