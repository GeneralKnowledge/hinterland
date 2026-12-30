// Opens the island for node, before anything of the game is imported: await import('../tools/isle.mjs')
import '../tests/hooks.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const at = new URL('../isle/', import.meta.url),
  { take, settle, isle } = await import('hinterland/js/isle/kept.js');
take(
  JSON.parse(fs.readFileSync(new URL('isle.json', at))),
  new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('land.bin', at)))),
);
await settle();
export { isle };
