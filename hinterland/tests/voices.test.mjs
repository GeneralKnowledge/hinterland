import { test } from 'node:test';
import assert from 'node:assert/strict';
import { plan } from '../../base/voices.js';
import { pomp, rule } from '../../base/pomp.js';
import { hash } from '../../base/random.js';

const chance = k => {
  let i = 0;
  return () => hash(k, i++, 1);
};
test('a voice without words: no two sentences alike, each sinks towards its end, and nobody goes on for ever', () => {
  const seen = new Set();
  let sinks = 0;
  for (let k = 0; k < 60; k++) {
    const { long, notes } = plan('speaks', 0.4, k % 2 === 0, 0.5, chance(k)),
      sung = notes.filter(n => !n.breath);
    assert.ok(long > 0.4 && long < 7, `${long} s`);
    seen.add(notes.map(n => n.v + n.d.toFixed(2)).join());
    if (sung.at(-1).g < sung[0].f) sinks++;
    for (const n of sung) assert.ok(n.f > 60 && n.f < 520, `${n.f} Hz`);
  }
  assert.equal(seen.size, 60);
  assert.ok(sinks > 45);
  assert.ok(plan('wails', 0.5, true, 0.4, chance(3)).notes.some(n => n.f > 300));
  assert.ok(plan('sobs', 0.5, true, 0.4, chance(3)).notes.length > 3);
});
test('one scale for every burial: power, wealth and love make it grander, and coin alone never buys what a ruler has', () => {
  const beggar = pomp({ of: 'free', coin: 1, dear: 0.3 }),
    weaver = pomp({ of: 'free', coin: 30, dear: 0.5 }),
    rich = pomp({ of: 'free', coin: 3000, taste: 1, dear: 0.6 }),
    small = pomp({ of: 'ruler', power: rule({ held: 0.2, men: 20, years: 2 }), coin: 60, dear: 0.5 }),
    great = pomp({
      of: 'ruler',
      power: rule({ held: 1, men: 140, years: 30 }),
      coin: 900,
      taste: 1,
      dear: 0.9,
    });
  assert.ok(beggar.grade < weaver.grade && weaver.grade < rich.grade && rich.grade < great.grade);
  assert.equal(beggar.says, 0);
  assert.equal(beggar.box, 0);
  assert.ok(rich.fires > 0 && rich.before === 0 && rich.standards === 0 && !rich.canopy);
  assert.ok(small.before > 0 && small.before < great.before);
  assert.ok(great.guests > 1000 && great.canopy && great.honours);
  // nobody who was not loved has a square full of weeping people, whatever is spent
  assert.ok(pomp({ of: 'ruler', power: 1, coin: 900, taste: 1, dear: 0 }).guests < great.guests / 2);
});
