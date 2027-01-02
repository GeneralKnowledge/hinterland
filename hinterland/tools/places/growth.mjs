// Where the people of the world live, year by year: the mean of several worlds.
//   node hinterland/tools/places/growth.mjs <folder> 1 2 3
import fs from 'node:fs';
const K = n =>
  ['meridian', 'hartholm'].includes(n)
    ? 'cities (trade book)'
    : /farm/.test(n)
      ? 'farms'
      : /wood:-1,1:[23]$/.test(n)
        ? 'Birchholt, Ashcote'
        : n === 'saltwick'
          ? 'Saltwick'
          : /^vale/.test(n)
            ? 'towns vale'
            : /^sand/.test(n)
              ? 'towns sand'
              : 'towns wood';
const R = {},
  W = process.argv.slice(3);
for (const s of W) {
  const L = fs.readFileSync(`${process.argv[2]}/${s}.jsonl`, 'utf8').split('\n'),
    S = L.filter(x => x.startsWith('{"k":"s"')).map(x => JSON.parse(x)),
    G = L.filter(x => x.startsWith('{"k":"g"')).map(x => JSON.parse(x));
  [
    [0, 0],
    [11, 1],
    [59, 5],
    [119, 10],
    [179, 15],
    [239, 20],
  ].forEach(([i, y]) => {
    const o = S[i],
      c = {};
    for (const [k, v] of Object.entries(o.nodes)) c[K(k)] = (c[K(k)] ?? 0) + v[0];
    c['cities, people in households'] = Object.values(G[y].cities).reduce(
      (a, x) => a + x.ages.reduce((p, q) => p + q),
      0,
    );
    c['cities, households'] = Object.values(G[y].cities).reduce((a, x) => a + x.homes.length, 0);
    c['the two streets, people'] = Object.values(o.streets).reduce((a, x) => a + x.people, 0);
    c['the two streets, households'] = Object.values(o.homes).reduce((a, x) => a + x.length, 0);
    c['streets: one alone'] = Object.values(o.homes)
      .flat()
      .filter(h => h[3] === 1).length;
    c.all = Object.values(o.nodes).reduce((a, v) => a + v[0], 0);
    for (const k in c) ((R[k] ??= {})['y' + y] ??= []).push(c[k]);
  });
}
console.table(
  Object.fromEntries(
    Object.entries(R).map(([k, o]) => [
      k,
      Object.fromEntries(
        Object.entries(o).map(([y, l]) => [y, Math.round(l.reduce((a, b) => a + b) / l.length)]),
      ),
    ]),
  ),
);
