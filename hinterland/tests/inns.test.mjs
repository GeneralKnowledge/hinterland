// The houses beside the road (base/inns.js), where roads meet far from any town (js/crossings.js), with nobody watching.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong, copy } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { BEDS, GUARDS } = await import('base/inns.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sample, out, water } = await import('hinterland/js/map.js'),
  { swept } = await import('hinterland/js/crossings.js'),
  { lay, route, from, out: placed, COVERS, WAYS, BARNS } = await import('base/innplan.js'),
  { houses, spotsOf, yard } = await import('base/innyard.js'),
  { Mason } = await import('base/blocks.js');

const set = net(),
  begun = (seed, days = 0) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  first = t => [...t.inns.all.values()].find(e => e.at.first);

const world = (o, [x, z]) => {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [o.x + x * c + z * s, o.z - x * s + z * c];
};
test('it stands beside a road where ways part, far from everybody, on level dry ground', () => {
  assert.ok(set.crossings.length > 2);
  for (const o of set.crossings) {
    assert.ok(set.roads.some(r => r.a === o.at || r.b === o.at));
    for (const n of set.nodes) assert.ok(Math.hypot(n.x - o.x, n.z - o.z) > 200, n.name);
    assert.ok(Math.hypot(o.gate[0] - o.x, o.gate[1] - o.z) < 110);
    for (const h of Object.values(o.plan.houses)) {
      const [a, b, c, d] = COVERS[h.kind];
      for (const q of [
        [a, c],
        [b, c],
        [b, d],
        [a, d],
        [0, 0],
      ]) {
        const [x, z] = world(o, placed(h, ...q)),
          y = sample(x, z);
        assert.ok(Math.abs(y - o.y - h.y) < 0.5, `${o.id} ${h.kind}: ${y - o.y - h.y}`);
        assert.ok(water(x, z) < y - 0.2 && out.hue < 0.3 && swept(x, z));
        for (const r of set.roads)
          for (let i = 1; i < r.way.length; i++)
            for (let t = 0; t < 1; t += 0.1) {
              const X = r.way[i - 1][0] + (r.way[i][0] - r.way[i - 1][0]) * t,
                Z = r.way[i - 1][1] + (r.way[i][1] - r.way[i - 1][1]) * t;
              assert.ok(Math.hypot(X - x, Z - z) > 3, `a road through the ${h.kind}`);
            }
      }
    }
  }
});
test('where somebody near by fishes, she is nearer to the water and to them than to nothing', () => {
  const l = set.crossings.filter(o => o.gives.fish);
  assert.ok(l.length > 0);
  for (const o of l) assert.ok(Math.hypot(o.gives.fish.x - o.x, o.gives.fish.z - o.z) < 900);
});
test('two years: it lives off those who come by, and every number is still one', () => {
  for (const seed of [1, 2, 3]) {
    const t = begun(seed, 5),
      e = first(t);
    let guests = 0,
      stops = 0;
    const seen = new Set();
    for (let d = 5; d < 190; d += 0.25) {
      t.advance(d);
      const { w, inn } = e;
      for (const p of t.s.parties)
        if (p.inn && !seen.has(p.id + ' ' + Math.floor(d))) {
          seen.add(p.id + ' ' + Math.floor(d));
          stops++;
          // in the snow they leave the cart where it is, and walk
          assert.ok(w.storm || Math.hypot(p.x - e.at.gate[0], p.z - e.at.gate[1]) < 130 || p.inn !== e.at.id);
        }
      if (d % 1 === 0.5) guests += inn.tavern.s.night?.who.length ?? 0;
      for (const k in w.store) assert.ok(w.store[k] >= 0, k);
      for (const k in BEDS) assert.ok(!w.beds || w.beds[k] <= BEDS[k].n);
      assert.equal(w.guards.length, GUARDS);
    }
    assert.equal(wrong(t.s), null);
    assert.ok(e.inn.open && e.w.store.coin > 60, `${e.w.store.coin} coin`);
    assert.ok(stops > 90, `${stops} stops`);
    assert.ok(guests > 500, `${guests} guests`);
    // what is saved goes on as if it had not been
    const a = new Trade(set, new Ledger(copy(t.ledger.s)), 0, copy(t.s));
    a.advance(200);
    t.advance(200);
    assert.equal(JSON.stringify(a.s), JSON.stringify(t.s));
  }
});
test('when nobody comes by any more, first the help goes, then the house, the guards last of all', () => {
  const t = begun(2, 20),
    { w, inn } = first(t);
  t.inns.pass = () => {};
  let alone = null;
  for (let d = 21; d < 320 && inn.open; d++) {
    t.advance(d);
    if (!w.help) alone ??= d;
    assert.equal(w.guards.length, GUARDS);
  }
  assert.equal(inn.open, false);
  assert.ok(alone && alone <= w.shut && w.kept < 0.5, `${alone} ${w.shut} ${w.kept}`);
  assert.equal(inn.free('barn'), 0);
  assert.ok(t.ledger.deeds({ kind: 'inn shut' }, 9).length);
  // and when they come again, so does somebody who opens it
  delete t.inns.pass;
  t.advance(t.day + 200);
  assert.ok(first(t).inn.open);
});
test('others open where trade really crosses, and not beside one that is there', () => {
  const t = begun(1),
    old = t.inns.list.length;
  assert.equal(old, set.crossings.filter(o => o.old).length);
  assert.ok(old > 1);
  let n = 0;
  for (const seed of [1, 2, 3, 4]) n += begun(seed, 200).inns.list.length - old;
  assert.ok(n > 0);
  const l = t.inns.list;
  for (const a of l)
    for (const b of l) assert.ok(a === b || Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z) > 600);
});
test('a bed is paid for, and there are only so many; nobody is attacked in her yard', () => {
  const t = begun(3, 9.6),
    i = first(t).inn,
    purse = { coin: 13 };
  i.w.beds = null;
  const had = i.w.store.coin;
  assert.equal(i.bed('fine', purse), true);
  assert.equal(purse.coin, 3);
  assert.equal(i.w.store.coin, had + BEDS.fine.coin);
  assert.equal(i.bed('fine', { coin: 99 }), false);
  assert.equal(i.bed('bed', purse), false);
  assert.equal(i.bed('barn', purse), true);
  t.advance(60);
  for (const p of t.s.parties) assert.ok(!(p.inn && p.fight));
});
test('the ground is bare under every floor', () => {
  for (const o of set.crossings)
    for (const h of Object.values(o.plan.houses)) {
      sample(...world(o, [h.x, h.z]));
      assert.ok(out.rock > 0.2, `${o.id} ${h.kind}: ${out.rock}`);
    }
});
test('no two yards alike: the barn is left, right, behind, over the road or nowhere, and nothing stands in anything else', () => {
  const seen = {},
    barns = {},
    ways = {},
    N = 60;
  for (let i = 0; i < N; i++) {
    const roads = [
        [0, -34, -90, -50],
        [0, -34, 80, -75],
        [0, -34, i % 2 ? 60 : -70, -5],
      ],
      gives = i % 3 ? { fish: 1 } : { game: 1 },
      P = lay({ k: (i + 0.5) / N, gate: [0, -34], roads, sand: i % 5 === 0 });
    assert.ok(P, `no room in ${i}`);
    barns[P.barn] = (barns[P.barn] ?? 0) + 1;
    ways[P.way] = (ways[P.way] ?? 0) + 1;
    const l = Object.values(P.houses);
    seen[l.map(h => [h.kind, Math.round(h.x / 6), Math.round(h.z / 6), Math.round(h.yaw / 0.8)]).join()] = 1;
    assert.equal(l.length, P.barn === 'none' ? 3 : 4);
    const things = [P.well, P.fire, P.post, P.grind, P.wood, ...P.spots.carts, ...P.litter, ...P.rails];
    for (const q of things)
      for (const h of l) assert.ok(from(h, q[0], q[1]) > 0.4, `${i}: something in the ${h.kind}`);
    // whoever is at one door can walk to every other without going through a wall
    const door = h => placed(h, { tavern: -1.6, stable: 1.2, rooms: 0.5, barn: 1 }[h.kind], { tavern: -6.1, stable: -5.6, rooms: -5.5, barn: -5.7 }[h.kind]); // prettier-ignore
    for (const a of l)
      for (const b of l) {
        const w = route(P.houses, door(a), door(b));
        for (let j = 1; j < w.length; j++)
          for (let t = 0; t <= 1; t += 0.05)
            for (const h of l)
              assert.ok(from(h, w[j - 1][0] + (w[j][0] - w[j - 1][0]) * t, w[j - 1][1] + (w[j][1] - w[j - 1][1]) * t) > 0.1, `${i}: through the ${h.kind}`); // prettier-ignore
      }
    if (i % 10 === 0) {
      const o = { k: P.k ?? (i + 0.5) / N, plan: P, gives, sand: i % 5 === 0 };
      for (const h of Object.values(houses(o))) {
        const b = new Mason(1),
          f = new Mason(2);
        h.P.shell(b, { k: 0.3 });
        h.P.fit(f, { k: 0.3, stocked: true, full: 3 });
        for (const m of [b, f]) assert.ok(m.p.length && m.p.every(Number.isFinite), h.kind);
        // the door is where the plan says, also in a house built the other way round
        for (const [x, z] of h.P.plan().door) for (const s of b.solids) assert.ok(!(s.lo[0] < x && s.hi[0] > x && s.lo[2] < z && s.hi[2] > z && s.lo[1] < 1 && s.hi[1] > 1 && s.planes.every(p => p[0] * x + p[1] + p[2] * z < p[3])), `${h.kind} ${h.flip}`); // prettier-ignore
      }
      const b = new Mason(3);
      yard(b, { ...o, roads: [[1, 0]], hot: true });
      assert.ok(b.p.every(Number.isFinite));
      assert.ok(spotsOf(P).carts.length === 4);
    }
  }
  assert.ok(Object.keys(seen).length > N - 3); // to within three metres
  for (const k of BARNS) assert.ok(barns[k] > 2, `${k} ${barns[k]}`);
  for (const k of WAYS) assert.ok(ways[k] > 2, `${k} ${ways[k]}`);
});
