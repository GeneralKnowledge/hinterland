// The life of one farm, in deeds.
//   node hinterland/tools/places/farm.mjs <folder> <world> sand:0,1:4:farm0
import fs from 'node:fs';
import readline from 'node:readline';
const [, , dir, s, f] = process.argv,
  T = f.replace(/:farm\d*$/, '');
let prev = null;
const rows = [],
  skip =
    /^(odd|helped themselves|salvaged|came past|ask over|got at|gave away|went off|chased out|left food|kept away|changed nets|asked for it back|befell)$/;
for await (const l of readline.createInterface({ input: fs.createReadStream(`${dir}/${s}.jsonl`) })) {
  if (l.startsWith('{"k":"s"')) {
    const o = JSON.parse(l),
      v = Math.round(o.nodes[f][0]),
      t = o.nodes[T];
    const q = v < 1 ? 0 : v;
    if (prev === null || (q === 0) !== (prev === 0) || Math.abs(q - prev) >= 4) {
      rows.push([
        o.day,
        `   [${q} people on the farm; its town has ${t[0]}, hunger ${t[1]}; fear in the land ${o.sides[o.nodes[f][3]]?.[5]}]`,
      ]);
      prev = q;
    }
  } else if (l.startsWith('{"k":"d","at":"land"') && l.includes(f + '"')) {
    const o = JSON.parse(l),
      e = o.e;
    if (skip.test(e.kind) || e.w < 1) continue;
    rows.push([e.day, `${e.kind}: ${o.says ?? JSON.stringify(e).slice(0, 160)}`]);
  } else if (l.startsWith('{"k":"m"') && l.includes('"farm:')) {
  }
}
for (const [d, t] of rows) console.log('y' + ((d - 300) / 96).toFixed(1), t.slice(0, 260));
