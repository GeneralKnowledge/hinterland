// Whoever uses a thing has their hands on it: every use in base/uses.js, a whole round of it, for a body that stands or sits still.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { USES, LED, Worker, bent } = await import('base/uses.js'),
  { THINGS } = await import('base/held.js'),
  { second } = await import('base/grips.js'),
  BODY = { upper: 0.29, fore: 0.27, palm: 0.062, right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1] };

test('every use names things there are, and hands only go to handles they have', () => {
  for (const name of Object.values(LED)) assert.ok(THINGS[name], name);
  for (const [name, U] of Object.entries(USES))
    for (const p of U.things) {
      const K = THINGS[p.thing];
      assert.ok(K, `${name}: ${p.thing}`);
      if (p.hang || p.stands) continue;
      (p.hands ?? [1, -1]).forEach((h, i) => h && assert.ok((p.grips ?? K.grips)[i], `${name}: handle ${i}`));
      assert.ok(
        p.keys.length && p.keys.every((k, i) => !i || k.u > p.keys[i - 1].u),
        `${name}: keys in order`,
      );
    }
});
test('the hands stay within 2 cm of the handles, all the way round', () => {
  for (const [name, U] of Object.entries(USES)) {
    if (name === 'pull') continue; // the cart says where it is
    const w = new Worker(3),
      down = U.seat ? 0.4 : U.clip === 'sit-ground-idle' ? 0.75 : U.clip === 'fixing-kneeling' ? 0.4 : 0,
      hinge = [0, 1.0 - down, 0],
      S = [-1, 1].map(s => [s * 0.185, 1.42 - down, 0]);
    for (let t = 0; t < (U.long ?? 1) * 1.1; t += 1 / 30) {
      w.begin(name, 1 / 30, { mouth: [0, 1.6 - down, -0.12] });
      w.back(hinge, S, 0.62, 1 / 30);
      w.reach(S.map(p => bent(p, hinge, w.lean, w.turn)), BODY, 1 / 30); // prettier-ignore
      if (t > 0.6)
        w.want.forEach((q, i) => {
          if (q) assert.ok(w.arms[i].miss < 0.02, `${name}: hand ${i} is ${w.arms[i].miss.toFixed(3)} m off after ${t.toFixed(2)} s`); // prettier-ignore
        });
    }
  }
});
test('a second hand does not jump along a shaft while it is on it', () => {
  const S = [-0.185, 1.42, 0],
    spans = [[-0.6, -0.2], [0.2, 0.6]], // prettier-ignore
    at = [0.05, 1.05, -0.25],
    first = second(at, [0, 0.2, -0.98], spans, 0.015, [-0.1, 1, -0.5], S, BODY),
    then = second(at, [0, 0.2, -0.98], spans, 0.015, [0.1, 1, 0.2], S, BODY, first, 1);
  assert.ok(first.miss < 0.01);
  assert.equal(then.span, first.span);
});
test('what is closed in a fist is thin enough not to come out between the fingers, and no weapon burns', async () => {
  const { ARMS, STRINGS, shape } = await import('base/arms.js');
  for (const [i, arm] of ARMS.entries()) {
    const g = shape(i);
    if (!g || arm.over) continue; // worn over the hand, and meant to stand out between the fingers
    const { array: P } = g.attributes.position;
    // whatever crosses the 8 cm a hand is wide, by its ends
    for (let t = 0; t < P.length; t += 9) {
      const y = [P[t + 1], P[t + 4], P[t + 7]];
      if (Math.max(...y) < -0.03 || Math.min(...y) > 0.03) continue;
      if (STRINGS[i] && Math.min(...y) > -0.03 && Math.max(...y) > 0.055) continue;
      for (let k = t; k < t + 9; k += 3) assert.ok(Math.hypot(P[k], P[k + 2]) < 0.0185, `${arm.name} is ${Math.hypot(P[k], P[k + 2]).toFixed(3)} thick in the hand`); // prettier-ignore
    }
    assert.ok(Math.max(...g.attributes.aCol.array) < 1, `${arm.name} glows`);
  }
});
