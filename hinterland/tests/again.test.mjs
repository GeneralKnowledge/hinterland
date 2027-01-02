// Places that are given up, lie empty and are lived in again by others (base/again.js), and the parts of a city by where its people are from (js/parts.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { net } = await import('../js/roads.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { plotted, lodging, ordered } = await import('base/again.js'),
  { World } = await import('base/world.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { told } = await import('../js/told.js'),
  { Parts } = await import('../js/parts.js');

const world = seed => {
    const all = [],
      ledger = new Ledger();
    ledger.hears('test', e => all.push(e));
    const t = new Trade(net(), ledger, seed);
    return { t, all };
  },
  name = t => id => t.node[id]?.name ?? id;

test('who lives in which house stays the same while others come, and each part lies together', () => {
  const plots = Array.from({ length: 11 }, (_, i) => ({ x: 20 * Math.cos(i * 2.4) * Math.sqrt(i + 1), z: 20 * Math.sin(i * 2.4) * Math.sqrt(i + 1) })), // prettier-ignore
    A = { old: 9, lots: [[1, 0], [1, 0]], fell: Array(7).fill(0) }; // prettier-ignore
  let was = plotted(A, plots);
  assert.deepEqual(
    [...was].sort((a, b) => a - b),
    plots.map((_, i) => i),
  );
  for (const w of [2, 2, 1, 3, 2, 3, 1, 1]) {
    A.lots.push([w, 5]);
    A.fell.shift();
    const now = plotted(A, plots);
    assert.deepEqual(now.slice(0, A.lots.length - 1), was.slice(0, A.lots.length - 1), 'nobody has to move');
    assert.equal(new Set(now).size, plots.length);
    was = now;
  }
  const h = { plots };
  ordered(h, A);
  assert.equal(h.plots[0], plots[was[0]]);
  ordered(h, undefined);
  assert.equal(h.plots, plots);
});

test('a town that can take no more is given up once, lies there for long, and is lived in again by a few from somewhere', () => {
  let emptied = 0,
    again = 0;
  for (let seed = 1; seed <= 6 || (again < 2 && seed <= 14); seed++) {
    const { t, all } = world(seed),
      n = t.again.towns.find(n => !t.s.nodes[n.id].again && t.s.nodes[n.id].folk > 20),
      N = t.s.nodes[n.id];
    N.most = N.folk * 2;
    const first = Math.floor(t.day),
      mine = k => all.filter(e => e.kind === k && e.to === n.id);
    for (let d = 1; d <= 3.5 * YEAR && !mine('settled').length; d++) {
      if (!mine('left empty').length) {
        N.stock.food = 0;
        N.hunger = 1;
      }
      t.advance(first + d);
      if (mine('left empty').length && !mine('settled').length) assert.ok(t.again.bare(N));
    }
    const [e] = mine('left empty'),
      [s] = mine('settled');
    if (!e) continue;
    emptied++;
    assert.ok(told(e, name(t), '').includes(n.name));
    assert.ok(N.again.old >= N.again.fell.length);
    if (!s) continue;
    again++;
    assert.ok(s.day - e.day >= 150, 'not before it is long ago');
    assert.ok(s.n >= 2 && s.n < 30 && s.name);
    assert.deepEqual(s.why, [e.id], 'they came because it was empty');
    assert.ok(!/undefined|null|NaN/.test(told(s, name(t), '')), told(s, name(t), ''));
    assert.equal(N.again.lots.length, N.houses);
    assert.ok(
      N.houses < N.again.old || N.again.old < 6,
      'they do not fill it, unless there was hardly anything of it',
    );
    assert.ok(lodging(N.again, 0).first && lodging(N.again, 0).w.build.roof);
  }
  assert.ok(emptied >= 4, `${emptied} given up`);
  assert.ok(again >= 2, `${again} lived in again`);
});

test('it is seldom: in years of several worlds no town is given up twice, and never many at once', () => {
  for (const seed of [8, 12]) {
    const { t, all } = world(seed),
      day = Math.floor(t.day),
      ids = new Set(t.again.towns.map(n => n.id));
    for (let d = 1; d <= 3 * YEAR; d++) t.advance(day + d);
    const l = all.filter(e => e.kind === 'left empty' && ids.has(e.to));
    assert.ok(l.length <= 3, `${l.length} in world ${seed}`);
    assert.equal(new Set(l.map(e => e.to)).size, l.length);
    for (const n of t.again.towns) {
      const N = t.s.nodes[n.id];
      assert.ok(N.folk >= 0);
      if (N.again?.since != null) assert.equal(N.again.lots.length, N.houses);
    }
    assert.ok(Number.isFinite(t.purses.all));
  }
});

test('now and then a world begins with a town of several parts, and some with one where nobody has gone back', () => {
  let parts = 0,
    bare = 0,
    city = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const { t } = world(seed);
    for (const n of t.again.towns) {
      const A = t.s.nodes[n.id].again;
      if (A?.since != null && new Set(A.wards.map(w => w.from)).size > 1) parts++;
      if (t.again.bare(t.s.nodes[n.id])) bare++;
    }
    for (const n of t.set.nodes) if (n.kind === 'city' && t.s.nodes[n.id].came?.length) city++;
  }
  assert.ok(parts > 0 && parts < 15, `${parts} of 60 have a town of several styles`);
  assert.ok(bare > 5 && bare < 40, `${bare}`);
  assert.ok(city < 15, `${city}`);
});

test('everybody in such a town belongs to one of its parts, lives in a house of it with their own, and some of those who left are on the road', () => {
  let seen = 0;
  for (let seed = 1; seed <= 90 && seen < 3; seed++) {
    const { t } = world(seed);
    // several parts in one town are the exception: others move in with those who came first
    for (const { id } of t.again.towns) {
      const N = t.s.nodes[id],
        A = N.again;
      if (A?.since == null || A.wards.length > 1 || !A.fell.length) continue;
      A.wards.push({
        ...A.wards[0],
        id: A.next,
        from: A.wards[0].from === 'saltwick' ? 'hartholm' : 'saltwick',
        head: 'Hild',
        n: 6,
      });
      A.lots.push([A.next++, A.since + 9]);
      A.fell.shift();
      N.houses = A.lots.length;
      N.folk += 6;
    }
    const set = realm(0, 1).set,
      day = Math.floor(t.day),
      w = new World(set, seed, null, day - 130);
    w.advance(day);
    for (const id of Object.keys(set.places))
      if (t.book('sand:' + id)) w.share(id, () => t.book('sand:' + id));
    const left = [];
    w.tells = { leaves: (p, place, why) => left.push(why), comes: () => null, hurt() {}, dies() {} };
    const id = Object.keys(w.books).find(
      id => t.s.nodes['sand:' + id].again?.wards.length > 1 && t.s.nodes['sand:' + id].again.since != null,
    );
    if (!id) continue;
    seen++;
    const N = t.s.nodes['sand:' + id],
      { again: A } = N,
      right = () => {
        for (const p of w.at(id)) {
          assert.equal(A.lots[p.house]?.[0], p.ward, `${p.name} of ${seed}`);
          const o = w.s.people[p.partner];
          if (o) assert.equal(o.house, p.house);
        }
      };
    right();
    assert.ok(new Set(w.at(id).map(p => p.came)).size > 1);
    // some come and some go, and it stays so
    N.folk += 7;
    w.advance(day + 1);
    right();
    N.folk -= 9;
    w.advance(day + 2);
    right();
    Object.assign(N, { folk: 0, again: { ...A, last: day + 2, since: null, lots: [], wards: [] } });
    w.advance(day + 3);
    assert.equal(w.at(id).length, 0);
    assert.ok(left.includes('left empty'));
    N.folk = 2; // somebody looks in
    w.advance(day + 4);
    assert.equal(w.at(id).length, 0);
  }
  assert.ok(seen > 1, `${seen}`);
});

test('the parts of a city lie together, are the same every time, and grow when a town is given up', () => {
  const line = Array.from({ length: 12 }, (_, i) => [200 * Math.cos((i * Math.PI) / 6), 200 * Math.sin((i * Math.PI) / 6)]), // prettier-ignore
    site = { plan: { line } },
    nodes = ['a', 'bb', 'ccc', 'dddd'].map(id => ({ id, name: 'N' + id })),
    houses = Array.from({ length: 900 }, (_, i) => ({ id: i, kind: 'house', state: 'stands', at: i % 3 ? 250 : 100, mid: [((i * 37) % 380) - 190, ((i * 91) % 380) - 190] })), // prettier-ignore
    of = P => houses.map(h => P.of(h)?.from ?? ''),
    seeds = Array.from({ length: 400 }, (_, i) => (i * 0.6180339) % 1),
    many = seeds.map(s => new Parts(site, s, { nodes }).list.length),
    seed = seeds[many.findIndex(n => n > 0)],
    b = of(new Parts(site, seed, { nodes }));
  assert.deepEqual(b, of(new Parts(site, seed, { nodes })));
  assert.ok(new Set(b).size > 1);
  const mixed = many.filter(Boolean).length / seeds.length;
  assert.ok(
    mixed > 0.05 && mixed < 0.22,
    `${mixed} of all cities have people of another sort living together`,
  );
  assert.ok(
    houses.every((h, i) => !b[i] || h.at > 186),
    'whoever never left builds as ever',
  );
  const c = of(new Parts(site, seed, { nodes, came: [{ from: 'x', name: 'X', day: 320, n: 20 }] })),
    n = c.filter(v => v === 'x').length;
  assert.ok(n > 2 && n < 120, `${n}`);
  assert.ok(
    c.every((v, i) => v === 'x' || v === b[i]),
    'the others stay who they are',
  );
});
