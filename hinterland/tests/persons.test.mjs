// Nobody becomes a number by going from one part of the game into another (base/residents.js, tools/persons.mjs, tools/returns.mjs).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { World } = await import('base/world.js'),
  { Clock } = await import('base/clock.js'),
  { Memory, word } = await import('base/memory.js'),
  { net } = await import('hinterland/js/roads.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { Countryfolk } = await import('hinterland/js/countryfolk.js'),
  set = net(),
  LAND = 'sand:0,1';
function begin(seed = 7, day = 300) {
  const trade = new Trade(set, new Ledger({}), seed, null, day - 60),
    C = new Countryfolk({ roads: { trade } }),
    world = new World(realm(0, 1).set, seed, null, day - 130);
  C.joins(world, LAND, { list: [], fray: new Map() });
  trade.residents.add('towns', C.residents);
  trade.advance(day);
  world.advance(day);
  for (const id in world.s.places)
    if (trade.book('sand:' + id)) world.share(id, () => trade.book('sand:' + id));
  const clock = new Clock([{ hour: d => trade.advance(d) }, { hour: d => world.advance(d) }]);
  clock.begin(day);
  const town = Object.keys(world.books).find(id => world.at(id).length > 20),
    wed = world.at(town).find(p => p.partner && p.job !== 'leader' && world.who(p.partner)?.home === town),
    R = trade.residents;
  return { trade, C, world, clock, R, town, node: 'sand:' + town, wed, p: R.person(C.mind(world, wed)) };
}

test('whoever comes home from the wild is the same one, to everybody, and is counted once', () => {
  const { trade, C, world, R, town, node, wed, p } = begin(),
    L = trade.lives,
    many = world.at(town).length,
    spouse = C.mind(world, world.who(wed.partner)),
    kids = world.at(town).filter(o => o.parents.includes(wed.id)),
    { id, name } = p;
  L.learns(id, 'smith', 0.4);
  const m = trade.bands.fetches(p, 'hungry');
  assert.equal(world.at(town).length, many - 1);
  assert.ok(p.gone);
  assert.deepEqual([L.past(m.i).home, L.past(m.i).was, L.past(m.i).kin[spouse][0]], [node, id, 'wed']);
  assert.ok(
    L.own(spouse).some(o => o.thing === name),
    'who stayed remembers it',
  );
  L.happened({ who: [m.i], thing: 'the bear', did: 'stood', danger: 0.9 });
  L.happened({ who: [spouse], thing: m.i, did: 'held', good: 0.4 });
  const q = trade.bands.back(m);
  assert.deepEqual([q.id, q.name, q.node], [id, name, node]);
  assert.equal(world.at(town).length, many);
  const back = world.s.people[wed.id];
  assert.equal(back.partner, world.who(wed.partner)?.id ?? back.partner);
  assert.equal(world.s.people[back.partner].partner, back.id);
  for (const k of kids) assert.ok(k.parents.includes(back.id));
  assert.ok(L.own(id).some(o => o.thing === 'the bear'));
  assert.ok(
    L.own(spouse).some(o => o.thing === id),
    'what was between them while they were away is about the same person',
  );
  assert.equal(L.knows(id).smith, 0.4);
  assert.equal(L.past(m.i), undefined);
  assert.equal(R.kin.length, 1);
});
test('whoever they were married to may have found somebody else, or be dead, and then that is so', () => {
  const { trade, world, town, wed, p } = begin(),
    other = world.at(town).find(o => !o.partner && o.id !== wed.id && world.age(o) > 18),
    w = world.who(wed.partner),
    m = trade.bands.fetches(p, 'hungry');
  ((w.partner = other.id), (other.partner = w.id));
  trade.bands.back(m);
  assert.equal(world.s.people[wed.id].partner, null);
  assert.equal(w.partner, other.id);
  const b = begin(8),
    widow = b.world.who(b.wed.partner),
    n = b.trade.bands.fetches(b.p, 'hungry');
  b.world.strike(widow, 2);
  const q = b.trade.bands.back(n);
  assert.equal(b.world.s.people[b.wed.id].partner, null);
  assert.equal(
    b.R.whose(q.id).find(k => k.is === 'wed').p,
    undefined,
    'their name is still known, and that they are not there',
  );
});
test('a town nobody lives in any more takes nobody in: they stay somebody, on the road', () => {
  const { trade, world, town, p } = begin(),
    { name } = p,
    m = trade.bands.fetches(p, 'hungry');
  world.takes = () => null;
  void town;
  assert.equal(trade.bands.back(m), null);
  const on = trade.s.road.find(o => o.folk[0].name === name);
  assert.ok(on && trade.lives.past(on.folk[0].mind).was === p.id);
});
test('the levy takes people who are somebody; who falls is buried by their own and counted once', () => {
  const { trade, world, town, node, R } = begin(),
    many = world.at(town).length,
    men = R.at(node)
      .filter(q => q.adult && q.free)
      .slice(0, 3),
    names = men.map(q => q.name),
    p = {
      id: 'x',
      side: trade.s.nodes[node].side,
      kind: 'levy',
      to: node,
      x: 0,
      z: 0,
      men: [],
      took: { [node]: 3 },
    };
  for (const q of men) {
    const m = trade.man(1, { levy: node, n: q.name });
    R.lets(q, m.i, 'levy');
    p.men.push(m);
  }
  assert.equal(world.at(town).length, many - 3);
  p.men[0].hp = 0;
  trade.s.parties.push(p);
  trade.musters.home(p, node);
  assert.equal(world.at(town).length, many - 1);
  const there = R.at(node).map(q => q.name);
  assert.ok(there.includes(names[1]) && there.includes(names[2]) && !there.includes(names[0]));
  assert.equal(trade.ledger.s.deeds.findLast(e => e.kind === 'did not come home').name, names[0]);
});
test('a family that goes by the road is a family where it comes to, and it is all kept with the world', () => {
  const { trade, world, R, C, town, wed } = begin(),
    w = world.who(wed.partner),
    other = Object.keys(world.books).find(id => id !== town && world.at(id).length),
    folk = [wed, w].map(p => ({ name: p.name, age: world.age(p), mind: C.mind(world, p) })),
    m = R.leaves({ from: 'sand:' + town, why: 'hunger', folk });
  for (const p of [wed, w]) p.home = null;
  const kept = new Memory(JSON.parse(JSON.stringify(trade.lives.s)));
  assert.deepEqual(kept.past(m.folk[0].mind), trade.lives.past(m.folk[0].mind));
  assert.equal(kept.past(m.folk[0].mind).kin[m.folk[1].mind][0], 'wed');
  const [a, b] = m.folk.map(q => R.enters(q.mind, 'sand:' + other, { name: q.name }));
  assert.equal(R.whose(b.id).find(k => k.is === 'wed').id, a.id);
  const n = id => world.s.people[id.split('#')[1]];
  assert.equal(n(a.id).partner, n(b.id).id);
});
test('what is said aloud of a fear never holds a number out of the book', () => {
  for (const id of [57, 'p12', 'farm:7', 'sand:0,1#2052', 'road:41:0', 'port:saltwick:3'])
    assert.equal(word(id), 'somebody');
  for (const t of ['wolf', 'the dark', 'a letter from Othor']) assert.equal(word(t), t);
});
test('whoever goes wild from a harbour or from the huts before a gate is out there, and not on the road as well', () => {
  let ports = 0,
    huts = 0;
  for (let seed = 1; seed < 9 && !(ports && huts); seed++) {
    const t = new Trade(set, new Ledger({}), seed, null, 200),
      R = t.residents;
    t.advance(240);
    for (const id of set.ports.map(p => p.node)) {
      const p = (R.at(id) ?? []).find(q => q.free && q.adult),
        on = R.road.length,
        { folk } = t.s.nodes[id];
      if (!p) continue;
      const m = t.bands.fetches(p, 'hungry');
      assert.equal(R.road.length, on);
      assert.equal(t.s.nodes[id].folk, folk - 1);
      assert.ok(!R.at(id).some(q => q.id === p.id), 'they are not at home as well');
      assert.equal(t.bands.back(m).id, p.id);
      assert.equal(t.s.nodes[id].folk, folk);
      ports++;
    }
    for (const G of Object.values(t.gates)) {
      const h = G.homes.find(h => G.grown(h).length > 1);
      if (!h) continue;
      const [p, q] = G.grown(h),
        on = R.road.length;
      G.goes(G.mind(p), 'wild');
      assert.equal(R.road.length, on);
      assert.ok(!G.find(G.mind(p)) && G.find(G.mind(q)), 'the others of the hut stay');
      huts++;
    }
  }
  assert.ok(ports && huts, `${ports} of a harbour, ${huts} of a hut`);
});
test('who comes home to a place where nobody lives any more goes on, and is not one of a number', () => {
  const g = begin(),
    { trade, R, p, node } = g,
    { name } = p;
  R.lets(p, 999005, 'wild');
  const at = R.at;
  R.at = n => (n === node ? [] : at.call(R, n)); // everybody has fled
  const takes = R.from.map(f => [f.at, f.at.takes]);
  for (const [o] of takes) o.takes = () => null;
  const folk = trade.s.nodes[node].folk;
  assert.equal(R.enters(999005, node, { name }), null);
  R.at = at;
  for (const [o, f] of takes) o.takes = f;
  assert.equal(trade.s.nodes[node].folk, folk);
  assert.ok(trade.s.road.some(o => o.folk.some(q => q.name === name && trade.lives.past(q.mind))));
});
