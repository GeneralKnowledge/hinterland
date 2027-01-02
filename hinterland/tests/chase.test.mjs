// A chase known beforehand (base/chase.js): people who hunt together wear a deer out, and it is the same chase every time.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { course } = await import('base/chase.js');
const hunt = (seed, o = {}) =>
  course({
    seed,
    from: { x: 0, z: 0 },
    hunters: Array.from({ length: o.n ?? 4 }, (_, i) => ({ x: 6 * i - 9, z: 40 })),
    way: 0,
    ...o,
  });
const share = o => Array.from({ length: 60 }, (_, i) => hunt(i + 1, o)).filter(c => c.spent).length / 60;

test('the same seed is the same chase, to the last step', () => {
  const [a, b] = [hunt(7), hunt(7)];
  assert.equal(a.secs, b.secs);
  assert.deepEqual(a.deer(a.secs / 2), b.deer(b.secs / 2));
  assert.notDeepEqual(hunt(8).end, a.end);
});
test('it ends where the deer stands, with somebody beside it', () => {
  for (let i = 1; i < 30; i++) {
    const c = hunt(i);
    if (!c.spent) continue;
    const d = c.deer(c.secs);
    assert.ok(Math.hypot(d.x - c.end.x, d.z - c.end.z) < 0.01);
    assert.ok([0, 1, 2, 3].some(k => (w => Math.hypot(w.x - d.x, w.z - d.z) < 5.1)(c.runner(k, c.secs))));
  }
});
test('nobody jumps from one place to another', () => {
  const c = hunt(3);
  for (let t = 0; t < c.secs; t += 0.25)
    for (const f of [c.deer, s => c.runner(0, s)]) {
      const [a, b] = [f(t), f(t + 0.25)];
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 4.6); // a deer at full speed does 4.3
    }
});
test('heat and snow help, and a strong deer on a cold day often gets away', () => {
  assert.ok(share({ warm: 0.9 }) > 0.6, `hot ${share({ warm: 0.9 })}`);
  assert.ok(
    share({ warm: 0.1, stout: 1.1, most: 240 }) < 0.5,
    `cold ${share({ warm: 0.1, stout: 1.1, most: 240 })}`,
  );
  assert.ok(share({ warm: 0.1, snow: 0.8 }) > share({ warm: 0.1 }));
});
test('they keep off what cannot be crossed', () => {
  const c = hunt(5, { ok: x => x < 60 });
  for (let t = 0; t < c.secs; t += 1) assert.ok(c.deer(t).x < 66, `x ${c.deer(t).x}`);
});
