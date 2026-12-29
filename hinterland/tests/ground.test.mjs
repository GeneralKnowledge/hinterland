// The programs the ground is drawn with: parts that fit together, and shorter ones for a machine that refuses the first (base/surely.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { ground } = await import('hinterland/js/shade.js');
test('the ground has shorter programs to fall back on, and none does the work of two', () => {
  const long = ground.steps.map(l => Math.max(...l.map(p => p.f.length)));
  assert.equal(long.length, 3);
  assert.ok(long[0] > long[1] && long[1] > long[2] * 1.5, long.join());
  for (const l of ground.steps)
    for (const { f } of l) {
      assert.equal(f.match(/void main\(\)/g).length, 1);
      assert.ok(!(f.includes('void sandy()') && f.includes('void grassy()')), 'both in one was more than an iPhone took');
    }
});
