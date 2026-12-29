// The fallen who are handed back through the rows of a shield wall (base/passes.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Battle } = await import('base/battle.js'),
  { grind } = await import('base/respite.js'),
  { rng } = await import('base/random.js');
let began = 0,
  through = 0,
  rash = 0,
  leans = 0,
  tight = 0,
  strikes = 0,
  step = 0,
  hands = 0;
for (const seed of [11, 25, 39, 53]) {
  Math.random = rng(seed);
  const b = new Battle({ seed });
  grind(b, { x: 0, z: 0, n: 30, who: (side, i) => ({ id: side * 100 + i, p: { id: side * 100 + i } }) });
  const was = new Map();
  for (let t = 0; t < 420 && b.over === null; t += 1 / 20) {
    b.update(1 / 20);
    for (const [q, P] of b.relief.passes.of) {
      const w = was.get(q);
      if (w) step = Math.max(step, Math.hypot(q.x - w[0], q.z - w[1]));
      was.set(q, [q.x, q.z]);
      hands = Math.max(hands, P.rows);
    }
    for (const m of b.men)
      if (m.pulls) {
        if (m.lands > 0 || m.foe !== null) strikes++;
        if (m.pulls.rash) continue;
        leans++;
        if (b.relief.enemy(m, m.side) < 1.55) tight++;
      }
  }
  began += b.relief.passes.began;
  through += b.relief.passes.through;
  rash += b.relief.passes.rash;
}
test('in the pauses some are handed back, through more than one pair of hands, and come out behind the rows', () => {
  assert.ok(began > 10 && through > 0.5 * began, `${through} of ${began}`);
  assert.ok(hands >= 2, `${hands}`);
});
test('nobody leans out while the enemy is at arm’s length, except once in a great while', () => {
  assert.ok(leans > 200 && tight < 0.02 * leans, `${tight} of ${leans}`);
  assert.ok(rash <= 0.12 * began + 2, `${rash} rash of ${began}`);
});
test('whoever pulls does not strike, and nobody who is pulled jumps', () => {
  assert.equal(strikes, 0);
  assert.ok(step < 0.2, `${step.toFixed(2)} m in a twentieth of a second`);
});
