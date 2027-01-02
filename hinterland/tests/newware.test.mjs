// A ware that came into the game after a running one began (GOODS in base/trade.js): that game goes on, and every number in it stays a number.
import { copy } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { net } = await import('hinterland/js/roads.js'),
  { Trade, GOODS } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js');
test('a game that began without one of the wares goes on, and has it from then on', () => {
  const t = new Trade(net(), new Ledger({}), 3);
  t.advance(20);
  const s = copy(t.s);
  for (const N of Object.values(s.nodes)) delete N.stock.wool;
  const u = new Trade(net(), new Ledger(copy(t.ledger.s)), 3, s, t.day);
  u.advance(40);
  for (const [id, N] of Object.entries(u.s.nodes))
    for (const k of GOODS) assert.ok(Number.isFinite(N.stock[k]), `${id}: ${k} ${N.stock[k]}`);
});
