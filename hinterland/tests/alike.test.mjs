// That homes differ (tools/alike.mjs): not only in where things stand, also in what there is, who had to do without, and what they have a weakness for.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { alike } = await import('../tools/alike.mjs'),
  { HABITS } = await import('base/habits.js'),
  { hash } = await import('base/random.js');

const box = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], // prettier-ignore
  TRADES = ['labourer', 'porter', 'weaver', 'cobbler', 'potter', 'guard', 'smith', 'carpenter', 'baker', 'trader', 'farmer', 'fisher', 'hunter'], // prettier-ignore
  // the same three rooms over and over, which is harder than anything the game has
  homes = Array.from({ length: 300 }, (_, i) => {
    const q = n => hash(i, n, 2060),
      heads = 1 + Math.floor(5 * q(1)),
      kids = Math.min(heads - 1, Math.floor(3 * q(2)));
    return {
      id: String(i),
      seed: 1,
      room: { pts: box([5.6, 6.8, 5][i % 3], [4.4, 5, 6][i % 3]), high: 2.4, top: 2.4 + (i % 2), door: { x: 0.4, z: -[4.4, 5, 6][i % 3] / 2, wide: 1 }, windows: [{ x: -1.4, z: -[4.4, 5, 6][i % 3] / 2, wide: 0.6 }] }, // prettier-ignore
      who: { seed: q(3), trade: TRADES[Math.floor(q(4) * TRADES.length)], heads, kids, babes: 0, women: Math.round((heads - kids) * q(5)), means: q(6), years: 25 * q(7), faith: q(8) < 0.5 ? 'mother' : null, short: 0, season: i % 4, lit: true, sign: 4 }, // prettier-ignore
    };
  }),
  r = alike(homes);

test('no home is another one over again', () => {
  assert.equal(r.doubles, 0);
  assert.ok(r.pairs.length < 5, `${r.pairs.length} pairs have half of their furniture in the same place`);
  assert.ok(r.mean < 0.06, `two at random share ${r.mean.toFixed(3)}`);
});
test('what is in them differs, too: nothing is in nearly all of them', () => {
  assert.ok(r.stuff < 0.33, `two at random have ${r.stuff.toFixed(2)} of their things in common`);
  assert.equal(r.have.filter(v => v > 0.95).length, 0);
  for (const k of r.kinds) if (k !== 'hung') assert.ok(r.has(k) < 0.75, `${k} in ${r.has(k).toFixed(2)}`);
});
test('some have a table and some a sink, and every habit has somebody', () => {
  const any = (...l) => r.share(o => l.some(k => o.kinds.has(k)));
  const table = any('board', 'smallBoard', 'wallBoard', 'nook', 'lowTable', 'trestle');
  assert.ok(table > 0.5 && table < 0.9, `a table: ${table}`);
  assert.ok(any('sink') > 0.08 && any('sink') < 0.4, `a sink: ${any('sink')}`);
  const seen = new Set(r.l.flatMap(o => o.plan.parts[0].habits));
  assert.deepEqual(
    Object.keys(HABITS).filter(k => !seen.has(k) && !HABITS[k].brought),
    [],
  ); // but for what somebody had from a far land: tests/afar.test.mjs
});
test('a home shows what they live by', () => {
  const of = (t, ...k) => {
    const l = r.l.filter(o => o.who.trade === t);
    return l.filter(o => k.some(k => o.kinds.has(k))).length / l.length;
  };
  assert.ok(of('weaver', 'loom') > 0.8 && of('potter', 'loom') < 0.1);
  assert.ok(of('cobbler', 'cobbling') > 0.8 && of('carpenter', 'bench') > 0.8);
  assert.ok(of('fisher', 'net') > 0.8 && of('hunter', 'bow') > 0.8);
});
