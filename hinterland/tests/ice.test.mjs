// Ice on standing water (base/frost.js): it comes after snow, outlasts it, breaks before spring is old, and the shallows freeze first.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { frosts, frozen, thick } = await import('../../base/frost.js');
const { snows } = await import('../../base/snow.js');
const { YEAR } = await import('../../base/world.js');

test('ice comes in winter, breaks, and is gone in summer', () => {
  let low = 0,
    broke = 0,
    thaws = 0;
  for (let seed = 1; seed < 20; seed++)
    for (let y = 0; y < 5; y++) {
      let least = 9e9;
      for (let d = 0; d < YEAR; d += 0.25) {
        const s = frosts(y * YEAR + d, seed);
        assert.ok(s.gone >= 0 && s.gone <= 1);
        if (d > 16 && d < 0.7 * YEAR) assert.equal(s.line, 2000, `ice on day ${d}`);
        least = Math.min(least, s.line);
        if (s.gone > 0.9 && frozen(s, 0, 0, 60) > 0.5) broke++;
        if (snows(y * YEAR + d, seed).thaw > 0.9) thaws += s.line < 2000 ? 1 : -99;
      }
      if (least < 0) low++;
    }
  assert.ok(low > 40, `only ${low} of 95 winters with ice low down`);
  assert.ok(thaws > 20, 'ice outlasts the snow');
  assert.ok(broke > 20, `it hardly ever breaks up: ${broke}`);
});
test('nothing jumps from one hour to the next', () => {
  for (let d = 60; d < 220; d += 0.004) {
    const [a, b] = [frosts(d, 5), frosts(d + 0.004, 5)];
    for (const y of [0, 120, 300])
      assert.ok(Math.abs(frozen(a, 0, 0, y) - frozen(b, 0, 0, y)) < 0.3, `day ${d}`);
    if (frozen(a, 0, 0, 100) > 0.1) assert.ok(Math.abs(a.gone - b.gone) < 0.45, `day ${d}`);
  }
});
test('the shallows freeze first, and a hole stays open', () => {
  assert.ok(thick(0.4, 0.1) > thick(0.4, 3));
  assert.equal(thick(1, 1, -1), 0);
  assert.equal(thick(1, 5), 1);
});
