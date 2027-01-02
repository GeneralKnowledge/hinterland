// Seals on the coast: hinterland/js/seals.js says where, base/seals.js how they live there.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
globalThis.matchMedia ??= () => ({ matches: false });
const { Seals, pupAge, down } = await import('base/seals.js');
const { sample } = await import('hinterland/js/map.js');
const { sea, level, turn, MEAN, HAVEN } = await import('hinterland/js/coast.js');
const { sealed } = await import('hinterland/js/seals.js');
const { hypot, abs } = Math;

const all = (() => {
    const l = new Map();
    for (let z = -2000; z < 9000; z += 300) for (const p of sealed(-5150, z, 420)) l.set(p.id, p);
    return [...l.values()];
  })(),
  // somebody inland, too far off to matter
  away = p => ({ x: p.x + Math.sin(p.yaw) * 260, z: p.z + Math.cos(p.yaw) * 260 }),
  // a shore of their own: who comes near, at what time, and what is drawn
  live = (p, date, drawn = []) => {
    const land = {
      h: sample,
      level,
      low: MEAN - 1.9,
      top: MEAN + 1.9,
      year: 96,
      now: date,
      date: () => land.now,
      places: () => [p],
    };
    return { land, s: new Seals(null, null, land, { bodies: { draw: l => (drawn.list = l) } }), drawn };
  },
  // half an hour of theirs in steps of a twentieth of a second; a day is 2100 of their seconds
  run = (o, secs, who, speed = 0, each) => {
    for (let t = 0; t < secs; t += 0.05) {
      o.land.now += 0.05 / 2100;
      o.s.update(0.05, who, speed);
      each?.(o.s.groups.values().next().value.list);
    }
    return o.s.groups.values().next().value.list;
  },
  low = d => turn(d, false).date,
  bank = all.filter(p => p.kind === 'bank').find(p => live(p, low(20)).s);

test('there are a few places with seals along the coast, not beside one another and not at the harbour', () => {
  assert.ok(all.length >= 6 && all.length <= 40, `${all.length} places`);
  assert.ok(all.some(p => p.kind === 'bank') && all.some(p => p.kind === 'ledge'), 'sand and rock');
  for (const p of all) {
    assert.ok(abs(p.z - HAVEN.z) > 250);
    for (const q of all) assert.ok(p === q || hypot(p.x - q.x, p.z - q.z) > 250, `${p.id} and ${q.id}`);
  }
  assert.deepEqual(sealed(bank.x, bank.z, 50)[0], bank);
});
test('at low water most of them lie on the sand, and when it is covered none does', () => {
  let up = 0,
    n = 0;
  for (const p of all.filter(p => p.kind === 'bank')) {
    const o = live(p, low(20)),
      l = run(o, 1, away(p));
    n += l.length;
    up += l.filter(b => b.mode === 'ashore').length;
  }
  assert.ok(n > 12 && up > 0.6 * n, `${up} of ${n}`);
  const o = live(bank, low(20)),
    l = run(o, 660, away(bank)); // until high water
  assert.ok(
    l.every(b => b.mode === 'sea'),
    l.map(b => b.mode).join(),
  );
  assert.ok(
    run(o, 640, away(bank)).filter(b => b.mode === 'ashore').length > l.length / 2,
    'and at the next low water they are back',
  );
});
test('they watch somebody who comes, go down to the sea when that is too near, one after another, and nobody jumps', () => {
  const o = live(bank, low(20) - 0.03),
    all = run(o, 2, away(bank)),
    ashore = all.filter(b => b.mode === 'ashore'),
    who = { x: bank.x + Math.sin(bank.yaw) * 45, z: bank.z + Math.cos(bank.yaw) * 45 };
  run(o, 6, who, 0.5);
  assert.ok(ashore.filter(b => b.now === 'watch').length > ashore.length / 2, ashore.map(b => b.now).join());
  assert.ok(
    ashore.every(b => b.mode === 'ashore'),
    'not yet',
  );
  const near = { x: bank.x + Math.sin(bank.yaw) * 8, z: bank.z + Math.cos(bank.yaw) * 8 },
    left = new Map();
  let was = new Map(),
    most = 0,
    t = 0;
  run(o, 90, near, 1.5, l => {
    t += 0.05;
    for (const b of l) {
      const w = was.get(b);
      if (w) most = Math.max(most, hypot(b.x - w.x, b.z - w.z) / 0.05, abs(b.y - w.y) / 0.05);
      was.set(b, { x: b.x, y: b.y, z: b.z });
      if (b.mode === 'down' && !left.has(b)) left.set(b, t);
    }
  });
  assert.ok(
    ashore.every(b => b.mode === 'sea'),
    ashore.map(b => b.mode).join(),
  );
  assert.ok(new Set(left.values()).size > ashore.length / 2, 'not all at the same moment');
  assert.ok(most < 5, `${most.toFixed(1)} metres a second`);
  // and then they look at whoever it was, with their heads out of the water
  let heads = 0;
  run(
    o,
    60,
    near,
    0,
    l =>
      (heads = Math.max(
        heads,
        l.filter(b => b.up && abs(b.y + 0.6 * b.size - level(o.land.now)) < 0.12).length,
      )),
  );
  assert.ok(heads > 0);
});
test('white pups are there in autumn only; they lie above the tide and stay when their mothers go', () => {
  for (const s of [0, 0.3, 0.99]) for (let d = 0; d < 96; d++) if (pupAge(s, d, 96) !== null) assert.ok(d > 52 && d < 77, `day ${d}`); // prettier-ignore
  let seen = 0;
  for (const p of all.filter(p => p.pups)) {
    const o = live(p, 62.2),
      l = run(o, 1, away(p)),
      pups = l.filter(b => b.young);
    for (const b of pups) assert.ok(sample(b.x, b.z) > MEAN + 1.9, 'dry');
    seen += pups.length;
    if (!pups.length) continue;
    const at = pups.map(b => ({ x: b.x, z: b.z })),
      b = pups[0];
    run(o, 40, { x: b.x + 4, z: b.z }, 1.5);
    pups.forEach((b, i) => assert.ok(b.mode === 'ashore' && hypot(b.x - at[i].x, b.z - at[i].z) < 6));
    assert.ok(b.mum.mode !== 'ashore', 'its mother has gone');
  }
  assert.ok(seen > 2, `${seen} pups`);
  assert.ok(run(live(bank, 20), 1, away(bank)).every(b => !b.young));
});
test('the way down to the water ends where a seal floats, and there is none over a cliff', () => {
  const land = { h: (x, z) => 2 + 0.1 * z };
  assert.equal(down(land, { x: 0, z: 0 }, 0, 0), 24);
  assert.equal(down({ h: (x, z) => (z < -5 ? -4 : 2) }, { x: 0, z: 0 }, 0, 0), null);
});
