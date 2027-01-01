// Does somebody stay somebody when they go from one part of the game into another? Reads what longrun.mjs has written: node hinterland/tools/persons.mjs <folder>
// Of all who left a place alive (by the road, into the wild, to robbers, under arms, home again, off a farm that came to nothing): how many were lost on the way, and
// where; and how many of those who arrived somewhere still had their people written down. Nobody is counted as lost who died, or who is still on the way.
import fs from 'node:fs';
import path from 'node:path';
const num = i => /^\d+$/.test(String(i)),
  road = i => String(i).startsWith('road:'),
  LOST = {
    'nobody took them in, and nobody knows them any more': o => o.k === 'f' && road(o.a) && o.by[0]?.startsWith('residents.'),
    'came home from the wild as one of a number': o => o.k === 'f' && num(o.a) && /^(bands\.back|residents\.enters)$/.test(o.by[0]),
  }; // prettier-ignore
export function persons(lines) {
  const out = { left: 0, kept: 0, arrived: 0, kin: 0, lost: {} },
    lose = (why, n = 1) => n > 0 && (out.lost[why] = (out.lost[why] ?? 0) + n),
    moved = new Set();
  let levy = 0;
  for (const o of lines) {
    if (o.k === 'm') {
      moved.add(o.a);
      if (!road(o.a)) out.left++;
      if (o.why === 'levy' && num(o.b)) levy--;
      if (!num(o.b) && !road(o.b)) {
        out.arrived++;
        if (o.kin) out.kin++;
      }
    }
    if (o.k === 'd' && o.at === 'land' && o.e.kind === 'taken for the army') levy += o.e.n;
    for (const why in LOST)
      if (LOST[why](o)) {
        lose(why);
        if (!road(o.a)) out.left++;
      }
    if (o.k === 'v') {
      const n = o.who.filter(id => !moved.has(id)).length;
      lose('a farm came to nothing, and its people with it', n);
      out.left += n;
    }
  }
  lose('taken for the army without a name', levy);
  out.left += Math.max(0, levy);
  out.kept = out.left - Object.values(out.lost).reduce((a, b) => a + b, 0);
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const all = { left: 0, kept: 0, arrived: 0, kin: 0, lost: {} },
    say = o => `${o.left} left somewhere, ${((100 * o.kept) / Math.max(1, o.left)).toFixed(1)} percent stayed who they were; ${o.arrived} arrived, ${((100 * o.kin) / Math.max(1, o.arrived)).toFixed(1)} percent with their people written down`; // prettier-ignore
  for (const f of fs.readdirSync(process.argv[2]).filter(f => f.endsWith('.jsonl'))) {
    const o = persons(fs.readFileSync(path.join(process.argv[2], f), 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l))); // prettier-ignore
    console.log(`world ${f.slice(0, -6)}: ${say(o)}`);
    for (const k of ['left', 'kept', 'arrived', 'kin']) all[k] += o[k];
    for (const k in o.lost) all.lost[k] = (all.lost[k] ?? 0) + o.lost[k];
  }
  console.log(`\nall: ${say(all)}`);
  for (const [k, n] of Object.entries(all.lost).sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${k}`);
}
