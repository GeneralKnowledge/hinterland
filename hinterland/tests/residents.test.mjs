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
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Village } = await import('hinterland/js/village.js'),
  { Street } = await import('hinterland/js/street/rules.js'),
  { Site } = await import('hinterland/js/cities.js'),
  { along: onto, long } = await import('base/townplan.js'),
  { residents } = await import('hinterland/js/residents.js');

const TOWN = 'wood:-1,1:2',
  CITY = 'hartholm',
  START = 260,
  set = net();
function street(seed) {
  const bends = [[40, 10], [75, 22], [104, 14], [140, 40], [150, 82]], // prettier-ignore
    along = Site.prototype.street({ half: 5.4, at: d => onto(bends, -d).slice(0, 2) }, 0, long(bends)),
    homes = Array.from({ length: 27 }, (_, i) => {
      const s = 6 + (i * (along.long - 12)) / 27,
        side = (i % 2 ? 1 : -1) * 4.6,
        [x, z, dx, dz] = along.at(s, side, true);
      return { i, x, z, yaw: Math.atan2(-dz * side, dx * side), s, side };
    }),
    [gx, gz, ux, uz] = along.at(along.long + 20, 0, true);
  return new Street({ homes, along, gate: [gx, gz, ux, uz], store: [0, 0, 1], secs: 2100, names: [['Ser', 'Mar', 'Il'], ['ana', 'ek', 'is']], from: ['Birchholt'] }, { seed, day: START, past: 0 }); // prettier-ignore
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
      cities: [{ name: CITY, street: { street: street(seed) } }],
    };
  g.village = new Village(g, { live: new Map() });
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
        if (a.kind === 'wild' || seen[a.id] || !trade.residents.at(a.node)) continue;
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
test('whoever goes away for good is gone from their house, and nobody small is left alone', () => {
  const { F, V, street } = world(4),
    free = F.at(TOWN).filter(p => p.free),
    { L, b } = V,
    small = F.at(TOWN).find(p => !p.free);
  assert.ok(free.length, 'somebody could go');
  const [p] = free,
    n = L.people().length;
  p.gone = 'wild';
  assert.equal(L.people().length, n - 1);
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
