// What the hurt do on the ground (base/plight.js): nobody the same, and always what their wound lets them.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Plight, LIES, headOf, turns } = await import('base/plight.js'),
  { Medley } = await import('base/medley.js');

const lies = (id, sore, how = {}, secs = 90) => {
  const q = { x: 0, z: 0, yaw: 0, t: 2, legs: 1, falls: 'front', lies: 'back', sore, ...how },
    p = new Plight(q, id),
    seen = {},
    way = [];
  let went = 0,
    x = 0,
    z = 0;
  for (let t = 0; t < secs; t += 0.05) {
    q.t += 0.05;
    p.step(0.05, { strength: 0.8, ...how.at?.(t, q) });
    if (way.at(-1) !== q.lies) way.push(q.lies);
    seen[q.lies] = (seen[q.lies] ?? 0) + 1;
    went += Math.hypot(q.x - x, q.z - z);
    [x, z] = [q.x, q.z];
  }
  return { q, p, seen, way, went };
};
const many = (sore, how, secs, n = 40) =>
  Array.from({ length: n }, (_, i) => lies(i * 7 + 3, sore, how, secs));
const share = (l, k) =>
  l.reduce((a, b) => a + (b.seen[k] ?? 0) / Object.values(b.seen).reduce((x, y) => x + y), 0) / l.length;

test('nobody goes the same way as somebody else, and each the same way twice', () => {
  const l = many({ part: 'chest', side: 1, how: 'cut' });
  assert.ok(new Set(l.map(o => o.way.join())).size > 30);
  assert.deepEqual(lies(5, { part: 'leg', side: 1 }).way, lies(5, { part: 'leg', side: 1 }).way);
});
test('it follows from where they are hurt', () => {
  const leg = many({ part: 'leg', side: 1, how: 'broken' }),
    belly = many({ part: 'belly', side: 1, how: 'stab' }),
    back = many({ part: 'chest', side: 1, how: 'stab' }, { legs: 0, lies: 'belly', falls: 'behind' });
  assert.ok(share(leg, 'sits') > 2 * share(belly, 'sits'));
  assert.ok(share(belly, 'curled') + share(belly, 'folded') > 0.35);
  for (const o of [...leg, ...back]) assert.ok(!o.seen.fours && !o.seen.kneels); // on what?
  for (const o of back) assert.ok(!o.seen.sits && !o.seen.folded, o.way.join());
  assert.ok(share(back, 'belly') + share(back, 'elbow') > 0.5 && share(back, 'belly') > share(back, 'back'));
  const arm = many({ part: 'arm', side: -1, cut: true, how: 'off' });
  for (const o of arm) assert.ok(!o.seen.fours);
});
test('with little left they sink down and hardly move', () => {
  const strong = many({ part: 'chest', side: 1 }, { at: () => ({ strength: 1 }) }),
    weak = many(
      { part: 'chest', side: 1 },
      { lies: 'fours', falls: 'behind', at: () => ({ strength: 0.09 }) },
    ),
    far = l => l.reduce((a, o) => a + o.went, 0) / l.length;
  for (const o of weak) assert.ok(['back', 'belly', 'curled'].includes(o.q.lies), o.q.lies);
  assert.ok(far(strong) > 3 * far(weak));
  assert.ok(far(strong) < 90 * 0.4 * 0.6);
});
test('somebody who stands over them: some lie still, some beg, some get away from there', () => {
  const l = many({ part: 'leg', side: 1 }, { at: () => ({ foe: { x: 0, z: 1.5 } }) }, 25, 60),
    n = k => l.filter(o => o.p.dares === k).length;
  assert.ok(n('still') > 5 && n('begs') > 5 && n('away') > 5);
  for (const o of l) if (o.p.dares === 'still') assert.ok(o.went === 0 && !o.q.asks);
  const gone = l.filter(o => o.p.dares === 'away' && o.went > 0.5);
  assert.ok(gone.length > 5);
  const away = gone.filter(o => Math.hypot(o.q.x, o.q.z - 1.5) > 1.5).length;
  assert.ok(away > 0.75 * gone.length, `${away} of ${gone.length}`);
});
test('whoever is to be carried can be turned on to their back from anything', () => {
  for (const k in LIES) {
    const o = lies(
      9,
      { part: 'chest', side: 1 },
      { lies: k, falls: LIES[k].ahead ? 'behind' : 'front', at: () => ({ led: true }) },
      1,
    );
    turns(o.q, 'back');
    for (let i = 0; i < 60; i++) o.p.step(0.05, { strength: 0.8, led: true });
    assert.equal(o.q.lies, 'back', k);
    assert.equal(headOf(o.q), 1);
  }
});
test('nothing of it jumps, whatever they do and however much it hurts', () => {
  for (const kind in LIES)
    for (let id = 0; id < 12; id++) {
      const m = new Medley(kind, id * 5 + 1, {
        part: ['belly', 'arm', 'leg', 'head', 'chest', 'neck'][id % 6],
        side: id % 2 ? 1 : -1,
      });
      let was = null,
        clock = 3;
      for (let t = 0; t < 20; t += 1 / 30) {
        const pang = Math.max(0, Math.sin(t * 0.9)),
          moves = Math.min(1, Math.max(0, Math.sin(t * 0.4) * 3));
        clock += (1 + 1.7 * pang) / 30;
        const n = m.now(t, { clock, pang, moves, round: t * 0.6, weak: 0.3 }),
          now = [...n.hips.slice(0, 2), ...n.up, ...n.feet.flat()];
        for (const v of now) assert.ok(Number.isFinite(v));
        if (was)
          now.forEach((v, i) =>
            assert.ok(Math.abs(v - was[i]) < 0.16, `${kind} ${id} ${i} ${t}: ${was[i]} ${v}`),
          );
        was = now;
      }
    }
});
