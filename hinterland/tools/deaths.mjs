// Who died in the two villages in the worlds longrun.mjs has played, and of what: the cause the world itself knows, age, place, whom they leave, who knows who did it.
//   node hinterland/tools/deaths.mjs <folder> [worlds: 1-8 or 3,7] [list]
import fs from 'node:fs';
import path from 'node:path';

const [dir, which, list] = process.argv.slice(2),
  on = f => {
    if (!which || which === 'all') return true;
    const n = parseInt(f);
    return which.split(',').some(w => (([a, b = a]) => n >= a && n <= b)(w.split('-').map(Number)));
  },
  rows = [],
  knows = {}; // as it was at the end
let worlds = 0,
  years = 0,
  born = 0;
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.jsonl') && on(f)).sort((a, b) => parseInt(a) - parseInt(b))) {
  worlds++;
  let first = null,
    last = 0;
  for (const l of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
    if (!l) continue;
    let o;
    try {
      o = JSON.parse(l);
    } catch {
      continue; // the line that is being written
    }
    if (o.k === 's') ((first ??= o.day - 8), (last = o.day));
    if (o.k === 'd' && o.at === 'village' && o.e.kind === 'born' && o.e.day >= 144) born++;
    if (o.k === 'z') knows[f] = o.knows;
    if (o.k === 't') rows.push({ world: parseInt(f), day: Math.round(o.day), ...o.who });
  }
  years += (last - (first ?? last)) / 96;
}
// What it was: [what the village's own book says, what the world knows of it]
const real = r => {
    const F = r.forest;
    if (r.what !== 'violence') return r.what;
    if (r.why.length && r.why[0].kind !== 'setupon') return `killed (${r.why.map(w => w.what ?? w.kind).join(', ')})`;
    if (!F) return 'violence, no trace anywhere';
    if (F.of !== 'violence') return `really ${F.of}`;
    if (F.fight) return `${F.fight.kind}, out with a ${F.fight.ours?.kind ?? 'company that is gone'}`;
    return `violence: ${F.chain?.why?.[0]?.kind ?? 'nothing before it'}`;
  },
  table = (title, key, l = rows) => {
    const by = new Map();
    for (const r of l) for (const k of [key(r)].flat()) by.set(k, (by.get(k) ?? 0) + 1);
    console.log(`\n== ${title}`);
    for (const [k, n] of [...by].sort((a, b) => b[1] - a[1])) console.log(String(n).padStart(5) + `  ${String(Math.round((n / l.length) * 100)).padStart(3)}%  ${k}`); // prettier-ignore
  },
  group = a => (a < 5 ? '0 to 4' : a < 16 ? '5 to 15' : a < 30 ? '16 to 29' : a < 46 ? '30 to 45' : a < 61 ? '46 to 60' : 'over 60'),
  left = r => (r.wed.length && r.kids.length ? 'husband or wife, and children' : r.wed.length ? 'husband or wife' : r.kids.length ? 'children' : r.parents.length ? 'parents' : r.home.length ? 'only others of the house' : 'nobody'), // prettier-ignore
  lost = rows.filter(r => r.what === 'violence' && (!r.why.length || r.why[0].kind === 'setupon'));
console.log(`${worlds} worlds, ${years.toFixed(1)} years together: ${rows.length} died, ${born} born`);
table('what the village’s book says', r => r.what);
table('what it really was', real);
table('age', r => group(r.age));
table('home', r => r.place);
table('work in the village', r => (r.post.length ? r.post : ['no post']));
table('whom they leave', left);
console.log(`\n---- the ${lost.length} who died by the hand of strangers; the village’s book says whose for ${lost.filter(r => r.why.length).length}`);
table('age', r => group(r.age), lost);
table('man or woman', r => (r.sex === 1 ? 'woman' : 'man'), lost);
table('against whom', r => r.forest?.fight?.theirs?.folk ?? 'unknown', lost);
table('who began it', r => (r.forest?.fight ? (r.forest.fight.began ? 'their own company' : 'the others') : 'unknown'), lost);
table('the leader of the others has a name', r => (r.forest?.fight?.foe ? 'yes' : 'no'), lost);
table('whom they leave', left, lost);
const K = Object.values(knows).flat();
if (K.length) console.log(`\nAt the end somebody alive knows who did it for ${K.filter(k => k[3]).length} of ${K.length}; for ${K.filter(k => !k[2]).length} none of the village was there.`); // prettier-ignore
if (list)
  for (const r of rows) console.log([r.world, r.day, r.name, r.age, r.place, r.what, real(r), r.forest?.fight?.theirs?.folk ?? '', r.forest?.fight?.foe ?? '', left(r)].join(' | ')); // prettier-ignore
