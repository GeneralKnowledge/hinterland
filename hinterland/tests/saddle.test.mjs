// The saddle (base/saddle.js) and the hair of a horse (base/menagerie.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { saddle } = await import('base/saddle.js'),
  { MENAGERIE } = await import('base/menagerie.js');

const rig = MENAGERIE.horse[0],
  body = rig.lofts.filter(q => !q.apart && q.part === 'trunk');
test('a saddle lies on the horse: nothing of it in the body, and nothing far from it but the stirrups', () => {
  const { P, N, M, I } = saddle(rig);
  assert.ok(
    [...P, ...N].every(Number.isFinite) && Math.max(...I) < P.length / 3 && M.every(m => m >= 0 && m < 4),
  );
  assert.ok(I.length / 3 < 9000, `${I.length / 3} triangles`);
  let low = 9;
  for (let i = 0; i < P.length; i += 3) {
    const [x, y, z] = P.slice(i, i + 3),
      d = Math.min(...body.map(q => q.d(x, y, z)));
    assert.ok(d > -0.012, `${[x, y, z]} is ${d} deep in it`);
    if (y > 0.8 * rig.H) assert.ok(d < 0.25, `${[x, y, z]} is ${d} off`);
    low = Math.min(low, y);
  }
  assert.ok(low > 0.4 * rig.H);
});
test('a tail hangs clear of the horse but for its root', () => {
  const hair = rig.lofts.filter(q => q.apart && q.part === 'tail'),
    rest = rig.lofts.filter(q => !q.apart && q.part === 'trunk');
  assert.ok(hair.length > 6);
  for (const q of hair)
    for (const { p } of q.l) {
      const d = Math.min(...rest.map(r => r.d(p[0], p[1], p[2])));
      if (p[1] < 0.7 * rig.H) assert.ok(d > 0, `at ${p.slice(0, 3)} it is ${d} away`);
    }
});
