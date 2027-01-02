// Old battlefields (js/fields.js) and how things go to ruin (base/wear.js): only where people really died, once, and less of it every year.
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
globalThis.matchMedia ??= () => ({ matches: false });
await import('hinterland/js/lands.js');
const { gather, fades, called, ancient } = await import('hinterland/js/fields.js'),
  { strewn, plot, YARD, CHURCH } = await import('base/graves.js'),
  { STUFF, wear } = await import('base/wear.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js');
const YEAR = 96,
  anywhere = () => true;

test('things only ever get worse, and nothing but stone lasts', () => {
  for (const k in STUFF) {
    let was = wear(k, 0);
    assert.deepEqual([was.worn, was.sunk, was.grown, was.gone], [0, 0, 0, false]);
    for (let d = 1; d < 3000; d += 7) {
      const now = wear(k, d);
      for (const q of ['worn', 'sunk', 'grown']) assert.ok(now[q] >= was[q] && now[q] <= 1);
      assert.ok(now.gone || !was.gone);
      was = now;
    }
    assert.equal(was.gone, k !== 'stone', k);
  }
});

test('every fight with dead becomes one grave, and all of them are counted', () => {
  const l = new Ledger({}),
    t = new Trade(net(), l, 5, null, 0),
    s = { seen: 0, list: [] };
  let dead = 0;
  l.hears('dead', e => (dead += ['fight', 'robbed'].includes(e.kind) ? (e.dead ?? 0) : 0));
  for (let d = 0; d <= 200; d += 8) {
    t.advance(d);
    gather(s, l.deeds({ kind: ['fight', 'robbed'] }, 999).reverse(), anywhere);
    gather(s, l.deeds({ kind: ['fight', 'robbed'] }, 999).reverse(), anywhere); // nothing is counted twice
  }
  assert.ok(dead > 50);
  assert.equal(s.list.reduce((n, o) => n + o.n, 0), dead); // prettier-ignore
  assert.ok(s.list.some(o => o.names.length));
  assert.ok(s.list.length > 5);
});

test('a field is picked clean at once, then rusts, and in the end is only a mound with a name', () => {
  const at = (days, k = 3) => strewn({ n: 14, days, k }),
    irons = l => l.filter(x => x.stuff === 'iron').length,
    sum = days => [...Array(20).keys()].reduce((n, k) => n + irons(at(days, k)), 0);
  assert.ok(sum(20) < 0.6 * sum(0.5));
  assert.ok(!at(5).some(x => x.stuff === 'bone')); // they are bodies still
  assert.ok(at(YEAR).some(x => x.stuff === 'bone'));
  assert.equal(at(30 * YEAR).length, 0);
  const o = { x: 0, z: 0, n: 14, first: 0, fights: 1, k: 4, names: ['Osric'] };
  assert.equal(called(o, 10, 'Millford'), null);
  assert.ok(called(o, 2 * YEAR, 'Millford'));
  assert.equal(called({ ...o, n: 3 }, 2 * YEAR, 'Millford'), null);
});

test('small graves are forgotten, those of before stay', () => {
  const s = { seen: 0, list: [] };
  gather(s, [{ id: 1, day: 0, x: 0, z: 0, dead: 2, by: 'a', to: 'b' }, { id: 2, day: 0, x: 500, z: 0, dead: 12, by: 'a', to: 'b' }], anywhere); // prettier-ignore
  ancient(s, 5, 0, anywhere);
  const old = s.list.length - 2;
  assert.ok(old > 5);
  fades(s, 5 * YEAR);
  assert.equal(s.list.length, old + 1);
});

test('no grave lies under the church, outside the wall or on another', () => {
  const l = Array.from({ length: 64 }, (_, n) => plot(n));
  for (const [i, p] of l.entries()) {
    assert.ok(Math.abs(p.x) > CHURCH.W / 2 + 0.8 && Math.abs(p.x) < YARD.wide / 2 - 0.6, `${i}`);
    assert.ok(Math.abs(p.z) < YARD.deep / 2 - 1.2, `${i} ${p.z}`);
    for (const q of l.slice(0, i)) assert.ok(Math.abs(p.x - q.x) > 1 || Math.abs(p.z - q.z) > 1.9);
  }
});
