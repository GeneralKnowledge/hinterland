// The skins of the animals that are sent along with the game (base/shapes.js) are those that would be worked out.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { MENAGERIE } = await import('base/menagerie.js'),
  { skinned } = await import('base/rig.js'),
  { open, unpacked } = await import('base/shapes.js');

const { heads, bytes } = await open(
  JSON.parse(fs.readFileSync(new URL('../../base/shapes.json', import.meta.url))),
);
for (const k in MENAGERIE)
  test(`${k}: as it would be made (otherwise: node base/tools/shapes.mjs)`, () => {
    MENAGERIE[k].forEach((rig, i) => {
      for (const what of ['far', 'fine']) {
        const h = heads[`${k} ${i} ${what}`];
        assert.ok(h, `${k} ${i} ${what} is missing`);
        const is = unpacked(h, bytes, h.at),
          own = skinned(rig, { coarse: what === 'far' });
        assert.equal(is.userData.closed, own.userData.closed);
        assert.deepEqual([...is.index.array], [...own.index.array]);
        for (const [name, a] of Object.entries(own.attributes)) {
          const b = is.attributes[name],
            most = { position: 2e-4, aFace: 2e-4, normal: 2e-3, aTint: 5e-3, aMuch: 3e-3 }[name] ?? 0;
          assert.equal(b.itemSize, a.itemSize);
          assert.equal(b.array.length, a.array.length);
          let off = 0;
          for (let j = 0; j < a.array.length; j++) off = Math.max(off, Math.abs(a.array[j] - b.array[j]));
          assert.ok(off <= most, `${name} is off by ${off}`);
        }
      }
    });
  });
