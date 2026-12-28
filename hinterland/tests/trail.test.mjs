// What a running animal leaves behind (base/trail.js), and what can be read from it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trail } = await import('base/trail.js');

// One that runs north for `s` seconds from (x, 0).
function went(trail, id, x, s, { from = 0, v = 9, z = 0, ...how } = {}) {
  for (let t = 0; t < s; t += 0.1) {
    z -= v * 0.1;
    trail.step(
      id,
      { x, z, yaw: 0, v },
      from + t,
      typeof how.at === 'function' ? { ...how, ...how.at(z) } : how,
    );
  }
  return z;
}

test('tracks say which way it went, and how long ago', () => {
  const trail = new Trail();
  went(trail, 'a', 0, 10);
  const r = trail.read(0, -20, 2.5, 30);
  assert.equal(r.id, 'a');
  assert.ok(Math.abs(r.way) < 0.1, `it ran north, not ${r.way}`);
  assert.ok(r.age > 25 && r.age < 30);
  assert.equal(trail.read(50, -20, 2.5, 30), null);
});
test('a tired one takes shorter steps, throws up earth, and lies down', () => {
  const trail = new Trail(),
    fresh = went(trail, 'a', 0, 10),
    n = trail.marks.length;
  went(trail, 'b', 30, 10, { tired: 0.8 });
  assert.ok(trail.marks.length - n > 1.4 * n);
  assert.ok(trail.marks.some(m => m.kind === 'scuff' && m.id === 'b'));
  assert.ok(!trail.marks.some(m => m.kind === 'scuff' && m.id === 'a'));
  for (let i = 0; i < 80; i++)
    trail.step('b', { x: 30, z: fresh, yaw: 0, v: 0 }, 11 + i * 0.1, { tired: 0.8 });
  assert.equal(trail.marks.filter(m => m.kind === 'bed').length, 1);
});
test('water keeps no tracks, but shows where it went in and came out', () => {
  const trail = new Trail();
  went(trail, 'a', 0, 10, { at: z => ({ ground: z < -30 && z > -50 ? 'water' : 0 }) });
  const wet = trail.marks.filter(m => m.z < -31.5 && m.z > -49);
  assert.equal(wet.length, 0);
  assert.deepEqual(
    trail.marks.filter(m => m.kind === 'in' || m.kind === 'out').map(m => m.kind),
    ['in', 'out'],
  );
  assert.ok(trail.read(0, -20, 2.5, 10).water);
});
test('rock keeps none, and a wound bleeds on it all the same', () => {
  const trail = new Trail();
  went(trail, 'a', 0, 10, { ground: 1, hurt: 0.5 });
  assert.ok(trail.marks.length > 3);
  assert.ok(trail.marks.every(m => m.kind === 'blood'));
});
test('where tracks cross, whoever is after one of them keeps to it', () => {
  const trail = new Trail();
  went(trail, 'a', 0, 10);
  went(trail, 'b', 1, 10, { from: 5 });
  assert.equal(trail.read(0.5, -20, 2.5, 20).id, 'b');
  assert.equal(trail.read(0.5, -20, 2.5, 20, 'a').id, 'a');
  assert.equal(trail.read(0.5, -20, 2.5, 8, 'a').others, 1);
});
test('they wear away, and there are never too many', () => {
  const trail = new Trail({ most: 200, lasts: 60 });
  went(trail, 'a', 0, 200);
  assert.ok(trail.marks.length <= 200);
  trail.update(1000);
  assert.equal(trail.marks.length, 0);
});
