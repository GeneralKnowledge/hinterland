// What people have taken from the country round where they live (base/gathered.js), and what that does to the woods.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Gathered, crowds } = await import('base/gathered.js'),
  { gathered, sample, out } = await import('../js/map.js'),
  { cities } = await import('../js/cities.js'),
  { linesOf } = await import('../js/wall.js'),
  { CITIES } = await import('../js/lands.js'),
  { herdAt } = await import('../js/deer.js');
const ring = (g, x, z, r) => Array.from({ length: 40 }, (_, i) => g.at(x + r * Math.cos(i / 6.366), z + r * Math.sin(i / 6.366))).reduce((a, b) => a + b, 0) / 40; // prettier-ignore

test('the more people and the nearer, the less is left; far off nobody goes', () => {
  const of = n => new Gathered(() => [{ x: 0, z: 0, people: n }]),
    [hut, village, town] = [of(3), of(25), of(400)];
  for (const r of [30, 90, 150]) assert.ok(ring(hut, 0, 0, r) <= ring(village, 0, 0, r) && ring(village, 0, 0, r) < ring(town, 0, 0, r)); // prettier-ignore
  for (const g of [village, town])
    for (let r = 20; r < 250; r += 30) assert.ok(ring(g, 0, 0, r) >= ring(g, 0, 0, r + 30));
  assert.ok(ring(town, 0, 0, 30) > 0.95);
  assert.equal(ring(village, 0, 0, 400), 0);
});
test('it knows when a settlement comes and goes', () => {
  const g = new Gathered();
  assert.equal(g.at(5, 5), 0);
  g.put('a', crowds([{ x: 0, z: 0, people: 20 }, { x: 4, z: 0, people: 20 }])); // prettier-ignore
  assert.ok(g.at(5, 5) > 0.6);
  g.put('a', null);
  assert.equal(g.at(5, 5), 0);
});
test('the forest is thin before the walls of Hartholm, thick a long way off, and has no deer near it', () => {
  const c = CITIES.find(c => c.id === 'hartholm'),
    l = linesOf(cities.hartholm).at(-1),
    at = v => l.sides.filter(s => !s.gate).map(s => l.at(s.i, s.long / 2, v)).map(([x, z]) => gathered.at(x + c.x, z + c.z)).reduce((a, b, _, m) => a + b / m.length, 0); // prettier-ignore
  assert.ok(at(20) > 0.7, `${at(20)}`);
  assert.ok(at(90) < at(20) - 0.2);
  assert.ok(at(330) < 0.05, `${at(330)}`);
  for (let i = -8; i < 0; i++)
    for (let j = 3; j < 10; j++) {
      const h = herdAt(i, j);
      if (h) assert.ok(gathered.at(h.x, h.z) < 0.05);
    }
  sample(c.x + 600, c.z);
  assert.ok(Number.isFinite(out.hue));
});
