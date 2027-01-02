// The people of the towns (js/countryfolk.js): the same somebodies wherever anybody asks about them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { World } = await import('base/world.js'),
  { Clock } = await import('base/clock.js'),
  { net } = await import('hinterland/js/roads.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { Countryfolk } = await import('hinterland/js/countryfolk.js'),
  set = net();
function begin(seed = 7, day = 300) {
  const trade = new Trade(set, new Ledger({}), seed, null, day - 60),
    g = { roads: { trade } },
    C = new Countryfolk(g),
    world = new World(realm(0, 1).set, seed, null, day - 130);
  C.joins(world, 'sand:0,1', { list: [], fray: new Map() });
  trade.residents.add('towns', C.residents);
  trade.advance(day);
  world.advance(day);
  for (const id in world.s.places)
    if (trade.book('sand:' + id)) world.share(id, () => trade.book('sand:' + id));
  const clock = new Clock([{ hour: d => trade.advance(d) }, { hour: d => world.advance(d) }]);
  clock.begin(day);
  return {
    trade,
    C,
    world,
    clock,
    R: trade.residents,
    town: Object.keys(world.books).find(id => world.at(id).length > 20),
  };
}
test('everybody in a town can be asked for by name, and what they are given goes where they live', () => {
  const { trade, world, R, town } = begin(),
    node = 'sand:' + town,
    l = R.at(node);
  assert.ok(l.length > 12);
  assert.equal(new Set(l.map(p => p.id)).size, l.length);
  const [p] = l,
    had = trade.purses.of(node);
  assert.equal(world.s.people[p.id.split('#')[1]].name, p.name);
  assert.equal(p.node, node);
  assert.ok(p.coin >= 0 && p.bread >= 0 && p.house);
  p.coin -= 1;
  assert.ok(Math.abs(trade.purses.of(node) - (had - 1)) < 1e-9);
});
test('whoever is killed is remembered by their own, and whoever goes away is the same person where they come to', () => {
  const { trade, C, world, R, town, clock } = begin(),
    node = 'sand:' + town,
    wed = world.at(town).find(p => p.partner && world.who(p.partner)?.home === town),
    widow = world.who(wed.partner),
    { name } = wed;
  world.strike(wed, 2);
  assert.ok(wed.dead);
  assert.ok(trade.lives.own(C.mind(world, widow)).some(m => m.thing === name && m.did === 'buried'));
  assert.ok(!R.person(C.mind(world, wed)));
  const p = R.at(node).find(q => q.free),
    was = p.name,
    folk = trade.s.nodes[node].folk;
  trade.lives.happened({ who: [p.id], thing: 'the fire', did: 'ran', danger: 0.8 });
  p.gone = 'work';
  assert.ok(trade.s.road.some(m => m.folk[0].name === was));
  clock.advance(303);
  assert.ok(trade.s.nodes[node].folk < folk);
  const m = trade.s.road.find(m => m.folk[0].name === was);
  if (m)
    assert.ok(
      trade.lives.own(m.folk[0].mind).some(m => m.thing === 'the fire'),
      'and remembers it on the road',
    );
});
test('some of those who went away from one town come to live in another', () => {
  const { trade, world, clock } = begin(9),
    names = new Set();
  let came = 0;
  const { onNote } = trade.ledger;
  void onNote;
  const comes = world.tells.comes;
  world.tells.comes = (id, most) => {
    const l = comes(id, most);
    for (const o of l ?? []) (came++, names.add(o.name));
    return l;
  };
  clock.advance(420);
  assert.ok(came > 0, `${came} came, ${trade.s.road.length} on the road`);
  for (const n of names) assert.ok(typeof n === 'string' && n.length > 1);
});
