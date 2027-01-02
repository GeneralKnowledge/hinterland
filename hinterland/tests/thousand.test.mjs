// The city's thousand (js/thousand.js): nobody costs anything until something happens to them, and from then on they are somebody.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand, AGAIN } = await import('hinterland/js/thousand.js'),
  { residents } = await import('hinterland/js/residents.js'),
  { Panic } = await import('hinterland/js/panic.js'),
  set = net();
const world = (seed = 4) => {
  const trade = new Trade(set, new Ledger({}), seed, null, 60);
  const T = new Thousand({
    name: 'meridian',
    trade: () => trade,
    called: q => `N${Math.floor(1e6 * q(5))}${q(6) < 0.5 ? 'a' : 'o'}`,
  });
  residents({ st: { bag: {} }, cities: [{ name: 'meridian', side: trade.s.nodes.meridian.side, thousand: T }] }, trade); // prettier-ignore
  return { trade, T, all: () => trade.purses.all };
};
test('somebody is written down only once something has happened to them, and with what the city had for them', () => {
  const { trade, T, all } = world(),
    id = T.mind(700),
    had = all(),
    o = T.of(id);
  assert.ok(o.name && o.coin > 0 && o.bread > 0);
  assert.deepEqual(T.of(id), o);
  assert.equal(Object.keys(T.s.homes).length, 0);
  T.pay(id, -1);
  assert.equal(Object.keys(T.s.homes).length, 1);
  assert.ok(Math.abs(T.of(id).coin - (o.coin - 1)) < 1e-9);
  assert.ok(Math.abs(all() - (had - 1)) < 1e-9, 'only what was taken is gone');
  for (const k of T.family(700)) assert.equal(T.of(T.mind(k)).coin, T.of(id).coin, 'one household');
  for (let d = 61; d < 90; d++) T.goesOn(d);
  assert.ok(Math.abs(all() - (had - 1)) < 1e-6, 'coin goes round, and none is made');
  assert.ok(trade.s.nodes.meridian.coin >= 0);
});
test('whoever is killed stays dead and is missed; whoever comes after them is somebody else', () => {
  const { trade, T } = world(),
    i = [...Array(300).keys()].map(k => 660 + k).find(k => T.family(k).length > 1),
    id = T.mind(i),
    was = T.of(id),
    kin = T.family(i).filter(k => k !== i),
    folk = trade.s.nodes.meridian.folk;
  T.dies(i, 'violence', 'you');
  assert.equal(T.of(id), null);
  assert.equal(trade.s.nodes.meridian.folk, folk - 1);
  assert.ok(kin.every(k => trade.lives.own(T.mind(k)).some(m => m.thing === was.name)));
  let d = 61;
  for (; d < 60 + AGAIN; d++) T.goesOn(d);
  assert.equal(T.of(id), null);
  for (; d < 400 && T.who(i) === null; d++) T.goesOn(d);
  assert.equal(T.of(id), null, 'the dead do not come back');
  const next = T.of(T.mind(i));
  assert.ok(next && T.mind(i) !== id, 'somebody else has the place');
  assert.ok(!kin.includes(T.at(id)));
});
test('far down the street they run from it, to a door that lies away from it, and come back when it is quiet', () => {
  const p = new Panic({
      way: (a, b) => ({
        L: [[a.x, a.z, b.x, b.z, 0, Math.hypot(a.x - b.x, a.z - b.z) || 0.1, 0, 0]],
        long: Math.hypot(a.x - b.x, a.z - b.z) || 0.1,
      }),
      doors: () =>
        Array.from({ length: 200 }, (_, i) => ({ x: (i % 20) * 9 - 90, z: Math.floor(i / 20) * 14 - 70 })),
      up: () => 0,
      secs: 2100,
    }),
    folk = Array.from({ length: 80 }, (_, i) => ({
      p: { id: i + 1, born: -30 },
      home: { i },
      at: [(i % 10) * 6 - 27, Math.floor(i / 10) * 8 - 28],
    })),
    ran = new Set(),
    hid = new Set();
  let further = 0;
  for (let t = 0; t < 400; t += 0.1) {
    p.begin(10 + t / 2100);
    if (Math.abs(t - 1) < 0.05) p.scares(0, 0);
    for (const m of folk) {
      const o = { x: m.at[0], z: m.at[1], y: 0, act: 'idle-a', go: 0 };
      if (!p.takes(m, o, 0, false)) hid.add(m);
      else if (o.go > 2.5) ran.add(m);
      if (t > 8 && t < 8.1 && p.of.has(m)) further += Math.hypot(o.x, o.z) - Math.hypot(...m.at);
    }
  }
  assert.ok(ran.size > 45, `${ran.size} ran`);
  assert.ok(hid.size > 40, `${hid.size} hid`);
  assert.ok(further > 0, 'away from it');
  assert.ok(p.quiet, 'and it was over some time');
});
test('whoever goes away for good can begin anew on a farm', async () => {
  const { sites } = await import('hinterland/js/steading.js'),
    { Farms } = await import('hinterland/js/homesteads/life.js'),
    { trade, T } = world(),
    f = new Farms(sites, () => trade);
  f.begin(4, 60);
  trade.residents.road.length = 0;
  for (let i = 700; i < 712; i++) T.goes(T.mind(i), 'work');
  const names = trade.residents.road.map(m => m.folk[0].name);
  assert.ok(
    trade.residents.road.every(m => [0, 1].includes(m.folk[0].sex)),
    'as everybody writes it',
  );
  for (let d = 61; d < 110; d++) {
    for (const o of sites) trade.s.nodes[o.id].folk += 1;
    trade.advance(d);
    f.advance(d);
  }
  assert.ok(sites.flatMap(o => f.s.at[o.id].homes.flatMap(h => h.folk)).some(p => names.includes(p.name)));
});
// Years of one city, with nothing else of the game.
const years = (T, trade, from, to, each) => {
  const step = trade.s.t / trade.day;
  for (let d = from; d <= to; d++) {
    trade.s.t = d * step;
    T.goesOn(d);
    each?.(d);
  }
};
const whole = T => {
  const seen = new Map(),
    { houses: H } = T;
  for (const [id, h] of Object.entries(T.hold.homes)) {
    assert.ok(h.f.length, 'no house without people');
    for (const p of h.f) {
      assert.ok(!seen.has(p), `${p} lives in two houses`);
      seen.set(p, +id);
      assert.equal(H.of.get(p), +id);
    }
    for (const p of h.w ?? []) assert.ok(h.f.includes(p), 'the two who are married live together');
  }
  for (let i = 0; i < 1000; i++) {
    const p = T.who(i);
    if (p) assert.equal(T.place(p), i, 'one place each');
  }
  return seen;
};
test('in twelve years children grow up, work, marry and have houses and shops of their own, and nobody is ever somebody else', () => {
  const { trade, T } = world(7),
    { houses: H } = T;
  trade.s.t = (trade.s.t / trade.day) * 300;
  void T.hold;
  const kids = [...H.of.keys()].filter(p => H.age(p) < 14),
    born = Object.fromEntries([...H.of.keys()].map(p => [p, [H.person(p).name, H.person(p).born]])),
    had = new Set(),
    deeds = [];
  trade.ledger.hears('test', e => deeds.push(e));
  years(T, trade, 301, 300 + 12 * 96, d => {
    for (const [p] of H.of) {
      const q = H.person(p);
      if (born[p]) assert.deepEqual([q.name, q.born], born[p], 'the same name and age all their life');
      else born[p] = [q.name, q.born];
      had.add(p);
    }
    if (d % 96 === 0) whole(T);
  });
  // of those who are old enough by then: the smallest are not seventeen yet
  const due = kids.filter(p => 300 + 12 * 96 - born[p][1] >= 17 * 96),
    grown = due.filter(p => H.has(p));
  assert.ok(grown.length > due.length / 2, `${grown.length} of ${due.length} are grown and still there`);
  assert.ok(grown.filter(p => T.place(p) >= 0).length > 30, 'they work');
  assert.ok(grown.filter(p => H.wed(p)).length > 10, 'and marry');
  const passed = deeds.filter(e => e.kind === 'took over the shop');
  assert.ok(new Set(passed.map(e => e.as)).size >= 3, 'not always the same kind of heir');
  assert.ok(deeds.some(e => e.kind === 'closed the shop') && deeds.some(e => e.kind === 'opened a shop'));
  for (const i in T.s.shops) if (T.s.shops[i].shut === undefined) assert.ok(T.who(+i), 'an open shop has somebody in it'); // prettier-ignore
  const own = T.shops.owned();
  assert.equal(new Set(own.map(([k]) => k)).size, own.length, 'nothing is in two hands');
  for (const [, id] of own) assert.ok(T.ref(id), 'and nobody who is dead has a shop');
  const said = own.flatMap(([k]) => [0, 3, 6, 9].map(n => T.shops.says({ i: +k.split(':')[1] }, n))).filter(Boolean); // prettier-ignore
  assert.ok(said.length > 20 && !said.some(t => /undefined|null|NaN/.test(t)), said.find(t => /undefined|null|NaN/.test(t))); // prettier-ignore
});
test('a city read back goes on as if it had never been put away', () => {
  const one = world(5),
    two = world(5);
  years(one.T, one.trade, 61, 260);
  years(two.T, two.trade, 61, 150);
  two.trade.s = JSON.parse(JSON.stringify(two.trade.s));
  // the book of what happened to whom hangs on the same saved state
  const again = new Thousand({ name: 'meridian', trade: () => two.trade, called: two.T.called });
  // and whoever asks for somebody by name asks the one that has been read back
  residents({ st: { bag: {} }, cities: [{ name: 'meridian', side: two.trade.s.nodes.meridian.side, thousand: again }] }, two.trade); // prettier-ignore
  years(again, two.trade, 151, 260);
  assert.equal(JSON.stringify(two.trade.s.thousand), JSON.stringify(one.trade.s.thousand));
});
test('whoever is away for years comes back to the same family', () => {
  const { trade, T } = world(6),
    { houses: H } = T;
  void T.hold;
  const p = [...H.of.keys()].find(p => H.wed(p) && T.place(p) >= 700 && T.place(p) < 980),
    w = H.wed(p),
    id = T.id(p),
    self = T.self(id);
  assert.equal(self.kin[T.id(w)], 'wed');
  trade.lives.hails(id, { home: 'meridian', was: id, name: H.person(p).name, kin: { [T.id(w)]: ['wed', H.person(w).name] } }); // prettier-ignore
  H.gone(p);
  assert.equal(T.of(id), null);
  assert.equal(T.takes({ was: id, coin: 3, name: 'Old', age: 50, sex: self.sex, hues: self.hues }), id);
  assert.equal(H.wed(p), w);
  assert.equal(H.house(p), H.house(w));
  assert.equal(T.takes({ was: id, coin: 3, name: 'Old', age: 50 }), null, 'nobody is there twice');
});
