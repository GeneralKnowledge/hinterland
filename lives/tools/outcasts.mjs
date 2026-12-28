// Who is judged, sent away and let back, over many villages: node lives/tools/outcasts.mjs [from] [to] [years]; one told day by day: ... tell 7 8
import { check } from '../../record/form.js';
import { live } from './faiths.mjs';
const a = process.argv.slice(2),
  tell = a[0] === 'tell',
  [from, to, years] = tell ? [+a[1], +a[1], +(a[2] ?? 6)] : [+(a[0] ?? 1), +(a[1] ?? 12), +(a[2] ?? 6)],
  KINDS = ['theft', 'accused', 'punished', 'cleared', 'spared', 'banished', 'withdrew', 'broughtout', 'refusedhome', 'pardoned'], // prettier-ignore
  all = [];
for (let seed = from; seed <= to; seed++) {
  let hungry = 0,
    most = 0;
  const L = live(
      seed,
      years,
      true,
      L => {
        const l = L.law.outcasts();
        most = Math.max(most, l.length);
        hungry += l.filter(p => L.rest.hungry[L.home(p)] > 0).length;
      },
      true,
      true,
    ),
    { b } = L,
    ev = b.w.events.filter(e => e.day > 0),
    n = k => ev.filter(e => e.kind === k).length,
    as = k => ev.filter(e => e.kind === 'punished' && e.more.sentence === k).length,
    wrong = ev.filter(e => e.kind === 'banished' && b.get(b.get(e.why[0]).why[0]) && b.get(b.get(b.get(e.why[0]).why[0]).why[0]).by !== e.to).length, // prettier-ignore
    faults = check(b.w).slice(0, 3);
  if (L.coin() !== L.rest.coin) faults.push('coin');
  if (L.food() !== L.rest.sums.begun + L.rest.sums.grown + L.rest.sums.given - L.rest.sums.eaten) faults.push('food'); // prettier-ignore
  const row = { seed, thefts: n('theft'), accused: n('accused'), warned: as('warned'), fined: as('fined'), shamed: as('shamed'), banished: n('banished'), wrongly: wrong, back: n('pardoned'), refused: n('refusedhome'), most, now: L.law.outcasts().length, hungry, came: ev.filter(e => e.kind === 'sentoff').length, went: n('wandered'), healers: ev.filter(e => e.kind === 'withdrew' && e.more.reason === 'banished').length }; // prettier-ignore
  all.push(row);
  console.log(Object.entries(row).map(([k, v]) => `${k} ${v}`).join('  '), faults.length ? 'FAULT ' + faults : ''); // prettier-ignore
  if (tell) for (const e of ev) if (KINDS.includes(e.kind)) console.log(String(e.day).padStart(4), e.kind.padEnd(12), e.by && b.get(e.by).name, '>', e.to && (b.get(e.to).name ?? b.members(e.to).map(p => b.get(p).name).join()), e.what ?? '', e.n ?? '', e.more ? JSON.stringify(e.more) : ''); // prettier-ignore
}
if (!tell) console.log('mean   ', Object.keys(all[0]).slice(1).map(k => `${k} ${(all.reduce((s, r) => s + r[k], 0) / all.length).toFixed(1)}`).join('  ')); // prettier-ignore
