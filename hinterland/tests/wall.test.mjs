// The walls of the cities: where they run and what became of them (js/wall.js).
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { LINES, history, walk, rounds, gateAt, MENDED, HALF } = await import('../js/wall.js');
const TAU = Math.PI * 2,
  each = (n, f) => Array.from({ length: n }, (_, i) => f((i * TAU) / n));

test('a wall never comes closer than the streets and houses need, and is straight before every gate', () => {
  for (const l of Object.values(LINES)) {
    each(3600, a => {
      assert.ok(l.r(a) > 231.8, `${l.r(a)} at ${a}`);
      assert.ok(l.inner(a) >= 229.6 && l.r(a) < 290);
      const s = l.side(a),
        x = Math.cos(a) * l.r(a),
        z = Math.sin(a) * l.r(a),
        u = (x - s.p[0]) * s.ux + (z - s.p[1]) * s.uz;
      assert.ok(u > -0.01 && u < s.long + 0.01, 'the direction lies on its side');
    });
    for (let g = 0; g < 4; g++) assert.ok(Math.abs(l.r((g * TAU) / 4) - 232) < 0.01);
    const r = each(360, a => l.r(a));
    assert.ok(Math.max(...r) - Math.min(...r) > 20, 'and it is no circle');
  }
});
test('the ground is level under the wall and in the city, has no ditch before a gate, and does not jump', () => {
  for (const l of Object.values(LINES))
    each(720, a => {
      for (let d = 180; d < 470; d += 1) {
        const g = l.ground(d, a),
          e = l.ground(d + 1, a);
        if (d < g.R + 4) assert.ok(g.own === 0 && g.dug === 0);
        assert.ok(Math.abs(g.own - e.own) < 0.09 && Math.abs(g.dug - e.dug) < 1.4);
      }
    });
  for (let g = 0; g < 4; g++) assert.equal(LINES.hartholm.ground(249, (g * TAU) / 4).dug, 0);
});
test('the same world has the same wall, another has another, and there is always something to see', () => {
  for (const id of ['meridian', 'hartholm']) {
    assert.deepEqual(history(id, 5).parts, history(id, 5).parts);
    assert.notDeepEqual(history(id, 5).parts, history(id, 6).parts);
    let mends = 0;
    for (let s = 0; s < 30; s++) {
      const w = history(id, s * 977);
      mends += w.parts.reduce((t, p) => t + p.mends.length, 0);
      for (const [i, p] of w.parts.entries()) {
        assert.ok(
          p.high >= 4 && p.high <= 10.7 && p.u1 - p.u0 > 8 && p.u1 - p.u0 < 75,
          `${p.high} ${p.u1 - p.u0}`,
        );
        assert.ok(Math.abs(p.high - w.parts[(i + 1) % w.parts.length].high) < 2.61);
        assert.ok(p.mends.every(m => m.at > 0 && m.at < p.u1 - p.u0));
      }
      assert.equal(w.parts.filter(p => gateAt(w, p, -1)).length, 4);
      assert.equal(w.parts.filter(p => gateAt(w, p, 1)).length, 4);
    }
    assert.ok(mends / 30 > 4);
  }
});
test('it is higher where one can walk up to it than above a slope', () => {
  const l = [1, 2, 3, 4, 5, 6].flatMap(s => history('hartholm', s * 31).parts),
    mean = q => q.reduce((t, p) => t + p.high, 0) / q.length;
  assert.ok(mean(l.filter(p => p.easy > 0.8)) > mean(l.filter(p => p.easy < 0.2)) + 1.5);
});
test('one can walk on it all the way from gate to gate, a step at a time', () => {
  for (const id of ['meridian', 'hartholm'])
    for (let s = 0; s < 12; s++) {
      const w = history(id, s * 131),
        l = rounds(w);
      assert.equal(l.length, 4);
      for (const way of l) {
        let was = null;
        for (let i = 1; i < way.length; i++)
          for (let k = 0; k < 40; k++) {
            const r = way[i - 1][0] + ((way[i][0] - way[i - 1][0]) * k) / 40,
              a = way[i - 1][1] + ((way[i][1] - way[i - 1][1]) * k) / 40,
              y = walk(w, Math.cos(a) * r, Math.sin(a) * r);
            assert.ok(y !== null, `${id} ${s}: off the wall at ${r} ${a}`);
            if (was !== null) assert.ok(Math.abs(y - was) < 0.62, `${id} ${s}: a step of ${y - was}`);
            was = y;
          }
      }
    }
});
test('nobody is on the wall who stands beside it', () => {
  const w = history('hartholm', 3);
  each(500, a => {
    for (const r of [w.line.inner(a) - 0.3, 219, w.line.r(a) + HALF + 1])
      assert.equal(walk(w, Math.cos(a) * r, Math.sin(a) * r), null);
  });
});
test('an army that gets in leaves a hole, which is boarded up, built up again, and stays to be seen in the stone', () => {
  const at = day => history('meridian', 9, { since: [{ day: 100, from: 2 }], day }),
    holes = w => w.parts.filter(p => p.breach);
  assert.equal(holes(at(99)).length, 0);
  assert.deepEqual(
    [101, 130, 160].map(d => holes(at(d))[0].breach.stage),
    [0, 1, 2],
  );
  const w = at(100 + MENDED + 1);
  assert.equal(holes(w).length, 0);
  assert.equal(w.parts.flatMap(p => p.mends).filter(m => m.style === 'new').length, 1);
  assert.equal(w.log.at(-1).day, 100);
});
