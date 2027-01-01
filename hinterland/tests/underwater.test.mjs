// The weed on the bed of still water, and the film's way under it: js/underwater.js, `dives` in js/watch/flow.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
globalThis.matchMedia ??= () => ({ matches: false });
const { beds, stands } = await import('hinterland/js/underwater.js');
const { sample, water } = await import('hinterland/js/map.js');
const { LAKE } = await import('hinterland/js/lands.js');
const { sin, cos } = Math;

const bay = date => {
  let best = [];
  for (let i = 0; i < 16; i++)
    for (const d of [0.7, 0.9, 1.1]) {
      const l = beds(LAKE.x + sin(i * 0.39) * LAKE.r * d, LAKE.z + cos(i * 0.39) * LAKE.r * d, 14, date);
      if (l.length > best.length) best = l;
    }
  return best;
};
test('weed stands on the bed, under the surface, in the same places every year', () => {
  const l = bay(50);
  assert.ok(l.length > 60, `${l.length} plants`);
  for (const p of l) {
    const deep = water(p.x, p.z) - sample(p.x, p.z);
    assert.ok(Math.abs(p.y - sample(p.x, p.z)) < 1e-6);
    assert.ok(deep > 0.5 && deep < 4.3, `in ${deep} m`);
    assert.ok(p.high > 0 && p.high < deep, `${p.high} high in ${deep}`);
  }
  assert.ok(
    l.every((p, i) => !i || p.d >= l[i - 1].d),
    'nearest first',
  );
  const n = bay(50 + 96 * 7);
  assert.deepEqual(n.map(p => [p.x, p.z]), l.map(p => [p.x, p.z])); // prettier-ignore
  assert.equal(new Set(l.map(p => p.kind)).size > 0, true);
});
test('it is high in summer and short in winter, and never jumps from one day to the next', () => {
  assert.ok(stands(45) > 0.9, `${stands(45)} in summer`);
  assert.ok(stands(85) < 0.25 && stands(0) < 0.25, `${stands(85)} in winter`);
  for (let d = 0; d < 96; d++) assert.ok(Math.abs(stands(d + 1) - stands(d)) < 0.16, `day ${d}: ${stands(d)} ${stands(d + 1)}`); // prettier-ignore
});
