// A building that is mended keeps every time to be seen (base/mended.js), and none becomes what it was.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { begin, finish, ages, Past, narrower } = await import('base/mended.js'),
  { Mason } = await import('base/blocks.js'),
  { WORKS } = await import('base/works.js'),
  { doorFits, hearthFor } = await import('base/shaped.js'),
  { area, fault } = await import('base/plan.js');
const rect = [[-4, -3], [4, -3], [4, 3], [-4, 3]], // prettier-ignore
  make = (i, shaped) => ({
    kind: shaped ? 'shaped' : 'cabin', x: 100 + 37 * i, z: 50 - 11 * i, yaw: shaped ? 0 : 0.4 * i, done: 1, worn: 0,
    ...(shaped && { plan: { pts: rect.map(p => [...p]), trees: [0, 0, 0, 0], door: { i: 0, t: 2.4 }, floor: 'boards', roof: i % 2 ? 'grass' : 'straw', ends: 'gable', hearth: { i: 2, t: 4 } } }),
  }), // prettier-ignore
  mend = (o, worn, day, burnt) => {
    Object.assign(o, { worn, ...(burnt && { burnt }) });
    begin(o, day);
    o.worn = 0;
    delete o.burnt;
    finish(o, day);
  },
  drawn = o => {
    const b = new Mason(0.5);
    WORKS[o.kind].draw(b, 1, o, () => 0);
    return b;
  };
test('a cabin that was mended is not what it was, and no two are mended alike', () => {
  for (const shaped of [false, true])
    for (const worn of [0.55, 0.78, 1]) {
      const seen = new Set();
      for (let i = 0; i < 8; i++) {
        const o = { ...make(1, shaped), x: 100 + 3 * i },
          was = drawn(o);
        mend(o, worn, 10, worn === 0.78 && 0.6);
        const now = drawn(o);
        assert.ok(now.p.every(Number.isFinite));
        assert.notDeepEqual(now.m, was.m);
        assert.deepEqual(drawn(o).p, now.p, 'it looks the same on every visit');
        seen.add(now.p.length + ':' + now.m.join().length);
      }
      assert.ok(seen.size >= 7, `${shaped} ${worn}: ${seen.size} of 8 differ`);
    }
});
test('however often it falls in, there is a house with a door and a hearth in it, and some of the old one', () => {
  let less = 0;
  for (let i = 0; i < 40; i++) {
    const o = make(i, i % 3 > 0);
    for (let k = 0; k < 12; k++) {
      mend(o, [1, 0.6, 0.95, 0.8][k % 4], 100 * k, k % 3 === 1 && 0.6);
      const { plan } = o;
      assert.equal(o.kind, 'shaped');
      assert.ok(!fault(plan.pts) && area(plan.pts) >= 11, `${area(plan.pts)}`);
      assert.ok(Math.abs(doorFits(plan, plan.door.i, plan.door.t) - plan.door.t) < 0.02);
      assert.ok(!plan.hearth || hearthFor(plan));
      assert.ok(o.past.length <= 8 && (o.rests?.length ?? 0) <= 2);
      assert.ok(drawn(o).p.every(Number.isFinite));
    }
    if (o.rests) less++;
  }
  assert.ok(less > 25, `${less} of 40 have given up an end`);
});
test('what is mended half and left goes on being the same piece of work', () => {
  const o = { ...make(2, true), worn: 0.6 };
  begin(o, 1);
  o.worn = 0.3;
  o.worn = 0.7;
  begin(o, 50);
  assert.equal(o.past.length, 1);
  assert.equal(o.past[0].worn, 0.7);
  finish(o, 51);
  o.worn = 0.5;
  assert.equal(begin(o, 200).n, 1);
});
test('it does not break in the same places twice, and new wood goes grey', () => {
  const o = make(3, true),
    holes = () => Array.from({ length: 200 }, (_, i) => new Past(o, 7).gone(1, i, 0.6));
  const a = holes();
  mend(o, 0.6, 1);
  assert.notDeepEqual(a, holes());
  assert.ok(!ages(o, 20) && ages(o, 60) && !ages(o, 61) && ages(o, 300));
  assert.equal(o.past[0].grey, 2);
});
test('a wall with the door, the hearth or a living tree in it stays where it is', () => {
  const { plan } = make(1, true);
  assert.equal(narrower(plan, 0, 1), null);
  assert.equal(narrower(plan, 2, 1), null);
  const r = narrower(plan, 3, 1.2);
  assert.ok(area(r.plan.pts) < 48 && r.rest.length === 4 && r.plan.door.t < 2.4);
  assert.equal(narrower({ ...plan, trees: [0.3, 0, 0, 0] }, 3, 1), null);
});
