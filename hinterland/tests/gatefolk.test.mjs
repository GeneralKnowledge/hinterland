// Those who live before the gates of a city, one household at a time (base/gatefolk.js).
import { copy } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { WORK } = await import('base/gatefolk.js');
const world = (seed, days = 0) => {
  const t = new Trade(net(), new Ledger({}), seed, null, 200);
  t.advance(201 + days);
  return t;
};
test('they come for a reason, live off something, and are never more than are counted there', () => {
  const t = world(4);
  for (let d = 202; d < 420; d++) {
    t.advance(d);
    for (const id in t.gates) {
      const G = t.gates[id],
        n = G.homes.reduce((a, h) => a + h.folk.length, 0);
      assert.ok(n <= G.edge.folk + 12, `${n} of ${G.edge.folk}`);
      for (const h of G.homes) {
        assert.ok(h.coin >= 0 && G.grown(h).length && h.why);
        if (h.does) assert.ok(WORK[h.does], h.does);
      }
    }
  }
  const all = Object.values(t.gates).flatMap(G => G.homes.map(h => h.does));
  assert.ok(new Set(all).size > 3, `${all}`);
});
test('whoever is driven off feels it, and goes to different places', () => {
  const kept = [],
    went = [];
  for (const seed of [3, 4, 5, 6, 7]) {
    const t = world(seed, 40),
      id = Object.keys(t.gates)[0],
      G = t.gates[id],
      who = G.homes.map(h => G.mind(G.grown(h)[0])),
      { ruler } = G;
    if (!who.length) continue;
    assert.ok(ruler && !/undefined/.test(ruler));
    const before = new Set(t.residents.road.map(m => m.id));
    G.torn(1);
    kept.push(...G.homes);
    went.push(...t.residents.road.filter(m => m.why === 'driven off'));
    for (const h of G.homes) assert.ok(t.lives.own(G.mind(G.grown(h)[0])).some(m => m.thing === ruler));
    for (const m of t.residents.road.filter(m => m.why === 'driven off' && !before.has(m.id))) assert.ok(t.lives.own(m.folk[0].mind).some(o => o.thing === ruler)); // prettier-ignore
  }
  assert.ok(kept.length && went.length, `${kept.length} came back, ${went.length} went`);
});
test('nobody is cheated twice by the same person', () => {
  const t = world(9, 300),
    twice = [];
  for (const id in t.lives.s.of) {
    const by = t.lives.own(id).filter(m => m.what === 'cheated').map(m => m.by); // prettier-ignore
    if (new Set(by).size < by.length) twice.push(id);
  }
  assert.deepEqual(twice, []);
});
test('saved and opened again, it goes on the same', () => {
  const t = world(6, 60),
    u = new Trade(net(), new Ledger(copy(t.ledger.s)), 6, copy(t.s), t.day);
  t.advance(290);
  u.advance(290);
  assert.deepEqual(copy(u.s.nodes), copy(t.s.nodes));
});
test('hands are taken on in the morning, more of them at harvest than in the snow, and hides take most of a year', () => {
  const asked = [0, 0, 0, 0],
    n = [0, 0, 0, 0];
  let took = 0,
    not = 0,
    long = 0,
    pits = 0;
  for (const seed of [2, 3, 5]) {
    const t = world(seed);
    for (let d = 202; d < 202 + 192; d++) {
      t.advance(d);
      for (const G of Object.values(t.gates)) {
        const k = Math.floor((d % 96) / 24);
        if (G.edge.folk > 20) ((asked[k] += G.homes.filter(h => h.does === 'hire' && h.took === d).length), n[k]++); // prettier-ignore
        for (const h of G.homes) {
          if (h.does === 'hire') h.took === d ? took++ : not++;
          for (const p of h.pits ?? []) ((long = Math.max(long, d - p)), pits++);
        }
      }
    }
  }
  assert.ok(took > 100 && not > 50, `${took} taken, ${not} not`);
  assert.ok(asked[2] / n[2] > 1.4 * (asked[3] / n[3]), `${asked} of ${n}`);
  assert.ok(pits > 100 && long >= 60 && long <= 73, `${pits} ${long}`);
});
