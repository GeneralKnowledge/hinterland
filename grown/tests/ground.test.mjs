// What a grown land has to keep to: the rules decide, the dials only turn them, and the same seed gives the same land.
import test from 'node:test';
import assert from 'node:assert/strict';
import './hooks.mjs';
const { Ground, STEPS, left } = await import('grown/js/ground.js'),
  { COVER } = await import('grown/js/cover.js'),
  { PRESETS } = await import('grown/js/presets.js'),
  { begin, places } = await import('grown/js/people.js'),
  made = new Map(),
  make = (seed, dials = {}, size = { n: 125, size: 200 }) => {
    const k = seed + JSON.stringify([dials, size]);
    if (!made.has(k)) {
      const g = new Ground(seed, dials, size); // as wide as on the page, but in larger squares, so that the tests are quick
      for (let i = 0; i < STEPS; i++) g.grow();
      made.set(k, g.settle());
    }
    return made.get(k);
  },
  mean = (g, a, ok) => {
    let s = 0,
      n = 0;
    for (let i = 0; i < a.length; i++) if (g.h[i] > g.sea && ok(i % g.n, (i / g.n) | 0)) ((s += a[i]), n++);
    return s / n;
  },
  desert = s => s.sand + s.stone + s.salt;

test('the same seed and dials give the same land, another seed another', () => {
  const a = make(3),
    b = new Ground(3, {}, { n: 125, size: 200 });
  for (let i = 0; i < STEPS; i++) b.grow();
  b.settle();
  assert.deepEqual(a.h, b.h);
  assert.deepEqual(a.cover, b.cover);
  assert.notDeepEqual(a.cover, make(4).cover);
});
test('every number is a number', () => {
  for (const g of [make(3), make(2, PRESETS.sand.dials)])
    for (const k of ['h', 'mm', 'cold', 'dry', 'q', 'soil', 'trees', 'moist', 'over']) assert.ok(g[k].every(Number.isFinite), k);
});
test('water only runs down, and all that falls as run-off arrives', () => {
  const g = make(3);
  let fell = 0,
    came = 0;
  for (let a = 0; a < g.count; a++) {
    const i = g.order[a],
      r = g.to[i];
    assert.ok(r >= 0 && g.brim[r] < g.brim[i]);
    fell += (g.wet[i] * g.size ** 2) / 31557600;
    if (g.to[r] < 0) came += g.q[i];
  }
  assert.ok(Math.abs(came - fell) / fell < 0.01, `${came} of ${fell}`);
});
test('less runs off than falls, and hardly anything where it is dry', () => {
  assert.ok(left(1000, 800) < 1000);
  assert.ok(left(100, 1000) < 1);
  assert.equal(left(500, 0), 500);
});
test('like today: forest to the west and dry land to the east, whatever the seed', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = make(seed, {}, {}), // as the page draws it: larger squares make the ranges lower
      west = mean(g, g.mm, x => x < 0.35 * g.n),
      east = mean(g, g.mm, x => x > 0.7 * g.n),
      s = g.shares();
    assert.ok(west > 3 * east, `seed ${seed}: ${west} mm and ${east} mm`);
    assert.ok(s.leaf + s.pine > 0.35 && desert(s) > 0.1, `seed ${seed}: ${JSON.stringify(s)}`);
  }
});
test('turn the wind round and the desert changes sides', () => {
  const g = make(3, { wind: 90 });
  assert.ok(mean(g, g.mm, x => x > 0.75 * g.n) > 2 * mean(g, g.mm, x => x < 0.25 * g.n));
});
test('without mountains there is no dry side', () => {
  const g = make(3, { high: 0 });
  assert.ok(mean(g, g.mm, x => x < 0.35 * g.n) < 1.5 * mean(g, g.mm, x => x > 0.7 * g.n));
  assert.ok(desert(g.shares()) < 0.02);
});
test('all forest and all sand are only positions of the dials', () => {
  for (const seed of [2, 6, 9]) {
    const f = make(seed, PRESETS.forest.dials).shares(),
      s = make(seed, PRESETS.sand.dials).shares();
    assert.ok(f.leaf + f.pine + f.marsh > 0.95, `forest ${JSON.stringify(f)}`);
    assert.ok(desert(s) > 0.95, `sand ${JSON.stringify(s)}`);
  }
});
test('more rain never means more desert', () => {
  const l = [0.1, 0.3, 0.5, 0.7, 0.9].map(rain => desert(make(4, { rain }).shares()));
  for (let k = 1; k < l.length; k++) assert.ok(l[k] <= l[k - 1] + 0.01, l.join(' '));
});
test('the sea covers what was asked for, unless less land than that lies low', () => {
  for (const sea of [0.12, 0.4]) assert.ok(Math.abs(make(3, { sea }).shares().sea - sea) < 0.08);
});
test('trees stop where it is too cold', () => {
  const g = make(3, PRESETS.snow.dials);
  for (let i = 0; i < g.h.length; i++) if (g.cover[i] === COVER.pine) assert.ok(g.cold[i] > 1);
});
test('people find somewhere to live by themselves, on dry ground, and the same ones each time', () => {
  const g = new Ground(3);
  for (let i = 0; i < STEPS; i++) g.grow();
  g.settle();
  const grow = () => {
      const y = begin(g);
      for (let k = 0; k < 60; k++) y.step();
      return places(y.s);
    },
    l = grow();
  assert.ok(l.length > 5 && l.reduce((a, p) => a + p.n, 0) > 300);
  for (const p of l) assert.ok(g.h[p.at] > g.sea);
  assert.deepEqual(l, grow());
});
