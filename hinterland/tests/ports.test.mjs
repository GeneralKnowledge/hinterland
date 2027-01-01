// A place that lives off the sea (base/ports.js), and what comes inland from it (base/carried.js, base/kitchens.js), with nobody there to see it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wrong } from './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger, whys } = await import('base/ledger.js'),
  { GOODS } = await import('base/everyday.js'),
  { told } = await import('hinterland/js/told.js'),
  { weighs, pot } = await import('hinterland/js/fromsea.js'),
  { net } = await import('hinterland/js/roads.js');

const set = net(),
  live = (seed, days, each) => {
    const L = new Ledger(),
      all = new Map();
    L.hears('test', e => all.set(e.id, e));
    const t = new Trade(set, L, seed),
      port = t.ports.of('saltwick');
    for (let d = 1; d <= days; d++) {
      t.advance(d);
      each?.(t, port, d, all);
    }
    return { t, port, all, of: kind => [...all.values()].filter(e => e.kind === kind) };
  },
  back = (all, e, kind) => whys(e).some(id => all.get(id) && (all.get(id).kind === kind || back(all, all.get(id), kind))); // prettier-ignore

test('everybody at the water is somebody, and the coin in the land stays what it is', () => {
  let was = null;
  const { t, port } = live(2, 60, (t, port, d) => {
    const all = t.purses.all;
    if (d > 2) assert.ok(Math.abs(all - was) < 2, `day ${d}: ${was} coin, then ${all}`);
    was = all;
    const taken = Object.values(port.s.folk).map(p => p.slot).filter(Boolean); // prettier-ignore
    assert.equal(new Set(taken).size, taken.length, 'two people in one place');
    for (const p of Object.values(port.s.folk)) assert.ok(port.s.houses[p.house], `${p.name} has no house`);
    for (const h of Object.values(port.s.houses)) assert.ok(h.coin >= 0, 'less than nothing');
  });
  assert.ok(port.slots.filter(s => port.at(s)).length > 15, 'hardly anybody works there');
  assert.equal(wrong(t.s.ports), null);
});
test('fish is carried inland, and where it is dear there is a reason that can be told', () => {
  const sold = new Set(),
    pots = new Set(),
    { t, all, of } = live(1, 150, (t, port, d) => {
      for (const id in port.s.buyers ?? {}) sold.add(id);
      if (d % 5 === 0) for (const id in t.kitchens.s) pots.add(t.kitchens.of(id).pot);
    }),
    name = id => t.node[id]?.name ?? id;
  assert.ok(sold.has('hartholm'), 'nothing sold in the city');
  assert.ok(pots.size >= 3, [...pots].join());
  const dear = of('gone dear');
  assert.ok(dear.length > 0, 'never dear');
  for (const e of dear) assert.ok(GOODS[e.what].goes && whys(e).length, 'dear, and nobody knows why');
  for (const e of all.values())
    if (
      [
        'gone dear',
        'changed the pot',
        'sat out the storm',
        'salt ran out',
        'changed nets',
        'word came',
        'took an oar',
        'went to the sea',
      ].includes(e.kind)
    )
      // prettier-ignore
      assert.ok(!/undefined|null|NaN/.test(told(e, name, null)), told(e, name, null));
  for (const id in t.kitchens.s) assert.ok(!/undefined|null/.test(JSON.stringify(pot(t, id, name) ?? {})));
});
test('a boat that is lost leaves an empty place, is told inland, and is in the end replaced or given up', () => {
  for (let seed = 1; seed <= 8; seed++) {
    let lost = null,
      said = false;
    const { t, port, all, of } = live(seed, 200, (t, port, d, all) => {
      lost ??= [...all.values()].find(e => e.kind === 'boat lost' && e.dead) ?? null;
      if (lost && d === Math.ceil(lost.day) + 1) said = port.slots.some(s => weighs(port, s, id => id).some(l => l.includes(lost.names[0]))); // prettier-ignore
    });
    if (!lost || lost.day > 150) continue;
    assert.ok(!port.find(lost.who) || !lost.names.includes(port.find(lost.who).name), 'the dead are at work');
    assert.ok(said, 'nobody there speaks of it');
    assert.ok(
      of('word came').some(e => back(all, e, 'boat lost')),
      'nobody inland has heard of it',
    );
    assert.equal(wrong(t.s.ports), null);
    return;
  }
  assert.fail('no boat is ever lost');
});
test('whoever is killed there leaves their place to somebody else, who may come from far away', () => {
  const { t, port, all } = live(3, 5),
    p = port.at('b1.0'),
    n = t.s.nodes.saltwick.folk;
  port.slain(port.name(p.id));
  assert.equal(port.find(port.name(p.id)), null);
  assert.ok(t.s.nodes.saltwick.folk < n);
  for (let d = 6; d < 70 && !port.at('b1.0'); d++) t.advance(d);
  assert.ok(port.at('b1.0'), 'the place stays empty');
  assert.ok([...all.values()].some(e => e.kind === 'took an oar' && back(all, e, 'murdered')));
});

test('a boat stays whose it is: somebody who goes to live in the wild leaves it in use with its debt, and has to ask for it when they are home again', () => {
  const ends = {};
  for (let seed = 1; seed <= 24 && !(ends['brought it back'] && ends['would not give it back']); seed++) {
    const all = [],
      L = new Ledger();
    L.hears('test', e => all.push(e));
    const t = new Trade(set, L, seed),
      P = t.ports.of('saltwick'),
      { s } = P,
      o = t.owns,
      goes = n => {
        for (let d = Math.ceil(t.day), to = d + n; d < to; d++) t.advance(d + 1);
      };
    goes(3);
    const k = s.boats.findIndex((B, k) => !B.gone && P.at(`b${k}.0`) && P.residents.free(P.name(P.at(`b${k}.0`).id))),
      key = `boat:saltwick.${k}`,
      me = P.at(`b${k}.0`),
      h = s.houses[me?.house],
      lender = t.needs.people.at('hartholm')?.[0] ?? t.residents.at(t.set.nodes.find(n => t.residents.at(n.id)?.length && n.id !== 'saltwick').id)[0]; // prettier-ignore
    if (k < 0) continue;
    assert.equal(o.whose(key), P.name(me.id));
    h.owes = {
      by: P.name(me.id),
      to: lender.id,
      name: lender.name,
      node: lender.node,
      n: 30,
      e: undefined,
      day: 300,
    };
    // everybody else of that house is dead before long, so that somebody else comes to have the boat
    const b = t.bands.list.find(q => q.men.length),
      m = t.bands.fetches(t.residents.person(P.name(me.id)), 'hunger');
    b.men.push(m);
    assert.equal(o.whose(key), m.i, 'the one in the wild');
    assert.equal(h.owes?.by === m.i, false, 'those at home have to pay');
    assert.ok(all.some(e => e.kind === 'left with the debt'));
    for (const p of P.house(h.id)) P.dies(p, 'a fever');
    assert.ok(!s.houses[h.id]);
    assert.equal(o.whose(key), m.i);
    // where every house has one already, it lies there until somebody comes along the road
    const has = () => Object.values(s.houses).find(q => q.boat === k);
    for (let i = 0; i < 60 && !has(); i++) goes(1);
    if (!has() || !b.men.includes(m)) continue;
    assert.notEqual(o.holds(key), m.i, 'somebody else rows it');
    assert.ok(has().owes?.to === lender.id || o.s.words.some(w => w.to === lender.id && w.n >= 29), 'the debt is still somebody\u2019s'); // prettier-ignore
    b.men = b.men.filter(q => q !== m);
    const p = t.bands.back(m);
    assert.equal(p.id, P.name(me.id), 'the same one as before');
    assert.equal(o.whose(key), p.id);
    const n = all.length;
    goes(40);
    for (const e of all.slice(n)) if (e.by === p.id || e.to === p.id) ends[e.kind] = (ends[e.kind] ?? 0) + 1;
    const asks = all.slice(n).filter(e => e.kind === 'asked for it back' && e.by === p.id && e.what === 'boat').map(e => e.to); // prettier-ignore
    assert.equal(new Set(asks).size, asks.length, 'nobody is asked twice ');
    assert.equal(wrong(t.s.ports), null);
    assert.equal(wrong(t.s.owns), null);
    for (const e of all) if (/boat|debt|back|word/.test(e.kind)) assert.ok(!/undefined|null|NaN/.test(told(e, id => t.node[id]?.name ?? 'somewhere', '')), JSON.stringify(e)); // prettier-ignore
  }
  assert.ok(ends['brought it back'] && ends['would not give it back'], JSON.stringify(ends));
});
test('no boat is ever without somebody who looks after it, and every one has an owner', () => {
  live(5, 300, (t, port, d) => {
    for (const [k, B] of port.s.boats.entries()) {
      assert.ok(
        Object.values(port.s.houses).filter(h => h.boat === k).length <= 1,
        `boat ${k} on day ${d} has two houses`,
      );
      if (!B.gone) assert.ok(t.owns.whose(`boat:saltwick.${k}`), `boat ${k} on day ${d} is nobody's`);
    }
  });
});
