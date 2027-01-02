// People who fight with weapons (base/brawl.js, base/wits.js): what somebody has learnt, what they wear and how much breath they have decides, and no dice do.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Duel, duels } = await import('base/tools/duel.js'),
  { GEAR, WEAR } = await import('base/crowd.js'),
  { means, notices, fresh } = await import('base/wits.js'),
  sword = (skill, o) => ({ gear: GEAR.sword, skill, ...o }),
  met = (r, who, part) => Object.entries(r.met).reduce((n, [k, v]) => n + (k[0] === who && (!part || k.endsWith(part)) ? v : 0), 0); // prettier-ignore

test('whoever has learnt it wins, also when out of breath, and is hit less often', () => {
  const r = duels(sword(0.9), sword(0.2), 40);
  assert.ok(r.won >= 34, `${r.won} of 40`);
  assert.ok(met(r, 'a') > met(r, 'b'));
  const t = duels(sword(0.9, { wind: 0.05 }), sword(0.2), 30);
  assert.ok(t.won >= 22, `${t.won} of 30 out of breath`);
  const h = duels(sword(0.9, { wind: 0, health: 0.4 }), sword(0.3), 40);
  assert.ok(h.won < r.won, `${h.won} of 40 when hurt as well`);
});
test('a shield is worth having, and so is plate, but whoever is much better gets round it', () => {
  assert.ok(duels(sword(0.6, { wear: WEAR.shield }), sword(0.6), 40).won > 21);
  const plate = { gear: GEAR.mace, wear: WEAR.plates | WEAR.helmet, skill: 0.5 };
  assert.ok(duels(sword(0.6), sword(0.6, { wear: WEAR.plates | WEAR.helmet }), 40).won < 19);
  assert.ok(duels(sword(0.9), plate, 30).won > 17);
});
test('they go about it by what each of them is', () => {
  const me = { skill: 0.7, load: 0, legs: 1, wind: 1, board: false },
    plate = { skill: 0.5, load: 0.25, legs: 1, wind: 1, iron: true };
  assert.equal(means(me, plate), 'circles');
  assert.equal(means({ ...me, legs: 0.3 }, plate) === 'circles', false); // not on a bad leg
  assert.equal(means({ ...me, board: true }, me, 0.5), 'waits');
  assert.equal(means({ ...me, wind: 0.1 }, me), 'breathes');
  assert.equal(means(me, { ...me, wind: 0.1 }), 'presses');
  assert.equal(means({ ...me, skill: 0.1 }, plate), 'wild');
});
test('a fight can be looked at before any time has gone by', () => {
  const D = new Duel([sword(0.6), sword(0.4)], 3);
  D.step(0);
  for (const { f } of D.men) assert.ok(f.means && Number.isFinite(f.x + f.z + f.yaw));
});
test('seen in time or not: by who strikes, who is struck at, and their breath', () => {
  const late = (hard, s, o) => notices(0.6, hard, s, o) > 0.64;
  assert.ok(!late(0.1, 0.9) && late(0.6, 0.3));
  assert.ok(late(0.4, 0.75 * fresh(0)) && !late(0.4, 0.75));
  assert.ok(notices(0.6, 0.4, 0.6, { board: true }) < notices(0.6, 0.4, 0.6));
});
test('nobody is jerked about as they go down and get up, and everybody gets up or stays', () => {
  let fell = 0;
  for (let i = 1; i <= 12; i++) {
    const D = new Duel([sword(0.6), { gear: GEAR.mace, skill: 0.6 }], i);
    while (!D.over && D.t < 60) {
      const was = D.men.map(({ f }) => [f.x, f.z, !!f.over]);
      D.step();
      D.men.forEach(({ f }, k) => {
        assert.ok(Number.isFinite(f.x + f.z + f.yaw));
        if (!f.over) return;
        if (!was[k][2]) return void fell++;
        if (f.over.E.T.t < 0.05) return; // from here on they are where their hips are, not their feet
        assert.ok(Math.hypot(f.x - was[k][0], f.z - was[k][1]) < 0.35);
      });
    }
  }
  assert.ok(fell > 3, `${fell} falls`);
});
