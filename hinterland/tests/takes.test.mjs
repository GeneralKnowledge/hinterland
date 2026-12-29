// Everybody's own way of doing things (base/takes.js, vary.js, frail.js): out of recordings, no two alike, feet that stay where they are put, and injuries that show.
import { wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Own, Spell, dialsOf } = await import('base/takes.js'),
  { Vary } = await import('base/vary.js'),
  { goes, lifts, quick } = await import('base/frail.js'),
  { Moves, Mover, PART, PARTS } = await import('base/moves.js');
const M = new Moves(),
  out = new Float32Array(PARTS * 8),
  joints = a => (
    M.write(a, out, 0),
    Array.from({ length: 15 }, (_, i) => [...M.at.subarray(i * 3, i * 3 + 3)])
  ),
  far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  apart = (a, b) => a.reduce((s, x, i) => s + far(x, b[i]), 0) / a.length,
  // heel and toes of a foot in the pose just written
  sole = s => {
    const o = (PART.footL + s) * 8,
      at = ([x, y, z]) => {
        const [X, Y, Z, W] = out.subarray(o, o + 4),
          a = 2 * (Y * z - Z * y),
          b = 2 * (Z * x - X * z),
          c = 2 * (X * y - Y * x);
        return [x + W * a + Y * c - Z * b + out[o + 4], y + W * b + Z * a - X * c + out[o + 5], z + W * c + X * b - Y * a + out[o + 6]]; // prettier-ignore
      },
      x = s ? 0.09 : -0.09;
    return [at([x, 0, 0.065]), at([x, 0, -0.13])];
  };
const round = (own, v, n = 40) => {
  const a = [];
  for (let i = 0; i < n; i++) {
    const at = joints(own.pose(M.a, i / n, v));
    a.push({ at, feet: [...sole(0), ...sole(1)] });
  }
  return a;
};

test('people walk and run on the ground, and the foot that carries stays where it is', () => {
  for (const [kind, v, slip] of [
    ['walk', 0.6, 0.1],
    ['walk', 1.2, 0.1],
    ['walk', 1.8, 0.2],
    ['run', 3, 0.35],
  ])
    // prettier-ignore
    for (let id = 0; id < 40; id++) {
      const own = new Own(kind, id),
        go = own.far(v),
        r = round(own, v);
      let sum = 0,
        on = 0;
      r.forEach((k, i) => {
        const next = r[(i + 1) % r.length],
          low = Math.min(...k.feet.map(f => f[1]));
        assert.ok(low > -0.03, `${kind} ${id} at ${v}: ${low} below the ground`);
        if (kind === 'walk') assert.ok(low < 0.04, `${kind} ${id} floats at ${low}`);
        const down = k.feet.flatMap((f, j) => f[1] < 0.03 && next.feet[j][1] < 0.03 ? [Math.hypot(next.feet[j][0] - f[0], next.feet[j][2] - f[2] - go / r.length)] : []); // prettier-ignore
        if (down.length) (sum += Math.min(...down)), on++;
      });
      const slid = (sum / on) * r.length * (v / go);
      assert.ok(slid < slip, `${kind} ${id} at ${v}: slides ${slid.toFixed(2)} m/s`);
      assert.ok(go > 0.6 && go < 4, `${kind} ${id}: ${go} m for two steps`);
    }
});
test('no two people walk alike, and the same person always walks the same', () => {
  const all = Array.from({ length: 30 }, (_, i) => round(new Own('walk', i), 1.2, 10));
  for (let i = 0; i < 30; i++)
    for (let j = 0; j < i; j++) {
      const d = all[i].reduce((s, k, n) => s + apart(k.at, all[j][n].at), 0) / 10;
      assert.ok(d > 0.012, `${i} and ${j} are ${d} apart`);
    }
  assert.deepEqual(round(new Own('walk', 7), 1.2, 6), round(new Own('walk', 7), 1.2, 6));
});
test('every dial shows, comes on slowly, and to the left as to the right', () => {
  const plain = round(new Own('walk', 3), 0.9, 10);
  for (const d of dialsOf('walk')) {
    const k = round(new Own('walk', 3).set({ [d]: 1 }), 0.9, 10),
      off = k.reduce((s, q, n) => s + apart(q.at, plain[n].at), 0) / 10;
    assert.ok(off > 0.02, `${d} changes only ${off}`);
    for (const q of k) assert.ok(Math.min(...q.feet.map(f => f[1])) > -0.04, d + ' is in the ground');
  }
  const own = new Own('walk', 3);
  let was = joints(own.pose(M.a, 0.3, 0.9));
  for (let i = 0; i < 60; i++) {
    const at = joints(own.set({ old: 1 }, 1 / 30).pose(M.a, 0.3, 0.9));
    assert.ok(Math.max(...at.map((p, j) => far(p, was[j]))) < 0.09, 'it jumps');
    was = at;
  }
});
test('those who stand about, talk or weep do it each in their own order, without a jump', () => {
  for (const kind of ['stands', 'talks', 'argues', 'laughs', 'weeps', 'shivers']) {
    const all = Array.from({ length: 6 }, (_, i) => new Spell(kind, i * 7 + 1)),
      was = [];
    let near = 0;
    for (let t = 0; t < 20; t += 1 / 30) {
      const at = all.map(s => joints(s.pose(M.a, 1 / 30)));
      at.forEach((a, i) => {
        if (was[i]) for (let j = 0; j < 15; j++) assert.ok(far(a[j], was[i][j]) * 30 < 10.5, `${kind} ${i}: part ${j} at ${(far(a[j], was[i][j]) * 30).toFixed(1)} m/s`); // prettier-ignore
        was[i] = a;
        for (let j = 0; j < i; j++) if (apart(a, at[j]) < 0.02) near++;
      });
    }
    assert.ok(near < 0.06 * 600 * 15, `${kind}: alike in ${near} moments`);
  }
});
test('no stroke is like the one before, but a blow lands where and when it did', () => {
  const v = new Vary(5),
    at = n => joints(v.pose(M, 'sword-regular-a', 0.12, M.a, { lands: 0.27, n })),
    [a, b] = [at(1), at(2)];
  assert.ok(apart(a, b) > 0.004);
  const plain = joints(M.sample('sword-regular-a', 0.27));
  for (let n = 0; n < 20; n++) {
    const hit = joints(new Vary(n).pose(M, 'sword-regular-a', 0.27, M.a, { lands: 0.27, n }));
    assert.ok(far(hit[PART.handR], plain[PART.handR]) < 0.17, `${far(hit[PART.handR], plain[PART.handR])}`);
  }
  let was;
  for (let t = 0; t < 12; t += 1 / 60) {
    const k = joints(v.pose(M, 'hammering', t, M.a));
    if (was) for (let j = 0; j < 15; j++) assert.ok(far(k[j], was[j]) * 60 < 9, `hammering jumps at ${t}`);
    was = k;
  }
});
test('an injury shows for as long as it lasts: a limp on that side, an arm that goes less high, hopping on one leg', () => {
  const play = (p, v, look) => {
    const m = new Mover(4);
    for (let t = 0; t < 3; t += 1 / 30) {
      m.show(M, { id: 4, ...p }, v, 1 / 30, t, out, 0);
      if (t > 1.5) look([...M.at]);
    }
  };
  const high = f => {
    let y = 0;
    play(
      { gear: 4, frail: { armR: f }, ward: { side: 0, high: 1 } },
      0,
      at => (y = Math.max(y, at[PART.handR * 3 + 1])),
    );
    return y;
  };
  assert.ok(high(0) > high(0.4) + 0.03 && high(0.4) > high(0.9) + 0.1, [0, 0.4, 0.9].map(high).join(' '));
  // whoever has lost the right leg never puts it down
  let low = 9;
  play({ lost: [{ what: 'leg', side: 1 }] }, 1, at => (low = Math.min(low, at[PART.footR * 3 + 1])));
  assert.ok(low > 0.12, 'the leg that is not there is put down: ' + low);
  let held = 9;
  play({ frail: { belly: 0.8 } }, 0.7, at => (held = Math.min(held, Math.hypot(at[PART.handL * 3] - at[0], at[PART.handL * 3 + 1] - at[1] - 0.1, at[PART.handL * 3 + 2] - at[2] + 0.165)))); // prettier-ignore
  assert.ok(held < 0.12, 'nobody holds the belly: ' + held);
  assert.ok(goes({ frail: { legL: 0.15 } }) > 0.8 && goes({ frail: { legL: 1 } }) < 0.3);
  assert.equal(lifts({}, 1), 1);
  assert.equal(lifts({ lost: [{ what: 'arm', side: 1 }] }, 1), 0);
  assert.ok(quick({ frail: { armR: 0.5 } }) < 0.8 && quick({}) === 1);
});
test('nothing went wrong on the way', () => assert.equal(wrong(), null));

// "It's all in the knees" (Reuben, 28 December 2026): whoever is well stands on a nearly straight leg while they walk.
test('the leg that carries is nearly straight, and less so in the old', () => {
  const knee = (id, dials) => {
    const own = new Own('walk', id).set(dials),
      a = new Float32Array(3 + PARTS * 4);
    let sum = 0,
      most = 0;
    for (let i = 1; i < 10; i++) {
      own.pose(a, i / 20, 1.25);
      const [t, s] = [PART.thighL, PART.shinL].map(p => 2 * Math.atan2(a[3 + p * 4], a[6 + p * 4]) * 57.3);
      sum += (t - s) / 9;
      most = Math.max(most, t - s);
    }
    return [sum, most];
  };
  let all = 0;
  for (let id = 0; id < 30; id++) {
    const [mean, most] = knee(id);
    all += mean / 30;
    assert.ok(mean < 24 && most < 38, `${id} walks with bent knees: ${mean.toFixed(0)}, ${most.toFixed(0)}`);
  }
  assert.ok(all < 15, 'knees bent by ' + all.toFixed(1));
  assert.ok(knee(3, { old: 1 })[0] > 30);
});
