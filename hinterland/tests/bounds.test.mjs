// What the families of a hamlet have walled in (js/homesteads/bounds.js, yard.js): that it holds what it should, and that everybody can get everywhere.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { sites, turn, BEDS, PEN, inside } = await import('hinterland/js/steading.js'),
  { grown, within1, away, way } = await import('hinterland/js/homesteads/bounds.js'),
  { yards } = await import('hinterland/js/homesteads/yard.js'),
  { within, place, depth, outline } = await import('base/strips.js'),
  { sample, water } = await import('hinterland/js/map.js');
net();
const side = (p, q, s) => (q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]),
  crosses = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;

test('a bent field is the same from inside and from outside', () => {
  for (const o of sites)
    for (const f of o.fields) {
      for (const [u, v] of [[0, 0], [f.w, 0], [-f.w, f.d], [3, -f.d]]) {
        const [a, b] = within(f, ...place(f, u, v));
        assert.ok(Math.hypot(a - u, b - v) < 1e-6);
      }
      for (const q of outline(f)) assert.ok(Math.abs(depth(f, ...within(f, ...q))) < 0.9);
    }
}); // prettier-ignore
test('every garden is inside its own wall and nobody else’s, with a gate', () => {
  for (const o of sites) {
    const g = grown(o);
    assert.equal(o.faults, 0, o.id);
    g.crofts.forEach((c, i) => {
      const p = o.plots[i];
      assert.ok(c.gate, `${o.id} ${i} has a gate`);
      for (const B of p.hall ? [] : BEDS) {
        const q = turn(p, B.x, B.z);
        assert.equal(g.crofts.findIndex(e => within1(e.line, ...q)), i, `${o.id} ${i}`);
      }
      if (!p.hall) assert.ok(within1(c.line, ...turn(p, PEN.x, PEN.z)));
    });
  }
}); // prettier-ignore
test('no boundary is a circle or a rectangle, and none crosses itself or runs through water', () => {
  for (const o of sites) {
    const g = grown(o);
    for (const c of [...g.crofts, ...g.closes]) {
      const l = c.line,
        r = l.map(q => Math.hypot(q[0] - l.reduce((a, e) => a + e[0], 0) / l.length, q[1] - l.reduce((a, e) => a + e[1], 0) / l.length)); // prettier-ignore
      assert.ok(Math.max(...r) - Math.min(...r) > 1.5, `${o.id} is not round`);
      for (let i = 1; i < l.length; i++) {
        for (let j = i + 2; j < l.length; j++) assert.ok(!crosses(l[i - 1], l[i], l[j - 1], l[j]), `${o.id} crosses itself`); // prettier-ignore
        assert.ok(water(...l[i]) < sample(...l[i]), `${o.id} is dry`);
      }
    }
  }
});
test('from every door one gets to every other door, field and pasture without climbing over anything', () => {
  for (const o of sites) {
    const g = grown(o),
      cells = [...g.crofts, ...g.fields, ...g.closes],
      ends = [...o.plots.map(p => turn(p, 0, -p.d / 2 - 0.5)), ...o.fields.map(f => [o.x + f.x, o.z + f.z]), ...g.closes.map(c => [c.x, c.z]), [o.x + 2, o.z + 6]]; // prettier-ignore
    for (const a of ends)
      for (const b of ends) {
        if (a === b) continue;
        const l = way(o, a, b);
        assert.deepEqual(way(o, a, b), l);
        for (let i = 1; i < l.length; i++) {
          for (const c of cells) for (let j = 1; j < c.line.length; j++) assert.ok(c.open?.[j] || !crosses(l[i - 1], l[i], c.line[j - 1], c.line[j]), `${o.id}: over a wall at ${l[i]}`); // prettier-ignore
          for (const p of o.plots) {
            const [u, v] = inside(o, p, ...l[i]);
            assert.ok(Math.abs(u) > p.w / 2 || Math.abs(v) > p.d / 2, `${o.id}: into a house`);
          }
        }
      }
  }
});
test('every hamlet has pastures for cattle with a gate, and barns and sheds that stand clear of walls, beds and each other', () => {
  for (const o of sites) {
    const g = grown(o),
      Y = yards(o);
    assert.ok(g.closes.length >= 1, o.id);
    for (const c of g.closes) {
      assert.ok(c.gates.length === 1 && c.for === o.id && within1(c.line, c.x, c.z) && c.r > 5, c.id);
      for (const b of c.blocks) assert.ok(within1(c.line, b.x, b.z));
    }
    assert.ok(
      Y.crofts.filter(c => c.shed).length >= 0.55 * o.plots.length,
      `${o.id}: ${Y.crofts.filter(c => c.shed).length} sheds for ${o.plots.length}`,
    );
    Y.crofts.forEach((c, i) => {
      const l = Object.values(c).filter(Boolean);
      for (const q of l) {
        assert.ok(within1(g.crofts[i].line, q.x, q.z) && away(g.crofts[i].line, q.x, q.z) > q.r);
        for (const e of l) assert.ok(e === q || Math.hypot(e.x - q.x, e.z - q.z) > e.r + q.r);
      }
    });
    for (const t of Y.trees) for (const c of [...g.crofts, ...g.closes, ...g.fields]) assert.ok(Math.hypot(c.gate.x - t.x, c.gate.z - t.z) > 0.7, 'no tree in a gateway'); // prettier-ignore
  }
});
test('nothing is dropped in a pasture, and only there is the ground its own', async () => {
  const { pastured, within1 } = await import('hinterland/js/homesteads/bounds.js');
  for (const o of sites.slice(0, 6))
    for (const c of grown(o).closes) {
      assert.ok(!within1(c.line, c.x, c.z) || pastured(c.x, c.z), o.id);
      assert.ok(!pastured(c.x + 400, c.z), o.id);
    }
  assert.ok(sites.slice(0, 6).some(o => grown(o).closes.some(c => pastured(c.x, c.z))));
});
