// How a building nobody mends goes to ruin (base/ruin.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { age, lost, stage, mending, LEAKS, OPEN } = await import('base/ruin.js'),
  { Mason } = await import('base/blocks.js'),
  { WORKS } = await import('base/works.js'),
  { roofs } = await import('base/roofs.js');
const years = (n, o = {}) => {
  let w = o.from ?? 0;
  for (let d = 0; d < n * 96; d++) w = age(w, 1, { season: Math.floor((d % 96) / 24), ...o });
  return w;
};
test('left alone it leaks after a year or so and has fallen in after three; looked after, it lasts ten', () => {
  assert.ok(years(0.5) < LEAKS && years(1.5) > LEAKS, `${years(0.5)} ${years(1.5)}`);
  assert.ok(years(2) < 1 && years(3) === 1);
  assert.ok(years(4, { kept: true }) < LEAKS, `${years(4, { kept: true })}`);
  assert.ok(years(6, { turf: true, kept: true }) < years(6, { kept: true }));
  assert.ok(years(2, { from: 0.9, lived: true }) <= 0.13);
});
test('what is gone stays gone, and in the end all of the roof is', () => {
  for (let i = 0; i < 200; i++) {
    let was = false;
    for (let k = 0; k <= 20; k++) {
      const now = lost(0.3, i, k / 20);
      assert.ok(now || !was);
      was = now;
    }
    assert.ok(was);
    assert.ok(!lost(0.3, i, LEAKS));
  }
  assert.deepEqual([0, 0.3, 0.5, 0.8, 1].map(stage), [0, 1, 2, 3, 4]);
  assert.ok(mending(1, 20) < 20 && mending(0.1, 20) === 0 && mending(0.2, 20) >= 1);
});
test('it rains into an old cabin, more every year, and a ruin has no roof at all', () => {
  const N = 48,
    plan = { pts: [[-4, -3], [4, -3], [4, 3], [-4, 3]], trees: [0, 0, 0, 0], door: { i: 0, t: 4 }, floor: 'boards', roof: 'straw', ends: 'gable', hearth: { i: 2, t: 4 } }, // prettier-ignore
    dry = (kind, worn) => {
      const b = new Mason(0.5);
      WORKS[kind].draw(
        b,
        1,
        { x: 100, z: 50, done: 1, worn, plan: kind === 'shaped' ? plan : undefined },
        () => 0,
      );
      const map = roofs(
        new Float32Array(N * N),
        N,
        0.25,
        94,
        44,
        [{ d: { x: 100, y: 0, z: 50 }, solids: b.solids }],
        () => 0,
      );
      let n = 0,
        all = 0;
      for (let x = -2; x <= 2; x += 0.25)
        for (let z = -1.5; z <= 0.9; z += 0.25) {
          all++;
          if (map[Math.floor((50 + z - 44) * 4) * N + Math.floor((100 + x - 94) * 4)] > 0) n++;
        }
      return n / all;
    };
  for (const kind of ['cabin', 'shaped']) {
    const l = [0, 0.38, 0.6, 0.75, 1].map(w => dry(kind, w));
    assert.equal(l[0], 1, kind);
    assert.equal(l[1], 1, kind);
    assert.ok(l[2] < 1 && l[2] > 0.2 && l[3] < l[2] && l[4] < 0.1, `${kind} ${l}`);
  }
});
test('whoever furnishes a cabin can ask for the room in it', async () => {
  const { room } = await import('base/shaped.js'),
    { inside, area } = await import('base/plan.js'),
    plan = { pts: [[-4, -4], [4, -4], [4, 4], [-4, 4]], trees: [0, 0, 0, 0], door: { i: 0, t: 4 }, floor: 'boards', roof: 'straw', ends: 'slope', hearth: { i: 2, t: 4 } }, // prettier-ignore
    r = room(plan, () => 0);
  assert.ok(area(r.pts) < 64 && area(r.pts) > 55);
  assert.ok(r.windows.length >= 3 && r.posts.every(p => inside(r.pts, ...p)));
  // into the room from the hearth, out of it from the door
  assert.ok(inside(r.pts, r.hearth.x - Math.sin(r.hearth.yaw), r.hearth.z - Math.cos(r.hearth.yaw)));
  assert.ok(!inside(r.pts, r.door.x - Math.sin(r.door.yaw), r.door.z - Math.cos(r.door.yaw)));
});
