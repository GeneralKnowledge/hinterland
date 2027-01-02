// What men under arms say they are doing where they have stopped (js/bivouac.js, because): only what they are really at, and nobody who is asleep.
import './hooks.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const { doings, because } = await import('hinterland/js/bivouac.js'),
  { says, tells } = await import('base/ordinary.js');

test('most of a camp can say what they are at, by day, at night and when they leave', () => {
  const met = {},
    men = Array.from({ length: 40 }, (_, i) => ({ i: 300 + i, tier: 1, levy: i % 3 === 0, boss: i === 0 }));
  for (const p of [
    { id: 4, kind: 'host', camp: true, men, stands: 3 },
    { id: 5, kind: 'muster', men },
    { id: 6, kind: 'host', camp: true, men, breaks: 12.3 },
  ])
    // prettier-ignore
    for (const day of [12.1, 12.22, 12.29, 12.5, 12.9]) {
      const packs = p.breaks !== undefined && day > 12.05;
      doings(p, men, { x: 0, z: 0 }, day).forEach((o, i) => {
        const r = o && because(o, { packs, far: Math.hypot(o.x, o.z), waits: p.stands !== undefined, bare: p.kind === 'muster' && men[i].levy }); // prettier-ignore
        if (!r) return;
        assert.ok(!o.asleep);
        assert.ok(says(r) && tells(r), JSON.stringify(r));
        met[r.task] = (met[r.task] ?? 0) + 1;
      });
    }
  for (const t of ['stirspot', 'patches', 'packsup', 'blows', 'sitsround', 'drills', 'looksout']) assert.ok(met[t], `${t}: ${JSON.stringify(met)}`); // prettier-ignore
});
