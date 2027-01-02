// How a champion goes about it (base/leap.js): with real spears that fly and real steel that meets a body, counted over several fights.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Duel } = await import('base/tools/duel.js'),
  { GEAR, WEAR } = await import('base/crowd.js');

const fights = (n, x, y, shield = WEAR.shield) => {
  const all = { won: 0, shed: 0, slipped: 0, leapt: 0, neck: 0, firsts: new Set() };
  for (let s = 1; s <= n; s++) {
    const D = new Duel([{ gear: GEAR.sword, wear: shield, skill: x, champion: true }, { gear: GEAR.sword, skill: y, champion: true, darts: 2 }], s, { apart: 28 }); // prettier-ignore
    while (!D.over && D.t < 60) D.step(1 / 60);
    all.won += D.won === 0;
    for (const k of ['shed', 'slipped', 'leapt']) all[k] += D.brawls.leaps.count[k];
    all.neck += D.log.some(l => l.on === 1 && !l.dart && (l.part === 'neck' || l.part === 'head'));
    all.firsts.add(D.t.toFixed(2));
  }
  return all;
};
const best = fights(12, 0.95, 0.7);

test('the first spear stays in the shield and the shield is dropped, the second goes by, and then comes the leap', () => {
  assert.ok(best.shed >= 9, `shed ${best.shed}`);
  assert.ok(best.slipped >= 6, `slipped ${best.slipped}`);
  assert.ok(best.leapt >= 9, `leapt ${best.leapt}`);
  assert.ok(best.neck >= 9, `neck or head ${best.neck}`);
  assert.ok(best.won >= 10, `won ${best.won}`);
});
test('no two of them go the same', () => assert.ok(best.firsts.size > 6, `${best.firsts.size}`));
test('somebody who is not that good does not get away with it every time', () => {
  const k = fights(16, 0.5, 0.75).won;
  assert.ok(k < 13, `${k} of 16`);
});
