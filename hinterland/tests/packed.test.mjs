// A house so full that nobody can fall over (base/packed.js), and the ring that is made of people (base/boxing.js): how they hold themselves, and that it is cheap.
import { wrong } from './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { Moves, PARTS } = await import('base/moves.js'),
  { Ways, Packed, KINDS } = await import('base/packed.js'),
  { Bout, HALF } = await import('base/boxing.js'),
  { Mason, within } = await import('base/blocks.js'),
  { inside, SIZE } = await import('base/pithouse.js');
const M = new Moves(),
  W = new Ways(M),
  out = new Float32Array(PARTS * 8);

test('they are made ahead, bit by bit, and then nothing is left to make', () => {
  let n = 0;
  while (!W.step()) n++;
  const had = W.made.size;
  assert.ok(n > 20 && had === n + 1);
  for (let i = 0; i < 300; i++)
    new Packed(W, i, { calm: KINDS[i % 5], loud: KINDS[(i + 1) % 5] }).pose(out, 0, i, 0.1);
  assert.equal(W.made.size, had);
});
test('from calm to beside themselves and back: nobody comes apart, goes into the ground or jumps, and no two are alike', () => {
  const all = Array.from({ length: 40 }, (_, i) => {
    const p = new Packed(W, i * 31 + 9, {
        calm: i % 2 ? 'overrail' : 'sways',
        loud: ['railroars', 'cheers', 'jeers'][i % 3],
      }),
      l = [];
    for (let t = 0; t < 14; t += 1 / 30) {
      p.up = +(t % 5 > 2.5);
      p.pose(out, 0, t, 1 / 30);
      const now = [...M.at.slice(0, 45)];
      assert.equal(wrong(now), null);
      for (let j = 1; j < 45; j += 3) assert.ok(now[j] > -0.05);
      l.push(now);
    }
    for (let n = 1; n < l.length; n++)
      for (let j = 0; j < 45; j += 3)
        assert.ok(Math.hypot(l[n][j] - l[n - 1][j], l[n][j + 1] - l[n - 1][j + 1], l[n][j + 2] - l[n - 1][j + 2]) * 30 < 9); // prettier-ignore
    return l;
  });
  for (let i = 0; i < 40; i++)
    for (let j = 0; j < i; j++) {
      let d = 0;
      for (let n = 0; n < all[0].length; n += 10)
        d += Math.sqrt(all[i][n].reduce((s, v, k) => s + (v - all[j][n][k]) ** 2, 0) / 15);
      d /= all[0].length / 10;
      assert.ok(d > 0.035, `${i} and ${j}: ${d.toFixed(3)}`);
    }
});
test('people are the ropes: whoever comes up against them is thrown back in, on their feet', () => {
  const like = o => ({
    skill: 0.5,
    strong: 0.5,
    tough: 0.5,
    quick: 0.5,
    heart: 0.5,
    bold: 0.5,
    tall: 1,
    ...o,
  });
  let shoves = 0;
  for (let s = 0; s < 6; s++) {
    const b = new Bout(s * 77 + 5, like(), like({ bold: 0.2 }), { wall: 'people' }),
      due = [];
    while (!b.over && b.t < 900) {
      b.step(0.02);
      for (const n of b.news)
        if (n.what === 'shoved') {
          shoves++;
          due.push({ m: b.men[n.who], t: b.t + 0.4, was: Math.max(...n.part.map(Math.abs)) });
        } else if (n.what === 'down') for (const d of due) if (d.m.i === n.who) d.hit = true;
      b.news.length = 0;
      for (const m of b.men) if (m.mode === 'box') assert.ok(Math.max(Math.abs(m.x), Math.abs(m.z)) < HALF);
      while (due[0]?.t < b.t) {
        const { m, was, hit } = due.shift();
        if (!hit && m.mode === 'box' && !m.clinch) assert.ok(Math.max(Math.abs(m.x), Math.abs(m.z)) < was + 0.12, 'further in than before'); // prettier-ignore
      }
    }
    assert.ok(b.over);
  }
  assert.ok(shoves > 40, `${shoves} in six fights`);
});
test('on a great night there is a wall of people, no rope, and hundreds of places, none in another or in the wood', () => {
  for (const k of [0.2, 0.71]) {
    const b = new Mason(k),
      { spots, ring } = inside(b, { k, great: true }),
      all = ['ring', 'ring2', 'rail', 'floor', 'mid', 'high', 'bar'].flatMap(n => spots[n]),
      here = { x: 0, y: 0, z: 0, yaw: 0 };
    assert.ok(all.length > 900, `${all.length}`);
    // nobody gets between two of the wall
    const at = a => Math.min(...spots.ring.map(q => { const d = Math.atan2(q.x - ring[0], q.z - ring[2]) - a; return Math.abs(d - 2 * Math.PI * Math.round(d / (2 * Math.PI))); })); // prettier-ignore
    for (let a = 0; a < 6.28; a += 0.02) assert.ok(at(a) < 0.17, `a gap at ${a.toFixed(2)}`);
    for (const q of spots.ring)
      assert.ok(Math.abs(q.y - SIZE.LOW) < 0.01 && !within(b.solids, here, q.x, q.y + 0.7, q.z));
    // and it is the same house otherwise
    assert.ok(inside(new Mason(k), { k }).spots.ring.length === 0);
  }
});
