// Nobody goes through a wall (base/stops.js): not on their own feet, not when they are thrown, not when they come down.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Stops } = await import('base/stops.js'),
  { within } = await import('base/blocks.js'),
  { Tumble } = await import('base/tumble.js'),
  { Bout } = await import('base/boxing.js');

// A house of 6 by 4 metres that stands askew, a thin wall of ten metres, and a bench.
const box = (x0, x1, y0, y1, z0, z1) => ({
    lo: [x0, y0, z0],
    hi: [x1, y1, z1],
    planes: [[1, 0, 0, x1], [-1, 0, 0, -x0], [0, 1, 0, y1], [0, -1, 0, -y0], [0, 0, 1, z1], [0, 0, -1, -z0]], // prettier-ignore
  }),
  house = { d: { x: 10, y: 0, z: 0, yaw: 0.6 }, solids: [box(-3, 3, 0, 3, -2, 2)] },
  wall = { d: { x: -10, y: 0, z: 0, yaw: 0 }, solids: [box(-0.15, 0.15, 0, 2, -5, 5)] },
  bench = { d: { x: 0, y: 0, z: 20, yaw: 0 }, solids: [box(-1, 1, 0, 0.45, -0.2, 0.2)] },
  things = [house, wall, bench],
  made = () => new Stops(() => things),
  inside = (x, y, z) => things.some(e => within(e.solids, e.d, x, y, z));

test('whoever wants to get behind a house goes round it', () => {
  for (const [to, from] of [
    [
      [17, 0],
      [3, 0],
    ],
    [
      [10, 7],
      [10, -7],
    ],
    [
      [-6, 0.1],
      [-14, 0],
    ],
    [
      [-6, 0],
      [-14, 0],
    ],
  ]) {
    // prettier-ignore
    const S = made(),
      f = { x: from[0], z: from[1] };
    let t = 0;
    for (; t < 25 && Math.hypot(to[0] - f.x, to[1] - f.z) > 0.5; t += 1 / 30) {
      const d = Math.hypot(to[0] - f.x, to[1] - f.z);
      S.now = t;
      f.x += ((to[0] - f.x) / d) * (3 / 30);
      f.z += ((to[1] - f.z) / d) * (3 / 30);
      S.keep(f, 0, 1 / 30, { goes: true });
      assert.ok(!inside(f.x, 1, f.z));
    }
    assert.ok(t < 14, `${from} to ${to} took ${t.toFixed(1)} s`);
  }
});
test('whoever is thrown at a wall, however hard, stays on their side of it, and it is told which way it looks', () => {
  for (const v of [2, 6, 15, 60]) {
    const S = made(),
      f = { x: -12, z: 1 };
    S.keep(f, 0, 0.03);
    let met = null;
    for (let i = 0; i < 40; i++) ((f.x += v / 30), (met = S.keep(f, 0, 1 / 30) ?? met));
    assert.ok(f.x < -10.4, `${f.x} at ${v} m/s`);
    assert.ok(met.nx < -0.9);
  }
});
test('a bench stops nobody, and whoever begins behind a wall’s stones is let out first', () => {
  const S = made(),
    f = { x: 0, z: 19 },
    g = { x: 10, z: 0 };
  for (let i = 0; i < 30; i++) ((f.z += 0.07), S.keep(f, 0, 1 / 30));
  assert.ok(f.z > 21);
  S.keep(g, 0, 1 / 30);
  for (let i = 0; i < 60; i++) ((g.x += 0.1), S.keep(g, 0, 1 / 30));
  assert.ok(Math.abs(g.x - 16) < 0.5, 'they walk out of it');
});
test('whoever lies there has their head and feet outside too', () => {
  const S = made(),
    f = { x: -11, z: 0, yaw: Math.PI / 2 };
  S.keep(f, 0, 1 / 30);
  for (let i = 0; i < 5; i++) S.keep(f, 0, 1 / 30, { flat: true });
  for (const k of [-0.7, 0, 0.7]) assert.ok(!inside(f.x + k, 0.2, f.z));
});
test('somebody knocked down beside a wall comes down against it: no head, hand or foot goes in', () => {
  const S = made(),
    men = [3, 4, 5].map(seed => {
      const b = new Bout(seed, {}, {});
      b.step(0.02);
      return b.men[0].made();
    });
  let free = 0;
  for (const [i, a] of men.entries()) {
    const to = [4.5, 0, 0.4],
      go = stops => {
        const T = new Tumble(
          a,
          { x: -11.1, z: 0, yaw: i * 2 },
          { part: 'body', to, tone: 0.3, who: i, stops },
        );
        for (let t = 0; T.loose && t < 6; t += 1 / 50) T.step(1 / 50);
        let n = 0;
        for (let k = 0; k < T.p.length; k += 3) if (T.p[k] > -10.1 && T.p[k + 1] < 2) n++;
        return n;
      };
    free += go(null);
    assert.equal(
      go((...a) => S.out(...a)),
      0,
    );
  }
  assert.ok(free, 'without it they would go through');
});
test('a wall stands between two or it does not', () => {
  const S = made();
  assert.ok(S.between({ x: -11, z: 0 }, { x: -9, z: 0 }, 1.2));
  assert.ok(!S.between({ x: -11, z: 0 }, { x: -11, z: 2 }, 1.2));
  assert.ok(!S.between({ x: -11, z: 0 }, { x: -9, z: 0 }, 2.5), 'over the top of it');
});
