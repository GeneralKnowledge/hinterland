// Who comes home after years, and what those at home make of it (base/homeagain.js): by what has happened, and not the same for everybody.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { World } = await import('base/world.js'),
  { Clock } = await import('base/clock.js'),
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js'),
  { realm } = await import('ashlar/js/realm.js'),
  { Countryfolk } = await import('hinterland/js/countryfolk.js'),
  set = net();
// A town where everybody is somebody. Afterwards only the days of this one book go by.
function begin(seed, day = 300) {
  const trade = new Trade(set, new Ledger({}), seed, null, day - 5),
    C = new Countryfolk({ roads: { trade } }),
    world = new World(realm(0, 1).set, seed, null, day - 130);
  C.joins(world, 'sand:0,1', { list: [], fray: new Map() });
  trade.residents.add('towns', C.residents);
  world.advance(day);
  const clock = new Clock([{ hour: d => trade.advance(d) }, { hour: d => world.advance(d) }]);
  clock.begin(day);
  for (const id in world.s.places)
    if (trade.book('sand:' + id)) world.share(id, () => trade.book('sand:' + id));
  const town = Object.keys(world.books).find(id => world.at(id).length > 20),
    R = trade.residents,
    wed = world.at(town).find(p => p.partner && p.job === 'guard' && world.who(p.partner)?.home === town) ?? world.at(town).find(p => p.partner && p.job !== 'leader' && world.who(p.partner)?.home === town), // prettier-ignore
    deeds = [];
  trade.ledger.hears('test', e => deeds.push(e));
  let d = trade.day;
  Object.defineProperty(trade, 'day', { get: () => d, configurable: true });
  const goes = n => {
    for (let i = 0; i < n; i++) (d++, trade.homeagain.dawn(), trade.owns.dawn());
  };
  return { trade, C, world, R, town, node: 'sand:' + town, wed, deeds, goes, p: wed && R.person(C.mind(world, wed)), skip: n => (d += n) }; // prettier-ignore
}
const ENDS = ['was taken in', 'had to say where', 'was not wanted back'],
  name = t => id => t.node[id]?.name ?? 'somewhere';
// Somebody goes to a band, and is home again years later. Gives back what came of it.
function away(seed, years, { before, meanwhile, why = 'wild' } = {}) {
  const g = begin(seed);
  if (!g.p?.free) return null;
  const { trade, p } = g,
    band = trade.bands.list.find(b => b.men.length),
    m = { ...trade.man(1, { n: p.name }), from: p.node };
  before?.(g, band);
  g.spouse = g.R.person(g.C.mind(g.world, g.world.who(g.wed.partner)));
  trade.residents.lets(p, m.i, why);
  band.men.push(m);
  g.goes(1);
  g.skip(Math.round(years * 96));
  meanwhile?.(g, band);
  band.men = band.men.filter(x => x !== m);
  g.back = trade.bands.back(m);
  g.goes(8);
  for (const e of g.deeds) assert.ok(!/undefined|null|NaN/.test(told(e, name(trade), '')), JSON.stringify(e));
  const home = g.deeds.filter(e => e.kind === 'home after all');
  assert.equal(home.length, 1);
  for (const e of g.deeds) if (ENDS.includes(e.kind)) assert.ok(whys(e).includes(home[0].id), e.kind);
  assert.equal(wrong(trade.s.home), null);
  g.says = k => g.deeds.find(e => e.by === k.id && ENDS.includes(e.kind))?.kind;
  return g;
}
const LEVEL = { 'was taken in': 2, 'had to say where': 1, 'was not wanted back': 0 };

test('the same person is taken in, questioned or sent off by what was between them, what the band has done and what they left to pay', () => {
  const sum = { well: 0, badly: 0, robbed: 0 },
    seen = {};
  let n = 0;
  for (
    let seed = 1;
    seed <= 40 && (n < 7 || [...ENDS, 'had their place again'].some(k => !seen[k]));
    seed++
  ) {
    const l = {
      well: away(seed, 1, { before: g => g.trade.lives.happened({ who: [g.C.mind(g.world, g.world.who(g.wed.partner))], thing: g.p.id, living: 1, did: 'was held by', good: 0.6, relief: 0.5 }) }), // prettier-ignore
      badly: away(seed, 4, { before: g => g.trade.lives.happened({ who: [g.C.mind(g.world, g.world.who(g.wed.partner))], thing: g.p.id, living: 1, did: 'was beaten by', hurt: 0.8 }) }), // prettier-ignore
      robbed: away(seed, 1, { why: 'robber', meanwhile: (g, b) => [1, 2, 3].forEach(() => g.trade.note('raided', g.trade.node[g.node], { by: b.id, to: g.node, node: g.node, n: 3, w: 2 })) }), // prettier-ignore
    };
    if (!l.well || !Object.values(l).every(g => g.says(g.spouse))) continue;
    n++;
    for (const k in l) {
      sum[k] += LEVEL[l[k].says(l[k].spouse)];
      for (const e of l[k].deeds) seen[e.kind] = (seen[e.kind] ?? 0) + 1;
    }
  }
  assert.ok(n > 5, `${n} worlds`);
  assert.ok(sum.well > sum.badly && sum.well > sum.robbed, JSON.stringify(sum));
  for (const k of ENDS) assert.ok(seen[k], `${k}: ${JSON.stringify(seen)}`);
  assert.ok(seen['had their place again'], JSON.stringify(seen));
});
test('whoever longs for home walks there, and is the one who left', () => {
  const g = begin(4),
    { trade, R, C, world, town, node, p } = g,
    other = Object.keys(world.books).find(id => id !== town && world.at(id).length > 5),
    m = R.leaves({ from: node, why: 'to find work', coin: 2, folk: [{ name: p.name, sex: 0, age: world.age(world.s.people[g.wed.id]), mind: p.id }] }); // prettier-ignore
  world.parts(g.wed, 'dead');
  const a = R.enters(m.folk[0].mind, 'sand:' + other, { name: p.name, coin: 2 });
  R.road.splice(0);
  assert.equal(a.node, 'sand:' + other);
  g.skip(200);
  const o = trade.homeagain.sets(a, node);
  assert.ok(o && a.gone, 'they are on the road');
  assert.equal(R.comes(node), null, 'and nobody else’s new hand');
  g.goes(20);
  const q = R.person(p.id);
  assert.equal(q?.node, node);
  assert.equal(R.road.length, 0);
  assert.ok(whys(g.deeds.find(e => e.kind === 'home after all')).includes(g.deeds.find(e => e.kind === 'set out for home').id)); // prettier-ignore
});
test('who sets out may take others along who were to be asked the same day', () => {
  const { trade, R, world, town } = begin(4),
    { homeagain: H, lives } = trade,
    home = 'sand:' + Object.keys(world.books).find(id => id !== town && world.at(id).length > 5),
    l = Object.keys(world.books).flatMap(id => ('sand:' + id === home ? [] : (R.at('sand:' + id) ?? []))).filter(p => p.free); // prettier-ignore
  lives.s.past = {};
  let n = 0;
  H.r = () => 0;
  H.sets = () => {
    for (const id in lives.s.past) delete lives.s.past[id];
    n++;
  };
  Object.defineProperty(trade, 'day', { value: Math.ceil(trade.day / 16) * 16 });
  for (const p of l) lives.s.past[p.id] = { name: p.name, home, left: trade.day - 300, at: trade.day - 200, kin: {} }; // prettier-ignore
  H.dawn();
  assert.ok(l.length > 16 && n === 1, `${l.length} ${n}`);
});
