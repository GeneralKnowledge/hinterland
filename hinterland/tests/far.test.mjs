// What is drawn of people and forests far away (base/pictures.js, base/farwood.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { moments, MOST } = await import('base/pictures.js'),
  { RINGS } = await import('base/farwood.js');

test('stands of trees get wider further off, but never look wider', () => {
  for (let i = 1; i < RINGS.length; i++) {
    assert.ok(RINGS[i].to > RINGS[i - 1].to && RINGS[i].wide > RINGS[i - 1].wide);
    assert.ok(RINGS[i].wide / RINGS[i - 1].to < 0.03, 'a stand is under two degrees wide');
  }
});
test('somebody who stands still needs one picture, somebody who moves several, in order', () => {
  const parts = 64,
    d = new Float32Array(20 * parts * 8);
  for (let i = 0; i < 20 * parts; i++) d[i * 8 + 3] = 1; // no turn
  assert.deepEqual(moments(d, 0, 20).length, 1);
  for (let row = 0; row < 20; row++)
    for (let q = 0; q < parts; q++) {
      const o = (row * parts + q) * 8;
      d[o + 4] = Math.sin((row / 20) * 2 * Math.PI) * 0.6;
    }
  const l = moments(d, 0, 20);
  assert.ok(l.length > 3 && l.length <= MOST, `${l.length} pictures`);
  assert.ok(l.every((v, i) => v < 20 && (!i || v > l[i - 1])));
});
