// Grows a world and writes it down for the page: node megacity/tools/bake.mjs [seed]
import '../../hinterland/tests/hooks.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const { Growth } = await import('../js/grow.js'),
  { pack } = await import('../js/past.js'),
  seed = +(process.argv[2] ?? 2),
  g = new Growth(seed);
for (const _ of g.run());
const s = JSON.stringify(pack(g)),
  dir = new URL('../worlds/', import.meta.url);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(
  new URL(`${seed}.js`, dir),
  `export default JSON.parse(${JSON.stringify(s).replace(/\u2028/g, '')});\n`,
);
console.log(seed, g.houses.length, 'houses', (s.length / 1e6).toFixed(2), 'MB', (zlib.gzipSync(s).length / 1e6).toFixed(2), 'MB packed'); // prettier-ignore
