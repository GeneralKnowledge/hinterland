// Two shield walls that wear each other down (base/respite.js), and what somebody carries who has been through it (wounds.js, tells).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Battle } = await import('base/battle.js'),
  { grind } = await import('base/respite.js'),
  { Wounds } = await import('base/wounds.js'),
  { rng } = await import('base/random.js');
const fight = (seed, secs, see) => {
  Math.random = rng(seed);
  const battle = new Battle({ seed });
  grind(battle, { x: 0, z: 0, n: 30, who: (side, i) => ({ id: side * 100 + i, p: { id: side * 100 + i } }) });
  for (let t = 0; t < secs && battle.over === null; t += 1 / 20) (battle.update(1 / 20), see?.(battle, t));
  return battle;
};
let through = 0,
  before = 0,
  helpers = 0,
  steps = 0;
const all = Array.from({ length: 8 }, (_, i) =>
  fight(11 + i * 7, 900, (b, t) => {
    if (t % 0.5 > 0.05) return;
    for (const m of b.men)
      if (m.aid && m.mode === 'fight' && b.relief.back) {
        helpers++;
        if (b.relief.behind(m, m.side) < -0.7) before++;
      }
    for (const m of b.men)
      if (m.takes?.there && m.takes.to) {
        steps++;
        if (
          b.men.some(k => k !== m && k.post && k.side === m.side && Math.hypot(k.x - m.x, k.z - m.z) < 0.35)
        )
          through++;
      }
  }),
);
test('it is slow: most take minutes, with pauses in which the rows change places', () => {
  const long = all.filter(b => b.t > 180);
  assert.ok(long.length >= 6, `${long.length} of 8 took more than three minutes`);
  for (const b of long) assert.ok(b.relief.pauses > 3 && b.relief.relieved > 20);
});
test('those who fetch the wounded bring some of them out alive', () => {
  const saved = [0, 1].map(s => all.reduce((n, b) => n + b.relief.saved[s], 0));
  assert.ok(saved[0] + saved[1] > 4, `${saved}`);
});
test('they stay behind their own front row', () => {
  assert.ok(
    helpers > 5000 && before < 0.002 * helpers,
    `${before} of ${helpers} times one of them was before it`,
  );
});
test('neither side is favoured', () => {
  // eight battles can all go the same way by chance: how many fall on each side says more
  const [a, b] = [0, 1].map(s => all.reduce((n, b) => n + b.fallen[s], 0));
  assert.ok(a / (a + b) > 0.3 && a / (a + b) < 0.7, `${a} fell on one side and ${b} on the other`);
});
test('the wounded are let go of when an enemy comes, and nobody jumps', () => {
  const was = new Map();
  let most = 0;
  fight(5, 240, b => {
    for (const m of b.men) {
      const w = was.get(m);
      if (w && m.mode === 'fight') most = Math.max(most, Math.hypot(m.x - w[0], m.z - w[1]));
      was.set(m, [m.x, m.z]);
    }
  });
  assert.ok(most < 0.6, `somebody moved ${most.toFixed(2)} m in a twentieth of a second`);
});
test('an old loss teaches, and shows; one of today does neither yet', () => {
  const w = new Wounds(),
    p = {},
    fresh = {};
  w.day = 100;
  w.lose(p, { what: 'eye', side: 1, day: 10 });
  w.lose(p, { what: 'finger', side: 1, n: 2, day: 10 });
  w.lose(fresh, { what: 'eye', side: 1 });
  const t = w.tells(p);
  assert.ok(t.knows > 0.3 && t.knows < 1 && t.grim > 0.3 && t.grim < 1);
  assert.equal(w.tells(fresh), null);
  assert.equal(w.tells({}), null);
  for (let i = 0; i < 9; i++)
    (w.lose(p, { what: 'finger', side: 1, n: 2 }), w.lose(p, { what: 'scar', side: 1, part: 'head' }));
  assert.equal(w.get(p).lost.find(l => l.what === 'finger').n, 5);
  assert.ok(w.get(p).lost.filter(l => l.what === 'scar').length <= 5);
});
test('whoever looks like that keeps their heart, and is not the first that anybody picks', () => {
  const pick = grim => {
    const b = new Battle({ seed: 3 }),
      m = b.add({ id: 1, p: {}, side: 0, x: 0, z: 0, yaw: 0, gear: 1, heart: 0.4 });
    b.add({ id: 2, p: {}, side: 1, x: -0.3, z: -3, yaw: 0, gear: 1 });
    b.add({ id: 3, p: {}, side: 1, x: 0.5, z: -3.1, yaw: 0, gear: 1 });
    if (grim) b.seasoned(b.at.get(2), { knows: 0.5, grim: 0.8 });
    for (let i = 0; i < 4; i++) b.update(1 / 20);
    return m.foe;
  };
  assert.equal(pick(false), 2);
  assert.equal(pick(true), 3);
});
test('they are taken round the end of their own wall, not through it', () => {
  assert.ok(steps > 60 && through < 0.08 * steps, `${through} of ${steps}`);
});
