// How long things can run (base/breath.js): that a deer is out of reach at first and can still be worn down by whoever stays with it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { fresh, run, best, spent, tired, rest } = await import('base/breath.js');

// A chase along a line. lost: seconds until the hunter has found the trail again, each time the deer has run.
function chase({ warm = 0.5, snow = 0, stout = 1, lost = 0, pace = 6.6, who = 'person', most = 1500 } = {}) {
  const deer = fresh('deer', { stout }),
    after = fresh(who);
  let gap = 25,
    runs = true,
    wait = 0;
  for (let t = 0; t < most; t += 0.1) {
    if (!runs && gap < 28 - 16 * tired(deer)) {
      runs = true;
      wait = lost;
    }
    if (runs && gap > 150 - 95 * tired(deer)) runs = false;
    gap += 0.1 * run(deer, 0.1, runs ? 9.8 : 0.4, { warm, snow });
    gap -= 0.1 * run(after, 0.1, (wait -= 0.1) > 0 ? 0.5 : pace, { warm, snow: snow * 0.4 });
    if (gap < 1.5) return t;
  }
  return Infinity;
}

test('a deer leaves a person and a wolf behind at first', () => {
  for (const who of ['person', 'wolf']) assert.ok(best(fresh('deer')) > best(fresh(who)));
  assert.ok(best(fresh('wolf')) > best(fresh('person')));
});
test('somebody who stays with it wears it down in some minutes, and somebody who loses the trail does not', () => {
  const kept = chase(),
    slips = chase({ lost: 10 });
  assert.ok(kept > 100 && kept < 300, `${kept} s`);
  assert.ok(slips > kept && slips < 600, `${slips} s`);
  assert.equal(chase({ lost: 50 }), Infinity);
});
test('heat, deep snow and age help whoever hunts', () => {
  const mild = chase({ lost: 10 });
  assert.ok(chase({ lost: 10, warm: 1 }) < mild);
  assert.ok(chase({ lost: 10, warm: 0.1 }) > mild);
  assert.ok(chase({ lost: 10, warm: 0.1, snow: 0.8 }) < chase({ lost: 10, warm: 0.1 }));
  assert.ok(chase({ lost: 10, stout: 0.75 }) < mild);
});
test('a wolf that sprints after a sound deer is out of breath long before the deer is', () => {
  const wolf = fresh('wolf'),
    deer = fresh('deer');
  for (let t = 0; t < 60; t += 0.1) {
    run(wolf, 0.1, 9.4, { warm: 0.2 });
    run(deer, 0.1, 9.8, { warm: 0.2 });
  }
  assert.ok(best(deer) >= best(wolf));
  assert.ok(!spent(deer));
});
test('one that is spent stands until it has cooled, and a night makes it whole', () => {
  const q = fresh('deer');
  for (let t = 0; t < 400 && !spent(q); t += 0.1) run(q, 0.1, 9.8, { warm: 1 });
  assert.ok(spent(q));
  assert.ok(run(q, 0.1, 9.8) < 1);
  for (let t = 0; t < 20; t += 0.1) run(q, 0.1, 0);
  assert.ok(run(q, 0.1, 9.8) < 1, 'twenty seconds are not enough');
  rest(q, 1);
  assert.equal(tired(q), 0);
});
