// The spears that are missing from an armoury (js/armoury.js), without a picture.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Armoury } = await import('hinterland/js/armoury.js');

test('a cart of spears that somebody keeps too long is found, and the spears go back', () => {
  const trade = new Trade(net(), new Ledger(), 3);
  trade.advance(2);
  const [side, foe] = trade.sides,
    S = trade.s.sides[side],
    seat = trade.node[trade.set.sides[side].seat],
    n = 25;
  S.arms = 60;
  const e = trade.ledger.note('arms missing', 2, seat.x, seat.z, { by: 'foe', to: side, at: foe, n, w: 1 });
  S.leak = { event: e?.id, day: trade.day, n, how: 'foe', to: foe, told: true };
  let day = trade.day + 0.8;
  const kept = {},
    g = {
      st: { x: 0, z: 0, bag: { coin: 0, food: 0 } },
      date: () => day,
      ledger: trade.ledger,
      one: { play() {} },
      busy: () => false,
      roads: { trade, works: { wait: 0 }, opinion: () => 0 },
    },
    all = { of: k => kept[k], put: (k, v) => (kept[k] = v), book: [] },
    A = new Armoury(g, { hint() {}, talk() {}, all }),
    at = dx => ({ x: seat.x + dx, z: seat.z, yaw: 0 });
  A.t = {
    ...{ k: 1, side, event: S.leak.event, how: 'foe', to: foe, n, began: day - 0.5 },
    at: { captain: at(300), keeper: at(320), boy: at(600), holder: at(500) },
    name: { captain: 'C', keeper: 'K', boy: 'B', holder: 'H' },
    ...{ soft: false, met: {}, slain: {}, load: 0 },
  };
  Object.assign(g.st, A.spot);
  A.hands(g.st)
    .find(h => h.label === 'Pull the cart away')
    .act();
  assert.equal(A.t.load, n);
  day += 7.5;
  A.wait = 0;
  A.update(1);
  assert.equal(S.arms, 60 + n);
  assert.equal(trade.ledger.deeds({ kind: 'arms back', to: side }, 1)[0].n, n);
  assert.equal(A.t.load, 0);
});
