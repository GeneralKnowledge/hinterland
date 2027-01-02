// The homesteads: where they lie (js/steading.js), and the families who live there whether or not anybody looks (js/homesteads/life.js).
import { wrong, copy } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { sites, turn, BEDS, PEN, tidy } = await import('hinterland/js/steading.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { Farms, grow, pick, RENT } = await import('hinterland/js/homesteads/life.js'),
  { Days } = await import('hinterland/js/homesteads/days.js'),
  { CROPS } = await import('base/garden.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');
const set = net(),
  START = 260;
function world(seed, days = 0) {
  const t = new Trade(set, new Ledger({}), seed, null, 200),
    f = new Farms(sites, () => t);
  t.advance(START);
  f.begin(seed, START);
  for (let d = START + 1; d <= START + days; d++) {
    t.advance(d);
    f.advance(d);
  }
  return { t, f, homes: () => sites.flatMap(o => f.s.at[o.id].homes.map(h => ({ o, h }))) };
}
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('every farm of the trade net is a few homesteads with room to live in', () => {
  assert.equal(sites.length, set.nodes.filter(n => n.kind === 'farm').length);
  for (const o of sites) {
    assert.ok(o.plots.length >= 2, `${o.id} has ${o.plots.length} plots`);
    for (const p of o.plots) {
      for (const q of o.plots) if (q !== p) assert.ok(D({ x: p.mx, z: p.mz }, { x: q.mx, z: q.mz }) > 19, 'gardens do not overlap');
      for (const [u, v] of [[0, 0], [PEN.x + 2, PEN.z + 2], [BEDS[3].x, BEDS[3].z + 1.7]]) {
        const [x, z] = turn(p, u, v);
        assert.ok(sample(x, z) > water(x, z) + 0.2, `${o.id} ${p.i} is dry`);
        assert.ok(Math.abs(sample(x, z) - sample(p.x, p.z)) < 2.2, `${o.id} ${p.i} is level enough`);
      }
    }
    assert.ok(tidy(o.x, o.z) && !tidy(9e4, 9e4));
  }
  // No two countries alike: the land says how many there are by a town and how large each is, and a landlord is where there is something to own.
  const by = Object.values(Object.groupBy(sites, o => o.node.to)).map(l => l.length);
  assert.ok(new Set(by).size > 1, `so many by each town: ${by}`);
  assert.ok(new Set(sites.map(o => o.plots.length)).size > 3, `so many homesteads each: ${sites.map(o => o.plots.length)}`);
  const held = sites.filter(o => o.estate);
  assert.ok(held.length > 1 && held.length < sites.length / 2, `${held.length} estates`);
  assert.equal(new Set(held.map(o => o.node.to)).size, held.length, 'never two by one town');
}); // prettier-ignore
test('the same world has the same families', () => {
  assert.deepEqual(copy(world(5, 60).f.s), copy(world(5, 60).f.s));
});
test('there are as many people as trade says, in every season of two years, and nobody owes more than they have', () => {
  const { t, f, homes } = world(77);
  for (let d = START + 1; d < START + 192; d++) {
    t.advance(d);
    f.advance(d);
    if (d % 12) continue;
    for (const o of sites) {
      const n = f.s.at[o.id].homes.reduce((a, h) => a + h.folk.length, 0),
        want = Math.round(t.s.nodes[o.id].folk);
      assert.ok(Math.abs(n - want) <= 1, `${o.id}: ${n} for ${want}`);
    }
    for (const { h } of homes()) {
      assert.ok(h.coin >= 0 && Object.values(h.store).every(n => n > 0));
      assert.ok(h.folk.length > 0);
    }
    assert.equal(wrong(f.s), null);
  }
});
test('no green, house or strip lies in water, however narrow it is', () => {
  for (const o of sites)
    for (const [x, z, r] of [
      [o.x, o.z, 15],
      ...o.plots.map(p => [p.mx, p.mz, 9]),
      ...o.fields.map(f => [o.x + f.x, o.z + f.z, f.w]),
    ])
      for (let u = -r; u <= r; u += 1.5)
        for (let v = -r; v <= r; v += 1.5)
          if (u * u + v * v < r * r)
            assert.ok(water(x + u, z + v) < sample(x + u, z + v), `${o.id}: water at ${x + u}, ${z + v}`);
});
test('most families can buy something in three years, and in a quiet world hardly a place dies out', () => {
  // Those that no army has gone through, because armies burn farms. A place may be given up in them too, now and then.
  const quiet = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(seed => {
    const t = new Trade(set, new Ledger({}), seed, null, 200);
    t.advance(START + 288);
    return !sites.some(o => t.s.nodes[o.id].burnt);
  });
  assert.ok(quiet.length, 'one world in nine is at peace');
  let empty = 0,
    named = 0;
  for (const seed of quiet) {
    const { f, homes } = world(seed, 288),
      l = homes();
    assert.ok(l.filter(({ h }) => h.has.length).length > l.length * 0.5);
    empty += sites.filter(o => !f.s.at[o.id].homes.length).length;
    named += sites.filter(o => f.s.at[o.id].name).length;
  }
  assert.ok(
    empty <= Math.max(2, 0.06 * sites.length * quiet.length),
    `${empty} empty in ${quiet.length} worlds`,
  );
  assert.ok(named, 'somewhere there are five houses, and a name');
});
test('when three people come at once they begin a house, and it is done in about two weeks', () => {
  const { t, f } = world(5),
    o = sites.find(o => o.plots.length - f.s.at[o.id].homes.length > 1),
    A = f.s.at[o.id],
    n = A.homes.length;
  t.s.nodes[o.id].folk += 3;
  f.advance(START + 1);
  assert.equal(A.homes.length, n + 1);
  const h = A.homes.at(-1);
  assert.ok(h.built < 0.2);
  f.advance(START + 17);
  assert.equal(h.built, 1);
});
test('a bed ripens in its time, gives what it should, and rots when nobody comes; tea goes on', () => {
  for (const c in CROPS) {
    const b = { c, g: 0 };
    let n = 0;
    while (b.g < 1 && n < 99) grow(b, 20 + n++ * 0);
    assert.ok(Math.abs(n - CROPS[c].days) <= 1, `${c}: ${n} days`);
    const other = copy(b);
    assert.deepEqual(pick(b), { what: c, n: CROPS[c].gives });
    assert.equal(b.c, CROPS[c].again ? c : null);
    for (let i = 0; i < 70; i++) grow(other, 20);
    assert.equal(other.c, CROPS[c].again ? c : null);
  }
});
test('a rented plot is one that nobody else gets, and ends after a year', () => {
  const { f } = world(5),
    o = sites.find(o => !o.estate && o.plots.length > f.s.at[o.id].homes.length),
    you = f.rent(o);
  assert.ok(you && RENT > 0);
  assert.equal(f.rent(o), null);
  f.advance(START + 90);
  assert.ok(!f.s.at[o.id].homes.some(h => h.i === you.i));
  let over = false;
  f.onEnd = () => (over = true);
  f.advance(START + 97);
  assert.ok(over && !f.s.at[o.id].you);
});
test('written down and read again, everything goes on the same', () => {
  const { t, f } = world(9, 40),
    u = new Trade(net(), new Ledger(copy(t.ledger.s)), 9, copy(t.s), START + 40), // everything of its own, as after opening a saved game
    g = new Farms(sites, () => u);
  g.begin(9, START + 40, copy(f.s));
  t.advance(START + 70);
  u.advance(START + 70);
  f.advance(START + 70);
  g.advance(START + 70);
  assert.deepEqual(copy(g.s), copy(f.s));
});
test('whoever goes to market gets there in the morning and is back before dark', () => {
  const { f, homes } = world(5),
    days = new Days(f, 2100);
  let n = 0;
  for (const { o, h } of homes()) {
    if (!f.sells(h, f.s.day)) continue;
    const who = days.seller(h);
    if (!who || h.built < 1) continue;
    const end = o.way.at(-1),
      at = t => days.where(o, h, who, f.s.day + t),
      noon = [0.38, 0.41, 0.43].map(at).find(q => q?.market === 2);
    assert.ok(noon && D(noon, { x: end[0], z: end[1] }) < 4, `${who.name} of ${o.id}`);
    assert.equal(at(0.95), null, 'and sleeps at home');
    n++;
  }
  assert.ok(n > 3);
});
