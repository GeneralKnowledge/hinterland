// The coast, the tide, and the harbour whose day follows it: pure sums, asked at many hours.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const C = await import('../js/coast.js');
const F = await import('../js/harbour/fleet.js');
const { sample, water } = await import('../js/map.js');
const { shire, SIZE } = await import('../../weald/js/shire.js');
const { MEAN, HAVEN, level, turn, shore } = C;
const hours = (a, b, step) => Array.from({ length: Math.round((b - a) / step) }, (_, i) => a + i * step);

test('the tide goes out and comes back nearly twice a day, further at full moon than at half moon', () => {
  let n = 0,
    most = 0,
    least = 9;
  for (let t = 10; (t = turn(t + 0.05, true).date) < 18; ) {
    n++;
    const high = level(t) - MEAN;
    most = Math.max(most, high);
    least = Math.min(least, high);
  }
  assert.ok(n >= 13 && n <= 15, `${n} high waters in eight days`);
  assert.ok(most > 1.6 && least < 1, `${least} to ${most}`);
});
test('low water uncovers a broad strip of sand, and no lake does that', () => {
  const dry = d => {
    let n = 0;
    C.sea.y = level(d);
    for (let x = -5200; x < -4850; x += 2) if (sample(x, 3110) > water(x, 3110)) n += 2;
    return n;
  };
  const high = turn(12, true).date,
    low = turn(high, false).date;
  assert.ok(dry(low) - dry(high) > 45, `${dry(high)} m at high water, ${dry(low)} m at low`);
});
test('the land behind is dry and open sea stays under water', () => {
  for (let z = -3000; z < 6500; z += 170) {
    assert.ok(sample(-6500, z) < MEAN - 3, `an island at ${z}`);
    for (let x = -5000; x < -4460; x += 90)
      if (shore(x, z) > 160 && shore(x, z) < 400) assert.ok(sample(x, z) > MEAN + 2, `${x},${z} would be flooded`);
  }
});
test('the harbour town stands behind its quay, with nothing of it in the water', () => {
  const s = shire(Math.floor(HAVEN.x / SIZE), Math.floor(HAVEN.z / SIZE)),
    p = s.places.find(q => q.port);
  assert.ok(p, 'no harbour town');
  assert.ok(p.homes.filter(h => !h.out).length >= 30);
  for (const h of p.homes) assert.ok(shore(p.x + h.x, p.z + h.z) > HAVEN.quay.wide + 4, `a house at ${shore(p.x + h.x, p.z + h.z)}`);
  for (const f of p.fields) assert.ok(shore(p.x + f.x, p.z + f.z) > 60, 'a field on the quay');
});
test('boats leave and come home only while there is water in the harbour', () => {
  let trips = 0;
  for (let k = 0; k < F.BOATS; k++) {
    let was = F.boat(k, 20);
    for (const d of hours(20, 26, 0.001)) {
      const b = F.boat(k, d);
      assert.ok(Math.hypot(b.x - was.x, b.z - was.z) < 6, `boat ${k} jumps at ${d}`);
      if (b.out !== was.out) {
        trips++;
        assert.ok(level(d) - MEAN > 0.25, `boat ${k} ${b.out ? 'leaves' : 'lands'} over mud, ${level(d) - MEAN}`);
      }
      if (b.out && !b.nets && d - b.trip.off > 0.02 && b.trip.home - d > 0.02) assert.ok(sample(b.x, b.z) < level(d) - 0.6, `boat ${k} runs aground at ${b.x | 0},${b.z | 0}`); // prettier-ignore
      was = b;
    }
  }
  assert.ok(trips > 30, `${trips}`);
});
test('its people walk, and are never in two places at once', () => {
  const l = [];
  for (let k = 0; k < F.BOATS; k++) for (const i of [0, 1]) l.push(d => F.hand(k, i, d));
  for (let i = 0; i < F.GLEANERS; i++) l.push(d => F.gleaner(i, d));
  l.push(F.keeper);
  let out = 0;
  for (const [n, f] of l.entries()) {
    let was = null;
    for (const d of hours(30, 33, 0.0007)) {
      const o = f(d);
      if (o?.gleans) out++;
      if (o && was && !o.aboard && !was.aboard) assert.ok(Math.hypot(o.x - was.x, o.z - was.z) < 6, `${n} jumps at ${d}`);
      was = o;
    }
  }
  assert.ok(out > 100, 'nobody on the sands');
});
test('whoever is on the sands keeps before the water', () => {
  for (let i = 0; i < F.GLEANERS; i++)
    for (const d of hours(30, 34, 0.004)) {
      const o = F.gleaner(i, d);
      if (o?.gleans) assert.ok(level(d) - sample(o.x, o.z) < 0.7, `${i} stands ${level(d) - sample(o.x, o.z)} m deep`);
    }
});
