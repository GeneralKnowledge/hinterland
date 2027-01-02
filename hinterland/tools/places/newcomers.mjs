// Who comes to the two villages, whether they are still there after two years, and whether they ever marry or have a child.
//   node hinterland/tools/places/newcomers.mjs <folder> 1 2 3
import fs from 'node:fs';
import readline from 'node:readline';
const A = {},
  Lv = {};
for (const s of process.argv.slice(3)) {
  let I, first;
  const E = [];
  for await (const l of readline.createInterface({
    input: fs.createReadStream(`${process.argv[2]}/${s}.jsonl`),
  })) {
    if (l.startsWith('{"k":"i"')) {
      I = JSON.parse(l);
      first ??= I;
    } else if (
      l.startsWith('{"k":"d","at":"village"') &&
      /"kind":"(camebegging|arrived|camefar|backagain|sentoff|wentoff|wandered|wenton|takenin)"/.test(l)
    )
      E.push(JSON.parse(l).e);
  }
  const t = l => l.flatMap(p => p[7].flat().filter(x => typeof x === 'number')),
    beg = Math.max(...t(first.lives)),
    end = Math.max(...t(I.lives)),
    H = new Map(I.hearths.map(h => [h[0], h])),
    pl = (h, d) => H.get(h)?.[2].findLast(x => x[1] <= d)?.[0];
  for (const p of I.lives) {
    const h = p[7];
    if (!h.length) continue;
    const a = h[0][1];
    if (a <= beg || p[2] >= a - 1 || a > end - 192) continue;
    const e = E.find(e => Math.abs(e.day - a) < 1 && [e.by, e.to, ...(e.who ?? [])].includes(p[0])),
      age = (a - p[2]) / 96,
      P = pl(h[0][0], a),
      k = (e?.kind ?? 'other') + ' ' + ({ s1: 'Birchholt', s2: 'Ashcote' }[P] ?? 'camp');
    const q = (A[k] ??= {
      n: 0,
      'under 17': 0,
      '17-29': 0,
      'there after 2 years': 0,
      'in a house of others or own, not begging': 0,
      'married later': 0,
      'had a child': 0,
    });
    q.n++;
    if (age < 17) q['under 17']++;
    else if (age < 30) q['17-29']++;
    const at =
      p[3] === null || p[3] > a + 192
        ? h.find(x => x[1] <= a + 192 && (x[2] === null || x[2] > a + 192))
        : null;
    if (at) q['there after 2 years']++;
    if (p[6].length) q['married later']++;
    if (
      I.lives.some(c => c[4] === p[0] || c[5] === p[0]) &&
      I.lives.some(c => (c[4] === p[0] || c[5] === p[0]) && c[2] > a)
    )
      q['had a child']++;
  }
}
for (const k in A) delete A[k]['in a house of others or own, not begging'];
console.table(A);
