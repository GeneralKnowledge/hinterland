// The city's thousand (js/thousand.js): nobody costs anything until something happens to them, and from then on they are somebody.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand, AGAIN } = await import('hinterland/js/thousand.js'),
  { Panic } = await import('hinterland/js/panic.js'),
  set = net();
const world = (seed = 4) => {
  const trade = new Trade(set, new Ledger({}), seed, null, 60);
  const T = new Thousand({ name: 'meridian', trade: () => trade, door: i => (i * 7) % 260, called: q => `N${Math.floor(1e6 * q(5))}` });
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
  for (let d = 61; d < 60 + AGAIN; d++) T.goesOn(d);
  assert.equal(T.of(id), null);
  T.goesOn(62 + AGAIN);
  assert.equal(T.of(id), null, 'the dead do not come back');
  const next = T.of(T.mind(i));
  assert.ok(next && next.name !== was.name);
  assert.equal(trade.lives.own(T.mind(i)).length, 0, 'and it did not happen to them');
});
test('far down the street they run from it, to a door that lies away from it, and come back when it is quiet', () => {
  const p = new Panic({
      way: (a, b) => ({ L: [[a.x, a.z, b.x, b.z, 0, Math.hypot(a.x - b.x, a.z - b.z) || 0.1, 0, 0]], long: Math.hypot(a.x - b.x, a.z - b.z) || 0.1 }),
      doors: () => Array.from({ length: 200 }, (_, i) => ({ x: (i % 20) * 9 - 90, z: Math.floor(i / 20) * 14 - 70 })),
      up: () => 0,
      secs: 2100,
    }),
    folk = Array.from({ length: 80 }, (_, i) => ({ p: { id: i + 1, born: -30 }, home: { i }, at: [(i % 10) * 6 - 27, Math.floor(i / 10) * 8 - 28] })),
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
  assert.ok(trade.residents.road.every(m => [0, 1].includes(m.folk[0].sex)), 'as everybody writes it');
  for (let d = 61; d < 110; d++) {
    for (const o of sites) trade.s.nodes[o.id].folk += 1;
    trade.advance(d);
    f.advance(d);
  }
  assert.ok(sites.flatMap(o => f.s.at[o.id].homes.flatMap(h => h.folk)).some(p => names.includes(p.name)));
});
