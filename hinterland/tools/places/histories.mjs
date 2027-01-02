// The two villages in words: every household that was there at the beginning, and what the record says of each until it ends.
//   node hinterland/tools/places/histories.mjs <folder> <world>
import fs from 'node:fs';
import readline from 'node:readline';
const [, , dir, s = 1] = process.argv,
  out = [];
const N = {},
  pop = [];
let I, first;
const E = [],
  says = {},
  KEEP = [
    'died',
    'born',
    'wed',
    'wentoff',
    'hungry',
    'bound',
    'banished',
    'moved',
    'takenin',
    'tookin',
    'punished',
    'backagain',
    'nolonger',
    'shutshop',
    'openedup',
    'wentwild',
    'leftthem',
    'eloped',
  ];
for await (const l of readline.createInterface({ input: fs.createReadStream(`${dir}/${s}.jsonl`) })) {
  if (l.startsWith('{"k":"i"')) {
    I = JSON.parse(l);
    first ??= I;
  } else if (l.startsWith('{"k":"s"')) {
    const o = JSON.parse(l);
    pop.push([o.day, o.nodes['wood:-1,1:2'][0], o.nodes['wood:-1,1:3'][0]]);
  } else if (l.startsWith('{"k":"d","at":"village"')) {
    const o = JSON.parse(l);
    E.push(o.e);
    says[o.e.id] = o.says;
    const m = /^([A-Z][a-z]+) /.exec(o.says ?? '');
    if (m && /^p/.test(o.e.by ?? '') && o.e.kind !== 'hungry') N[o.e.by] ??= m[1];
    if (o.e.kind === 'died' && m) N[o.e.to] = m[1];
  } else if (l.startsWith('{"k":"t"')) {
    const w = JSON.parse(l).who;
    if (w?.id) {
      N[w.id] = w.name;
      for (const q of [...w.home, ...w.kids, ...w.wed, ...w.parents]) N[q.id] = q.name;
    }
  }
}
const t = l => l.flatMap(p => p[7].flat().filter(x => typeof x === 'number')),
  beg = Math.max(...t(first.lives)),
  y = d => Math.max(0, (d - beg) / 96).toFixed(1),
  inn = {};
for (const p of I.lives) for (const [h, a, z] of p[7]) (inn[h] ??= []).push([p[0], a, z, p[2]]);
const house = h => {
  const [id, end, places] = h,
    L = inn[id] ?? [],
    at0 = L.filter(x => x[1] <= beg && (x[2] === null || x[2] > beg)).sort((a, b) => a[3] - b[3]),
    mem = new Set(L.map(x => x[0])),
    stop = end ?? 1e9;
  out.push(
    '',
    `**${at0
      .slice(0, 3)
      .map(x => N[x[0]] ?? 'somebody')
      .join(
        ', ',
      )}${at0.length > 3 ? ` and ${at0.length - 3} more` : ''}** (${end === null ? 'the house still stands' : 'the house ends in year ' + y(end)})`,
    '',
  );
  const seen = new Set();
  for (const e of E.filter(
    e =>
      e.day > beg &&
      e.day <= stop &&
      KEEP.includes(e.kind) &&
      mem.has(e.kind === 'died' ? e.to : e.by) &&
      L.some(x => x[0] === (e.kind === 'died' ? e.to : e.by) && x[1] <= e.day && (x[2] ?? 1e9) >= e.day - 1),
  ))
    if (!seen.has(says[e.id])) {
      seen.add(says[e.id]);
      out.push(`- Year ${y(e.day)}: ${says[e.id]}.`);
    }
};
const row = i => `| ${[0, 11, 35, 59, 95, 119, 143, 179, 215, 239].map(k => pop[k][i]).join(' | ')} |`;
out.push(
  '# Four places over twenty years',
  '',
  'The sentences are the game’s own record of what happened, and nothing was played.',
  '',
  '## Ashcote, every house that was there at the start',
  '',
  '| Year | 0 | 1 | 3 | 5 | 8 | 10 | 12 | 15 | 18 | 20 |',
  '| --- |' + ' --- |'.repeat(10),
  '| People ' + row(2),
);
for (const h of I.hearths.filter(
  h =>
    h[2].some(p => p[0] === 's2' && p[1] <= beg && (p[2] === null || p[2] > beg)) &&
    (h[1] === null || h[1] > beg),
))
  house(h);
out.push(
  '',
  '## Birchholt, every house that was there at the start',
  '',
  '| Year | 0 | 1 | 3 | 5 | 8 | 10 | 12 | 15 | 18 | 20 |',
  '| --- |' + ' --- |'.repeat(10),
  '| People ' + row(1),
);
for (const h of I.hearths.filter(
  h =>
    h[2].some(p => p[0] === 's1' && p[1] <= beg && (p[2] === null || p[2] > beg)) &&
    (h[1] === null || h[1] > beg),
))
  house(h);
console.log(out.join('\n'));
