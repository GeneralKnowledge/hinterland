// What happened to whom, and what it makes of them (base/memory.js), and the first who live by it: those in the wild (base/bands.js).
import { wrong, copy } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Memory } = await import('base/memory.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { told } = await import('hinterland/js/told.js');

test('what is wrong for one is hurt for the other, and both know who it was', () => {
  const M = new Memory({}, () => 10);
  M.happened({ who: ['p1'], to: 'p2', thing: 'bread', did: 'struck', wrong: 0.9, hurt: 0.7, danger: 0.5, seen: 0.8, well: -0.8, place: 'the well' }); // prettier-ignore
  const [a] = M.life('p1').moments,
    [b] = M.life('p2').moments;
  assert.ok(a.wrong && !a.hurt && a.to === 'p2' && a.thing === 'bread');
  assert.ok(b.hurt && !b.wrong && b.thing === 'p1' && b.what === 'struck' && a.id === b.id);
  assert.ok(M.feels('p2', 'p1') < -0.05, 'whoever was struck does not like it');
  assert.ok(['guilt', 'shame'].includes(M.marks('p1')[0].feel));
  assert.equal(wrong(M.s), null);
});
test('a life does not grow without end, and what was worst stays in it', () => {
  let day = 0;
  const M = new Memory({}, () => day);
  M.happened({ day: 0, who: [7], thing: 'wolf', did: 'hid', danger: 0.95, loss: 0.9 });
  for (day = 1; day < 90; day++) M.happened({ who: [7], thing: 'soup', did: 'ate', good: 0.2 });
  assert.ok(M.life(7).moments.length <= 14 && M.life(7).moments.some(m => m.thing === 'wolf'));
});
test('who once saw what wolves do lies awake when they howl, and breaks some night; the next one sleeps', () => {
  const run = (seen, howl) => {
    let n = 0;
    for (let id = 1; id <= 40; id++) {
      const M = new Memory({}, () => 0);
      if (seen)
        M.happened({ day: 0, who: [id], thing: 'wolf', did: 'ran', danger: 0.95, loss: 0.7, came: 1 });
      else M.happened({ day: 0, who: [id], thing: 'soup', did: 'ate', good: 0.6 });
      for (let d = 1; d < 6; d++)
        if (M.night(id, { around: howl ? [{ thing: 'wolf', near: 0.8 }] : [], cold: 0.5 }, d)) {
          n++;
          break;
        }
    }
    return n;
  };
  const bad = run(true, true);
  assert.ok(bad > 8 && bad < 40, `${bad} of 40 broke: many, and not all`);
  assert.ok(run(true, false) < bad / 3, 'without the howling far fewer');
  assert.equal(run(false, true), 0, 'nobody fears what never did them anything');
});
test('in the wild it comes from what happened there, is saved with the world, and can be told', () => {
  let broke = 0;
  for (const seed of [1, 2, 3, 4]) {
    const t = new Trade(net(), new Ledger(), seed);
    t.advance(400);
    assert.equal(wrong(t.s.lives), null);
    for (const e of t.ledger.s.deeds.filter(e => e.kind === 'broke')) {
      broke++;
      if (e.what === 'wolf') assert.ok(e.why.length, 'there is a night it comes from');
      assert.ok(
        e.why.every(id => id < e.id),
        'and it was before',
      );
      assert.ok(!told(e, id => id).includes('undefined'));
    }
    if (seed === 1) {
      const c = new Trade(net(), new Ledger(copy(t.ledger.s)), 0, copy(t.s));
      t.advance(440);
      c.advance(440);
      assert.deepEqual(copy(c.s.lives), copy(t.s.lives));
    }
  }
  assert.ok(broke > 4 && broke < 120, `${broke} in four worlds`);
});
