// What a watch on the forest road changes: fights there and on other roads, 40, 80 and 120 days after, beside places with as many fights before where nobody went; whether the same strangers fight again; what those who were in it do later.
//   node hinterland/tools/places/watches.mjs <folder> 1 2 3
import fs from 'node:fs';
import readline from 'node:readline';
const R = {},
  D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]),
  P = {},
  M = {},
  rob = {};
let W = process.argv.slice(3);
for (const s of W) {
  const E = [];
  for await (const l of readline.createInterface({
    input: fs.createReadStream(`${process.argv[2]}/${s}.jsonl`),
  }))
    if (
      l.startsWith('{"k":"d","at":"forest"') &&
      /"kind":"(robbed|skirmish|watch set out|watch came home|nobody would go|will not take that road|asked to go along|paid to go along|swears it is safe|died|met)"/.test(
        l,
      )
    )
      E.push(JSON.parse(l).e);
  const home = /^(h1|b2|f0|w3)$/,
    F = E.filter(
      e =>
        ['robbed', 'skirmish'].includes(e.kind) &&
        e.at &&
        e.sides &&
        (/^x/.test(e.folk) || /^x/.test(e.against)),
    ),
    last = E.at(-1).day,
    foe = e => e.sides[/^x/.test(e.folk) ? 0 : 1],
    ours = e => e.sides[/^x/.test(e.folk) ? 1 : 0];
  const cases = [];
  for (const e of E.filter(e => e.kind === 'watch came home' || e.kind === 'nobody would go')) {
    const f =
      e.kind === 'watch came home' &&
      F.find(
        x =>
          x.watch &&
          Math.abs(x.day - e.day) <= 8 &&
          D(x.at, e.at) < 900 &&
          ours(x).some(i => e.who.includes(i)),
      );
    cases.push({
      t: f ? f.day : e.day,
      at: e.at,
      e,
      f,
      k:
        e.kind === 'nobody would go'
          ? 'nobody went'
          : !f
            ? 'found nobody'
            : /^x/.test(f.won)
              ? 'driven off'
              : 'won',
    });
  }
  // and places where somebody was robbed or attacked with no watch near in the 40 days around
  for (const x of F)
    if (
      x.place == null &&
      x.day > 200 &&
      !cases.some(c => c.k !== 'spot' && D(c.at, x.at) < 700 && Math.abs(c.t - x.day) < 60)
    )
      cases.push({ t: x.day, at: x.at, k: 'spot', self: x });
  for (const c of cases) {
    if (c.t < 340 || c.t > last - 130) continue;
    const near = (a, b, lo = 0, hi = 450) =>
      F.filter(
        x =>
          x !== c.f &&
          x !== c.self &&
          x.day >= c.t + a &&
          x.day < c.t + b &&
          D(x.at, c.at) >= lo &&
          D(x.at, c.at) < hi,
      ).length;
    const before = near(-40, 0),
      q = (R[c.k] ??= { n: 0, b: 0, a1: 0, a2: 0, a3: 0, ob: 0, o1: 0, o2: 0 });
    q.n++;
    q.b += before;
    q.a1 += near(0.01, 40);
    q.a2 += near(40, 80);
    q.a3 += near(80, 120);
    q.ob += near(-40, 0, 450, 1600);
    q.o1 += near(0.01, 40, 450, 1600);
    q.o2 += near(40, 80, 450, 1600);
    const m = ((M[Math.min(before, 4)] ??= {})[c.k] ??= [0, 0, 0]);
    m[0]++;
    m[1] += near(0.01, 40);
    m[2] += near(40, 80);
    if (c.f || c.k === 'spot') {
      const x = c.f ?? c.self,
        ids = new Set(foe(x)),
        later = F.filter(y => y !== x && y.day > c.t && y.day < c.t + 120 && foe(y).some(i => ids.has(i)));
      const r = (rob[c.k] ??= { n: 0, 'fight again': 0, 'again here': 0, 'again elsewhere': 0 });
      r.n++;
      if (later.length) r['fight again']++;
      if (later.some(y => D(y.at, c.at) < 450)) r['again here']++;
      if (later.some(y => D(y.at, c.at) >= 450)) r['again elsewhere']++;
    }
    if (c.f)
      for (const i of ours(c.f)) {
        const r = (P[c.k] ??= {
          people: 0,
          refused: 0,
          asked: 0,
          'swore safe': 0,
          'fought there again': 0,
          'died there since': 0,
        });
        r.people++;
        const L = E.filter(y => y.day > c.t && y.day < c.t + 192);
        if (L.some(y => y.kind === 'will not take that road' && y.who[0] === i)) r.refused++;
        if (L.some(y => /^(asked|paid) to go/.test(y.kind) && y.who[0] === i)) r.asked++;
        if (L.some(y => y.kind === 'swears it is safe' && y.who.at(-1) === i)) r['swore safe']++;
        if (L.some(y => F.includes(y) && D(y.at, c.at) < 450 && ours(y).includes(i)))
          r['fought there again']++;
      }
  }
}
console.table(
  Object.fromEntries(
    Object.entries(R).map(([k, q]) => [
      k,
      {
        cases: q.n,
        '40 before': (q.b / q.n).toFixed(2),
        '40 after': (q.a1 / q.n).toFixed(2),
        '41-80': (q.a2 / q.n).toFixed(2),
        '81-120': (q.a3 / q.n).toFixed(2),
        'near roads before': (q.ob / q.n).toFixed(2),
        after: (q.o1 / q.n).toFixed(2),
        '41-80 ': (q.o2 / q.n).toFixed(2),
      },
    ]),
  ),
);
console.log('same number of fights there in the 40 days before: [cases, after per case, 41-80 per case]');
for (const b in M)
  console.log(
    b,
    Object.entries(M[b])
      .map(([k, m]) => `${k}: ${m[0]}, ${(m[1] / m[0]).toFixed(2)}, ${(m[2] / m[0]).toFixed(2)}`)
      .join(' | '),
  );
console.log('the strangers of that fight in the 120 days after');
console.table(rob);
console.log('those of ours who were in the fight, 2 years after');
console.table(P);
