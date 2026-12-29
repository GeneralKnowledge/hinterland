// Coin that goes round (base/purses.js): a cart is paid with what a place has, robbers get it, and nobody makes any.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');
const world = seed => {
  const t = new Trade(net(), new Ledger({}), seed, null, 200);
  return t;
};
test('no coin is made in two years of trade and farming, and little is lost with those who die alone', () => {
  const t = world(4),
    f = new Farms(sites, () => t);
  t.advance(201);
  f.begin(4, 201);
  const there = () =>
      t.purses.all +
      sites.reduce((n, o) => n + f.s.at[o.id].purse + f.s.at[o.id].homes.reduce((a, h) => a + h.coin, 0), 0) +
      t.residents.road.reduce((n, m) => n + m.coin, 0),
    was = there();
  for (let d = 202; d <= 201 + 192; d++) {
    t.advance(d);
    f.advance(d);
    assert.ok(there() < was + 1, `day ${d}: ${there()} of ${was}`);
  }
  assert.ok(there() > was * 0.95);
  for (const n of t.set.nodes) assert.ok(t.purses.of(n.id) >= 0, n.name);
  // and it does not all end up in one place
  for (const n of t.set.nodes) if (n.kind === 'city') assert.ok(t.purses.of(n.id) < was * 0.6);
});
test('a town pays for what it is brought with what it has, and whoever robs the cart gets that', () => {
  const t = world(4),
    { purses } = t,
    farm = t.set.nodes.find(n => n.kind === 'farm'),
    p = { from: farm.id, to: farm.to };
  t.s.nodes[farm.to].coin = 10;
  purses.sold(p, { food: 24 }, 0);
  assert.equal(p.coin, 10);
  assert.equal(purses.of(farm.to), 0);
  const gang = { load: {} };
  purses.won(gang, p);
  assert.equal(gang.coin, 10);
  assert.equal(p.coin, 0);
});
test('what a gang has is spent in the nearest town, and feeds them', () => {
  const t = world(4),
    [g] = t.s.gangs,
    loot = g.loot,
    all = t.purses.all;
  g.coin = 100;
  t.purses.dawn();
  assert.ok(g.coin < 100 && g.loot > loot);
  assert.ok(Math.abs(t.purses.all - all - 100) < 1e-6);
});
test('nobody buys from a farm without coin', () => {
  const t = world(9),
    f = new Farms(sites, () => t);
  t.advance(201);
  f.begin(9, 201);
  const o = sites[0],
    sold = [];
  f.onSold = (to, c, n) => to === o.node.to && sold.push(n);
  for (let d = 202; d < 260; d++) {
    t.advance(d);
    t.s.nodes[o.node.to].coin = 0;
    f.advance(d);
    t.s.nodes[o.node.to].coin = 0;
  }
  const poor = sold.length;
  for (let d = 260; d < 330; d++) {
    t.advance(d);
    t.s.nodes[o.node.to].coin = 500;
    f.advance(d);
  }
  assert.ok(sold.length > poor, `${poor} and ${sold.length}`);
});
