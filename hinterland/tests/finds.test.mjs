// What there is to come across in the woods: that it is dry, can be walked to, and is the same for whoever comes.
import test from 'node:test';
import assert from 'node:assert';
import './hooks.mjs';
const { haunts, kill } = await import('hinterland/js/finds.js'),
  { sample, water } = await import('hinterland/js/map.js'),
  { glade } = await import('weald/js/land.js');

// Many, because brooks are not everywhere in the forest.
const homes = [];
for (let i = -12; i < 8 && homes.length < 80; i++)
  for (let j = -10; j < 16 && homes.length < 80; j++) {
    const x = (i + 0.4) * 420,
      z = (j + 0.6) * 420;
    if (glade(x, z) > 0.8 && water(x, z) < sample(x, z)) homes.push([{ i, j }, [x, z]]);
  }

test('deer have a thicket and a brook to go to, on dry ground', () => {
  assert.ok(homes.length > 5, `${homes.length} glades`);
  let cover = 0,
    bank = 0;
  for (const [h, home] of homes) {
    const q = haunts(h, home);
    assert.equal(haunts(h, home), q);
    for (const p of [q.cover, q.water]) if (p) assert.ok(water(...p) < sample(...p));
    cover += !!q.cover;
    bank += !!q.water;
  }
  assert.ok(cover > homes.length / 3, `${cover} of ${homes.length} have cover`);
  assert.ok(bank > 0, 'none has water');
});
test('wolves kill now and then, the same deer for everybody', () => {
  let n = 0;
  const some = homes.filter(l => haunts(...l).cover || haunts(...l).water);
  for (const [h, home] of some)
    for (let d = 100; d < 140; d++) {
      const k = kill(h, home, d);
      assert.deepEqual(kill(h, home, d), k);
      if (!k) continue;
      n++;
      assert.ok(water(k.x, k.z) < sample(k.x, k.z));
      assert.ok(Math.hypot(k.x - home[0], k.z - home[1]) < 270);
    }
  const share = n / some.length / 40;
  assert.ok(share > 0.04 && share < 0.2, `${share} of nights`);
});
