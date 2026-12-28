// Where mills and charcoal burners stand.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const tag = () => ({ style: {}, append() {}, setAttribute() {}, addEventListener() {}, replaceChildren(...l) { this.all = l; } }); // prettier-ignore
globalThis.document = { createElement: tag, getElementById: () => null, head: tag(), body: tag() };
globalThis.addEventListener ??= () => {};
const { sample, water, linkRoad } = await import('hinterland/js/map.js'),
  { loneNear } = await import('hinterland/js/lone.js');

const all = kind => loneNear(-1500, 3200, 6500).filter(o => o.kind === kind);

test('windmills stand by villages, off the roads, on dry ground', () => {
  const l = all('mill');
  assert.ok(l.length >= 3, `only ${l.length} mills`);
  assert.equal(new Set(l.map(o => o.of)).size, l.length, 'one for each village');
  for (const o of l) {
    assert.ok(water(o.x, o.z) < sample(o.x, o.z), `${o.id} is in the water`);
    assert.ok(linkRoad(o.x, o.z) > 4, `${o.id} is in the road`);
  }
});
test('charcoal burners live in the woods, dry, and in the same place whoever asks from where', () => {
  const l = all('coal');
  assert.ok(l.length >= 3, `only ${l.length} camps`);
  for (const o of l) {
    assert.ok(water(o.x, o.z) < sample(o.x, o.z), `${o.id} is in the water`);
    const same = loneNear(o.x + 40, o.z - 30, 200).find(q => q.id === o.id);
    assert.deepEqual([same?.x, same?.z], [o.x, o.z]);
  }
});
test('watermills hold up a pond, and nobody has to wade to the door', async () => {
  const { place, along, rim } = await import('hinterland/js/millpond.js'),
    { G: stead, stood } = await import('hinterland/js/steading.js'),
    l = all('wheel');
  assert.ok(l.length >= 5, `only ${l.length} watermills`);
  assert.equal(new Set(l.map(o => o.of)).size, l.length, 'one for each village');
  for (const o of l) {
    const wet = (s, t) => { const p = place(o, s, t); return water(...p) - sample(...p); }; // prettier-ignore
    assert.ok(wet(-5, 7.5) < 0, `${o.id}: water before the door`);
    assert.ok(wet(10, o.lean * 0.6) > 0.8, `${o.id}: no water in the pond`);
    assert.equal(water(...place(o, 10, o.lean * 0.6)), o.level);
    assert.ok(wet(-4, 0) > 0.2 && water(...place(o, -4, 0)) < o.level - 1, `${o.id}: no brook below the dam`);
    assert.ok(wet(9, rim(o, 9)) < 0, `${o.id}: the bank is under water`);
    // all round the lower half of it the bank stands higher than the water
    for (let s = 2; s < 14; s++)
      for (const side of [-1, 1]) {
        let top = -9;
        for (let t = 0; t < 26; t += 0.25) top = Math.max(top, sample(...place(o, s, t * side)) - o.level);
        assert.ok(top > 0.1, `${o.id}: it runs out at ${s}, ${side}`);
      }
    stood(o.x, o.z, 0);
    assert.equal(stead.clear, 0, `${o.id} stands in somebody's field`);
    const [s, t] = along(o, o.x, o.z);
    assert.ok(Math.abs(s + 5) < 1e-6 && Math.abs(t - 4.2) < 1e-6);
    const same = loneNear(o.x + 40, o.z - 30, 200).find(q => q.id === o.id);
    assert.deepEqual([same?.x, same?.z], [o.x, o.z]);
  }
});
