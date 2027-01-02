// Every household that ever stood in Birchholt and Ashcote: how it began, how it ended, by the deed that ended it.
//   node hinterland/tools/places/households.mjs <folder> 1 2 3      TELL=1s2 before it: the life of every first household of Ashcote (s1: Birchholt) in world 1, in words
// every household that ever stood in the two villages: how it began and ended, what came before; with words
import fs from 'node:fs';
import readline from 'node:readline';
const dir = process.argv[2],
  tell = process.env.TELL,
  T = { s1: {}, s2: {} },
  B = { s1: {}, s2: {} };
const name = { s1: 'Birchholt', s2: 'Ashcote' };
for (const s of process.argv.slice(3)) {
  let I, first;
  const E = [],
    says = {};
  for await (const l of readline.createInterface({ input: fs.createReadStream(`${dir}/${s}.jsonl`) })) {
    if (l.startsWith('{"k":"i"')) {
      I = JSON.parse(l);
      first ??= I;
    } else if (l.startsWith('{"k":"d","at":"village"')) {
      const o = JSON.parse(l);
      E.push(o.e);
      says[o.e.id] = o.says;
    }
  }
  const P = new Map(I.lives.map(p => [p[0], p])),
    beg = Math.max(...first.lives.flatMap(p => p[7].flat().filter(x => typeof x === 'number'))),
    now = Math.max(...I.lives.flatMap(p => p[7].flat().filter(x => typeof x === 'number')));
  const inn = {};
  for (const p of I.lives) for (const [h, a, z] of p[7]) (inn[h] ??= []).push([p[0], a, z]);
  const out = [];
  for (const [h, end, places] of I.hearths)
    for (const [pl, a, z] of places) {
      if (!T[pl]) continue;
      if ((z ?? end ?? 1e9) <= beg) continue;
      const orig = a <= beg,
        L = inn[h] ?? [],
        stop = end !== null && (z === null || z >= end) ? end : z;
      const e0 = E.find(
        e =>
          Math.abs(e.day - a) < 1 &&
          (e.by === h || L.some(x => x[1] === a && (x[0] === e.by || x[0] === e.to))),
      );
      if (!orig) {
        const k = e0 ? e0.kind + (e0.what && e0.kind === 'wentoff' ? '' : '') : 'moved here or not told';
        B[pl][k] = (B[pl][k] ?? 0) + 1;
      }
      const grp = (T[pl][orig ? 'there at the start' : 'later'] ??= { n: 0, still: 0, why: {} });
      grp.n++;
      if (stop === null || stop === undefined) {
        grp.still++;
        out.push([pl, orig, a, null, h, 'still there', L.length]);
        continue;
      }
      const last = L.filter(x => (x[2] !== null && x[2] >= stop - 1) || (x[1] <= stop && x[2] === null)),
        es = E.filter(
          e =>
            Math.abs(e.day - stop) <= 1 &&
            last.some(x => [e.by, e.to, ...(e.who ?? [])].includes(x[0]) || e.by === h || e.to === h),
        );
      const d =
        es.find(e => e.kind === 'died' && last.some(x => x[0] === e.to)) ??
        es.find(e =>
          [
            'wentoff',
            'wandered',
            'wenton',
            'wentwild',
            'wed',
            'moved',
            'takenin',
            'tookin',
            'banished',
            'punished',
            'bound',
            'withdrew',
            'movedon',
          ].includes(e.kind),
        ) ??
        es[0];
      const k = !d
        ? 'not clear'
        : d.kind === 'died'
          ? 'the last one died (' + d.what + ')'
          : ({
              wentoff: 'the last one went to the wild',
              wandered: 'beggars who went on',
              wenton: 'outcasts or beggars who went on',
              wed: 'married into another house',
              moved: 'moved to the other village',
              bound: 'went to learn elsewhere',
              takenin: 'taken in by another house',
              banished: 'banished',
              punished: 'banished',
              movedon: 'moved to a camp',
              wentwild: 'went to the wild with their faith',
            }[d.kind] ?? d.kind);
      grp.why[k] = (grp.why[k] ?? 0) + 1;
      out.push([pl, orig, a, stop, h, k, new Set(L.map(x => x[0])).size, d && says[d.id]]);
      if (tell === s + pl && orig) {
        const mem = new Set(L.map(x => x[0]));
        console.log(
          `\n${h}: ${[...mem].length} people over time; ended day ${stop} (year ${((stop - beg) / 96).toFixed(1)}): ${k}`,
        );
        for (const e of E.filter(
          e =>
            e.w >= 2 &&
            e.day > beg &&
            e.day <= stop &&
            mem.has(e.kind === 'died' ? e.to : e.by) &&
            [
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
              'setupon',
              'tookagain',
            ].includes(e.kind),
        ).slice(0, 14))
          console.log(`   y${((e.day - beg) / 96).toFixed(1)} ${says[e.id]}`);
      }
    }
}
for (const pl in T) {
  console.log('\n== ' + name[pl]);
  for (const g in T[pl]) {
    const q = T[pl][g];
    console.log(g + ':', q.n, 'households,', q.still, 'still there at the end');
    for (const [k, n] of Object.entries(q.why).sort((a, b) => b[1] - a[1])) console.log('  ', n, k);
  }
  console.log(
    'how later ones began',
    JSON.stringify(
      Object.entries(B[pl])
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10),
    ),
  );
}
