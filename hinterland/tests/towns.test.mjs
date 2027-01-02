// The towns that both the roads (base/trade.js) and the country round them (base/world.js) know, in the land as Hinterland has it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/lands.js'); // before the forest: it says where there is any
const { World, YEAR } = await import('base/world.js'),
  { shire } = await import('weald/js/shire.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const FROM = 300,
  LANDS = [
    ['wood:', shire(-1, 1).set],
    ['sand:', realm(0, 1).set],
  ];
// The roads, and one of the lands beside them with its towns opened to them, as base/realms.js does it.
const both = (seed, [land, set], day = FROM) => {
  const trade = new Trade(net(), new Ledger(), seed, null, FROM - 60);
  trade.advance(day);
  const world = new World(set, seed, null, day - 130);
  world.advance(day);
  const towns = Object.keys(set.places).filter(id => trade.book(land + id));
  for (const id of towns) world.share(id, () => trade.book(land + id));
  return { trade, world, towns, N: id => trade.s.nodes[land + id] };
};
const same = ({ world, towns, N }, when) => {
  for (const id of towns) {
    const q = world.s.places[id],
      n = N(id);
    assert.equal(world.at(id).length, Math.round(n.folk), `${id} ${when}: people`);
    assert.equal(!!q.folk, n.folk >= 0.5, `${id} ${when}: whether anybody lives there`);
    assert.deepEqual([q.houses, q.burnt, q.hunger], [n.houses, n.burnt, n.hunger], `${id} ${when}`);
    if ('grain' in world.books[id]().stock)
      assert.ok(Math.abs(q.stock.grain * 0.11 - n.stock.food) < 1e-6, `${id} ${when}: food`);
  }
};

for (const land of LANDS)
  test(`${land[0]} a town has one count of people, houses and food, whoever asks`, () => {
    for (const seed of [5, 11]) {
      const o = both(seed, land);
      assert.ok(o.towns.length > 3);
      same(o, 'at first');
      for (let d = FROM + 1; d < FROM + 1.5 * YEAR; d++) {
        o.trade.advance(d);
        o.world.advance(d);
        same(o, `day ${d}`);
      }
    }
  });
test('what happens in the streets is known on the roads, and the other way round', () => {
  const o = both(5, LANDS[0]),
    id = o.towns.find(
      k => 'grain' in o.world.books[k]().stock && o.N(k).folk > 20 && o.world.at(k).length > 20,
    ),
    was = o.N(id).folk;
  o.world.s.places[id].stock.grain -= 50;
  same(o, 'after a theft');
  for (const p of o.world.at(id).slice(0, 3)) o.world.strike(p, 5);
  o.world.advance(FROM + 1);
  const came = o.world.at(id).length - (Math.round(was) - 3); // somebody may have moved in on the same day
  assert.ok(came >= -1 && came < 4 && Math.abs(o.N(id).folk - was + 3 - came) < 1, 'three were killed');
  o.N(id).houses -= 2;
  o.N(id).burnt += 2;
  o.N(id).folk -= 9;
  o.world.advance(FROM + 2);
  same(o, 'after a fire');
  o.N(id).folk = 0;
  o.world.advance(FROM + 3);
  assert.equal(o.world.s.places[id].folk, null);
  o.N(id).folk = 14;
  o.world.advance(FROM + 4);
  assert.equal(o.world.at(id).length, 14);
});
test('a town fares much the same whether somebody is near it or not', () => {
  const sum = { near: 0, far: 0 };
  for (const seed of [1, 2, 3, 4, 5, 8, 13, 21, 34]) {
    // four worlds were too few: one town that goes another way weighed too much
    const o = both(seed, LANDS[0]),
      alone = new Trade(net(), new Ledger(), seed, null, FROM - 60);
    for (let d = FROM + 1; d <= FROM + YEAR; d++) {
      o.trade.advance(d);
      o.world.advance(d);
    }
    alone.advance(FROM + YEAR);
    for (const id of o.towns) {
      sum.near += o.N(id).folk;
      sum.far += alone.s.nodes['wood:' + id].folk;
    }
  }
  assert.ok(
    Math.abs(sum.near / sum.far - 1) < 0.2, // without a world of its own a town has no healer and no cures, and loses a few more to a fever
    `${Math.round(sum.near)} near, ${Math.round(sum.far)} far`,
  );
});

test('a band whose last member fell in one fight does not go into the next', () => {
  // seeds near which it happened, with somebody standing by a village so that strangers come past
  const { set } = shire(-2, 1),
    [x, z] = Object.values(set.places)[2].at;
  for (const n of [218, 318, 418]) {
    const w = new World(set, n * 7919, null, 170);
    for (let d = 170; d < 300; d += 3) {
      w.toward = [x + 60, z + 60];
      w.advance(d);
    }
  }
});
test('whoever finds no house stays at the edge, and in years that edge becomes part of the place, or is torn down', () => {
  const seen = {},
    all = ['hut built', 'grew', 'torn down', 'joined the city'],
    set = net(),
    towns = set.nodes.filter(n => n.kind === 'town' && !n.lone),
    cities = set.nodes.filter(n => n.kind === 'city');
  // some of it is rare: on to the next world until each has been seen
  for (const seed of [2, 6, 1, 3, 4, 5, 7, 8]) {
    if (all.every(k => seen[k])) break;
    const ledger = new Ledger(),
      note = ledger.note.bind(ledger),
      t = new Trade(set, ledger, seed, null, FROM - 60);
    ledger.note = (kind, ...a) => ((seen[kind] = (seen[kind] ?? 0) + 1), note(kind, ...a));
    for (let d = FROM - 50; d < FROM + 5 * YEAR; d += 10) {
      t.advance(d);
      for (const n of towns) {
        const N = t.s.nodes[n.id];
        assert.ok(
          N.huts >= 0 && N.more + N.huts <= n.out,
          `${n.id}: ${N.huts} huts and ${N.more} of ${n.out} spots built`,
        );
        assert.ok(N.houses + N.burnt <= n.plots + N.more, `${n.id}: more houses than spots`);
      }
      for (const n of cities) {
        const o = t.outside(n.id);
        assert.ok(o.folk >= 0 && o.huts >= 0 && o.folk < 3000);
      }
    }
  }
  for (const k of all) assert.ok(seen[k], k);
});
test('some villages have people at their edge or have grown before anybody walks into the world, and most of them keep it', () => {
  const set = net(),
    room = set.nodes.filter(n => n.kind === 'town' && n.out > 0 && !n.own);
  let first = 0,
    later = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const t = new Trade(set, new Ledger(), seed, null, FROM),
      count = () => {
        let k = 0;
        for (const n of room) {
          const N = t.s.nodes[n.id];
          assert.ok(N.more + N.huts <= n.out && N.houses <= n.plots + N.more, n.id);
          if (N.huts) assert.ok(N.since <= t.day, n.id); // or this very morning
          k += N.more + N.huts > 0;
        }
        return k;
      },
      k = count();
    assert.ok(k > 0 && k < room.length, `world ${seed}: ${k} of ${room.length}`);
    first += k;
    t.advance(FROM + YEAR);
    later += count();
  }
  assert.ok(later >= first * 0.7, `${first} at first, ${later} after a year`);
});
