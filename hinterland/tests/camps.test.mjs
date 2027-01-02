// Peoples in the wild with a way of their own: base/camps.js, and how they walk (base/gaits.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { style, camps, clad, STYLES } = await import('base/camps.js'),
  { Moves, Mover, PART } = await import('base/moves.js'),
  { UP } = await import('base/gaits.js');

test('a way of living follows from what they hold to, why they left and the land, and never from a name', () => {
  assert.equal(style({ why: 'robbed' }, { wood: 0.8 }), 'stakes');
  assert.equal(style({ to: 'lake' }, { water: 20 }), 'reeds');
  assert.equal(style({ to: 'lake' }, { water: null }), null, 'nobody lives by water that is not there');
  assert.equal(style({ to: 'dead' }, { field: 150 }), 'fallen');
  assert.equal(style({ to: 'stone', keeps: ['no names'] }), 'cords');
  assert.equal(style({ to: 'fire', why: 'cold' }), 'embers');
  assert.notEqual(style({ to: 'fire', why: 'cold', keeps: ['no fire'] }), 'embers');
  assert.equal(style({ to: 'wolf' }), null, 'the Wolfmen keep their own');
  assert.equal(style(), null);
});

test('every camp can be drawn, on sloping ground too, and leaves the ways in open', () => {
  assert.deepEqual(Object.keys(camps).sort(), Object.keys(STYLES).sort());
  for (const [name, draw] of Object.entries(camps)) {
    let n = 0;
    const solid = [],
      see = (...v) => (n++, v.flat(9).forEach(x => typeof x === 'number' && assert.ok(Number.isFinite(x), name))),
      b = {
        block(x, y, z, w, h, d, o = {}) {
          see(x, y, z, w, h, d);
          if (o.solid !== false) solid.push([x, z]);
          return b;
        },
        pillar(x, y, z, r, q, h) {
          see(x, y, z, r, q, h);
          return b;
        },
        hex(c, o = {}) {
          see(c);
          if (o.solid !== false) solid.push([c.reduce((s, q) => s + q[0], 0) / 8, c.reduce((s, q) => s + q[2], 0) / 8]);
          return b;
        },
        round(p, q, r) {
          see(p, q, r);
          return b;
        },
        loft(rings) {
          see(rings);
          return b;
        },
      }; // prettier-ignore
    draw(b, { many: 12, shore: { x: 12, z: 12, y: -1, out: 0.7 } }, (x, z) => 0.05 * x - 0.04 * z);
    assert.ok(n > 300, `${name} has only ${n} pieces`);
    // the first way in, from outside to the place round the fire
    for (let r = 14; r < 26; r += 0.5)
      for (const [x, z] of solid)
        assert.ok(Math.hypot(x - Math.sin(0.35) * r, z - Math.cos(0.35) * r) > 0.75, `${name}: something stands in the way at ${r} m`); // prettier-ignore
  }
});

test('each people has its own look, and no two of them are dressed alike', () => {
  const gaits = new Set();
  for (const name of Object.keys(STYLES)) {
    const l = Array.from({ length: 20 }, (_, i) => clad(name, 500 + i, { first: !i }));
    assert.ok(new Set(l.map(o => JSON.stringify([o.fit, o.worn, o.hood]))).size > 16, name);
    assert.deepEqual(clad(name, 507), clad(name, 507));
    for (const o of l) for (const v of o.fit) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 24, name);
    gaits.add(l[0].gait);
  }
  assert.equal(gaits.size, 5);
});

test('they walk each in their own way, and a foot that is down stays where it is', () => {
  const M = new Moves(),
    out = new Float32Array(16 * 8),
    speeds = { wary: 1.2, stilts: 1.6, march: 1.5, glide: 0.8, bearer: 1 },
    high = {};
  for (const [gait, v] of Object.entries(speeds)) {
    const m = new Mover(7),
      p = { id: 7, gait, gear: -1, yaw: 0, tall: 1 },
      dt = 1 / 60;
    let slip = 0,
      still = 0,
      was = null;
    for (let i = 0; i < 400; i++) {
      const at = m.show(M, p, v, dt, i * dt, out, 0),
        // the end of a pole, or the ankle
        feet = [0, 1].map(k => {
          const t = m.props?.[k].T;
          return t ? [0, 1, 2].map(c => t.at[c] - 1.39 * t.Y[c]) : [0, 1, 2].map(c => at[(PART.footL + k) * 3 + c]);
        }); // prettier-ignore
      if (i > 200) {
        high[gait] = Math.max(high[gait] ?? 0, at[PART.head * 3 + 1]);
        const low = Math.min(feet[0][1], feet[1][1]);
        assert.ok(low > -0.06 && low < 0.21, `${gait}: the lower foot is at ${low}`);
        for (const k of [0, 1])
          if (feet[k][1] < 0.1 && was[k][1] < 0.1) {
            slip += Math.abs((feet[k][2] - was[k][2]) / dt - v);
            still++;
          }
      }
      was = feet;
    }
    assert.ok(still > 60, `${gait}: hardly ever on the ground`);
    assert.ok(slip / still < 0.25 * v + 0.1, `${gait}: a foot slides ${(slip / still).toFixed(2)} m/s`);
  }
  assert.ok(high.stilts > high.march + UP - 0.15);
  assert.ok(high.wary < high.march - 0.1);
});
