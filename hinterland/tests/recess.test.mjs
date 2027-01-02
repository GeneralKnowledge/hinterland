// Doors and windows set back into their walls (js/raise.js), and the heaps, roofs and pots of the street: whole, and cheap enough.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('../js/map.js');
const { cities } = await import('../js/cities.js'),
  { Fabric, sides } = await import('../js/fabric.js'),
  { raise } = await import('../js/raise.js'),
  { Mason } = await import('base/blocks.js'),
  { put } = await import('base/goods.js'),
  { heap } = await import('base/handmade.js'),
  { herbs, awning, pot, POTS, cloth, hanging, cheese, shoe, fish } = await import('base/awning.js'),
  whole = m =>
    assert.ok([m.p, m.n, m.f, m.m].every(l => l.every(Number.isFinite)) && m.p.length === m.n.length);

// How far along a ray the first face is that looks towards whoever looks along it.
const first = (P, o, d) => {
  let best = Infinity;
  for (let i = 0; i < P.length; i += 9) {
    const [a, b, c] = [0, 3, 6].map(k => [P[i + k], P[i + k + 1], P[i + k + 2]]),
      sub = (p, q) => p.map((v, k) => v - q[k]),
      cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
      dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
      [e, f] = [sub(b, a), sub(c, a)],
      h = cross(d, f),
      k = dot(e, h);
    if (k < 1e-9) continue; // edge on, or its back
    const s = sub(o, a),
      u = dot(s, h) / k,
      q = cross(s, e),
      v = dot(d, q) / k;
    if (u >= 0 && v >= 0 && u + v <= 1) {
      const t = dot(f, q) / k;
      if (t > 0 && t < best) best = t;
    }
  }
  return best;
};

test('a door stands back in its wall, and nowhere can one look through a house', () => {
  const f = new Fabric(2, cities.hartholm).grow();
  let back = 0,
    n = 0,
    far = 0,
    near = 0;
  for (const h of f.s.houses
    .filter(h => h.state === 'stands' && h.kind === 'house' && !h.up && !h.grand)
    .slice(0, 120)) {
    const b = new Mason(h.look),
      g = new Mason(h.look),
      c = (g.close = new Mason(h.look));
    raise(b, g, h, f.near(h));
    for (const m of [b, g, c]) whole(m);
    far += (b.p.length + g.p.length) / 9;
    near += c.p.length / 9;
    const d = f.door(h),
      S = sides(h.out).map((s, i) => [s, i]).reduce((a, c) => (c[0][0] * h.fx + c[0][1] * h.fz > a[0][0] * h.fx + a[0][1] * h.fz ? c : a)), // prettier-ignore
      [s, i] = S,
      p = h.out[i],
      off = (d.x - p[0]) * s[0] + (d.z - p[1]) * s[1], // how far the one who stands there is before the wall
      t = first(b.p, [d.x - h.mid[0], 1.1, d.z - h.mid[1]], [-s[0], 0, -s[1]]);
    assert.ok(t < 6, 'there is a door');
    n++;
    if (t > off + 0.05) back++;
  }
  assert.ok(back > 0.6 * n, `${back} of ${n} doors stand back`);
  // what is drawn of every house as far as the street goes, and what only of those one stands before (quarter.js, CLOSE)
  assert.ok(far / n < 560 && near > 0.3 * far, `${far / n} triangles in a house, and ${near / n} close by`);
});

test('heaps, roofs and pots are whole, and there may be many of them', () => {
  const made = draw => {
    const b = new Mason(0.3);
    draw(put(b, 3, 0, 1, 0.7), b);
    whole(b);
    return b;
  };
  for (let k = 0.05; k < 1; k += 0.1) {
    const b = made(b => heap(b, 0, 0, 0, 0.5, 0.3, k, { long: 1 + k }));
    assert.ok(b.p.length / 9 < 200);
    const high = Math.max(...b.p.filter((_, i) => i % 3 === 1));
    assert.ok(high > 0.2 && high < 0.45, `${high} m high`);
    for (const form of POTS) assert.ok(made(b => pot(b, k, { form, plain: true })).p.length / 9 < 440, form);
    for (const draw of [
      b => cloth(b, k, 3, { rolled: k > 0.5 }),
      b => hanging(b, k, 3, 0.5, 0.9),
      b => cheese(b, k),
      b => shoe(b, k),
      b => herbs(b, k, 0.2, 0.3, 2),
      b => fish(b, k, { mat: 7 }),
    ])
      // prettier-ignore
      assert.ok(made(draw).p.length / 9 < 340);
    for (const kind of ['cloth', 'boards']) {
      const b = made(b => awning(b, b, k, { x0: -1.4, x1: 1.4, z0: -0.9, z1: 1.1, y0: 2.1, y1: 2.5, kind }));
      assert.ok(b.p.length / 9 < 1300, `${b.p.length / 9} in one of ${kind}`);
      assert.ok(Math.min(...b.p.filter((_, i) => i % 3 === 1)) > 1.7, 'nobody runs their head into it');
    }
  }
});
