// Whether every deed says who was what in it, and whether anybody who is dead is about again: reads what hinterland/tools/longrun.mjs has written.
//   node hinterland/tools/roles.mjs <folder> [worlds: 1-8 or 3,7]
// Counts, by kind: deeds whose kind base/roles.js doesn't know; those that name somebody nobody can look up (a name and no id); those where somebody did it to
// themselves; whoever is dead and does something afterwards, or dies once more; and words that do not name whoever did it, or whom it happened to.
// Then what came of wrong blame (base/evidence.js).
import fs from 'node:fs';
import path from 'node:path';
import { roles, dies, known, somebody } from '../../base/roles.js';
const [dir, which] = process.argv.slice(2),
  on = f => !which || which.split(',').some(w => (([a, b = a]) => parseInt(f) >= a && parseInt(f) <= b)(w.split('-').map(Number))),
  files = dir ? fs.readdirSync(dir).filter(f => /^\d+\.jsonl$/.test(f) && on(f)) : []; // prettier-ignore
if (!files.length) {
  console.log('node hinterland/tools/roles.mjs <folder> [worlds]: no <world>.jsonl there');
  process.exit(1);
}
const count = {},
  say = (what, kind, o, w) => {
    const c = ((count[what] ??= {})[kind] ??= { n: 0 });
    c.n++;
    c.e ??= `world ${w}, day ${o.e.day}: ${String(o.says).slice(0, 150)}`;
  },
  ENDS = ['laid at their door', 'doubted it', 'asked about it', 'kept it to themselves', 'said it to their face', 'owned up to it', 'would not hear it', 'their name was cleared'], // prettier-ignore
  blame = {};
let all = 0,
  who = 0,
  named = 0;
for (const f of files) {
  const w = parseInt(f),
    dead = new Map();
  for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    let o;
    try {
      o = JSON.parse(line);
    } catch {
      continue;
    }
    if (o.k !== 'd' || o.at !== 'land') continue;
    const { e } = o,
      r = roles(e),
      gone = dies(e);
    all++;
    if (ENDS.includes(e.kind)) (blame[w] ??= []).push(o);
    if (!known(e.kind) && (e.name || e.who || e.mind)) say('kinds base/roles.js does not know', e.kind, o, w);
    for (const k of ['actor', 'hit', 'gets', 'owner']) {
      const p = r[k];
      if (!p?.name || p.name === 'a guest') continue;
      who++;
      if (p.id === undefined) say('a name, and nobody to look up', `${e.kind} (${k})`, o, w);
      else named++;
      if (o.says && !e.quiet && k !== 'owner' && !o.says.includes(p.name)) say('the words leave them out', `${e.kind} (${k})`, o, w); // prettier-ignore
    }
    if (somebody(r.actor?.id) && r.actor.id === (r.hit ?? r.gets)?.id)
      say('did it to themselves', e.kind, o, w);
    const was = r.actor?.id !== undefined && dead.get(r.actor.id);
    if (was && e.day > was.day) say('dead, and about again', `${e.kind} after ${was.kind}`, o, w);
    if (gone?.id !== undefined && typeof gone.id !== 'object') {
      const d = dead.get(gone.id);
      if (d && !(d.day === e.day && d.kind === e.kind))
        say('died more than once', `${e.kind} after ${d.kind}`, o, w);
      dead.set(gone.id, e);
    }
  }
}
console.log(`${files.length} worlds, ${all} deeds of the land. Of ${who} who are named in one, ${named} can be looked up (${((100 * named) / Math.max(1, who)).toFixed(1)}%).`); // prettier-ignore
for (const what in count) {
  const l = Object.entries(count[what]).sort((a, b) => b[1].n - a[1].n);
  console.log(`\n${what}: ${l.reduce((a, [, c]) => a + c.n, 0)}`);
  for (const [k, c] of l.slice(0, 14)) console.log(`  ${String(c.n).padStart(5)}  ${k}: ${c.e}`);
}
console.log('\nWhat came of wrong blame');
for (const w in blame)
  for (const o of blame[w].slice(0, 40)) console.log(`  world ${w}, day ${o.e.day}, ${o.e.about ?? ''} ${o.e.why?.[0] ?? ''}: ${o.says}`); // prettier-ignore
