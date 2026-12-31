// What lies there and is worth having (base/lies.js), with nobody watching: whose it is, who comes for it, and that none of it comes from nowhere.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  begun = (seed, days = 12) => {
    const t = new Trade(set, new Ledger(), seed);
    t.advance(days);
    return t;
  },
  city = set.nodes.find(n => n.kind === 'city'),
  taken = t => t.ledger.deeds({ kind: 'taken up' }, 99),
  lies = (t, L) => t.lies.list.includes(L),
  // in the middle of the busiest kind of road: half way between two towns, far from the cities
  road = t => {
    const w = t.ways.map((_, i) => t.on(i, t.ways[i].long / 2)).filter(p => !t.lies.guarded({ x: p.x, z: p.z }));
    return w.sort((a, b) => t.lies.ways.people(a.x, a.z) - t.lies.ways.people(b.x, b.z))[0];
  }; // prettier-ignore

test('something of worth beside a road is gone within days, and in the deep wild it stays', () => {
  let gone = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const t = begun(seed),
      { x, z } = road(t),
      L = t.lies.leave(x, z, { goods: { wares: 6 }, of: 'you' }),
      far = t.lies.leave(9e4, 9e4, { goods: { wares: 6 }, of: 'you' });
    t.advance(t.day + 8);
    gone += !lies(t, L);
    assert.ok(lies(t, far));
  }
  assert.ok(gone >= 5, `${gone} of 6`);
});
test('it belongs to somebody for as long as they stand beside it', () => {
  const t = begun(2),
    { x, z } = road(t),
    L = t.lies.leave(x, z, { coin: 30, of: 'you' });
  t.you = { x, z };
  t.advance(t.day + 8);
  assert.ok(lies(t, L));
  t.you = null;
  t.advance(t.day + 12);
  assert.ok(!lies(t, L));
});
test('before a city the guards take it in, keep it for its owner, and after eight days it is the city’s', () => {
  const t = begun(3),
    { side } = t.s.nodes[city.id],
    L = t.lies.leave(city.x + 330, city.z, { goods: { iron: 5 }, coin: 10, of: 'you' });
  t.advance(t.day + 1.5);
  assert.ok(!lies(t, L));
  const K = t.lies.kept.find(k => k.of === 'you');
  assert.equal(K.coin, 10);
  assert.ok(taken(t).some(e => e.by === side && e.what === 'kept'));
  t.advance(K.day + 10);
  assert.ok(!t.lies.kept.includes(K));
});
test('what a town has lost goes home with its next cart, if the guards have it', () => {
  // a cart may be robbed on its way, or a war may come between; so in several lands
  const back = [4, 5, 6, 7].map(seed => {
    const t = begun(seed, 30),
      from = t.s.parties.find(p => p.kind === 'cart' && !p.homeward && t.node[p.to].kind === 'city');
    if (!from) return 0;
    t.lies.kept.push({ city: from.to, day: t.day, goods: { wares: 3 }, coin: 12, arms: 0, of: from.side, from: from.from }); // prettier-ignore
    t.advance(t.day + 7);
    return t.ledger.deeds({ kind: 'given back', to: from.from }).length;
  });
  assert.ok(back.filter(Boolean).length >= 2, back.join());
});
test('when none of them is left alive it all lies where they fell, and nothing is made or lost', () => {
  const t = begun(5, 20),
    p = t.s.parties.find(p => p.kind === 'cart' && !p.fight && Object.values(p.load).some(v => v > 2)),
    load = { ...p.load };
  p.coin = 17;
  const { x, z } = p;
  for (const m of p.men) m.hp = 0;
  t.advance(t.day + 1 / 96 + 1e-6);
  const L = t.lies.list.find(L => Math.hypot(L.x - x, L.z - z) < 1);
  assert.ok(L && L.cart && L.coin === 17);
  for (const k in load) if (load[k] > 0.05) assert.ok(Math.abs(L.goods[k] - load[k]) < 1e-6, k);
  const n = t.s.nodes[p.from],
    coin = t.s.nodes[p.from].coin;
  t.lies.taken(L, 'you');
  assert.equal(n.coin, coin);
  assert.ok(!lies(t, L));
});
test('taking it too soon is theft if somebody saw it, later it is not, and what robbers lost is nobody’s', () => {
  const t = begun(6),
    side = t.sides[0],
    home = set.nodes.find(n => n.kind === 'town' && t.s.nodes[n.id].side === side),
    leave = of => t.lies.leave(home.x + 60, home.z, { goods: { wares: 4 }, of }),
    scenes = () => t.s.scenes.length;
  let n = scenes();
  t.lies.taken(leave(side), 'you');
  assert.equal(scenes(), n + 1);
  assert.equal(taken(t)[0].what, 'stolen');
  const old = leave(side);
  old.day -= 3;
  n = scenes();
  t.lies.taken(old, 'you');
  assert.equal(scenes(), n);
  t.lies.taken(leave(t.s.gangs[0].id), 'you');
  assert.equal(scenes(), n);
});
test('a gang takes no more than it can carry; the rest and the weapons of the dead stay behind', () => {
  const t = begun(7),
    won = { gang: 'g', kind: 'gang', men: [{ hp: 1, tier: 1 }], load: { food: 30, wares: 5 }, fit: 0 },
    lost = { side: t.sides[0], kind: 'cart', from: set.nodes[0].id, men: [], load: {}, fit: 1 };
  t.lies.over({ x: 5e4, z: 5e4 }, won, lost, [{ arms: 0 }, { arms: 0 }]);
  const L = t.lies.list.at(-1);
  assert.equal(won.load.wares, 5);
  assert.equal(won.load.food + L.goods.food, 30);
  assert.equal(won.load.food, 3);
  assert.equal(won.spoils, 1);
});
test('a hundred days leave nothing of worth lying where people live, and the save stays small', () => {
  for (const seed of [1, 2]) {
    const t = begun(seed, 100);
    assert.ok(JSON.stringify([t.s.lies ?? [], t.s.kept ?? []]).length < 9000);
    for (const L of t.lies.list)
      if (t.day - L.day > 12 && t.lies.ways.people(L.x, L.z) < 50) assert.ok(t.lies.worth(L) < 4, JSON.stringify(L));
  }
}); // prettier-ignore
test('somebody who stands beside what is their own picks it up and goes on', () => {
  const t = begun(8, 20),
    side = t.sides[0],
    from = set.nodes.find(n => n.kind === 'city' && t.s.nodes[n.id].side === side).id,
    p = t.out('host', side, { id: from, x: 5e4, z: 5e4 }, { men: [t.man(3), t.man(3)], goal: [6e4, 5e4] }),
    heap = t.lies.leave(5e4, 5e4, { arms: 2, of: side, from });
  t.advance(t.day + 12 / 96 + 1e-6);
  assert.ok(!lies(t, heap), 'it does not lie there any more');
  assert.ok(p.x > 5e4 + 5, 'and they are on their way');
});
test('whoever is hurt and carried keeps their weapon, and only those who can walk pick anything up', () => {
  const t = begun(8, 20),
    n = set.nodes.find(n => n.kind === 'city'),
    side = t.s.nodes[n.id].side,
    p = t.out('patrol', side, { id: n.id, x: 5e4, z: 5e4 }, { men: [t.man(3), t.man(3), t.man(4)], goal: [6e4, 5e4] }),
    all = () => t.s.parties.filter(q => q.id >= p.id).reduce((n, q) => n + (q.fit ?? 0) + (q.spoils ?? 0), 0);
  assert.equal(all(), 4);
  Object.assign(p.men[2], { hp: 0.05, down: t.day, bad: 0.5 });
  const L = t.borne.parts(p, null);
  assert.deepEqual([p.fit, L.fit], [2, 2]);
  const heap = t.lies.leave(5e4, 5e4, { goods: { wares: 40 } });
  for (const m of p.men) m.hp = 0;
  t.advance(t.day + 1 / 96 + 1e-6);
  assert.ok(lies(t, heap), 'somebody who cannot get up takes nothing');
}); // prettier-ignore
