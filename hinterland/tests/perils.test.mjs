// A road that kills people, and what is done about it (base/perils.js): nobody makes it safer for them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { World } = await import('base/world.js'),
  { PERIL } = await import('base/perils.js'),
  { shire } = await import('weald/js/shire.js');
const { set } = shire(-1, 1),
  begun = (seed, days = 20) => {
    const w = new World(set, seed, null, 130);
    w.advance(130 + days);
    for (const p of Object.values(w.s.people)) (delete p.fears, delete p.walked, delete p.said);
    w.s.fell = {};
    return w;
  },
  // the largest of them, so that there is somebody to ask
  home = w => Object.keys(w.s.places).filter(id => w.s.places[id].folk).sort((a, b) => w.here(b).length - w.here(a).length)[0],
  spot = set.roam.spots.at(-1),
  grown = (w, id) => w.here(id).filter(p => w.age(p) > 17),
  // somebody of a place was killed there, and nobody knows it yet
  fell = (w, of, n = 1, at = spot) => {
    const e = 900000 + w.s.next++;
    w.s.fell[e] = { n, day: w.day, at: at.map(Math.round), of };
    return e;
  },
  cart = (w, l = null) => {
    const id = home(w),
      m = l ?? grown(w, id),
      road = set.roads.find(r => r.a === id || r.b === id);
    return { id, m, road, at: road.way[road.way.length >> 1], best: { to: road.a === id ? road.b : road.a, load: { grain: 20 }, path: [{ road: road.id }], guards: 0 } }; // prettier-ignore
  };

test('a road is feared by those who know something, each in their own way, and nobody else', () => {
  const w = begun(1),
    [a, b] = Object.keys(w.s.places).filter(id => w.s.places[id].folk),
    [there, lost, told, not] = grown(w, a),
    e = fell(w, a);
  for (const p of [there, lost, told, not]) p.bold = 0.5;
  w.perils.learns(there, e, 0);
  w.perils.learns(lost, e, 1);
  w.perils.learns(told, e, 2, 0.6);
  assert.ok(w.perils.fears(there, spot) >= 0.49);
  assert.ok(w.perils.fears(told, spot) > 0 && w.perils.fears(told, spot) < w.perils.fears(there, spot));
  assert.equal(w.perils.fears(not, spot), 0);
  // at the inn of the next place, one is told who is on the way: not at third hand
  w.s.folks[w.s.places[a].folk].regard[w.s.places[b].folk] = 0;
  const [q, r] = grown(w, b);
  w.perils.warns([there], [q]);
  const v = w.perils.fears(q, spot);
  assert.ok(v > 0);
  w.perils.warns([there], [q]);
  assert.equal(w.perils.fears(q, spot), v, 'told twice is not worse');
  assert.equal(w.s.log.findLast(o => o.kind === 'warned').who[0], there.id);
  w.perils.warns([q], [not]);
  assert.equal(w.perils.fears(r, spot), 0);
  // it fades, but not for whoever lost somebody
  w.s.hour += PERIL.lasts[0] * 24;
  assert.equal(w.perils.fears(there, spot), 0);
  assert.ok(w.perils.fears(lost, spot) >= PERIL.lost);
  w.perils.forgets();
  assert.ok(!there.fears && lost.fears[e] && w.s.fell[e]);
});

test('it goes from mouth to mouth, in the house first, and what was never told nobody knows', () => {
  const w = begun(1),
    id = home(w),
    l = grown(w, id),
    first = l.find(p => l.some(o => o.partner === p.id)) ?? l[0],
    e = fell(w, id),
    know = () => l.filter(p => p.fears?.[e]).length;
  w.perils.spreads(id);
  assert.equal(know(), 0);
  w.perils.learns(first, e, 0);
  w.perils.spreads(id);
  const mate = l.find(o => o.partner === first.id);
  if (mate) assert.ok(mate.fears?.[e]);
  const soon = know();
  for (let i = 0; i < 20; i++) w.perils.spreads(id);
  assert.ok(soon < l.length && know() > soon);
  // a party of which nobody comes home: only those who had somebody in it know anything
  const two = begun(2),
    o = grown(two, home(two));
  two.perils.tells({ from: home(two), who: [], ways: [], fell: [{ e: 7, n: 1, day: two.day, at: spot, kin: [o[0].id] }] });
  assert.ok(o[0].fears[7][0] === 1 && !o[1].fears);
});

test('a cart on a dreaded road carries less, and waits for company, but not for ever', () => {
  const w = begun(2),
    { id, m, at, best } = cart(w),
    q = w.s.places[id];
  q.coin = 0; // nobody can be paid
  assert.equal(w.perils.sets(id, best, [m[0]], []).load.grain, 20);
  w.perils.learns(m[0], fell(w, id, 2, at), 0);
  for (const p of m) p.said = { asks: w.day };
  assert.equal(w.perils.sets(id, best, [m[0]], []), null);
  assert.equal(w.s.log.findLast(o => o.kind === 'cart waits').who[0], m[0].id);
  const guarded = w.perils.sets(id, best, [m[0]], m.slice(1, 5));
  assert.ok(guarded.who.length >= 3 && guarded.load.grain < 20);
  w.perils.sets(id, best, [m[0]], []);
  w.s.hour += 24 * PERIL.waits * 2 + 24;
  assert.ok(w.perils.sets(id, best, [m[0]], []).who.includes(m[0]));
  // with coin in the house somebody is found for it, sooner or later, and the cart has that much less to spend
  q.coin = 200;
  m[0].fears = {};
  w.perils.learns(m[0], fell(w, id, 1, at), 0);
  let paid;
  for (let i = 0; i < 60 && !paid?.fee; i++) paid = w.perils.sets(id, best, [m[0]], []);
  assert.ok(paid.fee > 0 && paid.who.length > 1);
});

test('who lost somebody there will not go, and who has gone for years says it is safe', () => {
  const w = begun(2),
    { id, m, at, road, best } = cart(w),
    [lost, old] = m,
    e = fell(w, id, 2, at);
  for (const p of m) p.bold = 0.5;
  old.walked = { [road.id]: 20 };
  w.perils.learns(lost, e, 1);
  w.perils.learns(old, e, 2, 0.5);
  assert.equal(w.perils.road(old, road.id), 0);
  lost.walked = { [road.id]: 20 };
  assert.ok(w.perils.road(lost, road.id) > 0.9, 'no number of good days talks them out of it');
  assert.equal(w.perils.sorts([lost, old])[0], old);
  const go = w.perils.sets(id, best, [old, lost], []);
  assert.deepEqual(go.who, [old]);
  const said = k => w.s.log.findLast(o => o.kind === k);
  assert.deepEqual(said('will not take that road').who, [lost.id, old.id]);
  assert.equal(said('swears it is safe').who[0], old.id);
  assert.ok(go.causes.includes(said('swears it is safe').id), 'if it goes wrong, this is how it began');
  w.s.places[id].stock.grain = 9999;
  assert.equal(w.perils.sets(id, best, [lost], []), null);
});

test('a father asks somebody he trusts to go along with a young one', () => {
  const w = begun(2),
    { id, m, at, best } = cart(w),
    [by, young] = m,
    e = fell(w, id, 1, at);
  young.born = w.day - 18 * 96;
  young.parents = [by.id];
  w.perils.learns(by, e, 2);
  by.bold = 0;
  const asked = [];
  for (const p of m.slice(2)) (p.health = 1), (p.job = 'farmer'), (p.kind = p.bold = 0.5);
  for (let i = 0; i < 20; i++) {
    by.said = {};
    const go = w.perils.sets(id, best, [young], []),
      o = w.s.log.findLast(o => o.kind === 'asked to go along');
    assert.ok(o.child && o.who[0] === by.id && o.who[2] === young.id);
    assert.equal(go.who.some(p => p.id === o.who[1]), o.yes);
    asked.push(o.yes);
  }
  assert.ok(asked.includes(true) && asked.includes(false), 'they may say no');
});

test('strangers come again where they robbed somebody, and keep off where they were beaten', () => {
  const w = begun(3),
    f = set.roam.folks[0],
    k = set.roam.spots.length - 1,
    at = spot,
    often = () => {
      let n = 0;
      for (let i = 0; i < 2000; i++) n += Math.hypot(...w.perils.goes(f).map((v, j) => v - spot[j])) < 900;
      return n;
    };
  w.s.folks[f].haunt = {};
  const as = often();
  for (let i = 0; i < 3; i++) w.perils.fared(f, at, true, true, 0);
  assert.ok(w.perils.luck(f) > 0.5);
  assert.ok(often() > as * 1.2);
  w.s.folks[f].haunt = {};
  for (let i = 0; i < 4; i++) w.perils.fared(f, at, false, false, 1);
  assert.ok(often() < as * 0.9);
  const came = n => Array.from({ length: n }, () => w.perils.comes([f])).filter(Boolean).length;
  assert.ok(came(500) < 250);
  assert.ok(k >= 0);
});

test('over some worlds everything is tried, and it does not always help', () => {
  const n = {},
    all = ['will not take that road', 'swears it is safe', 'asked to go along', 'paid to go along', 'warned', 'cart waits', 'road feared', 'guards refused', 'guards lent', 'watch set out', 'watch came home well', 'watch came home badly', 'watch came home with nothing'];
  for (let seed = 1; seed <= 20 && !all.every(k => n[k]); seed++) {
    const w = new World(set, seed, null, 130);
    const seen = new Set();
    for (let d = 1; d <= 300; d++) {
      w.advance(130 + d);
      for (const e of w.s.log)
        if (!seen.has(e.id)) {
          seen.add(e.id);
          const k = e.kind === 'watch came home' ? e.kind + (e.n > e.lost ? ' well' : e.lost ? ' badly' : ' with nothing') : e.kind;
          n[k] = (n[k] ?? 0) + 1;
        }
    }
    // whoever is sent to look after a road robs nobody of the place that asked for it
    for (const e of w.s.log) if (e.kind === 'robbed' && e.watch) assert.notEqual(e.against, w.s.places[e.watch].folk);
    for (const q of Object.values(w.s.places)) assert.ok(Number.isFinite(q.coin));
  }
  for (const k of all)
    assert.ok(n[k], `${k} never happened: ${JSON.stringify(n)}`);
});
