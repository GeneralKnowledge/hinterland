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
    for (const q of Object.values(w.s.places)) q.fell = [];
    return w;
  },
  home = w => Object.keys(w.s.places).find(id => w.s.places[id].folk),
  spot = set.roam.spots.at(-1),
  fell = (w, n = 1, o = {}) => ({ e: 900000 + w.s.next++, n, day: w.day, at: spot.map(Math.round), ...o });

test('a place dreads what was told there, others hear of it from them, and it fades', () => {
  const w = begun(1),
    [a, b] = Object.keys(w.s.places).filter(id => w.s.places[id].folk);
  w.perils.adds(a, [fell(w)]);
  assert.ok(w.perils.spot(a, spot) >= 0.5);
  assert.equal(w.perils.spot(b, spot), 0);
  w.s.folks[w.s.places[a].folk].regard[w.s.places[b].folk] = 0;
  w.perils.warns(a, b);
  const told = w.perils.spot(b, spot);
  assert.ok(told > 0 && told < w.perils.spot(a, spot));
  w.perils.warns(a, b);
  assert.equal(w.perils.spot(b, spot), told, 'told twice is not worse');
  assert.equal(w.s.log.findLast(e => e.kind === 'warned').from, a);
  const fell0 = structuredClone(w.s.places[a].fell);
  w.s.hour += PERIL.lasts * 24;
  w.s.places[a].fell = fell0;
  assert.equal(w.perils.spot(a, spot), 0);
});

test('a cart on a dreaded road carries less, and waits for company, but not for ever', () => {
  const w = begun(2),
    id = home(w),
    m = w.here(id).filter(p => w.age(p) > 17),
    road = set.roads.find(r => r.a === id || r.b === id),
    best = { to: road.a === id ? road.b : road.a, load: { grain: 20 }, path: [{ road: road.id }], guards: 0 };
  assert.equal(w.perils.sets(id, best, [m[0]], []).load.grain, 20);
  w.perils.adds(id, [fell(w, 2, { at: road.way[road.way.length >> 1] })]);
  assert.equal(w.perils.sets(id, best, [m[0]], []), null);
  const e = w.s.log.findLast(o => o.kind === 'cart waits');
  assert.equal(e.who[0], m[0].id);
  const guarded = w.perils.sets(id, best, [m[0]], m.slice(1, 5));
  assert.ok(guarded.who.length >= 3 && guarded.load.grain < 20);
  w.perils.sets(id, best, [m[0]], []);
  w.s.hour += 24 * PERIL.waits * 2 + 24;
  assert.ok(w.perils.sets(id, best, [m[0]], []).who.includes(m[0]));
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
    all = ['warned', 'cart waits', 'road feared', 'guards refused', 'guards lent', 'watch set out', 'watch came home well', 'watch came home badly', 'watch came home with nothing'];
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
    // nobody who was sent to look after a road robs the carts on it
    for (const e of w.s.log) if (e.kind === 'robbed' && e.watch) assert.ok((w.s.folks[e.folk].regard[e.against] ?? 0) < -0.3 || set.roam.folks.includes(e.against));
    for (const q of Object.values(w.s.places)) assert.ok(Number.isFinite(q.coin));
  }
  for (const k of all)
    assert.ok(n[k], `${k} never happened: ${JSON.stringify(n)}`);
});
