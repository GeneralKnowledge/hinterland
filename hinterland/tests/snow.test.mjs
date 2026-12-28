// Snow: on the mountains for good, now and then lower down in winter, never the same twice, and gone by spring. And who leaves marks in what.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { snows, falls, lying, chill } = await import('base/snow.js'),
  { YEAR } = await import('base/world.js'),
  M = await import('hinterland/js/map.js'),
  at = (year, day, seed = 5) => snows(year * YEAR + day, seed);
const spots = [];
for (let i = 0; i < 500; i++) {
  const x = ((i * 797) % 16000) - 8000,
    z = ((i * 1331) % 14000) - 6000,
    y = M.sample(x, z);
  if (M.out.hue > -0.2) spots.push([x, z, y]);
}
const share = s => spots.filter(p => lying(s, ...[p[0], p[1], p[2]]) > 0.3).length / spots.length;

test('the highest peaks are white all year, and the lowland is green in spring, summer and most of autumn', () => {
  for (let d = 0; d < 66; d += 0.5)
    for (const seed of [1, 5, 42]) {
      const s = at(4, d, seed);
      assert.ok(lying(s, 0, 0, 1700) > 0.9);
      if (d > 7) assert.equal(lying(s, 0, 0, 90), 0, `day ${d}`);
    }
});
test('a winter is not one white blanket: some days have none low down, some only in places, a few cover all', () => {
  let none = 0,
    some = 0,
    all = 0,
    days = 0;
  for (const seed of [1, 5, 7, 42, 99])
    for (let y = 2; y < 8; y++)
      for (let d = 72; d < 96; d++) {
        const low = spots.filter(p => p[2] < 150),
          s = at(y, d + 0.5, seed),
          k = low.filter(p => lying(s, p[0], p[1], p[2]) > 0.3).length / low.length;
        days++;
        if (k < 0.02) none++;
        else if (k > 0.95) all++;
        else some++;
      }
  assert.ok(none / days > 0.25 && some / days > 0.12 && all / days > 0.04 && all / days < 0.35, `${[none, some, all].map(v => (v / days).toFixed(2))}`); // prettier-ignore
});
test('it comes and goes by itself, without a jump, over the turn of the year too', () => {
  for (const seed of [3, 8])
    for (let d = 4 * YEAR + 60; d < 5 * YEAR + 12; d += 0.02) {
      const a = share(snows(d, seed)),
        b = share(snows(d + 0.02, seed));
      assert.ok(Math.abs(a - b) < 0.45, `${d.toFixed(2)}: ${a.toFixed(2)} to ${b.toFixed(2)}`);
    }
});
test('no two winters and no two worlds are the same, and asking again gives the same answer', () => {
  assert.notDeepEqual(falls(4, 1), falls(5, 1));
  assert.notDeepEqual(falls(4, 1), falls(4, 2));
  assert.deepEqual(at(4, 84), at(4, 84));
});
test('higher and colder places keep it longer', () => {
  const s = { high: 440, line: 40, deep: 1 },
    low = spots.map(([x, z]) => [x, z, chill(x, z)]).sort((a, b) => a[2] - b[2]),
    [warm, cold] = [low[0], low.at(-1)];
  assert.ok(cold[2] - warm[2] > 90);
  assert.ok(lying(s, cold[0], cold[1], 30) > lying(s, warm[0], warm[1], 30));
  assert.ok(lying(s, 0, 0, 300) >= lying(s, 0, 0, 20));
});
