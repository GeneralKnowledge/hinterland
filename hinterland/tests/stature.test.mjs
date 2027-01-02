import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({
  style: {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  replaceChildren() {},
});
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { blood, hungry, stature, ducks } = await import('base/stature.js');
await import('hinterland/js/lands.js');
const { shire } = await import('weald/js/shire.js');
const { World, YEAR } = await import('base/world.js');

const mean = l => l.reduce((n, v) => n + v, 0) / l.length,
  spread = l => Math.sqrt(mean(l.map(v => (v - mean(l)) ** 2))),
  many = Array.from({ length: 20000 }, (_, i) => ({ id: i + 1, sex: i % 2, grows: blood(i + 1) }));

test('most people are near the middle; very tall and very short ones are rare, and there are some', () => {
  const l = many.map(p => 1.8 * stature(p)),
    part = f => l.filter(f).length / l.length;
  assert.ok(Math.abs(mean(l) - 1.72) < 0.02, `${mean(l)}`);
  assert.ok(part(v => Math.abs(v - 1.72) < 0.1) > 0.68);
  assert.ok(part(v => v > 1.95) > 0.0005 && part(v => v > 1.95) < 0.01, `${part(v => v > 1.95)}`);
  assert.ok(part(v => v < 1.5) > 0.0005 && part(v => v < 1.5) < 0.012, `${part(v => v < 1.5)}`);
  assert.ok(Math.max(...l) < 2.17 && Math.min(...l) > 1.36);
});
test('tall parents have tall children, and a people stays as it is through the generations', () => {
  let l = many.map(p => p.grows);
  const was = spread(l),
    kids = (l, g) =>
      l.map((_, i) => blood(100000 * (g + 1) + i, [l[i], l[(i * (7 + 6 * g) + 311 * g + 3) % l.length]]));
  const tall = Array.from({ length: 2000 }, (_, i) => blood(90000 + i, [2, 2]));
  assert.ok(mean(tall) > 1.5 && mean(tall) < 2);
  for (let i = 0; i < 8; i++) l = kids(l, i);
  assert.ok(Math.abs(mean(l)) < 0.1 && Math.abs(spread(l) - was) < 0.12, `${mean(l)} ${spread(l)} ${was}`);
});
test('whoever grew up hungry stays shorter; a hungry year later on takes nothing', () => {
  const a = { id: 5, sex: 0, grows: 0 },
    b = { id: 5, sex: 0, grows: 0 };
  for (let d = 0; d < 20 * YEAR; d++) hungry(b, d / YEAR, 0.5, YEAR);
  assert.ok(stature(a) - stature(b) > 0.04 && stature(a) - stature(b) <= 0.061);
  const c = { id: 5, sex: 0, grows: 0 };
  hungry(c, 30, 1, YEAR);
  assert.equal(c.thin, undefined);
});
test('children grow and never shrink; the old lose a little', () => {
  const p = { id: 9, sex: 1, grows: 0.4 };
  let was = 0;
  for (let a = 0; a <= 50; a += 0.5) {
    assert.ok(stature(p, a) >= was);
    was = stature(p, a);
  }
  assert.ok(stature(p, 85) < was);
});
test('only whoever would knock their head bends, and then far enough', () => {
  assert.equal(ducks(0.9, 1.72), 0);
  for (const t of [1, 1.1, 1.18])
    assert.ok(1.8 * t - 0.72 * t * (1 - Math.cos(ducks(t, 1.72))) <= 1.72, `${t}`);
});
test('in a world everybody has it from their parents, also those who are born later', () => {
  const apart = [];
  let born = 0;
  for (let seed = 1; seed <= 12 && (apart.length < 12 || !born); seed++) {
    const w = new World(shire(-1, 1).set, seed, null, 0),
      before = new Set(Object.keys(w.s.people));
    w.advance(8 * YEAR);
    for (const p of Object.values(w.s.people)) {
      assert.equal(typeof p.grows, 'number');
      if (!before.has(String(p.id)) && p.parents.length) born++;
      const both = p.parents.map(i => w.who(i)?.grows).filter(v => v !== undefined);
      if (both.length === 2) apart.push(p.grows - 0.45 * (both[0] + both[1]));
    }
  }
  assert.ok(born, 'nobody was born');
  assert.ok(apart.length >= 12 && spread(apart) < 1.3, `${apart.length} ${spread(apart)}`);
});
