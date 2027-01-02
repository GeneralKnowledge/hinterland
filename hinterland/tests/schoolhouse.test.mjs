// The house that keeps fighters, as a building (base/schoolhouse.js): it can be built in every way it comes in, nobody is given a place inside a wall,
// and one can walk in by the gate, up to the crowd and up to the balcony.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Mason, within } = await import('base/blocks.js'),
  { shell, fit, spots, Z0 } = await import('base/schoolhouse.js');
const build = o => [shell(new Mason(0.3), o), fit(new Mason(0.4), o)],
  here = { x: 0, y: 0, z: 0, yaw: 0 };
test('it can be built in sand and in wood, kept and empty, shut and open', () => {
  for (const sand of [true, false])
    for (const kept of [true, false])
      for (const show of [true, false])
        for (const k of [0.1, 0.63]) {
          // prettier-ignore
          for (const b of build({ k, sand, dye: 3, kept, show }))
      assert.ok(b.geometry().attributes.position.array.every(Number.isFinite), `${sand} ${kept} ${show}`);
        }
});
test('everybody has a place with nothing in it, and something under their feet', () => {
  for (const show of [true, false]) {
    const solids = build({ k: 0.37, sand: true, kept: true, show }).flatMap(b => b.solids),
      S = spots(),
      no = [],
      stands = (n, p) => {
        const y = p.y ?? 0;
        if (within(solids, here, p.x, y + 1.3, p.z) || within(solids, here, p.x, y + 1.7, p.z)) no.push(`${n} is in something: ${p.x} ${y} ${p.z}`); // prettier-ignore
        if (y > 0.5 && ![0.05, 0.15, 0.3].some(d => within(solids, here, p.x, y - d, p.z))) no.push(`${n} stands on nothing: ${p.x} ${y} ${p.z}`); // prettier-ignore
      };
    S.lines.forEach((p, i) => stands(`line ${i}`, p));
    S.posts.forEach((p, i) => p.from.forEach(q => stands(`post ${i}`, q)));
    S.balcony.forEach((p, i) => p.seat || stands(`balcony ${i}`, p));
    S.guards.forEach((p, i) => stands(`guard ${i}`, p));
    S.tables.forEach((t, i) => t.seats.forEach(q => stands(`table ${i}`, { ...q, y: 0 })));
    S.cells.forEach((c, i) => [c.into, c.way].forEach(([x, z]) => stands(`cell ${i}`, { x, z })));
    stands('water', S.water);
    stands('whip', S.whip.post);
    if (show) S.seats.forEach((p, i) => stands(`seat ${i}`, p));
    assert.deepEqual(no.slice(0, 12), []);
  }
});
test('the gate stands open on a day for everybody, and its two stairs lead up to the crowd', () => {
  const solids = build({ k: 0.37, sand: true, kept: true, show: true }).flatMap(b => b.solids);
  for (let z = Z0 - 1.5; z < 0; z += 0.1) assert.ok(!within(solids, here, 0, 1.2, z), `shut at ${z}`);
  // whoever walks up: a foot finds the next step, and the head finds nothing
  const S = spots();
  for (const l of S.up)
    for (let i = 1; i < l.length; i++)
      for (let u = 0; u <= 1; u += 0.1) {
        const [x, y, z] = l[i].map((v, c) => l[i - 1][c] + (v - l[i - 1][c]) * u);
        assert.ok(!within(solids, here, x, y + 1.3, z) && !within(solids, here, x, y + 1.75, z), `a wall on the stairs: ${x} ${y} ${z}`); // prettier-ignore
        if (y > 0.4) assert.ok([0, 0.1, 0.2, 0.3, 0.4, 0.5].some(d => within(solids, here, x, y - d, z)), `no step: ${x} ${y} ${z}`); // prettier-ignore
      }
});
