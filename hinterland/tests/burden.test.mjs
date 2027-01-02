// What donkeys carry lies on them: nothing floats beside or over the animal, and nothing is inside it (base/burden.js).
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { MENAGERIE } = await import('base/menagerie.js'),
  { fieldOf } = await import('base/rig.js'),
  { BURDEN, laden } = await import('base/burden.js');

for (const kind of ['donkey', 'mule'])
  for (const name in BURDEN)
    for (let which = 0; which < BURDEN[name].many; which++)
      test(`${kind}, ${name} ${which}: every piece touches the animal or a piece that does`, () => {
        const rig = MENAGERIE[kind][0],
          { all } = fieldOf(rig),
          skin = rig.lofts.filter(q => ['trunk', 'neck', 'fore', 'hind'].includes(q.part)),
          g = laden(name, rig, which),
          { array } = g.attributes.position,
          n = array.length / 3,
          at = i => [array[i * 3], array[i * 3 + 1], array[i * 3 + 2]],
          from = g.userData.pieces,
          near = 0.028 * rig.H, // corners are some way apart
          // everything that is held so far, in boxes as wide as that
          held = new Map(),
          box = p => p.map(v => Math.floor(v / near)),
          touches = p => {
            const [x, y, z] = box(p);
            for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const q of held.get(`${x + i} ${y + j} ${z + k}`) ?? []) if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < near) return true; // prettier-ignore
            return false;
          };
        let left = from.map((a, i) => Array.from({ length: (from[i + 1] ?? n) - a }, (_, k) => at(a + k)));
        assert.ok(left.length > 5);
        for (const P of left)
          for (const p of P) assert.ok(all(skin, ...p) > -0.02 * rig.H, `inside it at ${p}`);
        for (let i = 0; left.length; i++) {
          const on = left.filter(P => P.some(p => all(skin, ...p) < 0.006 * rig.H || touches(p)));
          assert.ok(on.length, `${left.length} pieces touch nothing, one at ${left[0]?.[0]}`);
          left = left.filter(P => !on.includes(P));
          for (const P of on) for (const p of P) { const k = box(p).join(' '); held.has(k) ? held.get(k).push(p) : held.set(k, [p]); } // prettier-ignore
        }
      });

test('each point goes with bones of the animal, and with all of them together once', () => {
  for (const coarse of [false, true]) {
    const { aMuch } = laden('pack', MENAGERIE.donkey[0], 0, { coarse }).attributes;
    for (let i = 0; i < aMuch.array.length; i += 4) assert.ok(Math.abs(aMuch.array.slice(i, i + 4).reduce((a, b) => a + b) - 1) < 1e-4); // prettier-ignore
  }
});
