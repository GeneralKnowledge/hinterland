// What animals do while nothing is wrong (base/atease.js), and where they get at water (base/shore.js): whether anybody stands like a statue, does the same
// thing over and over, or does just what its neighbour does.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { rng } = await import('base/random.js');
const { WAYS, TAKES, habit, bout } = await import('base/atease.js');
const { shore } = await import('base/shore.js');

function seeded(seed, f) {
  const was = Math.random;
  Math.random = rng(seed);
  try {
    return f();
  } finally {
    Math.random = was;
  }
}
// A few of a kind left to themselves for some minutes; what each was at, second by second.
const herd = (way, mood, n = 5, secs = 600) => {
  const l = Array.from({ length: n }, (_, i) => ({ x: i * 3, y: 0, z: 0, yaw: i, seed: i / n, lie: 0 })),
    said = l.map(() => []),
    far = [];
  for (let t = 0; t < secs * 10; t++)
    for (const [i, b] of l.entries()) {
      const { v, yaw, lie, low, look, tip, bank, hop } = habit(b, 0.1, {
        way,
        mood,
        mates: l,
        trunk: { x: 8, z: 4 },
        home: { x: 6, z: 0, r: 25 },
      });
      for (const q of [v, yaw, lie, low, look, tip, bank, hop])
        assert.ok(Number.isFinite(q), `${way} ${b.doing}`);
      b.yaw += Math.atan2(Math.sin(yaw - b.yaw), Math.cos(yaw - b.yaw)) * 0.2;
      b.lie += (lie - b.lie) * 0.1;
      b.x -= Math.sin(b.yaw) * v * 0.1;
      b.z -= Math.cos(b.yaw) * v * 0.1;
      if (t % 10 === 0) said[i].push(b.doing);
      far[i] = Math.max(far[i] ?? 0, Math.hypot(b.x - 6, b.z));
    }
  return { said, far };
};
test('every kind finds enough to do in every mood, and none of it lasts for ever', () => {
  for (const way in WAYS)
    for (const mood in WAYS[way])
      seeded(7, () => {
        const { said, far } = herd(way, mood);
        for (const l of said) {
          assert.ok(new Set(l).size >= (mood === 'rest' ? 3 : 4), `${way} ${mood}: only ${[...new Set(l)]}`);
          let same = 0,
            most = 0;
          l.forEach((k, i) => (most = Math.max(most, (same = k === l[i - 1] ? same + 1 : 1))));
          assert.ok(most < 240, `${way} ${mood}: ${most} s of the same`);
          for (const k of l) assert.ok(k in TAKES, k);
        }
        assert.ok(Math.max(...far) < 70, `${way} ${mood} strays ${Math.max(...far) | 0} m`);
      });
});
test('neighbours do not move as one, and nobody goes round in a loop', () => {
  for (const way of ['deer', 'gazelle', 'cow', 'goat'])
    seeded(3, () => {
      const { said } = herd(way, 'graze', 4, 1200);
      // how often the next thing after the same three things is the same one again
      for (const l of said) {
        const steps = l.filter((k, i) => k !== l[i - 1]),
          after = {};
        for (let i = 3; i < steps.length; i++) (after[steps.slice(i - 3, i)] ??= []).push(steps[i]);
        const open = Object.values(after).filter(a => a.length > 3);
        assert.ok(!open.length || open.some(a => new Set(a).size > 1), `${way} goes in a loop`);
      }
      const main = Object.keys(WAYS[way].graze)[0],
        both = said[0].filter((k, i) => k !== main && k === said[1][i]).length,
        one = said[0].filter(k => k !== main).length;
      assert.ok(both < one * 0.5, `${way}: ${both} of ${one} s in step`);
    });
});
test('part of the day is for eating, part for lying down', () => {
  const l = Array.from({ length: 96 }, (_, i) => bout(i / 96, i * 22, 5));
  assert.ok(l.includes('graze') && l.includes('rest'), [...new Set(l)].join());
});
test('they come to the water side by side, on dry feet, looking at it', () => {
  const wet = (x, z) => 20 - Math.hypot(x, z) + 2 * Math.sin(Math.atan2(x, z) * 3), // a pool with an uneven shore
    l = shore(50, 10, 60, { wet, h: () => 0 }, 6);
  assert.equal(l.length, 6);
  for (const p of l) {
    assert.ok(wet(p.x, p.z) <= 0 && wet(p.x - Math.sin(p.yaw), p.z - Math.cos(p.yaw)) > 0);
    for (const q of l) assert.ok(p === q || Math.hypot(p.x - q.x, p.z - q.z) > 1);
  }
  assert.equal(shore(200, 0, 60, { wet, h: () => 0 }, 3), null);
  assert.equal(shore(50, 10, 60, { wet, h: (x, z) => 3 * Math.hypot(x, z) }, 3), null, 'not over a cliff');
});
