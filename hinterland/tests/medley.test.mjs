// People who do the same, each in their own way (base/medley.js): the wounded, a cheering crowd. No two alike, nobody in the ground, nothing that jumps.
import { wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { MEDLEYS } = await import('base/medleys.js'),
  { Medley } = await import('base/medley.js'),
  { some } = await import('base/acting.js'),
  { Moves, Mover, PART } = await import('base/moves.js');
const M = new Moves(),
  out = new Float32Array(16 * 8),
  names = Object.keys(PART).slice(0, 15),
  PARTS = ['head', 'neck', 'chest', 'belly', 'arm', 'leg'],
  who = i => ({ id: i * 13 + 5, sore: { part: PARTS[i % 6], side: i % 4 < 2 ? 1 : -1, cut: i % 12 === 4 } }),
  // one of them for `long` seconds: where each joint is, picture by picture
  play = (kind, i, long, how = () => ({})) => {
    const { id, sore } = who(i),
      body = new Mover(id),
      all = [];
    for (let t = 0; t < long; t += 1 / 30) {
      const mixes = { kind, sore, ...how(t) };
      body.show(M, { id, yaw: 0, mixes }, 0, 1 / 30, t, out, 0);
      if (t > 1) all.push([...M.at.slice(0, 45)]);
    }
    return all;
  },
  apart = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0) / 15);

for (const kind in MEDLEYS) {
  const all = Array.from({ length: 24 }, (_, i) => play(kind, i, 9));
  test(`${kind}: nobody goes into the ground, and nothing jumps`, () => {
    for (const one of all) {
      let fast;
      one.forEach((now, n) => {
        assert.equal(wrong(now), null);
        names.forEach((p, i) => assert.ok(now[i * 3 + 1] > (/^hand/.test(p) ? -0.07 : /^fore/.test(p) ? -0.05 : 0), `${p} at ${now[i * 3 + 1].toFixed(3)}`)); // prettier-ignore
        const v = n && now.map((x, i) => (x - one[n - 1][i]) * 30);
        if (fast)
          for (let i = 0; i < 45; i += 3) {
            const jump = Math.hypot(v[i] - fast[i], v[i + 1] - fast[i + 1], v[i + 2] - fast[i + 2]);
            assert.ok(jump < 6, `${names[i / 3]} by ${jump.toFixed(1)} m/s`);
          }
        fast = v;
      });
    }
  });
  test(`${kind}: no two alike, at any moment, and not in time with each other`, () => {
    for (let n = 0; n < all[0].length; n += 15)
      for (let i = 0; i < 24; i++)
        for (let j = 0; j < i; j++) {
          const d = apart(all[i][n], all[j][n]);
          assert.ok(
            d > (MEDLEYS[kind].stands || MEDLEYS[kind].narrow ? 0.03 : 0.05),
            `${i} and ${j} are ${d.toFixed(3)} m apart`,
          );
        }
    // how fast each moves, from moment to moment: whether that goes up and down together
    const pace = all.map(a => a.slice(1).map((v, n) => apart(v, a[n]))),
      along = pace.map(p => {
        const m = p.reduce((s, v) => s + v, 0) / p.length,
          q = p.map(v => v - m),
          l = Math.hypot(...q);
        return q.map(v => v / l);
      });
    let sum = 0;
    for (let i = 0; i < 24; i++) for (let j = 0; j < i; j++) sum += along[i].reduce((s, v, n) => s + v * along[j][n], 0); // prettier-ignore
    assert.ok(Math.abs(sum / 276) < 0.08, `together by ${(sum / 276).toFixed(3)}`);
  });
}
test('the same person always does the same', () => assert.deepEqual(play('back', 3, 3), play('back', 3, 3)));
test('a hand is on what hurts, more often than anywhere else', () => {
  const m = new Medley('curled', 4, { part: 'belly', side: 1 });
  let on = 0;
  for (let t = 0; t < 120; t += 0.5)
    on += m.now(t).hands.some(h => (h.far > 0.5 ? h.to : h.from) === 'wound');
  assert.ok(on > 150, `${on} of 240`);
});
test('the arm that has been cut off is held up, and ends at the elbow', () => {
  const i = 4, // their right one
    a = play('back', i, 20).map(p => p[PART.foreL * 3 + 1 + (who(i).sore.side > 0 ? 3 : 0)]);
  assert.ok(a.filter(y => y > 0.3).length > a.length * 0.5, 'the elbow is up most of the time');
  new Mover(1).show(M, { id: 1, yaw: 0, act: 'idle-a', cut: 1 }, 0, 0.03, 0, out, 0);
  for (const y of [1.1, 1.0, 0.8]) {
    // as the shader does it
    const o = PART.foreR * 8,
      p = [0.23, y, 0.02],
      cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      q = [...out.slice(o, o + 3)],
      c = cross(q, cross(q, p));
    assert.ok(Math.abs(p[1] + 2 * c[1] + out[o + 5] - M.at[PART.foreR * 3 + 1]) < 1e-5);
  }
});
test('it goes out of them, and then nothing moves', () => {
  for (let i = 0; i < 12; i++)
    for (const kind of ['back', 'belly', 'curled']) {
      const a = play(kind, i, 6, t => ({ limp: Math.max(0, Math.min(1, (t - 2) / 1.5)) })),
        end = a.at(-1);
      assert.ok(apart(end, a.at(-20)) < 1e-6);
      assert.ok(
        end[PART.head * 3 + 1] < 0.35 && end[PART.handL * 3 + 1] < 0.55,
        `${kind} ${i}: ${end[PART.head * 3 + 1]}`,
      );
    }
});
test('hands and feet that carry stay on their spot while they drag themselves along', () => {
  const m = new Medley('belly', 9, { part: 'chest', side: 1 });
  let was, slip = 0, n = 0; // prettier-ignore
  for (let round = 0; round < 3; round += 0.02) {
    const f = m.now(3, { round, moves: 1 }).hands[0].to;
    if (was && f[1] < 1e-6 && was[1] < 1e-6 && f[2] < was[2]) {
      slip = Math.max(slip, Math.abs(f[2] - was[2] + 0.02 * 0.42));
      n++;
    }
    was = f;
  }
  assert.ok(n > 40 && slip < 0.001, `${n}: ${slip}`);
});
test('those far off', () => {
  const T = M.table([...some('back', 3), ...some('curled', 2, { behind: true }, 'round')]);
  assert.ok(T.at.back2 && T.at.round1);
});
