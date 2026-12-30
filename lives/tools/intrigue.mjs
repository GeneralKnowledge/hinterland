// What families, suitors and plans bring to a village, over many of them that nobody touched: node lives/tools/intrigue.mjs [from] [to] [years] [tell | without]
// The four at the end are what Reuben's design asks for (28 December 2026). Most families should have no feud, and most years no plot.
import '../../hinterland/tests/hooks.mjs';
import { execFile } from 'node:child_process';
import { cpus } from 'node:os';
import { check, now } from '../../record/form.js';
import { live } from './faiths.mjs';
import { YEAR } from '../days.js';
import { begin } from '../more.js';
import { Names } from '../../legends/names.js';

export function run(seed, years, ties = true, look = null) {
  const L = live(seed, 0, true, null, true, true);
  L.marked.begin();
  L.learning.begin();
  L.dealings.begin();
  begin(L, { ties });
  const names = new Names(L);
  for (let i = 0; i < years * YEAR; i++) {
    L.step();
    names.look();
    look?.(L);
  }
  return L;
}
export const NEW = [
  'handeddown',
  'buried',
  'expected',
  'sharedout',
  'keptall',
  'rivals',
  'refusedhand',
  'forbadematch',
  'relented',
  'eloped',
  'passedover',
  'plotted',
  'joinedin',
  'warnedof',
  'cametonothing',
  'gotshare',
  'brokefaith',
  'framed',
  'heldover',
  'gavein',
  'stoodup',
  'cameclean',
  'deathbed',
  'clearedname',
];
const [a = 1, z = 20, y = 8] = process.argv.slice(2, 5).map(Number),
  how = process.argv[5] ?? '';
// One village, counted.
function count(s) {
  const n = {},
    ends = {},
    held = {},
    feud = new Set(),
    grudge = new Set(),
    ev = [], // as they happen: small ones are let go of later
    t0 = performance.now(),
    L = run(s, y, !how.includes('without'), L => {
      const l = L.b.w.events;
      for (let i = l.length; i-- && l[i].day === L.b.day;) ev.push(l[i]);
      if (!L.houses.r || L.b.day % 24) return;
      const live = L.houses.r.tales.filter(t => t.end === null && !t.good);
      for (const t of live) {
        const pair = [t.side, t.against].sort().join(' and '),
          l = live.filter(
            o =>
              (o.side === t.side && o.against === t.against) ||
              (o.side === t.against && o.against === t.side),
          );
        grudge.add(pair);
        if (l.some(o => o.side !== t.side) && l.reduce((v, o) => v + o.big, 0) >= 0.8) feud.add(pair);
      }
    }),
    { b } = L,
    was = new Map([...b.w.events, ...ev].map(e => [e.id, e])),
    f = check(b.w),
    c = (o, k) => (o[k] = (o[k] ?? 0) + 1);
  if (L.coin() !== L.rest.coin) f.push('coin');
  if (L.food() !== L.rest.sums.begun + L.rest.sums.grown + L.rest.sums.given - L.rest.sums.eaten)
    f.push('food');
  for (const e of ev) c(n, e.kind);
  const inn = {};
  for (const e of ev) if (e.kind === 'joinedin') inn[e.more.plot] = (inn[e.more.plot] ?? 1) + 1;
  for (const p of L.plots.r?.l ?? []) c(ends, p.aim + ' ' + p.how);
  for (const p of L.plots.r?.held ?? []) c(held, p.how);
  const got = ev.map(e => e.kind),
    T = L.houses.r?.tales ?? [],
    wrongly = ev.some(e => {
      const acc = e.kind === 'punished' && e.why.map(w => was.get(w)).find(w => w.kind === 'accused'),
        d = acc && acc.why.length && was.get(acc.why[0]);
      return d && d.by && d.by !== e.to;
    });
  if (how.includes('tell')) {
    const N = i =>
      !i
        ? '-'
        : i[0] === 'p'
          ? `${b.get(i).name} ${b.get(i).line}(${Math.floor((b.day - b.get(i).born) / YEAR)})`
          : i[0] === 'h'
            ? 'house ' + b.get(i).line
            : i;
    for (const e of ev)
      if (NEW.includes(e.kind) || ['wed', 'stood', 'punished', 'died'].includes(e.kind))
        console.error(
          `${s} d${e.day} ${e.id} ${e.kind} ${N(e.by)} > ${N(e.to)}${e.who.length && e.who.length < 5 ? ' | ' + e.who.map(N).join(', ') : ''} ${e.what ?? ''} ${e.n ?? ''} because ${e.why.map(w => `${w} ${was.get(w)?.kind}`).join(', ')} ${e.more ? JSON.stringify(e.more) : ''}`,
        );
  }
  return { n, ends, held, faults: f.map(x => `${s} ${x} ${JSON.stringify(b.w.events.find(e => x.startsWith(e.id + ' ')) ?? '')}`), feuds: feud.size, grudges: grudge.size, // prettier-ignore
    lines: new Set(L.rest.homes.map(h => b.get(h).line)).size,
    kb: JSON.stringify(b.w).length / 1024, folk: L.people().length, ms: (performance.now() - t0) / y / YEAR,
    'a plan of three or more': +Object.values(inn).some(v => v >= 3),
    'took up what happened before they were born': +ev.some(e => e.kind === 'handeddown' && !e.more.no && b.get(e.to).born > was.get(e.why[0]).day),
    'one day told in two ways': +T.some(t => T.some(o => o.of === t.of && o.side !== t.side)),
    'judged for what another did': +wrongly,
    'and it came out': +got.includes('clearedname') }; // prettier-ignore
}
if (process.argv[1]?.endsWith('intrigue.mjs')) {
  if (how.includes('part')) for (let s = a; s <= z; s++) console.log(JSON.stringify(count(s)));
  else {
    // As many at a time as there are processors
    const lines = [],
      seeds = Array.from({ length: z - a + 1 }, (_, i) => a + i),
      next = () => {
        const s = seeds.shift();
        return s === undefined ? null : new Promise(done => execFile(process.execPath, [process.argv[1], s, s, y, 'part ' + how], { maxBuffer: 1e9 }, (bad, out, err) => (bad ? console.log('FAILED', s, err) : (lines.push(JSON.parse(out)), err && process.stdout.write(err)), done()))).then(next); // prettier-ignore
      };
    await Promise.all(cpus().map(next));
    const sum = {},
      add = (to, from) => {
        for (const [k, v] of Object.entries(from))
          if (Array.isArray(v)) (to[k] ??= []).push(...v);
          else if (typeof v === 'object') add((to[k] ??= {}), v);
          else to[k] = (to[k] ?? 0) + v;
      };
    for (const l of lines) add(sum, l);
    const N = lines.length,
      show = l => l.map(k => `${k} ${((sum.n[k] ?? 0) / N / y).toFixed(2)}`).join(', '),
      { n, kb, folk, ms, lines: families, ...rest } = sum;
    console.log('a village a year:', show(NEW));
    console.log('and besides:', show(['wed', 'born', 'died', 'quarrel', 'theft', 'accused', 'punished', 'spared', 'cleared', 'banished', 'stood', 'leader', 'hungry', 'madeup', 'cameout', 'hushed'])); // prettier-ignore
    console.log(N, 'villages,', y, 'years; one of them on average:', {
      kb: Math.round(kb / N),
      folk: folk / N,
      families: families / N,
      msADay: ms / N,
    });
    console.log('together:', rest);
  }
}
