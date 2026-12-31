// Who of a city's thousand lives with whom, and behind which door (js/lodgings.js, js/thousand.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { beds, homes, jobOf, lodgings, PEOPLE, Thousand } = await import('hinterland/js/thousand.js'),
  { home } = await import('base/chambers.js');
const doors = Array.from({ length: 700 }, (_, k) => ({ i: 1000 + k * 3 })),
  child = i => jobOf(i) === 'child';
test('everybody has a bed, and it follows from the doors alone', () => {
  for (const n of [700, 300, 120, 7, 1]) {
    const L = lodgings(doors.slice(0, n), 5),
      all = [...L.use.values()].flatMap(o => o.folk);
    assert.equal(L.beds.filter(Boolean).length, PEOPLE, `${n} doors`);
    assert.equal(new Set(all).size, PEOPLE);
    assert.equal(all.length, PEOPLE);
  }
  assert.deepEqual(beds(doors.map(d => ({ ...d })), 5).map(d => d.i), beds(doors, 5).map(d => d.i)); // prettier-ignore
  assert.deepEqual(beds([], 5), []);
});
test('no child lives without somebody grown', () => {
  for (const look of [0, 5, 1000]) {
    for (const h of homes(look).list) assert.ok(!h.folk.some(child) || h.folk.some(i => !child(i)));
    for (const o of lodgings(doors, look).use.values())
      assert.ok(!o.folk.some(child) || o.folk.some(i => !child(i)));
  }
});
test('few homes and full ones: families, shared houses, bunkhouses and one orphanage', () => {
  for (const look of [0, 5, 1000]) {
    const { use, shops } = lodgings(doors, look),
      l = [...use.values()],
      of = k => l.filter(o => o.kind === k);
    assert.ok(l.length > 220 && l.length < 340, `${l.length} homes`);
    assert.equal(of('orphans').length, 1);
    assert.ok(of('bunk').length >= 2 && of('shared').length >= 4);
    assert.ok(of('bunk').every(o => o.folk.length > 12 && o.folk.length <= 28));
    assert.ok(of('family').every(o => o.folk.length <= 8));
    assert.ok([...shops.keys()].every(i => !use.has(i)) && shops.size > 100, 'nobody sleeps in a workshop');
  }
});
test('when a house goes, nearly everybody else stays where they are', () => {
  const l = beds(doors, 5),
    moved = doors.slice(0, 60).map(d => {
      const q = beds(doors.filter(o => o !== d), 5); // prettier-ignore
      assert.ok(!q.some(o => o.i === d.i));
      return q.filter((o, i) => o.i !== l[i].i).length;
    });
  assert.ok(Math.max(...moved) < 220, moved.join()); // a bunkhouse
  assert.ok(moved.reduce((a, b) => a + b) / moved.length < 25, moved.join());
});
test('who sleeps in the same room as many others is no kin of theirs', () => {
  const L = lodgings(doors, 0),
    T = new Thousand({ name: 'x', trade: () => null, called: () => 'A', door: i => L.beds[i].i }),
    kind = k => [...L.use.values()].find(o => o.kind === k).folk;
  assert.equal(T.family(kind('bunk')[0]).length, 1);
  const f = [...L.use.values()].find(o => o.kind === 'family' && o.folk.length > 2).folk;
  assert.deepEqual(T.family(f[0]).toSorted(), f.toSorted());
});
test('there is a berth for nearly everybody in a bunkhouse, and none in a workshop', () => {
  const room = use => ({ use, pts: [[-5, -3.6], [5, -3.6], [5, 3.6], [-5, 3.6]], high: 2.6, door: { x: 0, z: -3.6, wide: 1 }, windows: [{ x: 3, z: -3.6, wide: 0.6, sill: 1 }] }), // prettier-ignore
    slept = (use, who) => home(room(use), { seed: 0.3, means: 0.2, ...who }).spots.filter(s => s.act === 'sleep').length; // prettier-ignore
  assert.ok(slept('dormitory', { heads: 22, kids: 0 }) >= 14);
  assert.ok(slept('dormitory', { heads: 22, kids: 20 }) >= 14);
  assert.equal(slept('workshop', { heads: 0, kids: 0, trade: 'weaver' }), 0);
});
