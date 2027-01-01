// Looks along the valley for places where a cave could open, and writes them down: node hinterland/tools/caves.mjs
// Only needed again when the valley's own ground (valley/js/land.js) changes. hinterland/tests/caves.test.mjs says when the old ones no longer fit.
import '../tests/hooks.mjs';
import fs from 'fs';
const file = new URL('../js/caves/spots.js', import.meta.url),
  head =
    '// Written by hinterland/tools/caves.mjs: where the small caves of the valley open. x, y, z, which way one looks going in, kind.\n';
if (!fs.existsSync(file)) fs.writeFileSync(file, head + 'export const SPOTS = [];\n');
const { ask } = await import('hinterland/js/lone.js'),
  { hash } = await import('base/random.js'),
  { loneNear } = await import('hinterland/js/lone.js'),
  { KINDS, RIVER } = await import('hinterland/js/caves/plan.js'),
  V = await import('valley/js/land.js'),
  { homes } = await import('valley/js/folk.js');
await import('hinterland/js/map.js');
const H = (x, z) => ask.ground(x, z),
  found = [];
for (let z = -1500; z <= 1250; z += 7)
  for (const side of [-1, 1])
    for (let u = -10; u < 430; u += 7) {
      const x = V.middle(z) + side * (V.floorWide(z) + u),
        h = H(x, z);
      if (ask.water(x, z) > h - 1) continue;
      const gx = (H(x + 5, z) - H(x - 5, z)) / 10,
        gz = (H(x, z + 5) - H(x, z - 5)) / 10,
        g = Math.hypot(gx, gz);
      if (g < 0.5) continue;
      const nx = gx / g,
        nz = gz / g, // into the hill
        f = (k, a = 0) => H(x + nx * k - nz * a, z + nz * k + nx * a) - h;
      if (f(-3) < -1.2 || f(-7) < -3.5 || f(-12) < -7 || f(7) < 5 || f(14) < 9 || f(30) < 14) continue;
      if (Math.min(f(5, 4), f(5, -4)) < 2.5) continue; // both sides rise with it
      found.push({ x, z, h, nx, nz, f });
    }
found.sort((a, b) => a.z - b.z);
const out = [];
for (const o of found) {
  const r = i => hash(Math.round(o.x), Math.round(o.z), 2209 + i);
  if (out.some(q => Math.hypot(q[0] - o.x, q[2] - o.z) < 38)) continue;
  if (o.x < RIVER.x + 40 && o.x > RIVER.x - 40 && o.z > RIVER.z - 90 && o.z < RIVER.z + 115) continue;
  if (V.sites.some(s => Math.hypot(s.x - o.x, s.z - o.z) < 60) || homes.some(s => Math.hypot(s.x - o.x, s.z - o.z) < 110)) continue; // prettier-ignore
  if (loneNear(o.x, o.z, 40).length || ask.road(o.x, o.z) < 12) continue;
  let n = r(0) * 100,
    kind = 'crack';
  for (const k in KINDS)
    if ((n -= KINDS[k].share) < 0) {
      kind = k;
      break;
    }
  // as far in as it takes for the rock to stand over the mouth
  const { tall } = KINDS[kind];
  let b = 0;
  while (b < 9 && o.f(b + 1.4) < tall + 1.1) b += 0.25;
  if (b >= 9) continue;
  out.push([+(o.x + o.nx * b).toFixed(1), +(o.h + 0.05).toFixed(2), +(o.z + o.nz * b).toFixed(1), +Math.atan2(o.nx, o.nz).toFixed(3), kind]); // prettier-ignore
}
fs.writeFileSync(file, `${head}// prettier-ignore\nexport const SPOTS = [\n${out.map(o => '  ' + JSON.stringify(o).replaceAll('"', "'").replaceAll(',', ', ')).join(',\n')},\n];\n`); // prettier-ignore
const n = {};
for (const o of out) n[o[4]] = (n[o[4]] ?? 0) + 1;
console.log(found.length, 'places that would do,', out.length, 'used:', n);
