// The pub with three seats and what is behind it (base/backroom.js): whoever goes the way that is given gets there, and every place is on the floor and free.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Mason, within } = await import('base/blocks.js'),
  { snug, tun, vault, SORTS } = await import('base/backroom.js');

const { abs, hypot } = Math;

test('every sort of vault has room for its people', () => {
  for (const sort of Object.keys(SORTS))
    for (const k of [0.07, 0.31, 0.52, 0.76, 0.98]) {
      const b = new Mason(k),
        V = vault(b, { k, sort, back: k > 0.5 }),
        g = b.geometry().attributes;
      for (const n of ['position', 'normal'])
        assert.ok(g[n].array.every(Number.isFinite), `${sort} ${k}: ${n}`);
      const all = Object.entries(V.spots).flatMap(([n, l]) => l.map(q => ({ n, ...q })));
      assert.ok(all.length > 18, `${sort} ${k}: only ${all.length} places`);
      for (const q of all) {
        assert.ok([q.x, q.y, q.z, q.yaw].every(Number.isFinite), `${sort} ${k} ${q.n}`);
        assert.ok(abs(q.x - V.at.x) < V.W / 2 && abs(q.z - V.at.z) < V.D / 2, `${sort} ${k} ${q.n} is in the wall: ${q.x} ${q.z}`); // prettier-ignore
        if (!q.seat) assert.ok(!within(b.solids, { x: 0, y: 0, z: 0, yaw: 0 }, q.x, q.y + 0.7, q.z), `${sort} ${k} ${q.n} stands in something: ${q.x} ${q.z}`); // prettier-ignore
        assert.ok(
          abs(V.floor(q.x, q.z) - q.y) < 0.5,
          `${sort} ${k} ${q.n}: ${q.y} over ${V.floor(q.x, q.z)}`,
        );
      }
      const near = [];
      for (const [i, a] of all.entries())
        for (const c of all.slice(i + 1)) if (hypot(a.x - c.x, a.z - c.z) < 0.4) near.push(a.n + ' ' + c.n);
      assert.deepEqual(near, [], `${sort} ${k}: two in one place`);
      assert.equal(V.lamps.length, 3);
    }
});
test('the front is built, and no two are the same', () => {
  const made = [0.2, 0.7].map(k => {
    const b = new Mason(k);
    snug.shell(b, { gable: false, k });
    snug.fit(b, { k });
    tun(b, k);
    const { array } = b.geometry().attributes.position;
    assert.ok(array.every(Number.isFinite));
    return array;
  });
  assert.notDeepEqual([...made[0].slice(0, 9000)], [...made[1].slice(0, 9000)]);
  assert.equal(snug.plan().spots.sit.length, 3);
});
