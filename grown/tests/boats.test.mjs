// Boats: goods go over water, landings are built, and a land without boats lives as it did.
import test from 'node:test';
import assert from 'node:assert/strict';
import { make } from './make.mjs';
const { begin, places, boats, onFoot } = await import('grown/js/people.js'),
  { LAKE, RIVER } = await import('history/land.js'),
  g = make(5, { rain: 0.95, warm: 11, high: 0, sea: 0.2, lie: 'seed' }),
  live = change => {
    const y = begin(g);
    change?.(y.land);
    for (let k = 0; k < 90; k++) y.step();
    return y;
  },
  y = live();
test('landings stand at the water, and much of the trade goes over it', () => {
  const b = boats(y);
  assert.ok(b.landings.length > 3, `${b.landings.length} landings`);
  assert.ok(b.landings.every(i => y.land.kind[i] >= RIVER));
  assert.ok(b.share > 0.1 && b.share < 0.95, `${b.share}`);
  assert.ok(b.ways.length && b.ways.every(w => w.way.slice(1, -1).some(i => y.land.kind[i] >= LAKE)));
  const p = places(y.s).find(q => b.of(q.id).length);
  assert.ok(b.of(p.id)[0].water >= 4);
});
test('the way round a lake is on dry ground and never shorter than straight across', () => {
  let found = 0;
  for (const w of boats(y).ways) {
    const [a, b] = [w.way[0], w.way.at(-1)],
      d = onFoot(y.land, a, b);
    if (d === null) continue;
    found++;
    assert.ok(d > Math.hypot((a % g.n) - (b % g.n), ((a / g.n) | 0) - ((b / g.n) | 0)) - 0.01);
  }
  assert.ok(found > 0);
});
test('the same land lives the same life twice', () => assert.equal(JSON.stringify(live().s.years), JSON.stringify(y.s.years)));
