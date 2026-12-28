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
