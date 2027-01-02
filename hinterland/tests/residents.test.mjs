// Who really lives in a place (base/residents.js, js/residents.js): whoever asks for something, hides grain or goes away for good is one of them, and what it
// costs them is taken out of their own house.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Clock } = await import('base/clock.js'),
  { Memory } = await import('base/memory.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Village } = await import('hinterland/js/village.js'),
  { Street } = await import('hinterland/js/street/rules.js'),
  { Site } = await import('hinterland/js/cities.js'),
  { along: onto, long } = await import('base/townplan.js'),
  { residents, road } = await import('hinterland/js/residents.js');

const TOWN = 'wood:-1,1:2',
  CITY = 'hartholm',
  START = 260,
  set = net();
function street(seed, more) {
  const bends = [[40, 10], [75, 22], [104, 14], [140, 40], [150, 82]], // prettier-ignore
    along = Site.prototype.street({ half: 5.4, at: d => onto(bends, -d).slice(0, 2) }, 0, long(bends)),
    homes = Array.from({ length: 27 }, (_, i) => {
      const s = 6 + (i * (along.long - 12)) / 27,
        side = (i % 2 ? 1 : -1) * 4.6,
        [x, z, dx, dz] = along.at(s, side, true);
      return { i, x, z, yaw: Math.atan2(-dz * side, dx * side), s, side };
    }),
    [gx, gz, ux, uz] = along.at(along.long + 20, 0, true);
  return new Street({ homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il'], ['ana', 'ek', 'is']], from: ['Birchholt'], ...more }, { seed, day: START, past: 0 }); // prettier-ignore
}
function world(seed) {
  const trade = new Trade(set, new Ledger({}), seed, null, 200),
    life = new Farms(sites, () => trade),
    g = {
      day: START,
      date: () => g.day,
      st: { seed, bag: {} },
      shell: { aside: () => {}, play() {} },
      woods: { people: { list: [] } },
      roads: { trade },
      farms: { life },
      cities: [
        {
          name: CITY,
          street: {
            street: street(seed, {
              road: road(() => trade, CITY),
              lives: () => trade.lives,
              cases: () => trade.cases[CITY],
              local: id => +String(id).split(':')[1] - 3000,
              mind: id => `${CITY}:${3000 + id}`,
            }),
          },
        },
      ],
    };
  g.village = new Village(g, { world: () => null });
  trade.advance(START);
  life.begin(seed, START);
  residents(g, trade);
  g.go = days => {
    for (let i = 0; i < days; i++) {
      g.day++;
      g.cities[0].street.street.advance(g.day);
      life.advance(g.day);
      trade.advance(g.day);
    }
  };
  return { g, trade, F: trade.needs.people, life, street: g.cities[0].street.street, V: g.village };
}

test('whoever asks for something really lives there, for a year in two worlds', () => {
  for (const seed of [3, 8]) {
    const { g, trade, F, V } = world(seed),
      seen = {};
    for (let d = 0; d < 96; d++) {
      g.go(1);
      for (const a of trade.needs.s.asks) {
        // whoever asked before the first day, and had their answer, may have gone to sea or to the army since
        if (a.kind === 'wild' || seen[a.id] || !trade.residents.at(a.node) || (a.over && a.day <= START))
          continue;
        // and whoever asked may have left the same day: then it is over with the next morning
        if (!F.person(a.who) && (a.over || Math.floor(trade.day) - a.day <= 1)) continue;
        seen[a.id] = a.node;
        assert.ok(a.who[0] !== '~', `${a.kind} in ${a.node} is asked by ${a.who}, who is made up`);
        assert.ok(a.name && F.person(a.who), a.who);
      }
      for (const o of trade.needs.s.sheds)
        if (trade.residents.own(o.node) && o.day > START + 1) assert.equal(o.n, 0, 'Birchholt has thieves and hiding places of its own'); // prettier-ignore
    }
    assert.ok(new Set(Object.values(seen)).size >= 3, JSON.stringify(seen));
    assert.ok(!Object.keys(trade.needs.s.folk).some(id => id[0] !== '~'), 'nobody is written down twice');
    // coin in the two villages: what came and went is accounted for
    const { L } = V;
    assert.ok(Math.abs(L.coin() - L.rest.coin) < 1e-6, `${L.coin()} coins, and ${L.rest.coin} in the books`);
  }
});
test('a village lives the same days whether somebody watches every hour or looks in once a day', () => {
  // By the clock of the game (js/living.js): an hour at a time, at midnight the roads first and then the village. For one of them days go by at once.
  for (const seed of [8, 1, 2, 3]) {
    const [a, b] = [world(seed), world(seed)].map(w => {
      w.g.living = new Clock([
        { hour: d => w.V.sits(d) },
        { hour: d => w.trade.advance(d) },
        { day: () => w.V.lives() },
      ]);
      w.g.living.begin(START);
      w.V.who();
      return w;
    });
    const { L } = a.V,
      farm = L.b.members(L.at.village).filter(h => L.b.members(h).length)[0];
    for (const w of [a, b]) w.V.L.lose(farm, 'bread', w.V.L.has(farm, 'bread')); // somebody there is short, so that carts matter
    for (let d = 5; d <= 40; d += 5) {
      a.g.day = START + d;
      a.g.living.advance(a.g.day);
      for (let t = d - 5; t < d; t += 0.13) {
        b.g.day = START + t;
        b.g.living.advance(b.g.day);
        b.V.who();
      }
      b.g.day = a.g.day;
      b.g.living.advance(b.g.day);
    }
    assert.equal(a.V.save(), b.V.save(), `world ${seed}: the village`);
    assert.equal(JSON.stringify(a.trade.s), JSON.stringify(b.trade.s), `world ${seed}: the roads`);
  }
});
test('what they have is what their house has, and both ways', () => {
  const { F, V, street, life, trade } = world(5);
  const [p] = F.at(TOWN),
    { L } = V,
    h = L.home(p.id),
    had = L.has(h, 'coin');
  p.coin += 7;
  assert.equal(L.has(h, 'coin'), had + 7);
  p.coin -= 7;
  assert.equal(L.has(h, 'coin'), had);
  const q = F.at(CITY).find(p => p.coin > 5),
    house = street.houses.find(h => h.id === q.house),
    pence = house.coin;
  q.coin -= 2;
  assert.ok(Math.abs(house.coin - pence + 8) < 1e-9, 'four pence to a coin');
  const farm = sites.find(o => life.s.at[o.id].homes.length).id,
    f = F.at(farm)[0];
  f.coin += 3;
  assert.equal(life.somebody(+f.id.slice(5)).h.coin, f.coin);
  assert.equal(F.tie(p, p), 1);
  // wronged by the traveller: it stays with them
  const care = p.care;
  p.care = care - 0.2;
  assert.ok(trade.lives.own(p.id).some(m => m.by === 'you'));
});
test('whoever has died since is given nothing and robbed of nothing, and what they had hidden stays there', async () => {
  const { Residents } = await import('base/residents.js'),
    { trade } = world(3),
    all = { a: { name: 'Ama', node: 'x', house: 1, coin: 4, bread: 2 } },
    R = new Residents(trade);
  R.add('x', {
    at: () => Object.keys(all),
    of: id => all[id] ?? null,
    pay: (id, n) => (all[id].coin += n),
    feed: (id, n) => (all[id].bread += n),
    hurt: id => all[id].coin,
  });
  const p = R.person('a');
  p.coin += 3;
  assert.equal(all.a.coin, 7);
  delete all.a;
  p.coin += 3;
  p.bread += 1;
  p.care = -1;
  assert.deepEqual([p.coin, p.bread, p.name, !!p.gone], [0, 0, 'Ama', true]);
});
test('whoever goes away for good is gone from their house, and nobody small is left alone', () => {
  const { F, V, street, trade } = world(4),
    free = F.at(TOWN).filter(p => p.free),
    { L, b } = V,
    small = F.at(TOWN).find(p => !p.free);
  assert.ok(free.length, 'somebody could go');
  const [p] = free,
    n = L.people().length,
    [had, purse] = [L.coin(), trade.purses.of(p.node)],
    node = p.node;
  p.gone = 'wild';
  assert.equal(L.people().length, n - 1);
  assert.ok(
    Math.abs(had - L.coin() - (trade.purses.of(node) - purse)) < 1e-6,
    'what they took along was spent before they went',
  );
  assert.equal(p.gone, 'wild');
  assert.ok(p.name, 'and is still spoken of by name');
  assert.ok(b.w.events.some(e => e.kind === 'wentoff' && e.by === p.id));
  assert.ok(!F.at(TOWN).some(q => q.id === p.id));
  if (small) {
    small.gone = 'wild';
    assert.ok(L.home(small.id));
  }
  assert.equal(L.coin(), L.rest.coin);
  const q = F.at(CITY)[0],
    all = Object.keys(street.s.people).length;
  q.gone = 'caught';
  assert.ok(Object.keys(street.s.people).length < all);
  street.advance(START + 6);
});

test('whoever leaves one place is the same person in the next, with their coin and with what happened to them', () => {
  const { F, V, street, trade } = world(4),
    { residents: R, lives } = trade,
    p = F.at(TOWN).filter(p => p.free).sort((a, b) => b.coin - a.coin)[0], // prettier-ignore
    { name } = p;
  lives.struck({ by: 'you', to: p.id, name, hurt: 0.6, place: 'x' });
  trade.s.road = []; // whoever else is under way just now
  p.gone = 'afraid';
  assert.equal(R.road.length, 1);
  const [m] = R.road;
  assert.equal(m.folk[0].name, name);
  assert.equal(V.L.coin(), V.L.rest.coin);
  assert.ok(
    lives.own(m.folk[0].mind).some(o => o.by === 'you'),
    'and has not forgotten the traveller',
  );
  assert.equal(R.comes(CITY), null, 'nobody is there on the same day');
  trade.s.t += 100000;
  assert.equal(R.comes(TOWN), null, 'nor do they come back to where they left');
  const q = road(() => trade, CITY).comes(5);
  assert.equal(q.folk[0].name, name);
  q.folk[0].settles(77);
  assert.ok(lives.own(CITY + ':3077').some(o => o.by === 'you'));
  assert.equal(R.road.length, 0);
  // and out of the city, a whole family
  const h = street.houses.find(h => street.grown(h).length === 1 && h.folk.length > 1),
    n = h.folk.length;
  street.goes(street.grown(h)[0].id, 'debts');
  assert.equal(R.road[0].folk.length, n);
  assert.ok(R.road[0].coin >= 0);
});
test('whoever the army takes from a village goes by name, and comes home as the same person', () => {
  const { V, trade } = world(4),
    R = trade.residents,
    node = TOWN,
    q = R.at(node).find(q => q.adult && q.free && q.years < 50),
    { L, b } = V,
    { id, name } = q,
    sum = () => L.coin() + trade.purses.of(node),
    had = sum();
  assert.ok(q);
  assert.ok(R.lets(q, 'sword1', 'levy'));
  assert.equal(L.home(id), null);
  assert.ok(!R.person(id) || R.person(id).gone, 'not in two places');
  assert.ok(!trade.s.roads?.some?.(m => m.folk?.some(p => p.mind === id)), 'nor on the road');
  assert.equal(trade.lives.past('sword1').name, name);
  assert.ok(Math.abs(sum() - had) < 1e-6, 'and no coin with them');
  const p = R.enters('sword1', node, { name, why: 'the war' });
  assert.equal(p?.id, id);
  assert.ok(L.home(id) && b.is(id));
});
test('a child from a farm goes to the city to learn, and is still that child', () => {
  // in some worlds whoever was to teach them falls ill or shuts up shop, so it may take more than one
  let is = null;
  for (let seed = 5; seed < 11 && !is; seed++) {
    const W = world(seed),
      { g, life, street } = W,
      { residents: R, lives } = W.trade,
      o = sites.find(o => life.s.at[o.id].homes.length),
      p = life.s.at[o.id].homes[0].folk[0];
    lives.happened({ who: ['farm:' + p.id], thing: 'the flood', did: 'climbed', danger: 0.9, hurt: 0.4 });
    R.road.length = 0;
    R.leaves({ from: o.id, to: CITY, why: 'to learn', coin: 2, folk: [{ name: 'Wendel', age: 12.5, mind: 'farm:' + p.id }] }); // prettier-ignore
    const who = () => Object.values(street.s.people).find(q => q.name === 'Wendel' && q.learns);
    for (let i = 0; i < 60 && !who(); i++) g.go(1);
    const q = who(),
      id = `${CITY}:${3000 + q.id}`;
    assert.equal(q.learns.from, null);
    assert.ok(q.learns.place);
    assert.ok(lives.own(id).some(m => m.thing === 'the flood'));
    g.go(40);
    if (q.learns && Object.values(lives.knows(id))[0] > 0.05) is = { ...W, R, lives, q, id };
  }
  assert.ok(is, 'and learns something');
  const { g, street, R, lives, q, id } = is;
  // what they know goes with them, wherever they go
  const { of } = q.learns,
    n = lives.knows(id)[of];
  street.goes(q.id, 'ran away');
  const m = R.road.find(m => m.folk[0].name === 'Wendel');
  assert.equal(lives.knows(m.folk[0].mind)[of], n);
  assert.deepEqual(lives.knows(id), {});
});
test('in a few years several people have moved from one place to another, and none is in two', () => {
  const { g, trade, life } = world(6),
    { residents: R } = trade,
    comes = R.comes.bind(R);
  let left = 0,
    found = 0;
  const leaves = R.leaves.bind(R);
  R.leaves = o => (left++, leaves(o));
  R.comes = (...a) => {
    const m = comes(...a);
    if (m) found++;
    return m;
  };
  g.go(200);
  assert.ok(left > 2 && found > 1, `${left} left, ${found} found a place`);
  assert.ok(R.road.length <= 40);
  const ids = sites.flatMap(o => life.s.at[o.id].homes.flatMap(h => h.folk.map(p => p.id)));
  assert.equal(new Set(ids).size, ids.length);
  // a saved world is read again just as it was
  const s = JSON.parse(JSON.stringify(trade.s.lives));
  assert.deepEqual(new Memory(s, () => trade.day).marks(R.road[0]?.folk[0].mind ?? 'you'), trade.lives.marks(R.road[0]?.folk[0].mind ?? 'you')); // prettier-ignore
});
