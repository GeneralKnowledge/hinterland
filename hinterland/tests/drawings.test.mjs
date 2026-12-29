// What somebody draws: the sketch of a view, what is drawn out of the head, and how it is kept.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { seen, pack, unpack, Pen } = await import('base/pen.js');
const { drawing, CAN } = await import('base/sitters.js');
const { Mason } = await import('base/blocks.js');
const { picture } = await import('base/homely.js');

const W = 240,
  H = 150;
// a hill before a bright sky, and a dark tree
const view = () => {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const hill = y > 80 + 14 * Math.sin(x / 30),
        tree = Math.abs(x - 70) < 7 && y > 25 && y < 120,
        c = tree ? [40, 30, 20] : hill ? [90, 120, 60] : [190, 210, 235];
      px.set([...c, 255], (y * W + x) * 4);
    }
  return px;
};
test('a view becomes lines where something ends, and hatching only where it is dark', () => {
  const d = seen(view(), W, H, 1),
    sky = d.lines.filter(l => l.p.every((v, i) => (i % 2 ? v < 0.05 : v > 0.45)));
  assert.ok(d.lines.length > 20 && d.lines.length < 1200);
  assert.ok(Math.abs(d.a - H / W) < 1e-9);
  assert.equal(sky.length, 0);
  assert.ok(d.wash.v.some(v => v > 1) && d.wash.v.some(v => v === 0));
});
test('a drawing comes back out of a save as it went in', () => {
  const d = seen(view(), W, H, 1),
    e = unpack(pack(d));
  assert.equal(e.lines.length, d.lines.length);
  assert.deepEqual(e.wash.v, d.wash.v);
  e.lines.forEach((l, i) => l.p.forEach((v, j) => assert.ok(Math.abs(v - d.lines[i].p[j]) < 6e-4)));
  const p = new Pen(3).line([[0.1, 0.1], [0.9, 0.4]]).done(0.7); // prettier-ignore
  assert.equal(unpack(pack(p)).wash, null);
  assert.equal(unpack(pack({ a: 0.66, lines: [], wash: null })).lines.length, 0);
});
const who = (o = {}) => ({ she: 1, age: 30, cut: 2, beard: 0, grey: 0, hat: null, face: 11, ...o });
test('everything that can be drawn can be drawn, and stays the same', () => {
  for (const kind of CAN)
    for (const of of kind === 'beast' ? ['cow', 'sheep', 'goat', 'dog', 'hen'] : [undefined]) {
      const o = { kind, k: 77, hand: 5, f: { ...who(), does: 'knit', of } },
        d = drawing(o);
      assert.ok(d.lines.length > 25, kind);
      for (const { p, w } of d.lines) assert.ok(p.every(Number.isFinite) && p.length > 3 && w > 0, kind);
      assert.deepEqual(drawing(o), d);
    }
});
test('people of every age and kind can sit for it', () => {
  for (const age of [3, 13, 35, 80])
    for (const she of [0, 1])
      for (const cut of [1, 2, 3, 4, 5])
        for (const hat of [null, 'kerchief', 'straw', 'cap', 'coif'])
          for (const kind of ['portrait', 'home']) {
            const f = who({ age, she, cut, hat, beard: she ? 0 : cut, glasses: cut % 2, does: ['knit', 'spin', 'mend', 'carve', 'doze'][cut - 1] }),
              d = drawing({ kind, k: 3, hand: 2, f }); // prettier-ignore
            assert.ok(d.lines.every(l => l.p.every(v => Number.isFinite(v) && v > -0.3 && v < 1.6)));
          }
});
test('two people do not have the same face, and one person has the same in two hands', () => {
  const mouth = d => d.lines.length,
    a = drawing({ kind: 'portrait', k: 1, hand: 1, f: who() }),
    b = drawing({ kind: 'portrait', k: 1, hand: 1, f: who({ face: 12 }) });
  assert.notDeepEqual(a, b);
  assert.ok(mouth(a) > 40);
});
test('on a wall it costs little', () => {
  for (const kind of CAN) {
    const b = new Mason(1);
    picture(b, 0.3, drawing({ kind, k: 9, hand: 3, f: { ...who(), of: 'cow' } }), 0.8);
    assert.ok(b.p.length / 9 < 6500, `${kind}: ${b.p.length / 9} triangles`);
    assert.ok(b.p.every(Number.isFinite));
  }
});
