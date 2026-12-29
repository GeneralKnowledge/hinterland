// Two get somebody off the ground who is hurt, on to poles and a cloak or on to a cart (base/pickup.js), from however he lies.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Moves, Mover, PART, PARTS, OFF, JOINT } = await import('base/moves.js'),
  { Pickup, ends, holds, height, lying } = await import('base/pickup.js'),
  { moved } = await import('base/solid.js'),
  M = new Moves(),
  DT = 1 / 30,
  { hypot, max, abs, sin, cos, PI } = Math,
  show = !!process.env.SHOW,
  BONES = [[1, 3], [2, 4], [3, 13], [4, 14], [5, 7], [6, 8], [7, 11], [8, 12], [0, 10], [10, 9]], // prettier-ignore
  far = (a, b) => hypot(...a.map((v, i) => v - b[i])),
  world = (pose, B, part, at) => {
    const [x, y, z] = moved(pose, 0, part, at);
    return [B.x + cos(B.yaw) * x + sin(B.yaw) * z, (B.y ?? 0) + y, B.z + cos(B.yaw) * z - sin(B.yaw) * x];
  };
class Man {
  constructor(id, o) {
    Object.assign(this, { id, tall: 1, gear: -1, wear: 0, act: 'idle-a', ...o });
    this.mover = new Mover(id);
    this.out = new Float32Array(PARTS * 8);
    this.t = 0;
  }
  draw(look, v = 0) {
    Object.assign(this, { ducks: null, lifts: null, act: 'idle-a' }, look);
    this.mover.show(M, this, v, DT, (this.t += DT), this.out, 0);
  }
}
function lifted(yaw, cart, seed, slot = 1) {
  const id = 71 + seed,
    sore = { kind: 'borne', sore: { part: ['leg', 'belly', 'chest'][seed % 3], side: 1 }, weak: 0.9, moves: 0, asks: 0, round: 0, limp: 0 }, // prettier-ignore
    him = new Man(id, { mixes: sore, yaw, x: 0, z: 0 });
  for (let t = 0; t < 4; t += DT) him.draw({});
  const l = { x: 0, z: 0, yaw, how: { id, tall: 1, lost: [] }, pose: Float32Array.from(him.out) },
    who = [0, 1].map(j => new Man(90 + j + seed * 2, { x: j ? 1.6 : -1.9, z: 2.2, yaw: 0 })),
    P = new Pickup(l, who, () => 0, { cart, slot }),
    r = { jump: 0, bone: 0, hand: 0, low: 9, walk: 0 };
  let was = null,
    t = 0;
  for (; !P.done && t < 60; t += DT) {
    const from = new Map(who.map(o => [o, [o.x, o.z]])),
      list = P.step(DT),
      B = P.body;
    list.forEach(({ o, look }) => {
      const v = hypot(o.x - from.get(o)[0], o.z - from.get(o)[1]) / DT;
      r.walk = max(r.walk, v);
      o.draw(look, v);
    });
    Object.assign(him, B);
    him.draw({});
    P.write(M, him.out, 0);
    const J = JOINT.slice(0, 15).map((j, i) => world(him.out, B, i, j));
    for (const [a, b] of BONES) r.bone = max(r.bone, abs(far(J[a], J[b]) - hypot(...OFF[b])));
    if (was) {
      const n = max(...J.map((j, i) => far(j, was[i])));
      if (n > r.jump)
        Object.assign(r, {
          jump: n,
          when: `${P.leg} ${P.t.toFixed(2)} ${J.map((j, i) => [far(j, was[i]), i])
            .sort((a, b) => b[0] - a[0])
            .slice(0, 3)
            .map(q => q[1] + ':' + q[0].toFixed(2))}`,
        });
    }
    was = J;
    if (P.leg === 'done' && P.litter)
      for (const o of who)
        holds(P.litter, o).lifts.grips.forEach((g, i) => {
          r.hand = max(r.hand, far(moved(o.out, 0, PART.handL + i, [i ? 0.23 : -0.23, 0.86, 0]), g));
        });
  }
  return { ...r, t, P, him, J: was, who };
}
test('on to a cloak between two poles, and up, from any side', () => {
  for (let i = 0; i < 8; i++) {
    const r = lifted((i * 2 * PI) / 8, null, i);
    if (show) console.log('litter', i, r.t.toFixed(1), r.jump.toFixed(3), r.when, r.bone.toFixed(4), r.hand.toFixed(3), r.walk.toFixed(2)); // prettier-ignore
    assert.ok(r.P.done && r.t < 32, `${r.t} s`);
    assert.ok(r.bone < 0.004, `a bone is ${r.bone} m off`);
    assert.ok(r.jump < 0.16, `${r.jump} m in a frame`);
    assert.ok(r.hand < 0.1, `a hand is ${r.hand} m off the poles`);
    assert.ok(abs(r.P.litter.y - height(1)) < 0.01);
    // he lies on it, not under it and not beside it
    const { litter: L } = r.P;
    for (const j of [0, 10, 9]) {
      const [x, y, z] = r.J[j];
      assert.ok(y > L.y - 0.05 && y < L.y + 0.7, `${j} at ${y}`);
      assert.ok(abs((x - L.x) * cos(L.yaw) - (z - L.z) * sin(L.yaw)) < 0.3);
    }
  }
});
test('on to a cart, over its side, wherever it stands', () => {
  for (let i = 0; i < 10; i++) {
    const a = (i * 2 * PI) / 10,
      C = { x: 3.4 * sin(a), y: 0, z: 3.4 * cos(a), yaw: i * 1.7 },
      r = lifted(i * 2.4, C, i, i % 2 ? 1 : -1);
    if (show) console.log('cart', i, r.t.toFixed(1), r.jump.toFixed(3), r.when, r.bone.toFixed(4), r.walk.toFixed(2), JSON.stringify(r.P.by), r.P.flip); // prettier-ignore
    assert.ok(r.P.done && r.t < 45, `${r.t} s`);
    assert.ok(r.bone < 0.004, `a bone is ${r.bone} m off`);
    assert.ok(r.jump < 0.16, `${r.jump} m in a frame`);
    const [x, y, z] = r.J[0];
    assert.ok(y > 0.95 && y < 1.4 && hypot(x - C.x, z - C.z) < 0.6, 'his hips are on it');
    // nobody stands in it
    for (const o of r.who) assert.ok(abs((o.x - C.x) * cos(C.yaw) - (o.z - C.z) * sin(C.yaw)) > 0.8);
  }
});
test('two walk a long way with him: hands on the poles, their arms as long as ever', () => {
  const L = { x: 0, y: height(1), z: 0, yaw: 0 },
    who = ends(L).map((p, i) => new Man(50 + i, p));
  let worst = 0;
  for (let t = 0; t < 12; t += DT) {
    L.z -= 1.23 * DT;
    ends(L).forEach((p, i) => {
      Object.assign(who[i], p);
      const h = holds(L, who[i]);
      who[i].draw(h, 1.23);
      if (t > 1.5) h.lifts.grips.forEach((g, k) => (worst = max(worst, far(moved(who[i].out, 0, PART.handL + k, [k ? 0.23 : -0.23, 0.86, 0]), g)))); // prettier-ignore
    });
  }
  if (show) console.log('way', worst.toFixed(3));
  assert.ok(worst < 0.1, `${worst} m off the poles`);
  assert.ok(lying(L).y < L.y);
});
test('two on one cart, for a minute: their arms may touch, but neither lies in the other nor hangs over the side', () => {
  const near = (p, a, b) => {
    const d = b.map((v, i) => v - a[i]),
      u = max(
        0,
        Math.min(1, d.reduce((n, v, i) => n + v * (p[i] - a[i]), 0) / d.reduce((n, v) => n + v * v, 1e-9)),
      );
    return far(p, a.map((v, i) => v + d[i] * u)); // prettier-ignore
  };
  for (let i = 0; i < 8; i++) {
    const C = { x: 0, y: 0, z: 0, yaw: 0 },
      two = [-1, 1].map(slot => {
        const mixes = { kind: 'borne', sore: { part: ['belly', 'leg', 'chest'][(i + slot + 3) % 3], side: slot }, weak: 0.95, moves: 0, asks: 0, round: i, limp: 0 }; // prettier-ignore
        return { slot, o: new Man(300 + i * 2 + slot, { mixes, ...lying(C, slot), rides: true }) };
      });
    let gap = 9,
      out = 0;
    for (let t = 0; t < 60; t += DT) {
      const [A, B] = two.map(q => {
        q.o.draw({});
        const J = JOINT.slice(0, 15).map((j, b) => world(q.o.out, q.o, b, j));
        for (const [x] of J) out = max(out, x * q.slot);
        return J;
      });
      for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (const [a, b] of BONES) gap = Math.min(gap, near(p, Q[a], Q[b])); // prettier-ignore
    }
    if (show) console.log('side by side', gap.toFixed(3), out.toFixed(3));
    assert.ok(gap > 0.03 && out < 0.72, `${gap} m apart, ${out} from the middle`);
  }
});
