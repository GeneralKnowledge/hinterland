// The beavers' place: whether the pond stays in its valley, grows with the dam, and whether the family finds something to do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { rng } = await import('base/random.js');
const { sample, water } = await import('hinterland/js/map.js');
const {
  DAM,
  now,
  set,
  byDay,
  deep,
  held,
  across,
  on,
  reach,
  lodge,
  pools,
  shore,
  snags,
  drowned,
  flood,
  marshy,
  schools,
  swamp,
} = await import('hinterland/js/beavers/pond.js');
const { Family } = await import('hinterland/js/beavers/family.js');
const { ask } = await import('hinterland/js/lone.js');

const wide = () => {
  let n = 0;
  for (let x = DAM.x - 140; x < DAM.x + 140; x += 2)
    for (let z = DAM.z - 140; z < DAM.z + 140; z += 2) if (deep(x, z) > 0) n += 4;
  return n;
};
test('the pond grows with the dam and never leaves its valley', () => {
  let was = -1;
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    set(k);
    const n = wide();
    assert.ok(n > was, `at ${k} it covers ${n}, after ${was}`);
    was = n;
  }
  assert.ok(was > 4500 && was < 7000, `the full pond covers ${was} square metres`);
  const [a, b] = reach();
  assert.ok(b - a > 40 && b - a < 95, `the dam is ${b - a} metres long`);
  // no water below the dam but the brook's
  for (let t = a; t < b; t += 3) assert.equal(held(...on(4, t)), null);
  // the way up to it is no lower than the water, all along the dam
  for (let t = a + 2; t < b - 2; t += 1) {
    let high = -1e9;
    for (let s = -2; s < 2; s += 0.25) high = Math.max(high, sample(...on(s, t)));
    assert.ok(
      high > now.level - 0.02,
      `at ${t} the dam stands ${(high - now.level).toFixed(2)} over the water`,
    );
  }
});
test('without a dam the brook runs as it always did', () => {
  set(0);
  for (let t = -20; t < 20; t += 4) {
    const [x, z] = on(-12, t);
    assert.ok(Math.abs(sample(x, z) - ask.ground(x, z)) < 1.5);
    assert.ok(!(water(x, z) > DAM.low + 0.7));
  }
});
test('it follows the day: begun, done in a month, and never gone again', () => {
  assert.ok(byDay(300, 300) > 0.05 && byDay(300, 300) < 0.4);
  assert.equal(byDay(330, 300), 1);
  for (let d = 330; d < 1200; d++) assert.ok(byDay(d, 300) > 0.7);
});
test('there is room for birds, deer, and trees that died where they stood', () => {
  set(1);
  const l = pools(DAM.x, DAM.z, 400);
  assert.ok(l.length >= 3 && l.some(p => p.swans === 2));
  for (const p of l) assert.ok(water(p.x, p.z) - sample(p.x, p.z) > 0.35);
  set(0.1);
  assert.equal(pools(DAM.x, DAM.z, 400).length, 0);
  set(1);
  for (let a = 0; a < 6.2; a += 0.4) {
    const p = shore(a);
    assert.ok(deep(p.x, p.z) < 0.4);
  }
  assert.ok(snags().length > 5 && snags().every(p => drowned(p.x, p.z)));
  assert.equal(wrong({ l: lodge(), p: snags() }), null);
});
test('in one night every kind of work is done, and by day they are at home', () => {
  set(1);
  const r = rng(5),
    trees = [{ x: DAM.x - 60, z: DAM.z - 45 }],
    did = new Map(),
    fallen = [],
    place = (lo, hi) => {
      for (;;) {
        const [x, z] = on(-5 - 55 * r(), -40 + 80 * r());
        if (deep(x, z) > lo && deep(x, z) < hi && Math.hypot(x - lodge().x, z - lodge().z) > 5)
          return { x, z };
      }
    },
    [lx, lz] = on(-30, -35),
    f = new Family({
      rand: r,
      land: {
        h: sample,
        deep,
        level: () => now.level,
        lodge,
        dam: () => ({ x: on(-1.5, 4)[0], z: on(-1.5, 4)[1] }),
        heap: () => ({ x: lodge().x + 3.4, z: lodge().z }),
        bank: () => place(0.05, 0.17),
        pool: () => place(0.45, 9),
        near: () => place(0.6, 9),
      },
      wood: () => [
        { x: lx, z: lz, r: 0.2, lies: true, t: 'trunk' },
        ...(fallen.length ? [] : [{ ...trees[0], r: 0.15, lies: false, t: 'tree' }]),
      ],
      fell: t => fallen.push(t),
    });
  for (let i = 0; i < 9000; i++) {
    f.update(0.1, 1, null);
    for (const b of f.list) did.set(b.do, (did.get(b.do) ?? 0) + 1);
    assert.equal(wrong(f.list.map(b => [b.x, b.y, b.z, b.yaw])), null);
  }
  for (const k of ['rise', 'graze', 'eat', 'groom', 'fetch', 'gnaw', 'carry', 'push', 'drift', 'follow'])
    assert.ok(did.get(k) > 20, `${k}: ${did.get(k)}`);
  assert.ok(f.done > 8, `${f.done} sticks set in a quarter of an hour`);
  assert.equal(fallen.length, 1);
  for (const b of f.out) assert.ok(across(b.x, b.z)[0] < 1, 'nobody goes over the dam');
  // somebody comes: all of them are under water in a moment
  const b = f.out.find(q => q.swim);
  for (let i = 0; i < 40; i++) f.update(0.1, 1, { x: b.x, z: b.z, still: false });
  assert.ok(b.do === 'flee' && b.under > 0.7);
  for (let i = 0; i < 4000; i++) f.update(0.1, 0, null);
  assert.equal(f.out.length, 0);
});
test('fish have deep water, and flat ground beside the pond turns to marsh', () => {
  set(1);
  const l = schools(DAM.x, DAM.z, 300);
  assert.ok(l.length > 8 && l.some(p => p.fry), `${l.length} shoals`);
  for (const p of l)
    assert.ok(water(p.x, p.z) - sample(p.x, p.z) > 0.3, `${p.id}: ${water(p.x, p.z) - sample(p.x, p.z)}`);
  const count = () => {
    let soft = 0,
      wet = 0;
    for (let x = DAM.x - 140; x < DAM.x + 40; x += 1.5)
      for (let z = DAM.z - 120; z < DAM.z + 120; z += 1.5)
        if (marshy(x, z) > 0.5) {
          soft += 2.25;
          if (water(x, z) > sample(x, z)) wet += 2.25;
        }
    return [soft, wet];
  };
  const [soft, wet] = count();
  assert.ok(soft > 900 && soft < 5000, `${soft} square metres of marsh`);
  assert.ok(wet / soft > 0.2 && wet / soft < 0.8, `${wet / soft} of it under water`);
  assert.ok(marshy(swamp().x, swamp().z) > 0.3);
  set(0.2);
  assert.equal(count()[0], 0);
  assert.ok(schools(DAM.x, DAM.z, 300).length < l.length);
});
test('after much rain, and most of all while the snow melts, more comes down than the dam lets through', () => {
  const rain = day => (day >= 40 && day < 42 ? [{ from: 0.1, to: 0.6, hard: 1 }] : []);
  assert.equal(
    flood(39.9, () => []),
    0,
  );
  assert.ok(flood(41.6, rain) > 0.8);
  assert.ok(flood(43.9, rain) < 0.2);
  assert.ok(flood(1, () => []) > 0.3 && flood(1, () => []) < 0.5);
  const one = () => [{ from: 0, to: 0.2, hard: 0 }];
  assert.ok(flood(3.2, one) > flood(43.2, one));
});
