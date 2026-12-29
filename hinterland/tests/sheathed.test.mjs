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
test('a shield goes round the body', () => {
  draws(4, 1, (w, l) => {
    const s = l.find(q => q.thing.startsWith('roundshield'))?.T;
    if (!s) return;
    const [x, , z] = s.at;
    assert.ok((x / 0.24) ** 2 + (z / 0.17) ** 2 > 1, `${w.s.toFixed(2)}: ${x}, ${z}`);
  });
});
test('nothing is put on again before the fight is over', () => {
  const w = new Worn(1);
  w.step(0, { gear: 5, board: 1, calm: false });
  assert.equal(w.step(0.1, { gear: 5, board: 1, calm: false }), false);
  assert.equal(w.step(0.1, { gear: 5, board: 1, calm: true }), true);
});
