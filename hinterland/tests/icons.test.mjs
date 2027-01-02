// Every life that can be chosen has a drawing beside it.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { KINDS } = await import('hinterland/js/life.js'),
  { ICONS } = await import('base/vellum.js');

test('whoever one can be has a drawing of their own', () => {
  assert.deepEqual(
    KINDS.map(K => K.id).filter(id => !ICONS[id]),
    [],
  );
});
