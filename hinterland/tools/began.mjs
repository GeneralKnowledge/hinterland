// What the great things in long worlds began with, and whether a change has taken stories away: for every war, crown, burning, riot and killing that longrun.mjs wrote down
// it goes back along `why` to where it began. Nothing here says how many there ought to be: a world without a war is a world too. It is for laying two runs side by side.
//   node hinterland/tools/longrun.mjs <folder> 3,6,7 4 3        the three worlds Reuben wants kept as they are looked at (1 January 2027)
//   node hinterland/tools/began.mjs <folder> [older folder]
import fs from 'node:fs';
import path from 'node:path';

const GREAT = ['war', 'joined the war', 'sacked', 'crowned', 'slain', 'riot', 'burnt in the market', 'burnt down', 'took the place', 'fell avenging', 'killed the beaten', 'left behind', 'trader killed']; // prettier-ignore
function reads(dir) {
  const all = {};
  for (const f of fs.readdirSync(dir).filter(f => /^\d+\.jsonl$/.test(f))) {
    const by = new Map();
    for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n'))
      if (l.startsWith('{"k":"d","at":"land"')) {
        const { e } = JSON.parse(l);
        by.set(e.id, e);
      }
    const back = new Map();
    // the longest way back, as the kinds of what happened, the last thing first
    const goes = e => {
      if (!back.has(e.id)) {
        back.set(e.id, [e.kind]);
        let best = [];
        for (const i of [].concat(e.why ?? [])) {
          const q = by.get(i);
          if (q && q !== e && q.day <= e.day) {
            const l = goes(q);
            if (l.length > best.length) best = l;
          }
        }
        back.set(e.id, [e.kind, ...best]);
      }
      return back.get(e.id);
    };
    for (const e of by.values())
      if (GREAT.includes(e.kind)) {
        const l = goes(e),
          k = (all[e.kind] ??= { n: 0, alone: 0, long: [], from: {} });
        k.n++;
        if (l.length === 1) k.alone++;
        else k.from[l.at(-1)] = (k.from[l.at(-1)] ?? 0) + 1;
        if (l.length > k.long.length) k.long = l;
      }
  }
  return all;
}
const [now, was] = process.argv.slice(2).map(reads);
for (const kind of GREAT) {
  const a = now[kind],
    b = was?.[kind];
  if (!a && !b) continue;
  const few = k => (k ? `${k.n}, ${k.alone} with nothing before them, ${Object.keys(k.from).length} different beginnings` : 'never');
  console.log(`\n${kind}: ${few(a)}${was ? `   (before: ${few(b)})` : ''}`);
  if (a) {
    const l = Object.entries(a.from).sort((x, y) => y[1] - x[1]);
    if (l.length) console.log(`   began with: ${l.slice(0, 8).map(([k, n]) => `${k} ${n}`).join(', ')}`);
    if (a.long.length > 2) console.log(`   the longest: ${a.long.toReversed().join(' > ')}`);
  }
  const gone = Object.keys(b?.from ?? {}).filter(k => !a?.from[k]);
  if (gone.length) console.log(`   no longer: ${gone.join(', ')}`);
}
