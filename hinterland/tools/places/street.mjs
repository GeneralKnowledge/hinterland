// A few doors of a city street in words: who lived there, who was put out, who opened a workshop there.
//   node hinterland/tools/places/street.mjs <folder> <world> hartholm 1020 1030
import fs from 'node:fs';
import readline from 'node:readline';
const [, , dir, s, c, ...D] = process.argv;
const y = d => Math.max(0, (d - 300) / 96).toFixed(1);
const S = [],
  E = [],
  kinds = {};
for await (const l of readline.createInterface({ input: fs.createReadStream(`${dir}/${s}.jsonl`) })) {
  if (l.startsWith('{"k":"s"')) {
    const o = JSON.parse(l);
    S.push({ day: o.day, h: o.homes[c] });
  } else if (l.startsWith(`{"k":"d","at":"${c}"`)) {
    const o = JSON.parse(l);
    if (D.some(d => o.e.place == d)) E.push(o);
  }
}
const P = (i, o) => {
  const t = o.says?.split(' / ')[i];
  return !t || /^\d+$/.test(t) ? 'somebody' : t;
};
const W = o =>
  ({
    debts: 'because of debts',
    banished: 'banished',
    homesick: 'homesick',
    'ran away': 'running away',
    hunger: 'from hunger',
    'no master': 'the master was gone',
    'own door': 'to a door of their own',
  })[o.e.what] ??
  o.e.what ??
  '';
const T = {
  'put out': o => `${P(0, o)}, who owns the house, put ${P(1, o)}’s household out`,
  'opened their own door': o => `${P(0, o)} opened a workshop of their own here (${o.e.what ?? 'a trade'})`,
  'has a door again': o => `${P(0, o)}, who had no house, got this door`,
  'went away': o => `somebody of the house left (${W(o) || 'no reason kept'})`,
  sealed: o => 'the last one in the house was gone and the door was sealed',
  came: o => (o.e.day < 300 ? 0 : `${P(0, o)} came from elsewhere`),
  'opened it again': o => `${P(0, o)} opened the sealed door again`,
  inherited: o => `${P(0, o)} inherited the house`,
  'bought their door': o => `${P(0, o)} bought the house`,
  'lost the house': o => `${P(0, o)} lost the house (${o.e.what ?? 'no reason kept'})`,
  'took over the workshop': o => `${P(0, o)} took over the workshop`,
  died: o => `${P(0, o)} died`,
  wed: o => `${P(0, o)} and ${P(1, o)} married`,
  born: o => `a child was born to ${P(0, o)}`,
  'could not pay': o => `${P(0, o)} could not pay the rent`,
};
console.log(`## A street in ${c === 'hartholm' ? 'Hartholm' : 'Meridian'}, world ${s}: ${D.length} doors\n`);
const a = S[0].h,
  b = S.at(-1).h,
  n = l => l.filter(h => h[2] != null);
console.log(
  `The street began with ${n(a).length} households of ${n(a).reduce((x, h) => x + h[3], 0)} people and ended with ${n(b).length} households of ${n(b).reduce((x, h) => x + h[3], 0)}. Of the first households ${n(b).filter(h => n(a).some(q => q[0] === h[0])).length} were still there.`,
);
for (const d of D) {
  console.log(`\n**Door ${d}**\n`);
  let last = 0;
  const rows = [];
  for (const o of S) {
    const h = o.h.find(h => h[2] == d),
      id = h?.[0] ?? null;
    if (id !== last) {
      rows.push([
        o.day + 0.01,
        id
          ? `Here live ${h[3] === 1 ? '1 person' : h[3] + ' people'}, a ${h[1]}’s household.`
          : 'The house stands empty.',
      ]);
      last = id;
    }
  }
  const ev = E.filter(o => o.e.place == d)
    .map(o => {
      kinds[o.e.kind] = (kinds[o.e.kind] ?? 0) + 1;
      const t = T[o.e.kind]?.(o);
      return t && [o.e.day, t[0].toUpperCase() + t.slice(1) + '.'];
    })
    .filter(Boolean);
  for (const r of [...rows, ...ev].sort((a, b) => a[0] - b[0])) console.log(`- Year ${y(r[0])}: ${r[1]}`);
}
console.error(kinds);
