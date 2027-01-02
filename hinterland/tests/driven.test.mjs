// A beast that robbers have driven off a farm (base/driven.js): who misses her, where she is, and how she is asked for.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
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
  { Ledger, whys } = await import('base/ledger.js'),
  { told } = await import('hinterland/js/told.js'),
  { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { milk } = await import('hinterland/js/homesteads/dairy.js'),
  { penOf } = await import('hinterland/js/pens.js'),
  { residents } = await import('hinterland/js/residents.js'),
  set = net(),
  START = 300;
// A farm with a cow, and robbers in a wood. Only the days of the beasts and of what belongs to whom go by, unless asked for the whole world.
function begin(seed, all = false) {
  const trade = new Trade(set, new Ledger({}), seed, null, START - 5),
    life = new Farms(sites, () => trade),
    g = {
      date: () => trade.day,
      st: { seed, bag: {}, book: {} },
      roads: { trade },
      farms: { life },
      cities: [],
    };
  life.begin(seed, START - 5);
  residents(g, trade);
  trade.advance(START);
  const deeds = [];
  trade.ledger.hears('test', e => deeds.push(e));
  const G = trade.s.gangs[0] ?? trade.joinUp({ x: 0, z: 0 }, 'Brack', ['Orla', 'Sten', 'Wim']),
    at = set.nodes.filter(n => n.kind === 'farm').flatMap(n => trade.driven.herds(n.id).map(h => ({ ...h, node: n.id }))).find(h => h.kinds.includes('cow')); // prettier-ignore
  if (!all) trade.s.gangs = [G];
  G.loot = 20;
  let d = START;
  if (!all) Object.defineProperty(trade, 'day', { get: () => d, configurable: true });
  const goes = (n, until = () => false) => {
    for (let i = 0; i < n && !until(); i++) (d++, trade.driven.dawn(), trade.owns.dawn());
  };
  const o = life.site[at.node],
    h = life.s.at[at.node].homes.find(h => penOf(o, h) === at.pen);
  return { trade, life, G, at, o, h, deeds, goes, is: id => trade.owns.is(id), takes: () => trade.driven.robs(G, { ...at, kind: 'cow', n: at.kinds.indexOf('cow') }) }; // prettier-ignore
}
const SUMMER = 30,
  name = t => id => t.node[id]?.name ?? 'somewhere',
  is = (g, c) => g.is(c.owner)?.name;

test('a cow that is driven off is missed: less milk, and still hers by right; she is eaten, or sold, seen again and asked for', () => {
  const seen = {};
  for (let seed = 1; seed <= 40; seed++) {
    const g = begin(seed),
      { trade, deeds, at, o, h } = g,
      had = milk(o, h, SUMMER),
      c = g.takes(),
      key = `beast:${c.id}`;
    assert.ok(milk(o, h, SUMMER) < had, 'they still milk her');
    assert.equal(trade.owns.whose(key), at.owner);
    assert.equal(trade.owns.holds(key), g.G.id);
    g.goes(60, () => c.dead || !trade.driven.l.includes(c));
    const hers = deeds.filter(
      e =>
        e.name === c.name ||
        (e.by === at.owner && e.what === 'cow') ||
        (e.to === at.owner && e.what === 'cow'),
    );
    for (const e of deeds) {
      seen[e.kind] = (seen[e.kind] ?? 0) + 1;
      assert.ok(!/undefined|null|NaN/.test(told(e, name(trade), '')), told(e, name(trade), ''));
      if (e.kind !== 'took the beast' && /beast|asked|brought|would not/.test(e.kind))
        assert.ok(whys(e).length, e.kind);
    }
    const asks = deeds.filter(e => e.kind === 'asked for it back').map(e => `${e.by} ${e.to}`);
    assert.equal(new Set(asks).size, asks.length, 'nobody asks the same one twice ');
    if (hers.some(e => e.kind === 'brought it back')) {
      assert.equal(milk(o, h, SUMMER), had, 'she is home and gives no milk');
      assert.equal(trade.owns.whose(key), null);
    }
    assert.equal(wrong(trade.s.driven), null);
  }
  for (const k of ['ate the beast', 'sold the beast on', 'saw the beast again', 'asked for it back', 'brought it back', 'would not give it back']) assert.ok(seen[k], `${k}: ${JSON.stringify(seen)}`); // prettier-ignore
});
test('when those robbers are caught she goes home; and the people of one who is known by sight are asked', () => {
  const g = begin(3),
    { trade, deeds, at, o, h } = g,
    had = milk(o, h, SUMMER);
  g.takes();
  const e = trade.note('broken', g.G, { by: 'free', to: g.G.id, name: g.G.name, w: 2 });
  assert.equal(milk(o, h, SUMMER), had);
  assert.deepEqual(whys(deeds.find(e => e.kind === 'the beast came home')), [e.id]);
  const seen = {};
  for (let seed = 1; seed <= 30 && !(seen['made it good'] && seen['would not answer for them']); seed++) {
    const g = begin(seed),
      R = g.trade.residents,
      p = (R.at(g.at.node) ?? []).find(p => p.id !== g.at.owner && R.kin(p.id).some(k => k.id !== g.at.owner && k.id !== p.id && k.adult)); // prettier-ignore
    if (!p) continue;
    const m = g.trade.man(1, { n: p.name }),
      all = () => Object.values(g.life.s.at).flatMap(A => A.homes).reduce((n, h) => n + h.coin, 0) + Object.values(g.trade.s.nodes).reduce((n, N) => n + (N.coin ?? 0), 0); // prettier-ignore
    R.lets(p, m.i, 'robber');
    g.G.men.push(m);
    const was = all();
    g.takes();
    assert.ok(Math.abs(all() - was) < 0.01);
    for (const e of g.deeds) (seen[e.kind] = (seen[e.kind] ?? 0) + 1), assert.ok(!/undefined|null|NaN/.test(told(e, name(g.trade), ''))); // prettier-ignore
  }
  assert.ok(seen['made it good'] && seen['would not answer for them'], JSON.stringify(seen));
});
test('an owner who knows who it was does one thing about it; neighbours who go for her are people of the farms, and whoever falls is dead at home', () => {
  const seen = {};
  let dead = 0;
  for (
    let seed = 1;
    seed <= 150 &&
    !(
      seen['let the robbers be'] &&
      seen['told the guards'] &&
      seen['fetched the beast'] &&
      seen['was beaten off'] &&
      dead
    );
    seed++
  ) {
    const g = begin(seed, true),
      { trade, deeds } = g,
      R = trade.residents,
      c = g.takes(),
      minds = new Set();
    for (let i = 0; i < 22 * 4; i++) {
      trade.advance(START + (i + 1) / 4);
      for (const p of trade.s.parties)
        if (p.beast) for (const m of p.men) (assert.ok(R.person(m.mind)?.adult ?? true, 'a child has gone with them'), minds.add(m.mind)); // prettier-ignore
    }
    for (const e of deeds) {
      seen[e.kind] = (seen[e.kind] ?? 0) + 1;
      if (!/robbers|guards|beast|too late|beaten off/.test(e.kind)) continue;
      assert.ok(!/undefined|null|NaN/.test(told(e, name(trade), '')), told(e, name(trade), ''));
      if (/^(let the|told the g|went for the b|fetched|came too|was beaten)/.test(e.kind))
        assert.ok(whys(e).length, e.kind);
    }
    // once for each theft: the same cow may be taken again
    const times = k => deeds.filter(e => e.kind === k && e.name === c.name && e.of === is(g, c)).length;
    for (const k of ['knew the robbers', 'went for the beast', 'told the guards', 'let the robbers be', 'the beast came home', 'fetched the beast', 'was beaten off']) assert.ok(times(k) <= times('took the beast'), `${k}: ${times(k)}`); // prettier-ignore
    for (const id of minds) if (R.person(id)?.gone === 'dead' || !R.person(id)) dead++;
    assert.equal(wrong(trade.s.driven), null);
  }
  assert.ok(seen['let the robbers be'] && seen['told the guards'] && seen['fetched the beast'] && seen['was beaten off'], JSON.stringify(seen)); // prettier-ignore
  assert.ok(dead, 'nobody has ever fallen');
});
test('a gang that was robbed of its robbery comes to that farm again, once, and that is why', () => {
  let came = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { trade, deeds, at, G, goes } = begin(seed),
      e = trade.note('fetched the beast', trade.node[at.node], { by: at.owner, to: G.id, w: 2 });
    trade.s.parties = []; // nobody is out
    G.sore = { node: at.node, e: e.id, day: START };
    goes(40);
    const l = deeds.filter(d => d.kind === 'took the beast' && whys(d).includes(e.id));
    assert.ok(l.length <= 1, `${l.length} times`);
    if (l.length) (came++, assert.equal(l[0].node, at.node));
  }
  assert.ok(came > 6, `${came} of 12`);
});
