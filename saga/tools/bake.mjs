// Works out the place on the island and the two towns there, and writes them down for the page:
//   node saga/tools/bake.mjs 5 2 [picture folder]      (seed of the island, seed of the towns)
import '../../hinterland/tests/hooks.mjs';
import fs from 'node:fs';
const { Island } = await import('../js/island.js'),
  { place, around } = await import('../js/site.js'),
  { Land } = await import('../../megacity/js/land.js'),
  { Growth } = await import('../../megacity/js/grow.js'),
  { pack } = await import('../../megacity/js/past.js'),
  { picture } = await import('../../megacity/tools/picture.mjs'),
  [, , isle = 5, seed = 2, dir] = process.argv,
  island = new Island(+isle);
for (const _ of island.run());
const lies = place(island),
  land = new Land(+seed, { bank: lies.bank, round: (x, z) => around(lies, x, z) }),
  g = new Growth(+seed, { land, rivals: true });
for (const _ of g.run(440));
if (dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(`${dir}/${seed}.svg`, picture(g, g.year));
}
for (const e of g.tale) if (/war|wall|siege|founded|met|fault|seat/.test(e.kind)) console.log(e.year, e.kind, '|', e.text.slice(0, 160)); // prettier-ignore
console.log(seed, 'year', g.year, g.count.at(-1), JSON.stringify(g.fought ?? null), 'river', island.river(island.at(215, 2230)).wide.toFixed(1)); // prettier-ignore
fs.mkdirSync('saga/worlds', { recursive: true });
fs.writeFileSync(
  dir ? `${dir}/${seed}.js` : 'saga/worlds/world.js',
  `export default JSON.parse(${JSON.stringify(JSON.stringify({ isle: +isle, place: lies, ...pack(g) }))});\n`,
);
