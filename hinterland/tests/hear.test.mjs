// Where things are heard from, and how loud: base/nature.js.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { heard, swell } = await import('base/nature.js');

const at = (x, z, more) => ({ x, y: 0, z, loud: 1, ...more }),
  ear = yaw => ({ x: 0, y: 0, z: 0, yaw });

test('what lies to the right is heard on the right, whichever way one looks', () => {
  // yaw 0 looks along -z, and turning left makes it grow, as the walker has it
  assert.ok(heard(at(30, 0), ear(0), 10).pan > 0.5);
  assert.ok(heard(at(-30, 0), ear(0), 10).pan < -0.5);
  assert.ok(Math.abs(heard(at(0, -30), ear(0), 10).pan) < 0.01);
  assert.ok(
    heard(at(0, -30), ear(Math.PI / 2), 10).pan > 0.5,
    'having turned left, what was ahead is on the right',
  );
});

test('further off is quieter and duller, and in the middle of it there is no side', () => {
  let was = heard(at(1, 0), ear(0), 10);
  for (const d of [5, 10, 40, 160, 600]) {
    const h = heard(at(d, 0), ear(0), 10);
    assert.ok(h.gain < was.gain && h.dull <= was.dull);
    was = h;
  }
  assert.ok(was.gain < 0.004, 'and at last there is nothing');
  assert.ok(Math.abs(heard(at(10, 0), ear(0), 10).gain - 0.5) < 0.01, 'half as loud at `near`');
  assert.equal(heard(at(0, 0), ear(0), 10).pan, 0);
});

test('the wind swells and sinks, has quiet times, and never jumps', () => {
  let low = 1,
    high = 0;
  for (let t = 0; t < 600; t += 0.1) {
    const a = swell(t, 3);
    assert.ok(a >= 0 && a <= 1 && Math.abs(swell(t + 0.1, 3) - a) < 0.12);
    low = Math.min(low, a);
    high = Math.max(high, a);
  }
  assert.ok(low < 0.12 && high > 0.7);
});
