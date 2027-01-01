// What grows where comes out of rain, water, soil and warmth (base/niche.js), and never stands where it could not live.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { plant, KINDS } = await import('hinterland/js/grows.js'),
  { NEEDS, suits, among } = await import('base/niche.js'),
  { brook } = await import('weald/js/shire.js'),
  { shares, ERG } = await import('hinterland/js/lands.js'),
  { where } = await import('base/where.js'),
  { hash } = await import('base/random.js');
const seen = [];
for (let x = -9000; x < 4200; x += 83)
  for (let z = 1000; z < 8600; z += 83) {
    const t = plant(x, z, hash(x, z, 1), hash(x, z, 2)),
      y = M.sample(x, z);
    if (y < 200) seen.push({ x, z, y, rain: where.rain(x, z), water: brook(x, z).d, name: t && KINDS[t.kind].name, t });
  } // prettier-ignore
const share = (l, ...n) => l.filter(p => n.includes(p.name)).length / l.length,
  forest = seen.filter(p => p.rain > 0.97);

test('a kind is only itself where it can live, and every kind has somewhere to live', () => {
  const site = { rain: 1, wet: 0, rich: 1, warm: 10 };
  assert.equal(among(Object.keys(NEEDS), { ...site, warm: -5 }, 0, 0, 0.5), null);
  assert.ok(suits('oak', site) > 0.9 && suits('pine', site) === 0);
  assert.ok(suits('pine', { ...site, rich: -1 }) > 0.9 && suits('oak', { ...site, rich: -1 }) === 0);
  for (const n in NEEDS)
    assert.ok(
      [0.05, 0.4, 1].some(rain =>
        [0, 0.5, 0.9].some(wet =>
          [-1, 0, 1].some(rich =>
            [2.5, 4, 6, 10, 16].some(warm => suits(n, { rain, wet, rich, warm }) > 0.6),
          ),
        ),
      ),
      n,
    );
});
test('the lowland forest is oak, beech, birch and pine, and fir keeps to the mountains', () => {
  for (const n of ['oak', 'beech', 'birch', 'pine']) assert.ok(share(forest, n) > 0.05, n);
  assert.ok(share(forest, 'fir') < 0.01);
  assert.equal(share(forest, 'holm oak', 'tamarisk'), 0);
});
test('alder and willow have the banks, and hardly stand anywhere else', () => {
  const bank = forest.filter(p => p.water < 9),
    away = forest.filter(p => p.water > 60);
  assert.ok(share(bank, 'alder', 'willow') > 0.15, `${share(bank, 'alder', 'willow')}`);
  assert.ok(share(away, 'alder', 'willow') < 0.02);
  assert.ok(share(bank, 'beech') < share(away, 'beech'));
});
test('towards the sand the wood opens into holm oak, and then there are no trees but where water gathers', () => {
  const half = seen.filter(p => p.rain > 0.4 && p.rain < 0.65),
    sand = seen.filter(p => p.rain < 0.1);
  assert.ok(share(half, 'holm oak') > 3 * share(half, 'oak', 'beech', 'birch', 'pine'));
  assert.ok(half.filter(p => p.name).length / half.length < 0.35);
  const l = sand.filter(p => p.name);
  assert.ok(l.length > 3 && l.length / sand.length < 0.03, `${l.length} of ${sand.length}`);
  for (const p of l) {
    assert.equal(p.name, 'tamarisk');
    assert.ok(shares(p.x, p.z)[ERG] < 0.03);
    const e = 26,
      round = (M.sample(p.x + e, p.z) + M.sample(p.x - e, p.z) + M.sample(p.x, p.z + e) + M.sample(p.x, p.z - e)) / 4; // prettier-ignore
    assert.ok(round > M.sample(p.x, p.z) + 0.4);
  }
});
test('woods change from place to place: no kind is everywhere', () => {
  const squares = new Map();
  for (const p of forest) {
    const k = Math.floor(p.x / 900) + ',' + Math.floor(p.z / 900);
    if (p.name) (squares.get(k) ?? squares.set(k, []).get(k)).push(p.name);
  }
  const first = new Set();
  for (const l of squares.values()) {
    if (l.length < 15) continue;
    const n = {};
    for (const k of l) n[k] = (n[k] ?? 0) + 1;
    first.add(Object.entries(n).sort((a, b) => b[1] - a[1])[0][0]);
  }
  assert.ok(first.size >= 3, [...first].join());
});
