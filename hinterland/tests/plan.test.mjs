// Outlines of any shape (base/plan.js): the roof covers all of it, once, and nothing else; so does the floor.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng } from '../../base/random.js';
const { area, tidy, fault, roof, strips, inside, simple, middle, inset, clip, gables } =
  await import('base/plan.js');

const flat = q => Math.abs(area(q)),
  covers = (p, what, how) => {
    const { pieces, most } = roof(p, 0, how),
      A = area(p),
      sum = pieces.reduce((s, o) => s + flat(o.q), 0);
    assert.ok(
      Math.abs(sum - A) < 1e-3 * A + 1e-3,
      `${what}: roof ${sum.toFixed(3)}, ground ${A.toFixed(3)} ${JSON.stringify(p)}`,
    );
    for (const o of pieces)
      for (const v of o.q) assert.ok(v[2] <= most + 1e-6 && v.every(Number.isFinite), what);
    const b = strips(p, 0.4).reduce((s, q) => s + flat(q), 0);
    assert.ok(Math.abs(b - A) < 0.02 * A, `${what}: floor ${b.toFixed(3)}, ground ${A.toFixed(3)}`);
  };
const SHAPES = {
  square: [[0, 0], [5, 0], [5, 5], [0, 5]],
  oblong: [[0, 0], [7, 0], [7, 4], [0, 4]],
  triangle: [[0, 0], [6, 0], [2, 5]],
  L: [[0, 0], [8, 0], [8, 4], [4, 4], [4, 8], [0, 8]],
  U: [[0, 0], [9, 0], [9, 7], [6, 7], [6, 3], [3, 3], [3, 7], [0, 7]],
  T: [[0, 0], [9, 0], [9, 3], [6, 3], [6, 8], [3, 8], [3, 3], [0, 3]],
  cross: [[3, 0], [6, 0], [6, 3], [9, 3], [9, 6], [6, 6], [6, 9], [3, 9], [3, 6], [0, 6], [0, 3], [3, 3]],
  hexagon: Array.from({ length: 6 }, (_, i) => [4 * Math.cos(i * 1.0472), 4 * Math.sin(i * 1.0472)]),
}; // prettier-ignore

test('one roof and one floor for every shape', () => {
  for (const k in SHAPES) covers(tidy(SHAPES[k]), k);
});
test('a thousand shapes nobody would draw', () => {
  const r = rng(0.42);
  let n = 0,
    dents = 0;
  while (n < 1000) {
    const m = 3 + Math.floor(r() * 9),
      p = tidy(
        Array.from({ length: m }, (_, i) => {
          const a = ((i + 0.8 * r()) / m) * 6.2832,
            d = 2 + 5 * r();
          return [d * Math.cos(a), d * Math.sin(a)];
        }),
      );
    if (fault(p)) continue;
    n++;
    if (p.some((a, i) => !inside(p, ...middle([p.at(i - 1), a, p[(i + 1) % p.length]])))) dents++;
    covers(p, 'shape ' + n);
  }
  assert.ok(dents > 200, `${dents} with a corner that points inwards`);
});
test('the roof stands out over the walls all the way round', () => {
  const p = tidy(SHAPES.L),
    { pieces } = roof(p, 0.4),
    sum = pieces.reduce((s, o) => s + flat(o.q), 0);
  assert.ok(Math.abs(sum - (48 + 32 * 0.4 + 4 * 0.16)) < 0.01, sum);
});
test('with gables, and as a lean-to, it still covers everything', () => {
  const r = rng(0.13);
  let n = 0;
  for (const k in SHAPES) {
    const p = tidy(SHAPES[k]),
      g = gables(p);
    if (g.length) n++;
    covers(p, k + ' gabled', { still: i => g.includes(i) });
    if (!['L', 'U', 'T', 'cross'].includes(k)) covers(p, k + ' leaning', { still: i => i > 0 });
  }
  assert.ok(n >= 4, `${n} have gables`);
  for (n = 0; n < 500; n++) {
    const m = 3 + Math.floor(r() * 5),
      p = tidy(
        Array.from({ length: m }, (_, i) => {
          const a = ((i + 0.6 * r()) / m) * 6.2832;
          return [5 * Math.cos(a), 4 * Math.sin(a)];
        }),
      ),
      up = p.map(() => r() < 0.5);
    if (up.every(Boolean)) up[0] = false;
    covers(p, 'round shape ' + n, { still: i => up[i] });
  }
});
test('what is wrong with a shape is said', () => {
  assert.equal(fault([[0, 0], [5, 5], [5, 0], [0, 5]]), 'crossed'); // prettier-ignore
  assert.equal(fault(tidy([[0, 0], [9, 0], [9, 1.5]])), 'narrow'); // prettier-ignore
  assert.equal(fault([[0, 0], [5, 0], [5, 4], [0.5, 4], [0, 3.6]]), 'short'); // prettier-ignore
  assert.equal(fault(tidy(SHAPES.triangle)), null);
});
test('a shaky finger still draws an L', () => {
  const r = rng(0.7),
    s = [],
    L = SHAPES.L;
  L.forEach((a, i) => {
    const b = L[(i + 1) % L.length];
    for (let k = 0; k < 20; k++)
      s.push([
        a[0] + ((b[0] - a[0]) * k) / 20 + 0.3 * (r() - 0.5),
        a[1] + ((b[1] - a[1]) * k) / 20 + 0.3 * (r() - 0.5),
      ]);
  });
  const p = simple(s.slice(7).concat(s.slice(0, 5)));
  assert.equal(p.length, 6);
  assert.ok(Math.abs(area(p) - 48) < 3);
});
test('smaller, larger, cut', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} is not ${b}`);
  near(area(inset(SHAPES.square, 1)), 9);
  near(area(inset(SHAPES.square, -1)), 49);
  assert.equal(inset(SHAPES.square, 3).length, 0);
  near(area(clip(SHAPES.square, [0, 2], [5, 2])), 15);
});
