// What lies about between the houses of a city (js/clutter.js): never in the middle of a street.
import './hooks.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
await import('hinterland/js/map.js');
const { cities } = await import('hinterland/js/cities.js'),
  { Fabric, inside } = await import('hinterland/js/fabric.js'),
  { Clutter } = await import('hinterland/js/clutter.js'),
  { beside } = await import('base/townplan.js'),
  { halfOf } = await import('base/townfill.js');

test('no well, bench or barrel stands in the middle of a street, even where nobody has walked yet', () => {
  for (const [seed, site] of [[1, cities.meridian], [2, cities.hartholm], [3, cities.hartholm]]) {
    const fabric = new Fabric(seed, site).grow(),
      at = { x: 0, y: 0, z: 0 },
      eye = { x: 0, z: 0 },
      clutter = new Clutter({
        site,
        at,
        eye,
        built: true,
        homes: { mat: null },
        stage: { put: object => ({ object }), take() {} },
        quarter: { fabric, ready: true, list: fabric.doors(), records: new Map() },
      }),
      feet = { many: () => 0, open: (x, z) => ![...fabric.plots.at(x, z, 1)].some(p => inside(p.out, x, z, 0)) }, // prettier-ignore
      ways = site.plan.ways.filter(w => halfOf(w) >= 1.5);
    for (const u of [20, 70, 120]) {
      const [x, z] = site.street(site.gates[0], 0, 200).at(u);
      Object.assign(eye, { x, z });
      for (let i = 0; i < 3000 && !(clutter.t > 3 && !clutter.job); i++) {
        if (!clutter.job) clutter.t = 0;
        clutter.tend(feet, 1e9);
        if (!clutter.job && clutter.t === 15) break;
      }
    }
    const l = [...clutter.cells.values()].flatMap(c => c.things);
    assert.ok(l.length > 60, `${l.length} things`);
    for (const { d, R } of l)
      for (const w of ways) {
        const far = beside(w.pts, d.x, d.z)[0];
        assert.ok(far > 1, `something ${R.toFixed(1)} m large stands ${far.toFixed(1)} m from the middle of a ${w.kind}`); // prettier-ignore
      }
  } // prettier-ignore
});
