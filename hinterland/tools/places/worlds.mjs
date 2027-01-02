// Of the worlds longrun.mjs has played, each by itself and not only the middle one: who came, went, was born and died in the two villages, households begun and ended, trades that are still followed, farms that stand empty.
//   node hinterland/tools/places/worlds.mjs <folder> 1 2 3
// the five measurements, world by world, for the villages and the wide world
import fs from 'node:fs';
import readline from 'node:readline';
const dir = process.argv[2],
  rows = [],
  bal = {};
for (const s of process.argv.slice(3)) {
  let I, first, S0, S;
  const G = [];
  for await (const l of readline.createInterface({ input: fs.createReadStream(`${dir}/${s}.jsonl`) })) {
    if (l.startsWith('{"k":"i"')) {
      I = JSON.parse(l);
      first ??= I;
    } else if (l.startsWith('{"k":"s"')) {
      S = JSON.parse(l);
      S0 ??= S;
    } else if (l.startsWith('{"k":"g"')) G.push(JSON.parse(l));
  }
  const t = l => l.flatMap(p => p[7].flat().filter(x => typeof x === 'number')),
    beg = Math.max(...t(first.lives)),
    H = new Map(I.hearths.map(h => [h[0], h]));
  const pl = (h, d) => H.get(h)?.[2].findLast(x => x[1] <= d)?.[0];
  const q = {
    world: s,
    Birchholt: S.nodes['wood:-1,1:2'][0],
    Ashcote: S.nodes['wood:-1,1:3'][0],
    born: 0,
    died: 0,
    arrived: 0,
    left: 0,
    returned: 0,
    'hh formed': 0,
    'hh ended': 0,
    'hh of the start left': 0,
  };
  for (const p of I.lives) {
    if (p[2] > beg && p[7][0] && p[7][0][1] - p[2] <= 5) q.born++;
    if (p[3] !== null && p[3] > beg) q.died++;
    const h = p[7];
    if (!h.length) continue;
    if (h[0][1] > beg && p[2] < h[0][1]) q.arrived++;
    for (let i = 0; i < h.length; i++) {
      const z = h[i][2];
      if (z !== null && z > beg && (p[3] === null || p[3] > z + 1)) {
        const n = h[i + 1];
        if (!n || n[1] > z + 1) {
          q.left++;
          if (n) q.returned++;
        }
      }
    }
  }
  for (const [h, end, places] of I.hearths) {
    const a = places[0]?.[1];
    if (a > beg) q['hh formed']++;
    if (end !== null && end > beg) q['hh ended']++;
    if (a <= beg && end === null) q['hh of the start left']++;
  }
  const tr = new Set(Object.values(G[0].village).map(x => x[0])),
    te = new Set(
      Object.values(G.at(-1).village)
        .filter(x => x[1])
        .map(x => x[0]),
    );
  q['trades kept'] = [...tr].filter(x => te.has(x)).length + ' of ' + tr.size;
  for (const c of ['meridian', 'hartholm']) {
    const f = o =>
      new Set(
        Object.values(o.cities[c].shops)
          .map(x => x[0])
          .filter(Boolean),
      );
    q[c + ' trades'] = [...f(G[0])].filter(x => f(G.at(-1)).has(x)).length + ' of ' + f(G[0]).size;
  }
  q.Meridian = S.nodes.meridian[0];
  q.Hartholm = S.nodes.hartholm[0];
  q.Saltwick = S.nodes.saltwick[0];
  q.streets = S.streets.meridian.people + '+' + S.streets.hartholm.people;
  q['farms empty'] =
    Object.entries(S.nodes).filter(([k, v]) => /farm/.test(k) && v[0] < 1).length +
    ' of ' +
    Object.keys(S.nodes).filter(k => /farm/.test(k)).length;
  q['all, start'] = Object.values(S0.nodes).reduce((a, v) => a + v[0], 0);
  q['all, end'] = Object.values(S.nodes).reduce((a, v) => a + v[0], 0);
  rows.push(q);
}
console.log('| ' + Object.keys(rows[0]).join(' | ') + ' |');
for (const r of rows) console.log('| ' + Object.values(r).join(' | ') + ' |');
