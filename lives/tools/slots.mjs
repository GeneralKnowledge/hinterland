// How far one thing reaches with the open places of lives/slots.js, and without: node lives/tools/slots.mjs [from] [to] [years] [json | tell] [parts left out]
import { run } from './dealings.mjs';
import { check, now } from '../../record/form.js';

const [a, z, y] = process.argv.slice(2, 5).map(Number),
  how = process.argv[5],
  off = (process.argv[6] ?? '').split(',').filter(Boolean),
  // what is really different afterwards, not only said
  REAL = ['died', 'wed', 'leftthem', 'sentaway', 'camehome', 'ousted', 'dismissed', 'appointed', 'banished', 'losteye', 'scar', 'left']; // prettier-ignore
export function chains(L) {
  const { b } = L,
    ev = b.w.events.filter(e => e.day > 0),
    kids = new Map();
  for (const e of ev) for (const w of e.why) kids.set(w, [...(kids.get(w) ?? []), e]);
  return ev
    .filter(
      e =>
        ['theft', 'cheated', 'affair', 'spoiled', 'broke', 'played', 'keptit'].includes(e.kind) &&
        !e.why.some(w => b.get(w).day > 0 && b.get(w).kind !== 'hungry'),
    ) // prettier-ignore
    .map(root => {
      const all = new Set([root]);
      let deep = 0;
      const go = (e, d) => { deep = Math.max(deep, d); for (const k of kids.get(e.id) ?? []) if (!all.has(k)) { all.add(k); go(k, d + 1); } }; // prettier-ignore
      go(root, 0);
      const l = [...all].sort((x, y) => +x.id.slice(1) - +y.id.slice(1)),
        folk = new Set(l.flatMap(e => [e.by, e.to, ...e.who]).filter(x => x?.[0] === 'p'));
      return { root, l, deep, folk: folk.size, kinds: new Set(l.map(e => e.kind)).size, real: l.filter(e => REAL.includes(e.kind)).length }; // prettier-ignore
    });
}
if (process.argv[1]?.endsWith('slots.mjs')) {
  const sum = {};
  for (let s = a; s <= z; s++)
    for (const [name, slots] of how === 'tell'
      ? [['with', off]]
      : [
          ['without', null],
          ['with', off],
        ]) {
      // prettier-ignore
      const o = (sum[name] ??= { n: {}, what: {}, deep: [], folk: [], kinds: [], real: 0, shapes: {}, faults: [], people: 0 }), // prettier-ignore
        { L } = run(s, y, [], false, false, 0, slots),
        { b } = L,
        f = check(b.w),
        c = chains(L);
      if (L.coin() !== L.rest.coin) f.push('coin');
      if (L.food() !== L.rest.sums.begun + L.rest.sums.grown + L.rest.sums.given - L.rest.sums.eaten) f.push('food'); // prettier-ignore
      if (f.length) o.faults.push([s, f[0]]);
      o.people += L.people().length;
      for (const e of b.w.events) if (e.day > 0) { o.n[e.kind] = (o.n[e.kind] ?? 0) + 1; if (e.kind === 'theft' || e.kind === 'threw') o.what[e.what] = (o.what[e.what] ?? 0) + 1; } // prettier-ignore
      for (const x of c) {
        o.deep.push(x.deep);
        o.folk.push(x.folk);
        o.kinds.push(x.kinds);
        o.real += x.real > 0;
        const k = x.l.map(e => e.kind).join('>');
        o.shapes[k] = (o.shapes[k] ?? 0) + 1;
      }
      if (how !== 'tell') continue;
      const name_ = i => (i?.[0] === 'p' ? `${b.get(i).name}(${Math.floor(L.age(i))}${now(b.get(i).wed) ? ',w ' + b.get(now(b.get(i).wed)).name : ''}, ${b.get(i).trade ?? ''}${i})` : i?.[0] === 'h' ? i + ' ' + b.members(i).map(p => b.get(p).name).join('+') : i?.[0] === 'o' ? b.get(i).what : i); // prettier-ignore
      for (const x of c.sort((p, q) => q.deep + q.real * 2 - p.deep - p.real * 2).slice(0, 3)) {
        console.log(`\n# village ${s}: ${x.root.kind} of ${x.root.what}, ${x.deep} deep, ${x.folk} people`);
        for (const e of x.l) console.log(`d${e.day} ${e.id} ${e.kind} ${name_(e.by)} > ${name_(e.to)}${e.who.length ? ' | ' + e.who.map(name_).join(', ') : ''} ${e.n ?? ''} ${/^o\d/.test(e.what ?? '') ? b.get(e.what).what : (e.what ?? '')} <${e.why.join(',')}> ${e.more ? JSON.stringify({ ...e.more, because: undefined }) : ''}`); // prettier-ignore
      }
    }
  if (how === 'json') console.log(JSON.stringify(sum));
  else if (how !== 'tell')
    for (const [k, o] of Object.entries(sum)) {
      const part = (l, f) => l.filter(f).length;
      console.log(k, { cases: o.deep.length, deep4: part(o.deep, v => v > 3), deep7: part(o.deep, v => v > 6), longest: Math.max(...o.deep), folk5: part(o.folk, v => v > 4), real: o.real, shapes: Object.keys(o.shapes).length, people: o.people, faults: o.faults }); // prettier-ignore
      console.log(o.what, Object.entries(o.n).sort((x, y) => y[1] - x[1]).map(([k, v]) => k + ' ' + v).join(', ')); // prettier-ignore
    }
}
