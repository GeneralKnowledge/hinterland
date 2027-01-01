// The walls of the cities: where they run and what became of them (js/wall.js), and what is drawn of them (js/rampart.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../js/map.js');
const { cities } = await import('../js/cities.js');
const { linesOf, history, walk, rounds, gateAt, MENDED, HALF, GATE } = await import('../js/wall.js');
const { Rampart } = await import('../js/rampart.js');
const { TownPlan, beside } = await import('base/townplan.js');
const sites = Object.values(cities),
  of = id => linesOf(cities[id]).at(-1),
  // many other towns, on land that goes up and down
  land = k => (x, z) => 5 * Math.sin(x / 70 + k) + 6 * Math.cos(z / 90 - k) + 3 * Math.sin((x + z) / 40),
  towns = Array.from({ length: 16 }, (_, k) => {
    const plan = new TownPlan(`town ${k}`, k * 37 + 5, { roads: [0.3 + k, 2.2 + k * 1.3, 4.4 + k * 0.7].slice(0, 2 + (k % 2)), water: k % 3 ? 'brook' : undefined, land: land(k) }); // prettier-ignore
    return { id: `town ${k}`, plan, y: (x, z) => plan.ground(x, z) };
  });
const crossing = (a, b, c, d) => {
  const s = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return s(a, b, c) * s(a, b, d) < 0 && s(c, d, a) * s(c, d, b) < 0;
};

test('a wall goes round everything the plan put inside, and never crosses itself', () => {
  for (const site of [...sites, ...towns]) {
    const l = linesOf(site).at(-1),
      n = l.line.length;
    for (const [i, p] of site.plan.line.entries()) {
      const q = site.plan.line[(i + 1) % site.plan.line.length];
      for (let k = 0; k < 8; k++)
        assert.ok(l.off(p[0] + ((q[0] - p[0]) * k) / 8, p[1] + ((q[1] - p[1]) * k) / 8) < 0.4, `${site.id}: cut off at ${p}`); // prettier-ignore
    }
    for (let i = 0; i < n; i++)
      for (let j = i + 2; j < n; j++)
        if (i || j < n - 1) assert.ok(!crossing(l.line[i], l.line[i + 1], l.line[j], l.line[(j + 1) % n]), site.id); // prettier-ignore
  }
});
test('every road out has a gatehouse, square to it, on a stretch of its own', () => {
  let all = 0,
    had = 0;
  for (const site of [...sites, ...towns]) {
    const l = linesOf(site).at(-1);
    all += site.plan.gates.length;
    had += l.gates.length;
    for (const g of l.gates) {
      const s = l.sides[g.side];
      assert.ok(Math.abs(s.long - 2 * GATE) < 0.01);
      assert.ok(beside(g.way.pts, g.x, g.z)[0] < 0.01, 'it stands on the road');
      assert.ok(Math.hypot(g.x - g.of.x, g.z - g.of.z) < 45);
      assert.equal(l.parts.filter(p => p.gate0 === g.i).length, 1);
      assert.equal(l.parts.filter(p => p.gate1 === g.i).length, 1);
    }
  }
  for (const s of sites) assert.equal(linesOf(s).at(-1).gates.length, s.plan.gates.length);
  assert.ok(had / all > 0.97, `${had} of ${all}`);
});
test('water goes under it by a grating, and nothing else stands there', () => {
  for (const site of sites) {
    const l = linesOf(site).at(-1),
      wet = l.parts.flatMap(p => p.holes.filter(h => h.kind === 'water'));
    assert.equal(wet.length, 2, 'in on one side and out on the other');
    for (const p of l.parts)
      for (const h of p.holes) assert.ok(h.u - h.half > 0.9 && h.u + h.half < p.u1 - p.u0 - 0.9);
  }
});
test('it stands on its ground: never under it, and on no slope that nobody could walk', () => {
  for (const site of [...sites, ...towns])
    for (const p of history(linesOf(site).at(-1), 3).parts) {
      assert.ok(p.high - p.up > 3.5, `${site.id}: ${p.high} over ground that comes up ${p.up}`);
      assert.ok(Math.abs(p.g1 - p.g0) / (p.u1 - p.u0) < 0.42, `${site.id}: ${(p.g1 - p.g0) / (p.u1 - p.u0)}`);
      assert.ok(p.down <= 0 && Number.isFinite(p.down));
    }
});
test('the same world has the same wall, another has another, and there is always something to see', () => {
  for (const id of ['meridian', 'hartholm']) {
    const l = of(id);
    assert.deepEqual(history(l, 5).parts, history(l, 5).parts);
    assert.notDeepEqual(history(l, 5).parts, history(l, 6).parts);
    let mends = 0;
    for (let s = 0; s < 30; s++) {
      const w = history(l, s * 977);
      mends += w.parts.reduce((t, p) => t + p.mends.length, 0);
      for (const [i, p] of w.parts.entries()) {
        assert.ok(p.high >= 4 && p.high <= 14 && p.u1 - p.u0 > 8 && p.u1 - p.u0 < 75, `${p.high} ${p.u1 - p.u0}`); // prettier-ignore
        assert.ok(Math.abs(p.high - w.parts[(i + 1) % w.parts.length].high) < 2.61);
        assert.ok(p.mends.every(m => m.at > 0 && m.at < p.u1 - p.u0));
      }
      assert.equal(w.parts.filter(p => gateAt(w, p, -1)).length, l.gates.length);
    }
    assert.ok(mends / 30 > 4);
  }
});
test('one can walk on it all the way from gate to gate, a step at a time', () => {
  for (const site of [...sites, ...towns.slice(0, 10)])
    for (let s = 0; s < 6; s++) {
      const w = history(linesOf(site).at(-1), s * 131),
        l = rounds(w);
      assert.equal(l.length, Math.max(1, w.line.gates.length));
      for (const way of l) {
        let was = null;
        for (let i = 1; i < way.length; i++)
          for (let k = 0; k < 20; k++) {
            const x = way[i - 1][0] + ((way[i][0] - way[i - 1][0]) * k) / 20,
              z = way[i - 1][1] + ((way[i][1] - way[i - 1][1]) * k) / 20,
              y = walk(w, x, z);
            assert.ok(y !== null, `${site.id} ${s}: off the wall at ${x} ${z}`);
            if (was !== null) assert.ok(Math.abs(y - was) < 0.8, `${site.id} ${s}: a step of ${y - was}`);
            was = y;
          }
      }
    }
});
test('nobody is on the wall who stands beside it', () => {
  const l = of('hartholm'),
    w = history(l, 3);
  for (const s of l.sides)
    for (let u = 4; u < s.long - 4; u += 3)
      for (const v of [-HALF - 0.3, -9, HALF + 1]) {
        const [x, z] = l.at(s.i, u, v);
        if (Math.abs(l.off(x, z)) > HALF) assert.equal(walk(w, x, z), null);
      }
});
test('an army that gets in leaves a hole, which is boarded up, built up again, and stays to be seen in the stone', () => {
  const at = day => history(of('meridian'), 9, { since: [{ day: 100, from: 2 }], day }),
    holes = w => w.parts.filter(p => p.breach);
  assert.equal(holes(at(99)).length, 0);
  assert.deepEqual(
    [101, 130, 160].map(d => holes(at(d))[0].breach.stage),
    [0, 1, 2],
  );
  const w = at(100 + MENDED + 1);
  assert.equal(holes(w).length, 0);
  assert.equal(w.parts.flatMap(p => p.mends).filter(m => m.style === 'new').length, 1);
  assert.equal(w.log.at(-1).day, 100);
});
// A city that has outgrown its wall: the plan of today with a smaller edge kept from before.
const outgrown = year => {
  const site = cities.hartholm,
    { plan } = site,
    [x, z] = plan.about,
    line = plan.line.map(p => [x + (p[0] - x) * 0.6, z + (p[1] - z) * 0.6]),
    small = Object.assign(Object.create(plan), { line }),
    gates = [];
  for (const w of plan.ways.filter(w => w.kind === 'road'))
    for (let i = 1; i < w.pts.length; i++)
      if (small.inside(...w.pts[i - 1]) !== small.inside(...w.pts[i]) && gates.every(g => Math.hypot(g.x - w.pts[i][0], g.z - w.pts[i][1]) > 45)) gates.push({ x: w.pts[i][0], z: w.pts[i][1] }); // prettier-ignore
  const grown = Object.assign(Object.create(plan), { old: [{ line, gates, year: 60 }], walled: year });
  return { id: site.id, plan: grown, fill: site.fill, y: (x, z) => site.y(x, z) };
};
test('a wall that a newer one stands round is left to itself: the longer ago, the less of it stands, and the streets go through', () => {
  const [young, old] = [300, 120].map(y => linesOf(outgrown(y)));
  assert.equal(old.length, 2);
  assert.equal(old[0].left, 120);
  const stands = l => {
    const w = history(l, 4);
    assert.equal(w.parts.filter(p => p.breach || p.hoard).length, 0);
    assert.ok(w.log.every(e => e.year <= l.left));
    assert.deepEqual(rounds(w), []);
    return w.parts.filter(p => p.fate === 'stands').length / w.parts.length;
  };
  assert.ok(stands(young[0]) > stands(old[0]) + 0.15);
  assert.ok(stands(old[0]) > 0.15);
  assert.ok(old[0].gates.length > 0, 'its gates stay, over a street');
  assert.ok(old[0].parts.some(p => p.holes.some(h => h.kind === 'way')));
});
test('all of it can be drawn, and its steps lead up to where one walks', () => {
  for (const site of [...sites, outgrown(150)]) {
    const r = new Rampart(
      { name: site.id, at: { x: 0, y: 0, z: 0 }, side: 'x', stage: { put: object => ({ object }), take() {} }, homes: {}, kind: { def: { dye: 2, sign: 3 }, dyes: [1, 2, 3] }, trade: null, g: { st: { seed: 5, era: 0, T: 3, x: 900, z: 0 }, ledger: { deeds: () => [] } } }, // prettier-ignore
      { site },
    );
    while (r.tend());
    for (const c of r.cells)
      for (const m of c.meshes) {
        const { position } = m.object.geometry.attributes;
        for (let i = 0; i < position.array.length; i += 7) assert.ok(Number.isFinite(position.array[i]));
      }
    assert.ok(r.stairs.size > 5, `${r.stairs.size} stairs`);
    assert.equal(r.line.keeps().length, r.line.stairs.length);
    for (const g of r.gates) {
      const [x, z] = [g.x + 4 * Math.sin(g.yaw), g.z + 4 * Math.cos(g.yaw)];
      assert.ok(r.around(x, z, 1).length > 0, 'a gatehouse one bumps into');
      assert.ok(r.within(g.x - 5 * Math.sin(g.yaw), g.z - 5 * Math.cos(g.yaw)));
      assert.ok(!r.within(g.x + 9 * Math.sin(g.yaw), g.z + 9 * Math.cos(g.yaw)));
    }
  }
});
