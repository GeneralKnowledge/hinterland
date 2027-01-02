// What grows higher up in the mountains: other trees at every height, none in the snow, and alder where it is wet.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const M = await import('hinterland/js/map.js'),
  { plant, belt, KINDS } = await import('valley/js/grows.js'),
  { plant: every, KINDS: ALL } = await import('hinterland/js/grows.js'),
  { hash } = await import('base/random.js');
const seen = [];
for (let x = -3400; x < 3400; x += 43)
  for (let z = -4900; z < 1400; z += 43) {
    const y = M.sample(x, z);
    if (y < 250) continue;
    const a = hash(x, z, 1),
      b = hash(x, z, 2),
      t = every(x, z, a, b);
    seen.push({ x, z, y, up: belt(x, z, y), name: t && ALL[t.kind].name, t });
  }
const at = (lo, hi) => seen.filter(p => p.y >= lo && p.y < hi),
  share = (l, n) => l.filter(p => p.name === n).length / l.length;

test('each height has trees of its own', () => {
  const low = at(300, 400),
    mid = at(520, 660),
    top = at(720, 800);
  assert.ok(share(low, 'fir') > 0.06 && share(low, 'larch') < 0.02);
  assert.ok(
    share(mid, 'larch') > 0.05 && share(mid, 'stone pine') > 0.02 && share(mid, 'larch') > share(mid, 'fir'),
  );
  assert.ok(share(top, 'mountain pine') > 0.05 && share(top, 'larch') < 0.02);
});
test('nothing of the lowland stands high up, and no tree at all stands in the snow that never goes', () => {
  assert.equal(at(980, 3000).filter(p => p.name).length, 0);
  const high = new Set([
    'fir',
    'larch',
    'stone pine',
    'mountain pine',
    'green alder',
    undefined,
    null,
    false,
  ]);
  assert.deepEqual(
    [...new Set(at(620, 3000).map(p => p.name))].filter(n => !high.has(n)),
    [],
  );
});
test('the last trees are smaller than those below them', () => {
  const mean = l => l.reduce((s, p) => s + p.t.size, 0) / l.length,
    larch = seen.filter(p => p.name === 'larch');
  assert.ok(mean(larch.filter(p => p.up > 2.75)) < 0.88 * mean(larch.filter(p => p.up < 2.3)));
});
test('alder likes hollows, and is not everywhere', () => {
  const all = at(450, 750),
    hollow = p => (M.sample(p.x + 17, p.z) + M.sample(p.x - 17, p.z) + M.sample(p.x, p.z + 17) + M.sample(p.x, p.z - 17)) / 4 - p.y; // prettier-ignore
  assert.ok(share(all, 'green alder') > 0.02 && share(all, 'green alder') < 0.12);
  assert.ok(all.filter(p => p.name === 'green alder').every(p => hollow(p) > 1));
});
test('a belt is one number that only goes up with height, and the meadows are open', () => {
  let was = -1;
  for (let y = -50; y < 1500; y += 10) {
    const b = belt(300, -1500, y);
    assert.ok(b >= was);
    was = b;
  }
  assert.ok(was > 5);
  assert.ok(belt(0, 0, 700, 1) < belt(0, 0, 700, -1), 'everything climbs higher where the sun is');
  const meadow = seen.filter(p => p.up > 4.3 && p.up < 5);
  assert.ok(meadow.length > 60 && meadow.filter(p => p.name).length < 0.03 * meadow.length);
});
test('asked twice, it says the same', () => {
  for (const p of seen.slice(0, 200)) assert.deepEqual(plant(p.x, p.z, 0.2, 0.4), plant(p.x, p.z, 0.2, 0.4));
  assert.equal(KINDS.length, 10);
});
