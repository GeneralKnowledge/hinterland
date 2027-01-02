// What comes of somebody not being at home, over many villages: node lives/tools/missing.mjs [from] [to] [years] [how often]; one case told: ... tell
import { run } from './dealings.mjs';
import { twists, TWISTS } from '../missing.js';
import { check } from '../../record/form.js';
const [a, z, y, often = 1] = process.argv.slice(2, 6).map(Number),
  n = TWISTS.map(() => 0),
  v = TWISTS.map(() => 0);
let faults = 0,
  cases = 0;
for (let s = a; s <= z; s++) {
  const { L } = run(s, y, [], false, false, often),
    { b } = L;
  twists(L).forEach((l, i) => ((n[i] += l.length), (v[i] += l.length > 0)));
  cases += b.w.events.filter(e => ['sneaked', 'ranoff', 'shutup'].includes(e.kind)).length;
  faults += check(b.w).length > 0 || L.coin() !== L.rest.coin;
  if (process.argv[6] !== 'tell') continue;
  const name = i => (i?.[0] === 'p' ? b.get(i).name : i?.[0] === 'h' ? b.members(i).map(p => b.get(p).name).join('+') || i : i),
    kids = {}; // prettier-ignore
  for (const e of b.w.events) for (const w of e.why) (kids[w] ??= []).push(e);
  for (const e of b.w.events.filter(
    e => e.kind === 'escaped' || e.kind === 'foundher' || e.what === 'drowned',
  )) {
    const gone = b.w.events.findLast(
      o => o.kind === 'gone' && o.to === (e.kind === 'escaped' ? e.by : e.to) && o.day <= e.day,
    );
    console.log(`\n# village ${s}, ${e.kind}`);
    const say = (o, d) => { if (d > 5) return; console.log(`${'  '.repeat(d)}d${o.day} ${o.kind} ${name(o.by)} > ${name(o.to)} ${o.who.length ? 'with ' + o.who.map(name).join(', ') : ''} ${o.what ?? ''} ${o.more ? JSON.stringify({ ...o.more, because: undefined }) : ''}`); for (const k of kids[o.id] ?? []) say(k, d + 1); }; // prettier-ignore
    if (gone) say(gone, 0);
    for (const w of e.why) if (b.get(w).kind !== 'sentmen') say(b.get(w), 0);
  }
}
if (process.argv[6] === 'json') console.log(JSON.stringify({ n, v, cases, faults }));
else if (process.argv[6] !== 'tell') { TWISTS.forEach(([t], i) => console.log(String(v[i]).padStart(3), 'villages', String(n[i]).padStart(4), t)); console.log({ cases, faults }); } // prettier-ignore
