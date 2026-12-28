// Whoever sits, sits on the thing: hips on top of it, knees past its edge, feet on the ground or hanging, never below it.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { SEATS, seatOn, home, Seated } = await import('base/seat.js'),
  { PARTS, OFF, PART, JOINT } = await import('base/moves.js');

// A pose of somebody whose hips are where the recording has them, and a Moves that only notes which way each bone is to point.
const sat = (seat, id = 0) => {
  const a = new Float32Array(3 + PARTS * 4);
  for (let i = 0; i < PARTS; i++) a[3 + i * 4 + 3] = 1;
  a[1] = -0.45;
  a[2] = 0.287;
  const way = {},
    s = new Seated(id);
  s.pose({ point: (_, part, v) => (way[part] = v) }, a, 1 / 30, 'seat', seat, () => seat.floor);
  const go = (p, v, l) => p.map((e, i) => e + v[i] * l);
  return ['L', 'R'].map(e => {
    const hip = JOINT[0].map((v, i) => v + a[i] + OFF[PART['thigh' + e]][i]),
      knee = go(hip, way[PART['shin' + e]] && way[PART['thigh' + e]], Math.hypot(...OFF[PART['shin' + e]]));
    return { hip, knee, foot: go(knee, way[PART['shin' + e]], Math.hypot(...OFF[PART['foot' + e]])) };
  });
};
const over = 0.05;
test('on everything there is to sit on', () => {
  for (const kind of [...Object.keys(SEATS), [0.2, 0.17], [0.95, 0.2], [1.4, 0.2]]) {
    const seat = seatOn(kind, { x: 0, y: 0, z: 0 });
    for (const { hip, knee, foot } of sat(seat)) {
      assert.ok(
        Math.abs(hip[1] - seat.y - 0.125) < 0.01,
        `${kind}: hips ${hip[1].toFixed(2)} over ${seat.y}`,
      );
      assert.ok(knee[2] < -seat.lip - over, `${kind}: knees ${knee[2].toFixed(2)}, edge ${-seat.lip}`);
      assert.ok(foot[2] < -seat.lip, `${kind}: a foot is under it, ${foot[2].toFixed(2)}`);
      assert.ok(
        foot[1] > JOINT[PART.footL][1] - 0.02,
        `${kind}: a foot is in the ground, ${foot[1].toFixed(2)}`,
      );
      if (seat.y > 0.3 && seat.y < 0.5)
        assert.ok(foot[1] < JOINT[PART.footL][1] + 0.03, `${kind}: feet do not reach`);
    }
  }
});
test('a seat that stands in the world is where it is, whichever way they look', () => {
  const at = { x: 10, y: 3, z: -4, yaw: 1.1 },
    s = home(seatOn('bench', at, 0.4), at);
  assert.ok(
    Math.abs(s.x - 0.4) < 1e-9 && Math.abs(s.z) < 1e-9 && Math.abs(s.y - 0.44) < 1e-9 && s.floor === 0,
  );
  const q = home('bench', at, 0.5); // for a child it is twice as high
  assert.ok(Math.abs(q.x) < 1e-9 && Math.abs(q.z) < 1e-9 && Math.abs(q.y - 0.88) < 1e-9);
  assert.equal(home(undefined, at), null);
});
