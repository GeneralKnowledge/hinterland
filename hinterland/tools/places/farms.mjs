// Every time a farm stood empty: after what, for how long, and which rule of base/trade.js kept others from going there.
//   node hinterland/tools/places/farms.mjs <folder> 1 2 3
import fs from 'node:fs';
import readline from 'node:readline';
const dir = process.argv[2],
  tot = { spells: 0, 'occupied again': 0 },
  ob = {},
  lasts = [],
  cause = {},
  again = { 1: [0, 0], 3: [0, 0], 5: [0, 0] },
  by = {},
  ex = [];
for (const s of process.argv.slice(3)) {
  const S = [],
    E = [];
  for await (const l of readline.createInterface({ input: fs.createReadStream(`${dir}/${s}.jsonl`) })) {
    if (l.startsWith('{"k":"s"')) {
      const o = JSON.parse(l);
      S.push({ day: o.day, n: o.nodes, sides: o.sides, war: o.war });
    } else if (
      l.startsWith('{"k":"d","at":"land"') &&
      /farm/.test(l) &&
      /"kind":"(burnt|burned|left empty|settled|raid|plundered|taken|came back|torched|fled|razed|farm burnt|given up|moved in|resettled|took it over|war|sacked|empty)/.test(
        l,
      )
    )
      E.push(JSON.parse(l).e);
  }
  const farms = Object.keys(S[0].n).filter(k => /farm/.test(k));
  by[s] = [];
  for (const f of farms) {
    const T = f.replace(/:farm\d*$/, ''),
      t = S.map(o => o.n[f][0] >= 1);
    let i = 0;
    while (i < t.length) {
      if (t[i]) {
        i++;
        continue;
      }
      let j = i;
      while (j < t.length && !t[j]) j++;
      if (i === 0) {
        i = j;
        continue;
      } // spell i..j
      tot.spells++;
      const end = S.at(-1).day,
        d = S[Math.min(j, t.length - 1)].day - S[i].day;
      by[s].push([f, +((S[i].day - 300) / 96).toFixed(1), j < t.length ? +(d / 96).toFixed(1) : '-']);
      if (j < t.length) {
        tot['occupied again']++;
        lasts.push(d / 96);
      }
      for (const y of [1, 3, 5])
        if (end - S[i].day >= y * 96) {
          again[y][1]++;
          if (j < t.length && d <= y * 96) again[y][0]++;
        }
      const near = E.filter(
        e => (e.to === f || e.node === f || e.at === f || e.by === f) && Math.abs(e.day - S[i].day) < 12,
      ).map(e => e.kind + (e.what ? ' ' + e.what : ''));
      const c = near.find(k => /burn|torch|raz/.test(k)) ?? near[0] ?? 'no deed';
      cause[c] = (cause[c] ?? 0) + 1;
      if (ex.length < 3) ex.push([f, S[i].day, near]);
      for (let k = i; k < j; k++) {
        const o = S[k],
          q = o.n[T];
        if (!q) {
          ob['no town'] = (ob['no town'] ?? 0) + 1;
          continue;
        }
        const own = /wood:-1,1:[23]$/.test(T),
          side = o.sides[o.n[f][3]],
          r = [
            own && 'belongs to Birchholt or Ashcote, which are left out',
            q[0] <= 30 && 'its town has 30 people or fewer',
            q[1] >= 0.1 && 'its town is hungry',
            (side?.[5] ?? 0) >= 0.35 && 'there is fear in the whole realm',
          ].filter(Boolean);
        const key = r.length ? r.join(' + ') : 'nothing in the way, only chance';
        ob[key] = (ob[key] ?? 0) + 1;
      }
      i = j;
    }
  }
}
console.log(
  tot,
  'years empty before taken',
  lasts
    .sort((a, b) => a - b)
    .map(x => x.toFixed(1))
    .join(' ')
    .slice(0, 400),
);
console.log('occupied again within', again);
console.log(cause);
const sum = Object.values(ob).reduce((a, b) => a + b);
console.table(
  Object.fromEntries(
    Object.entries(ob)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => [k, ((100 * n) / sum).toFixed(0) + '%']),
  ),
);
console.log(JSON.stringify(ex));
for (const s in by) console.log(s, by[s].length, JSON.stringify(by[s].slice(0, 12)));
