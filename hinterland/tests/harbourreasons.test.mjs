// What somebody of the harbour says they are doing, and that two of one boat do not stand in one another. What they do all day is in coast.test.mjs.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { says, tells } = await import('base/ordinary.js'),
  { net } = await import('hinterland/js/roads.js'),
  { because } = await import('hinterland/js/harbour/reasons.js'),
  F = await import('../js/harbour/fleet.js');

// a harbour where somebody keeps the light just now
const ports = [3, 4, 5, 6, 7, 8, 9].map(seed => {
    const t = new Trade(net(), new Ledger(), seed);
    t.advance(20);
    return t.ports.of('saltwick');
  }),
  port = ports.find(p => p.at('f0')) ?? assert.fail('nobody keeps a light in seven worlds'),
  hours = function* (from, till, by) {
    for (let d = from; d < till; d += by) yield d;
  };

test('whatever one sees them do there is a reason for, and words', () => {
  const met = {};
  for (const swell of [0.5, 2.4])
    for (const d of hours(20, 32, 0.011)) {
      const all = { now: F.tells(d), swell, out: 2 },
        ask = (slot, o, more) => {
          if (!o || o.aboard || !port.at(slot)) return;
          const r = because(port, slot, { ...o, ...all, ...more });
          if (!r) return assert.ok(slot[0] === 'b' && !o.does, `${slot} does ${o.does ?? o.act} for nothing`);
          for (const s of [says(r), tells(r)])
            assert.ok(s && !/undefined|[{}]/.test(s), `${JSON.stringify(r)}: ${s}`);
          met[`${r.task}:${r.why}`] = (met[`${r.task}:${r.why}`] ?? 0) + 1;
        };
      for (let k = 0; k < F.BOATS; k++)
        for (const i of [0, 1]) ask(`b${k}.${i}`, F.hand(k, i, d), { mate: F.hand(k, 1 - i, d)?.does });
      for (let i = 0; i < F.GLEANERS; i++) ask(`s${i}`, F.gleaner(i, d));
      for (let i = 0; i < F.SALTERS; i++) ask(`t${i}`, F.salter(i, d));
      ask('f0', F.keeper(d));
    }
  for (const s of [
    'setsout',
    'lands',
    'mendsnet',
    'looksover',
    'putsaway',
    'skies',
    'chats',
    'gleans',
    'salts',
    'lights',
  ])
    assert.ok(
      Object.keys(met).some(k => k.startsWith(`${s}:`)),
      `nobody ${s}: ${JSON.stringify(met)}`,
    );
  assert.ok(met['mendsnet:rough'] && met['skies:rough'], 'rough weather makes no difference');
});
test('the two of a boat talk with each other, and never stand on one stone', () => {
  let talks = 0,
    alone = 0;
  for (let k = 0; k < F.BOATS; k++)
    for (const d of hours(40, 60, 0.004)) {
      const [a, b] = [F.hand(k, 0, d), F.hand(k, 1, d)];
      if (a?.does === 'chats' && !a.goes) b?.does === 'chats' ? talks++ : alone++;
      if (a && b && !a.aboard && !b.aboard && !a.goes && !b.goes) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.6, `boat ${k} at ${d}: ${a.does} and ${b.does}`); // prettier-ignore
    }
  assert.ok(talks > 50 && alone < talks / 4, `${talks} with each other, ${alone} with nobody`);
});
