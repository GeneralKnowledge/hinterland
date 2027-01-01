// Bees and butterflies: swarms that hang near their nest and can be taken, hives that die when they are left nothing, honey that is worth more where there is little,
// and that butterflies of each kind find each other.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.matchMedia ??= () => ({ matches: false });
const { Beecare } = await import('hinterland/js/beekeeping.js'),
  { jars } = await import('base/bees.js'),
  { Butterflies, KINDS, about } = await import('base/butterflies.js'),
  { AT } = await import('hinterland/js/lands.js'),
  { sample } = await import('hinterland/js/map.js');

const [X, Z] = AT.weald;
function care() {
  const said = [],
    got = { honey: 0, wax: 0 },
    kit = {},
    s = {},
    g = {
      day: 0,
      date: () => g.day,
      st: { x: X, y: sample(X, Z), z: Z, kit, bag: { wood: 3, coin: 20 } },
      grove: { about: () => [{ x: X + 9, z: Z + 4 }], trunk: () => ({ x: X + 9, y: sample(X + 9, Z + 4) + 2.25, z: Z + 4, r: 0.3 }) }, // prettier-ignore
      one: { play() {} },
      yard: { sees: () => false },
      hint: t => said.push(t),
      needs: { add: (k, n) => (got[k] += n) },
      facing: () => 0,
      inside: () => false,
      solidAt: () => false,
    },
    wild = Array.from({ length: 30 }, (_, i) => ({ id: `${i},3`, kind: 'comb', x: X, y: sample(X, Z) + 1.5, z: Z, yaw: 0 })), // prettier-ignore
    h = {
      g,
      s,
      anger: new Map(),
      nests: [],
      swarms: [],
      warm: 1,
      season: 1,
      roused: 0,
      has: n => jars(n.kind, g.day, s[n.id]),
      nest: (id, o) => ({ id, ...o }),
      sip: n => (s[n.id] = Math.max(s[n.id] ?? -1e9, g.day - 48) + 16),
      rouse: () => h.roused++,
      rob: () => h.roused++,
      land: { nests: (x, z, r) => (r > 5 ? wild : []), mouth: n => n, flower: () => true, smoke: (x, z) => c.quiet(x, z) }, // prettier-ignore
    },
    c = new Beecare(h);
  return { c, h, g, s, kit, got, said, wild };
}

test('nests part in late spring only, not all of them, and the swarm hangs within reach near by', () => {
  const { c, g, wild } = care();
  const l = wild.map(n => c.leaves(n, 0)).filter(Boolean);
  assert.ok(l.length > 9 && l.length < 27, `${l.length} of 30`);
  for (const o of l) {
    assert.ok(o.day > 12 && o.day < 35);
    assert.ok(o.y - sample(o.x, o.z) > 1.5 && o.y - sample(o.x, o.z) < 3.5 && Math.hypot(o.x - X, o.z - Z) < 34);
  }
  for (const [day, some] of [[5, false], [60, false], [90, false]]) { // prettier-ignore
    g.day = day;
    assert.equal(c.near(X, Z, 60).length > 0, some, `day ${day}`);
  }
  g.day = l[0].day + 0.5;
  assert.ok(c.near(X, Z, 60).some(o => o.id === l[0].id && !o.gone));
});
test('a swarm in an empty hive becomes a hive that fills in half a year', () => {
  const { c, h, g, kit, got, wild } = care(),
    o = wild.map(n => c.leaves(n, 0)).find(Boolean);
  g.day = o.day + 0.5;
  h.swarms = c.near(X, Z, 60);
  Object.assign(g.st, { x: o.x + 0.5, y: sample(o.x + 0.5, o.z), z: o.z });
  assert.ok(!c.hands(g.st).some(l => /Shake/.test(l.label)), 'not with bare hands');
  kit.skep = 1;
  c.hands(g.st).find(l => /Shake/.test(l.label)).act();
  assert.deepEqual([kit.skep, kit.hive], [0, 1]);
  assert.ok(!c.near(X, Z, 60).some(q => q.id === o.id), 'they hang there no longer');
  h.swarms = [];
  c.hands(g.st).find(l => /Set down/.test(l.label)).act();
  const [n] = c.nests(g.st.x, g.st.z, 9);
  assert.equal(h.has(n), 0);
  g.day += 40;
  assert.ok(h.has(n) >= 1);
  const before = h.has(n),
    acts = () => { const l = []; c.page(n, (label, f) => l.push({ label, f }), l); return l; }; // prettier-ignore
  acts().find(l => /one comb/.test(l.label)).f();
  assert.equal(got.honey, 1);
  assert.equal(h.has(n), before - 1);
  // everything, and nothing left for the winter
  g.day = 66;
  acts().find(l => /all of it/.test(l.label)).f();
  assert.ok(got.wax > 0 && !c.nests(g.st.x, g.st.z, 9)[0].empty);
  g.day = 75;
  const [e] = c.nests(g.st.x, g.st.z, 9);
  assert.ok(e.empty);
  assert.ok(c.page(e, () => {}, []).some(l => /quiet in there/.test(l.text)));
});
test('drummed over into another hive they live on', () => {
  const { c, g, kit, h } = care();
  kit.hive = kit.skep = 1;
  c.hands(g.st).find(l => /Set down/.test(l.label)).act();
  g.day = 60;
  const [n] = c.nests(g.st.x, g.st.z, 9),
    l = [];
  c.page(n, (label, f) => l.push({ label, f }), l);
  l.find(q => /Drum/.test(q.label)).f();
  g.day = 90;
  assert.ok(!c.nests(g.st.x, g.st.z, 9)[0].empty);
  assert.equal(h.roused, 0);
});
test('smoke from a pot keeps them quiet for a while', () => {
  const { c, g } = care();
  c.smoke({ id: 'n', x: X, y: 0, z: Z });
  assert.ok(c.quiet(X + 1, Z) && !c.quiet(X + 9, Z));
  g.day += 0.1;
  assert.ok(!c.quiet(X + 1, Z));
  assert.equal(g.st.bag.wood, 2);
});

test('butterflies: each kind has its weeks, and none fly in winter or rain', () => {
  for (const [n, k] of Object.entries(KINDS)) {
    assert.ok(Array.from({ length: 40 }, (_, i) => about(k, i / 40)).some(v => v > 0.7), n);
    assert.equal(about(k, 0.85), 0, n);
  }
  const b = new Butterflies(null, { h: () => 0, warm: () => 0, year: () => 0.4, place: () => 0.2 }, { mesh: false });
  for (let i = 0; i < 200; i++) b.update(0.05, { x: 0, z: 0 });
  assert.equal(b.list.length, 0);
});
test('two of a kind that meet circle, court or pair, by what they are, and afterwards she lays her eggs low down', () => {
  let q = 7;
  Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (const kind of Object.keys(KINDS)) {
    const b = new Butterflies(null, { h: () => 0, warm: () => 1, year: () => 0.9, place: () => null }, { mesh: false }),
      seen = new Set(),
      who = { x: 0, z: 12 };
    let high = 0,
      eggs = 9;
    for (let round = 0; round < 40; round++) {
      b.list = [];
      b.add(kind, 0, 0, { her: false, keeps: true, calm: 0 });
      b.add(kind, 0.8, 0.4, { her: round % 2 === 1, calm: 0 });
      for (let i = 0; i < 4200; i++) {
        b.update(0.033, who);
        for (const o of b.list) {
          assert.ok(isFinite(o.x + o.y + o.z + o.way) && o.y > 0, `${kind} ${o.does}`);
          seen.add(o.does);
          if (o.does === 'rival') high = Math.max(high, o.y);
          if (o.does === 'lays') eggs = Math.min(eggs, o.y);
        }
      }
      if (['rival', 'courts', 'pair', 'lays'].every(d => seen.has(d))) break;
    }
    for (const d of ['rival', 'courts', 'pair', 'lays']) assert.ok(seen.has(d), `${kind} never ${d}`);
    assert.ok(eggs < 0.6 && high > 0.5 && high < 14, `${kind}: ${eggs}, ${high}`);
  }
});

test('the keeper of a village looks at the hives, goes after its swarm the morning after, and cuts the honey on one day at the end of summer', async () => {
  const { Hivework, cutting } = await import('hinterland/js/customs/hives.js'),
    { c, h } = care(),
    hive = { id: 'v/0', kind: 'skep', x: X, y: sample(X, Z), z: Z, yaw: 0.4 },
    at = { id: 'v', x: X + 12, z: Z, plots: [1] },
    v = { h: at, K: 77, luck: () => 0.5, home: p => p.house, age: p => p.age, ground: sample };
  hive.of = { h: at, i: 2 };
  Object.assign(h, { keeps: () => true, row: () => [hive] });
  h.care = c;
  const w = new Hivework({ bees: h, yard: { places: () => [{ key: 'v', h: at }] } }),
    folk = [{ id: 1, house: 2, age: 40, name: 'Edda' }, { id: 2, house: 0, age: 30, name: 'Tom' }, { id: 3, house: 1, age: 9, name: 'Wil' }]; // prettier-ignore
  const did = new Map();
  for (let date = 0; date < 96 * 4; date++)
    for (const [p, from, to, what] of w.plan(v, date, folk)) {
      assert.ok(from < to && isFinite(what.at[0] + what.at[1]));
      did.set(what.act, [...(did.get(what.act) ?? []), [p.id, date % 96, date]]);
    }
  assert.ok(did.get('smokebees').every(([p, u]) => p === 1 && u === cutting(v)));
  assert.equal(did.get('smokebees').length, 4);
  const caught = did.get('catchswarm') ?? [];
  assert.ok(caught.length > 0 && caught.length < 5);
  for (const [p, , date] of caught) {
    assert.equal(p, 1);
    const o = c.leaves(hive, Math.floor(date / 96));
    assert.equal(Math.floor(o.day) + 1, date);
  }
  assert.ok(did.get('pick-up').length > 20);
});
