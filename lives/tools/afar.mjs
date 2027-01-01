// What becomes of those who come from far lands, and of their families: node lives/tools/afar.mjs [from] [to] [years] [full]
//   node lives/tools/afar.mjs 1 8 90            counts, several worlds at a time: how it went with them, and what is left in each generation
//   node lives/tools/afar.mjs tell 3 90         one world: everything about them, and the last of the family in their own words
// Without `full` the villages live without beliefs, plans and dealings, which is ten times as fast and gives the same families to look at.
import { execFile } from 'node:child_process';
import { cpus } from 'node:os';
import { live } from './faiths.mjs';
import { YEAR } from '../days.js';
import { begin } from '../more.js';
import { WAYS, kept, land } from '../../base/faraway.js';
import { WORDS } from '../words.js';

const args = process.argv.slice(2),
  tell = args[0] === 'tell' && args.shift(),
  one = args[0] === 'one' && args.shift(),
  full = args.at(-1) === 'full' && args.pop(),
  [a = 1, z = tell || one ? 90 : 8, y = 90] = args.map(Number),
  KINDS = ['camefar', 'oneofus', 'tookup', 'openedschool', 'tookschool', 'schoolended', 'oursnow'];
// each(L): after every day
export function run(seed, years, each, { all = false, past = false } = {}) {
  const L = live(seed, 0, all, null, all, all);
  if (all) {
    L.marked.begin();
    L.learning.begin();
    L.dealings.begin();
    begin(L, { past });
  } else L.afar.begin({ past });
  for (let i = 0; i < years * YEAR; i++) {
    L.step();
    each?.(L);
  }
  return L;
}
function look(seed, years) {
  const seen = new Map(), // everybody who goes back to one of them, as they were when they were last looked at
    ev = [],
    others = [],
    L = run(seed, years, L => {
      const { b } = L,
        l = b.w.events;
      for (let i = l.length; i-- && l[i].day === b.day;) if (KINDS.includes(l[i].kind) || (l[i].kind === 'wentoff' && L.afar.root(l[i].by)) || (['wed', 'born', 'died'].includes(l[i].kind) && (L.afar.root(l[i].to) || (l[i].by && L.afar.root(l[i].by))))) ev.push(l[i]); // prettier-ignore
      if (b.day % 24) return;
      for (const p of L.people()) {
        const R = L.afar.root(p);
        if (R && (L.age(p) > 18 || !seen.has(p))) seen.set(p, { gen: R.way.length, of: R.o.p, n: kept(L.afar.of(p)?.has).length, whole: kept(L.afar.of(p)?.has, 0.5).length, name: b.get(p).name, age: L.age(p) }); // prettier-ignore
      }
      if (b.day % 960 === 0) for (const p of L.grown()) if (!L.afar.root(p)) others.push(kept(L.afar.of(p)?.has).length); // prettier-ignore
    }, { all: !!full, past: true }); // prettier-ignore
  return { L, seen: [...seen.values()], ev, others };
}
if (process.argv[1]?.endsWith('afar.mjs')) {
  if (tell) {
    const { L, ev } = look(a, z),
      { b } = L,
      N = p => `${b.get(p).name}${L.afar.root(p) ? `[${L.afar.root(p).way.length}]` : ''}`;
    for (const e of ev.sort((x, y) => x.day - y.day)) {
      const s = { wed: () => `${N(e.by)} married ${N(e.to)}`, born: () => `${N(e.by)} had a child, ${N(e.to)}`, died: () => `${N(e.to)} died` }[e.kind]?.() ?? WORDS[e.kind](e).map(x => (x === 'S' ? N(e.by) : x === 'O' ? N(e.to) : x)).join(''); // prettier-ignore
      console.log(`year ${(e.day / YEAR).toFixed(1).padStart(5)}  ${s}`);
    }
    for (const o of L.afar.r.came) console.log(JSON.stringify(o));
    for (const p of L.people().filter(p => L.afar.root(p))) console.log(`\n${N(p)}, ${Math.floor(L.age(p))}`, JSON.stringify(L.afar.of(p)?.has), '\n  ' + L.afar.lines(p).map(x => x.text).join('\n  ')); // prettier-ignore
  } else if (one) {
    const t = performance.now(),
      { L, seen, ev, others } = look(a, z),
      gens = {};
    for (const s of seen) if (s.age > 18) (gens[s.gen] ??= []).push([s.n, s.whole]);
    const n = {};
    for (const e of ev) n[e.kind] = (n[e.kind] ?? 0) + 1;
    const kids = o => seen.filter(s => s.of === o.p).reduce((m, s) => Math.max(m, s.gen), 0);
    console.log(JSON.stringify({ seed: a, n, gens, others, folk: L.people().length, s: Math.round((performance.now() - t) / 1000), came: L.afar.r.came.map(o => ({ call: o.call, from: land(o.land).said, how: o.end === null ? 'lives' : o.how, taken: o.taken !== null, years: Math.round((((o.end ?? L.b.day) - o.day) / YEAR) * 10) / 10, gens: kids(o) })), schools: L.afar.r.schools.map(s => ({ art: WAYS[s.way].art, years: Math.round(((s.end ?? L.b.day) - s.since) / YEAR) })), coin: L.coin() === L.rest.coin })); // prettier-ignore
  } else {
    const seeds = Array.from({ length: z - a + 1 }, (_, i) => a + i),
      out = [],
      next = () => {
        const s = seeds.shift();
        return s && new Promise(done => execFile(process.execPath, [process.argv[1], 'one', s, y, ...(full ? ['full'] : [])], { maxBuffer: 1e9 }, (bad, text, err) => (bad ? console.log('FAILED', s, err) : out.push(JSON.parse(text)), done()))).then(next); // prettier-ignore
      };
    await Promise.all(cpus().slice(0, 4).map(next));
    const mid = l => (l.length ? (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1) : '-'),
      came = out.flatMap(o => o.came);
    console.log(`${out.length} worlds of ${y} years, ${came.length} came. Folk at the end: ${out.map(o => o.folk).join(' ')}. Seconds: ${out.map(o => o.s).join(' ')}. Coin right: ${out.every(o => o.coin)}`); // prettier-ignore
    console.log('taken in', came.filter(o => o.taken).length, '| not welcome', came.filter(o => o.how === 'not welcome').length, '| went on', came.filter(o => o.how === 'went on').length); // prettier-ignore
    console.log('furthest generation of each:', [0, 1, 2, 3, 4, 5].map(g => `${g}: ${came.filter(o => o.gens === g).length}`).join('  ')); // prettier-ignore
    for (let g = 0; g < 6; g++) {
      const l = out.flatMap(o => o.gens[g] ?? []);
      if (l.length) console.log(`generation ${g}: ${l.length} people, ${mid(l.map(x => x[0]))} ways left, ${mid(l.map(x => x[1]))} of them whole, nothing left in ${Math.round((100 * l.filter(x => !x[0]).length) / l.length)}%`); // prettier-ignore
    }
    console.log('everybody else:', mid(out.flatMap(o => o.others)));
    console.log('schools', JSON.stringify(out.flatMap(o => o.schools)), 'ours', out.reduce((n, o) => n + (o.n.oursnow ?? 0), 0), 'taken up', out.reduce((n, o) => n + (o.n.tookup ?? 0), 0)); // prettier-ignore
  }
}
