// The year on the land: leaves turn, then fall, and are back by spring; marshes fill in winter and never run dry.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { foliage, high } = await import('base/foliage.js'),
  { yearOf } = await import('hinterland/js/grows.js'),
  { fensNear } = await import('weald/js/shire.js');

test('leaves turn before they fall, and spring and summer are green', () => {
  for (const u of [0, 0.1, 0.25, 0.45]) {
    const f = foliage(u);
    assert.ok(f.x === 0 && f.y === 0, `${u}`);
  }
  const turned = foliage(0.62);
  assert.ok(turned.x > 0.5 && turned.y < 0.4);
  assert.ok(foliage(0.85).y > 1);
});
test('nothing jumps from one day to the next, across the new year either', () => {
  for (let d = 0; d < 96; d++) {
    const a = foliage(d / 96),
      b = foliage((d + 1) / 96);
    for (const k of a.y > 1 && b.y > 1 ? 'yzw' : 'xyzw')
      // with every leaf down, nobody sees the colour go back
      assert.ok(Math.abs(a[k] - b[k]) < 0.5, `day ${d}: ${k}`);
    assert.ok(Math.abs(high(d / 96) - high((d + 1) / 96)) < 0.02);
  }
});
test('a new game begins green, twelve days into spring', () => {
  const u = yearOf(300);
  assert.ok(u > 0.1 && u < 0.15, `${u}`);
  assert.equal(foliage(u).y, 0);
});
test('marshes stand highest at the end of winter, lowest at the end of summer, and keep their pools', () => {
  assert.ok(high(0) > 0.1 && high(0.5) < -0.15);
  assert.ok(fensNear(92, 2150, 6000).length > 0);
});
