// Houses of several rooms (base/chambers.js) and the castle (js/palace.js): that one can get everywhere in them, for a great many houses with nobody looking.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { divide, home, holds } = await import('base/chambers.js'),
  { shell } = await import('base/within.js'),
  { Mason } = await import('base/blocks.js'),
  { hash } = await import('base/random.js'),
  { TRADES } = await import('base/household.js'),
  { palace, shape } = await import('../js/palace.js'),
  { roomOf } = await import('../js/raise.js'),
  { Fabric, lives } = await import('../js/fabric.js'),
  { cities } = await import('../js/cities.js');
await import('../js/map.js');

const box = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], // prettier-ignore
  at = l => l.map(([x, z]) => ({ x, z, wide: 0.62, tall: 0.8, sill: 1 })),
  HOUSES = {
    row: { pts: box(11.4, 9.1), high: 2.7, door: { x: 1.2, z: -4.55, wide: 1 }, windows: at([[-3.4, -4.55], [4, -4.55]]) }, // prettier-ignore
    estate: { pts: box(9.9, 5), high: 2.7, door: { x: 0.4, z: -2.5, wide: 0.95 }, windows: at([[1.8, -2.5], [-1.2, -2.5]]) }, // prettier-ignore
    corner: { pts: [[-5, -4], [5, -4], [5, 0], [0, 0], [0, 4], [-5, 4]], high: 2.6, door: { x: -2.5, z: 4, wide: 1 }, windows: at([[-5, 0], [3, 0], [2, -4]]) }, // prettier-ignore
    crooked: { pts: [[-4.2, -3], [3.6, -3.4], [4.4, 2.8], [-3.8, 3.3]], high: 2.5, door: { x: 0, z: -3.2, wide: 0.95 }, windows: at([[4, 0], [-4, 0]]) }, // prettier-ignore
  },
  who = i => ({ seed: hash(i, 1, 9), trade: TRADES[i % TRADES.length], means: 0.5 + 0.5 * hash(i, 2, 9), heads: 1 + (i % 7), kids: (i % 7) > 2 ? i % 3 : 0, babes: +(i % 7 === 6), faith: i % 3 ? 'mother' : null, years: 20 * hash(i, 3, 9), lit: true }), // prettier-ignore
  check = (plan, room, name) => {
    for (const s of plan.spots) {
      const way = plan.route(plan.start, [s.x, s.z]);
      assert.ok(way, `${name}: nobody gets to ${s.act} in the ${plan.parts[s.room]?.room.use}`);
    }
    for (const d of plan.doors) {
      for (const [i, k] of [[d.a, -0.3], [d.b, 0.3]]) // prettier-ignore
        assert.ok(holds(plan.parts[i].room.pts, d.x + k * Math.sin(d.yaw), d.z + k * Math.cos(d.yaw)), `${name}: a door that leads nowhere`); // prettier-ignore
      // nothing solid in it, neither wall nor furniture
      for (const i of [d.a, d.b]) {
        const s = shell(new Mason(0.5), plan.parts[i].room, { thick: 0.4 });
        for (const k of [-0.07, 0, 0.07]) {
          const p = [d.x + k * Math.sin(d.yaw), 1, d.z + k * Math.cos(d.yaw)];
          assert.ok(!s.some(o => o.planes.every(q => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] < q[3] - 0.01)), `${name}: a wall in a doorway`); // prettier-ignore
        }
      }
    }
    for (const w of room.windows)
      assert.equal(plan.parts.filter(p => p.room.windows?.some(v => v.x === w.x && v.z === w.z)).length, 1, `${name}: a window that no room has, or two`); // prettier-ignore
  };

test('in every house one can get to every place, and no wall stands in a door or on a window', () => {
  const uses = new Set(),
    many = {};
  for (const [name, room] of Object.entries(HOUSES))
    for (let i = 0; i < 60; i++) {
      const plan = home(room, who(i));
      check(plan, room, `${name} ${i}`);
      many[name] = Math.max(many[name] ?? 0, plan.parts.length);
      for (const p of plan.parts) uses.add(p.room.use);
    }
  assert.ok(many.row >= 7 && many.estate >= 4, JSON.stringify(many));
  for (const u of ['hall', 'chamber', 'kitchen', 'children', 'study', 'store']) assert.ok(uses.has(u), `no house has a ${u}`); // prettier-ignore
});
test('who is poor has one room, unless there are many of them, and nobody goes through a bedroom for the bread', () => {
  const small = { ...HOUSES.estate, pts: box(8, 4.6) };
  let walls = 0;
  for (let i = 0; i < 40; i++) {
    assert.equal(divide(small, { ...who(i), means: 0.3, heads: 1 + (i % 2), kids: 0 }), null);
    walls += !!divide(small, { ...who(i), means: 0.3, heads: 4, kids: 2 });
    const p = divide(HOUSES.row, { ...who(i), means: 0.2, heads: 7, shared: 3 });
    assert.ok(p.length > 2 && p.slice(1).every(o => ['chamber', 'guests'].includes(o.use)));
  }
  assert.ok(walls > 30, `${walls} of 40`);
  let through = 0,
    all = 0;
  for (let i = 0; i < 60; i++) {
    const p = divide(HOUSES.row, { ...who(i), means: 0.9 });
    for (const o of p) if (o.use === 'kitchen') (all++, (through += p[o.door.a].use === 'chamber'));
  }
  assert.equal(through, 0, `${through} of ${all}`);
});
test('no two rich houses of the same size are divided the same', () => {
  const seen = new Map();
  for (let i = 0; i < 60; i++) {
    const k = divide(HOUSES.row, { ...who(i), means: 0.9 }).map(p => p.pts.map(q => q.map(v => v.toFixed(1)))).join('|'); // prettier-ignore
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  assert.ok(seen.size > 50, `${seen.size} of 60`);
});
test('the seat of the throne: rooms that fit the walls it has, and a way to every one, however large the ground', () => {
  const n = [],
    q = (i, k) => hash(i, k, 77);
  for (const dry of [false, true])
    for (let i = 0; i < 20; i++) {
      const p = { x: 200 * q(i, 1), z: 200 * q(i, 2), wide: 34 + 12 * q(i, 3), deep: 26 + 10 * q(i, 4), trim: [q(i, 5) < 0.5 ? 0 : 3 * q(i, 6), 0] }, // prettier-ignore
        { room, hollow } = palace(p, dry),
        S = shape(p, dry),
        name = `${dry ? 'sand' : 'forest'} ${i}`,
        blocks = dry
          ? [[S.off, S.back + S.D / 2, S.T, S.T], ...S.wings.map(w => [w.x, S.back + w.d / 2, w.side, w.d])]
          : [[S.x, S.back + S.D / 2, S.W1, S.D * 0.82], [S.X, S.zt, S.t, S.t], [S.door.x, S.front - 1.6, 6, 3.4], ...(S.wing ? [[S.wing.x, S.back + S.D * 0.35, S.wing.side, S.wing.d]] : [])]; // prettier-ignore
      assert.ok(hollow.length <= 6, name);
      for (const r of room.parts)
        for (const [x, z] of r.pts)
          assert.ok(blocks.some(b => Math.abs(x - b[0]) < b[2] / 2 - 0.02 && Math.abs(z - b[1]) < b[3] / 2 - 0.02), `${name}: the ${r.use} sticks out of the walls`); // prettier-ignore
      const plan = home(room, { ...who(i), means: 1 });
      assert.equal(plan.parts.length, plan.doors.length + 1, `${name}: a room without a way in`);
      check(plan, room, name);
      n.push(room.parts.length);
    }
  assert.ok(Math.min(...n) >= 6 && n.reduce((a, b) => a + b) / n.length > 9, n.join());
});
test('in the towns whoever has money lives in several rooms, whatever shape the house has', () => {
  for (const [k, name] of ['meridian', 'hartholm'].entries()) {
    const f = new Fabric(3 + k, cities[name]).grow(),
      n = [0, 0];
    for (const [i, h] of f.s.houses.entries()) {
      if (h.state !== 'stands' || !lives(h) || h.means < 0.7 || h.size < 25) continue; // smaller ones are one room, whoever lives there
      const room = roomOf(h, f.near(h), 0.3);
      if (!room.door) continue;
      const plan = home(room, { ...who(i), means: h.means });
      if (n[0]++ % 3 === 0) check(plan, room, `${name} ${h.id}`);
      n[1] += plan.parts.length > 1;
    }
    assert.ok(n[0] > 60 && n[1] > 0.9 * n[0], `${name}: ${n[1]} of ${n[0]}`);
  }
});
