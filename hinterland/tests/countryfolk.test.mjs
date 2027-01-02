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
// Two parents, their two small ones and a grown one, who have to leave a house in the country, all at once.
function burnt({ trade, R }, node) {
  const folk = [['Ada', 1, 38], ['Ben', 0, 40], ['Cal', 0, 17], ['Dee', 1, 9], ['Eli', 0, 3]].map(([name, sex, age], i) => ({ name, sex, age, mind: 'hut:' + i })), // prettier-ignore
    is = (i, k) => (i < 2 && k < 2 ? 'wed' : k < 2 ? 'parent' : i < 2 ? 'child' : 'sibling');
  let there = true;
  R.add('huts', {
    at: n => (n === 'hut' ? (there ? folk.map(p => p.mind) : []) : null),
    of: id => (there && folk.some(p => p.mind === id) ? { name: folk[+id.slice(4)].name, node: 'hut', house: 'hut', coin: 1, bread: 1 } : null), // prettier-ignore
    self: id => (/^hut:/.test(id) && there ? { age: folk[+id.slice(4)].age, sex: folk[+id.slice(4)].sex, kin: Object.fromEntries(folk.filter(p => p.mind !== id).map(p => [p.mind, is(+id.slice(4), +p.mind.slice(4))])) } : null), // prettier-ignore
    houses: n => (n === 'hut' ? [{ coin: 10, folk }] : null),
    clears: () => (there = false),
  });
  trade.residents.flee('hut', node, 'raid');
  return folk.map(p => p.name);
}
const mine = (world, town) => world.at(town).filter(p => p.flock),
  names = l => l.map(p => p.name).sort();
test('a family burnt off its farm is one family in the town, and whoever of them looks for work does so with all the others', () => {
  const t = begin(),
    { world, trade, R, town, clock } = t,
    all = burnt(t, 'sand:' + town),
    l = mine(world, town);
  assert.deepEqual(names(l), all);
  assert.equal(new Set(l.map(p => p.flock.id)).size, 1);
  const by = n => l.find(p => p.name === n);
  assert.equal(by('Ada').partner, by('Ben').id);
  assert.ok(!R.person(t.C.mind(world, by('Dee'))).free, 'no child of theirs goes away alone');
  const n = trade.s.nodes['sand:' + town].folk;
  world.parts(by('Cal'), 'work');
  assert.equal(mine(world, town).length, 0);
  const m = trade.s.road.at(-1);
  assert.deepEqual(names(m.folk), all);
  clock.advance(302.5);
  assert.ok(trade.s.nodes['sand:' + town].folk < n + 1, 'and the town has as many fewer');
  // whoever wants one has room for one, unless they say that a family may come whole
  trade.s.road = [{ ...m, day: m.day - 3 }];
  const other = 'vale:bridgeend';
  assert.equal(R.comes(other, { most: 1 }), null);
  assert.deepEqual(names(R.comes(other, { most: 1, whole: 9 }).folk), all);
});
test('after some years a grown child of theirs may go alone, but who is at the head of them takes the small ones along', () => {
  const t = begin(),
    { world, town } = t;
  burnt(t, 'sand:' + town);
  for (const p of mine(world, town)) p.flock = { ...p.flock, day: p.flock.day - 2.5 * 96 };
  const by = n => mine(world, town).find(p => p.name === n);
  assert.deepEqual(names(world.family(by('Cal'))), ['Cal']);
  assert.deepEqual(names(world.family(by('Ada'))), ['Ada', 'Ben', 'Dee', 'Eli']);
});
test('a town that wanted one more has all of a family that keeps together, and sends none of them off again the same day', () => {
  const t = begin(),
    { world, trade, town, clock } = t,
    all = burnt(t, 'sand:' + town),
    other = Object.keys(world.books).find(id => id !== town && world.at(id).length > 10);
  world.parts(mine(world, town)[0], 'work');
  for (const m of trade.s.road) m.day -= 5;
  trade.s.road = trade.s.road.filter(m => m.flock);
  // nobody there is of an age to have a child, so that it has to be somebody from the road
  for (const p of world.at(other)) p.partner = null;
  for (const id in world.books) if (id !== other) for (const p of world.at(id)) p.partner = null;
  trade.s.nodes['sand:' + other].folk = world.at(other).length + 1;
  clock.advance(301.2);
  const at = Object.keys(world.books).filter(id => mine(world, id).length);
  assert.equal(at.length, 1);
  assert.deepEqual(names(mine(world, at[0])), all);
  assert.ok(Math.abs(trade.s.nodes['sand:' + at[0]].folk - world.at(at[0]).length) < 1.5);
});
