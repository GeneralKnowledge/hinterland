// What hangs on somebody who is calm (base/sheathed.js), on its way into the hands: a blade leaves its scabbard by the mouth, a shield goes round the body and not through it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Worn } = await import('base/sheathed.js'),
  { JOINT, PART } = await import('base/moves.js'),
  BODY = { upper: 0.29, fore: 0.24, palm: 0.062, right: [1, 0, 0], up: [0, 1, 0], ahead: [0, 0, -1] },
  far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
// somebody who stands still, step by step from calm to armed
function draws(gear, board, see) {
  const w = new Worn(5);
  w.step(0, { gear, board, calm: true });
  let n = 0;
  do {
    w.step(1 / 60, { gear, board, calm: false });
    const got = {};
    w.pose({ by: [0, 0, 0], on: (_, p) => p, turned: v => v, shoulder: i => JOINT[PART.armL + i], BODY, put: (i, g, k) => (got[i] = { ...g, k }) }); // prettier-ignore
    see(
      w,
      w.things((_, p) => p),
      got,
    );
  } while ((w.t < 1 || w.s < 1) && ++n < 400);
  return n / 60;
}
test('a sword stays in line with its scabbard until its point is out, and the hand is on it', () => {
  const secs = draws(4, 0, (w, l, hands) => {
    const blade = l.find(q => q.thing === 'sword')?.T,
      sheath = l.find(q => q.thing === 'scabbard')?.T;
    if (!blade || w.T.swing > 0) return;
    const point = blade.at.map((v, i) => v + blade.Y[i] * 0.93),
      along = far(blade.at, sheath.at);
    // the mouth is on the blade
    const on = blade.at.map((v, i) => v + blade.Y[i] * along);
    assert.ok(far(on, sheath.at) < 0.03, `${w.t.toFixed(2)}: ${far(on, sheath.at)}`);
    assert.ok(point[1] < 1.1);
    if (w.T.out > 0)
      assert.ok(hands[1].k > 0.9 && hands[1].miss < 0.05, `${w.t.toFixed(2)}: ${hands[1].miss}`);
  });
  assert.ok(secs < 1.2);
});
// The same with a shield, and a stance to end in: what each hand reaches for is where that hand is, as far as it goes along.
const unit = v => v.map(q => q / Math.hypot(...v)),
  dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0),
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function stance(gear, see) {
  const w = new Worn(5),
    Y = unit([0.45, 0.4, -0.8]),
    X = unit(cross(Y, [0, 1, 0])),
    rest = [
      [-0.3, 1.0, -0.2],
      [0.36, 0.92, -0.3],
    ];
  w.step(0, { gear, board: 1, calm: true });
  for (let n = 0; n < 300 && (w.t < 1 || w.s < 1); n++) {
    w.step(1 / 60, { gear, board: 1, calm: false });
    // one after the other, as they bend a body
    const fist = rest.map(v => [...v]),
      put = (i, g, k) => (fist[i] = fist[i].map((v, j) => v + (g.w[j] + g.f[j] * BODY.palm - v) * k));
    w.pose({ by: [0, 0, 0], on: (_, p) => p, turned: v => v, shoulder: i => JOINT[PART.armL + i], BODY, put }); // prettier-ignore
    const arm = {
      at: [fist[0][0] - 0.07, fist[0][1], fist[0][2] + 0.12],
      X: [1, 0, 0],
      Y: [0, 1, 0],
      Z: [0, 0, 1],
    };
    see(w, w.things((_, p) => p, false, 0, { grip: { at: fist[1], X, Y, Z: cross(X, Y) }, hands: fist, arm }), fist); // prettier-ignore
  }
}
test('a shield is on the back, in a hand or on the arm, and never anywhere else', () => {
  for (const gear of [4, 1]) {
    let last;
    stance(gear, (w, l, fist) => {
      const s = l.find(q => q.thing.startsWith('roundshield'))?.T;
      if (!s) return;
      // how far each hand is from the boards
      const near = i => {
        const p = s.at.map((v, j) => fist[i][j] - v),
          d = dot(p, s.X);
        return Math.hypot(d, Math.max(0, Math.hypot(...p.map((v, j) => v - d * s.X[j])) - 0.31));
      };
      if (w.s > 0.3) assert.ok(Math.min(near(0), near(1)) < 0.09, `${gear} at ${w.s.toFixed(2)}: ${near(0)}, ${near(1)}`); // prettier-ignore
      if (last) assert.ok(far(s.at, last) < 0.13, `${gear} at ${w.s.toFixed(2)}: jumps ${far(s.at, last)}`);
      last = s.at;
      // the head, and the chest
      const head = [0, 1.66, 0].map((v, j) => v - s.at[j]);
      assert.ok(
        dot(head, s.X) > 0.04 || Math.hypot(...head) > 0.4,
        `${gear} at ${w.s.toFixed(2)}: in the head`,
      );
    });
  }
});
test('the shield is on the arm before the sword is drawn, and the blade comes forward in one sweep', () => {
  let was, turn;
  stance(4, (w, l) => {
    const T = l.find(q => q.thing === 'sword')?.T;
    if (w.t > 0.25 && w.t < 1) assert.ok(w.s > 0.85);
    if (!T || !w.T || w.T.swing <= 0.02) return;
    if (was) {
      const by = cross(was, T.Y);
      if (Math.hypot(...by) > 0.01) {
        if (turn) assert.ok(dot(unit(by), turn) > 0.9, `wiggles at ${w.t.toFixed(2)}`);
        turn = unit(by);
      }
    }
    was = T.Y;
  });
  assert.ok(turn);
});
test('nothing is put on again before the fight is over', () => {
  const w = new Worn(1);
  w.step(0, { gear: 5, board: 1, calm: false });
  assert.equal(w.step(0.1, { gear: 5, board: 1, calm: false }), false);
  assert.equal(w.step(0.1, { gear: 5, board: 1, calm: true }), true);
});
