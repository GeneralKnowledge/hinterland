// Works out the skins of all animals once and writes them to base/shapes.json (base/shapes.js): node base/tools/shapes.mjs
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { registerHooks } from 'node:module';
const root = new URL('../../', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => (s.startsWith('base/') ? { url: root + s, shortCircuit: true } : next(s, c)) }); // prettier-ignore
const { MENAGERIE } = await import('base/menagerie.js'),
  { skinned } = await import('base/rig.js'),
  { packed } = await import('base/shapes.js');
const heads = {},
  all = [];
let at = 0;
for (const k in MENAGERIE)
  MENAGERIE[k].forEach((rig, i) => {
    for (const what of ['far', 'fine']) {
      const { head, bytes } = packed(skinned(rig, { coarse: what === 'far' }));
      heads[`${k} ${i} ${what}`] = { at, ...head };
      for (const b of bytes) {
        all.push(b);
        at += b.length;
      }
    }
  });
const zip = zlib.gzipSync(Buffer.concat(all), { level: 9 }).toString('base64'),
  to = path.join(import.meta.dirname, '../shapes.json');
fs.writeFileSync(to, JSON.stringify({ heads, zip }));
console.log(`${Object.keys(heads).length} skins, ${(fs.statSync(to).size / 1e6).toFixed(2)} MB`);
