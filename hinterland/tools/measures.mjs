// The same measures every time, of the worlds longrun.mjs has played, so that two versions can be laid side by side (Reuben, 1 January 2027): people by age and
// household, deaths by cause, shops that last, who moves, coin, stores, towns given up and settled again, debts and promises, how many parts of the game a chain reaches.
//   node hinterland/tools/measures.mjs <folder> [<older folder>]      writes <folder>/measures.json too
import fs from 'node:fs';
import path from 'node:path';
import { stories } from './breadth.mjs';
import { sums } from './wrongs.mjs';
import { lasting } from './institutions.mjs';

const YEAR = 96,
  mid = l => [...l].sort((a, b) => a - b)[Math.floor((l.length - 1) / 2)] ?? 0,
  low = l => Math.min(...l),
  top = l => Math.max(...l);
// One world: { measure: number, or a list with one number a year }
export function measured(lines) {
  const S = lines.filter(o => o.k === 's'),
    D = lines.filter(o => o.k === 'd'),
    began = lines.find(o => o.k === 'b')?.day ?? S[0].day,
    years = Math.max(1, Math.round((S.at(-1).day - began) / YEAR)),
    ends = Array.from({ length: years }, (_, y) => S.reduce((a, o) => (Math.abs(o.day - began - (y + 1) * YEAR) < Math.abs(a.day - began - (y + 1) * YEAR) ? o : a))),
    each = f => ends.map(f),
    deeds = (at, kinds) => D.filter(o => o.at === at && kinds.includes(o.e.kind)).length,
    M = { years };
  M['faults'] = lines.filter(o => o.k === 'x').length;
  M['people in all'] = each(o => Object.values(o.nodes).reduce((n, q) => n + q[0], 0));
  // who lives in the two villages: by the book the roads keep, and by age from the yearly record of everybody's life. Whoever went away for good is in the village's own book
  // too, and not dead: counted there, villages that were emptying seemed to grow and to be full of old people (until 1 January 2027)
  M['Birchholt'] = each(o => o.nodes['wood:-1,1:2']?.[0] ?? 0);
  M['Ashcote'] = each(o => o.nodes['wood:-1,1:3']?.[0] ?? 0);
  const ages = lines.filter(o => o.k === 'i' && o.lives).slice(1).map(({ lives }) => {
    const day = Math.max(...lives.flatMap(p => [p[2], ...p[7].flat().filter(x => typeof x === 'number')])),
      l = Array(9).fill(0);
    for (const p of lives) if (p[3] === null && p[7].some(h => h[2] === null)) l[Math.min(8, Math.floor((day - p[2]) / YEAR / 10))]++;
    return l;
  }); // prettier-ignore
  if (ages.length) {
    M['villages: children under 10'] = ages.map(l => l[0]);
    M['villages: 10 to 39'] = ages.map(l => l[1] + l[2] + l[3]);
    M['villages: 40 to 59'] = ages.map(l => l[4] + l[5]);
    M['villages: 60 and more'] = ages.map(l => l[6] + l[7] + l[8]);
  }
  M['villages: households'] = each(o => o.village.houses);
  // how many of the households that were there at the beginning are there still
  const lasts = (from, ids) => each(o => { const now = new Set(ids(o)), then = ids(from); return Math.round((100 * then.filter(i => now.has(i)).length) / (then.length || 1)); }); // prettier-ignore
  if (S[0].hearths) M['villages: first households left, %'] = lasts(S[0], o => o.hearths.map(h => h[0]));
  const T = lines.filter(o => o.k === 't').map(o => o.who);
  const why = t => (t.what !== 'violence' ? t.what : t.forest?.fight ? (/^x/.test(t.forest.fight.theirs?.folk ?? '') ? 'fights with strangers' : 'other fights') : 'other violence');
  M['villages: deaths'] = T.length;
  for (const k of new Set(['fights with strangers', ...T.map(why)])) M[`  of ${k}`] = T.filter(t => why(t) === k).length;
  M['villages: births'] = D.filter(o => o.at === 'village' && o.e.kind === 'born' && o.e.day >= 144).length;
  M['villages: left for good'] = deeds('village', ['wentoff']); // ('left' is a present at somebody's door)
  M['villages: beggars who went on'] = deeds('village', ['wandered', 'wenton']);
  for (const c of Object.keys(S[0].streets)) {
    M[`${c} street: people`] = each(o => o.streets[c].people);
    M[`${c} street: coin in the houses`] = each(o => Math.round(o.streets[c].coin));
    M[`${c} street: owing`] = each(o => o.streets[c].debts);
    if (!S[0].homes) continue;
    const crafts = o => o.homes[c].filter(h => !['labourer', 'porter', 'hawker', 'raker', 'guard'].includes(h[1]));
    M[`${c} street: workshops`] = each(o => crafts(o).length);
    M[`${c} street: first workshops left, %`] = lasts(S[0], o => crafts(o).map(h => h[0]));
    M[`${c} street: trades there are`] = each(o => new Set(o.homes[c].map(h => h[1])).size);
    M[`${c} street: shops inherited or taken on by somebody they taught`] = D.filter(o => o.at === c && ['inherited', 'opened it again', 'opened their own door', 'took over'].includes(o.e.kind)).length; // prettier-ignore
  }
  M['coin there is'] = each(o => Math.round(o.coin));
  M['coin in the two cities'] = each(o => Math.round(o.nodes.meridian[2] + o.nodes.hartholm[2]));
  ['food', 'wood', 'iron', 'wares'].forEach((g, i) => (M[`in store: ${g}`] = each(o => Object.values(o.nodes).reduce((n, q) => n + q[4 + i], 0))));
  M['towns and farms with nobody'] = each(o => Object.values(o.nodes).filter(q => q[0] < 1).length);
  if (S[0].again) {
    M['towns given up since'] = new Set(S.flatMap(o => Object.entries(o.again).filter(([, q]) => q[0]).map(([k, q]) => k + q[0]))).size;
    M['of them settled again'] = new Set(S.flatMap(o => Object.entries(o.again).filter(([, q]) => q[0] && q[1] && q[1] >= q[0]).map(([k, q]) => k + q[1]))).size;
  }
  M['moved from one place to another'] = lines.filter(o => o.k === 'm').length;
  M['forgotten on the way'] = lines.filter(o => o.k === 'f').length;
  const wars = new Set(S.filter(o => o.war !== null).map(o => o.war));
  M['wars'] = wars.size;
  if (S[0].owned) {
    M['things with no owner anybody knows'] = each(o => o.owned.lost.length);
    M['things in two hands'] = each(o => o.owned.twice.length);
    M['debts and promises open'] = each(o => o.owned.debts.length + o.owned.words.length);
  }
  const W = lines.filter(o => o.k === 'c');
  if (W.length) {
    Object.assign(M, sums(W.map(o => o.wrongs)));
    const F = W.map(o => o.feared).filter(Boolean),
      share = f => Math.round((100 * F.reduce((n, o) => n + f(o), 0)) / (F.reduce((n, o) => n + o.grown, 0) || 1)),
      // of those who live where the dead were from, how many know of it after so many days
      know = (a, b) => (l => Math.round((100 * l.reduce((n, o) => n + o[3], 0)) / (l.reduce((n, o) => n + o[2], 0) || 1)))(F.flatMap(o => o.of).filter(o => o[1] >= a && o[1] < b)); // prettier-ignore
    M['roads: grown people who were there when somebody was killed or robbed, %'] = share(o => o.there);
    M['roads: who lost somebody there, %'] = share(o => o.lost);
    M['roads: who were told of it, %'] = share(o => o.told);
    M['roads: who have gone for years and nothing happened, %'] = share(o => o.sure);
    M['roads: know of a death of their own place within 8 days, %'] = know(0, 8);
    M['roads: know of it after 24 to 48 days, %'] = know(24, 48);
  }
  Object.assign(M, lasting(lines));
  const C = stories(lines);
  M['chains of deeds'] = C.length;
  M['  through 3 parts of the game or more, %'] = Math.round((100 * C.filter(s => s.files > 2).length) / (C.length || 1));
  M['  most parts in one chain'] = top(C.map(s => s.files).concat(0));
  M['  most households in one chain'] = top(C.map(s => s.houses).concat(0));
  return M;
}
// All worlds of a folder: for each measure the middle world, and the least and the most.
function folder(dir) {
  const all = {};
  // a world that is not yet a year old is being written at this moment
  for (const f of fs.readdirSync(dir).filter(f => /^\d+\.jsonl$/.test(f)).sort((a, b) => parseInt(a) - parseInt(b))) // prettier-ignore
    {
      const l = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(Boolean).flatMap(x => { try { return [JSON.parse(x)]; } catch { return []; } }); // prettier-ignore
      if (l.filter(o => o.k === 's').length > YEAR / 8) all[parseInt(f)] = measured(l);
    }
  fs.writeFileSync(path.join(dir, 'measures.json'), JSON.stringify(all));
  return all;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const sets = process.argv.slice(2).map(folder),
    keys = [...new Set(sets.flatMap(A => Object.values(A).flatMap(Object.keys)))],
    cell = (A, k) => {
      const l = Object.values(A).map(m => m[k] ?? (k.startsWith('  of ') ? 0 : undefined)).filter(v => v !== undefined); // prettier-ignore
      if (!l.length) return '-';
      if (!Array.isArray(l[0])) return `${mid(l)}  (${low(l)} to ${top(l)})`;
      const n = Math.max(...l.map(v => v.length)),
        at = n > 5 ? [0, 4, 9, 14, 19, 29].filter(y => y < n) : [...Array(n).keys()],
        last = l.map(v => v.at(-1));
      return `${at.map(y => mid(l.map(v => v[y]).filter(v => v !== undefined))).join(', ')}  (${low(last)} to ${top(last)})`;
    };
  console.log(`${sets.map(A => Object.keys(A).length + ' worlds').join(' | ')}. The middle world; a row of numbers is the end of years 1, 2, 3 ... (or 1, 5, 10, 15, 20); in brackets the least and the most.`); // prettier-ignore
  for (const k of keys) console.log(k.padEnd(66) + sets.map(A => cell(A, k).padEnd(44)).join('| '));
}
