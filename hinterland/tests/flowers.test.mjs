// The shapes and weeks of the flowers (base/flowers.js), without a picture.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { FLOWERS, NAMES, shape, open, bloom, out, beds } = await import('base/flowers.js');

test('each kind is whole, as high as it says, and cheap enough for a phone', () => {
  for (const n of NAMES) {
    const g = shape(n),
      p = g.attributes.position.array,
      ys = p.filter((_, i) => i % 3 === 1),
      top = Math.max(...ys);
    assert.ok(p.every(Number.isFinite) && g.attributes.normal.array.every(Number.isFinite), n);
    assert.ok(top > 0.9 && top < 1.12, `${n} is ${top.toFixed(2)} high`);
    assert.ok(Math.max(...g.index.array) < p.length / 3, n);
    assert.ok(p.length / 3 < 700, `${n}: ${p.length / 3} corners`);
    console.log(n, p.length / 3);
    for (let i = 0; i < p.length; i += 3) assert.ok(Math.hypot(p[i], p[i + 2]) * FLOWERS[n].high < 0.45, `${n} stays by its root`);
  }
});
test('something flowers from the first of spring until autumn, each in its own weeks, and nothing in winter', () => {
  for (let y = 0; y < 0.5; y += 0.01) assert.ok(NAMES.some(n => open(FLOWERS[n], y) > 0.4), `day ${(y * 96).toFixed(0)}`);
  for (let y = 0.63; y < 0.999; y += 0.02) assert.ok(NAMES.every(n => !open(FLOWERS[n], y)), `day ${(y * 96).toFixed(0)}`);
  assert.ok(open(FLOWERS.bluebell, 0.13) === 1 && !open(FLOWERS.bluebell, 0.3));
  assert.ok(open(FLOWERS.foxglove, 0.3) === 1 && !open(FLOWERS.foxglove, 0.1));
});
test('what is not in flower is not drawn, and has its places again when it is', () => {
  const made = [];
  const set = beds(
    o => {
      const c = { o, amount: 0.5, seen: null, update() { this.seen = this.amount; } }; // prettier-ignore
      made.push(c);
      return c;
    },
    { kinds: ['bluebell', 'foxglove'], want: 'want=1.;' },
  );
  bloom(0.12);
  for (const c of made) c.update();
  assert.equal(set.bluebell.seen, 0.5);
  assert.equal(set.foxglove.seen, 0);
  assert.equal(set.foxglove.amount, 0.5);
  assert.ok(out('bluebell') === 1);
  bloom(0.27);
  // near and far stand in the same places: each has its share of the same tile
  assert.equal(set.afar.o.per, set.bluebell.o.per + set.foxglove.o.per);
  assert.deepEqual([set.bluebell.o.every, set.foxglove.o.every], [[2, 0], [2, 1]]); // prettier-ignore
});
