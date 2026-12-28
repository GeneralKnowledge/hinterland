// Are the sixty an ordinary community in which exceptional things matter? Seven questions, each with what counts as good enough, decided before measuring.
// node lives/tools/judge.mjs [from] [to] [years]    20 worlds of three years take about a minute, four at a time
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { grow } from '../grow.js';
import { Lives, YEAR } from '../days.js';
import { Book } from '../../record/book.js';

const WRONG = ['squeezed', 'waived', 'theft', 'tookback', 'hushed', 'spared', 'slighted'],
  SERIOUS = [...WRONG, 'quarrel', 'accused', 'defaulted'],
  GOOD = ['helped', 'lent', 'returned', 'paid', 'forgave', 'takenin', 'madegood', 'madeup'],
  DEEDS = [
    ...SERIOUS,
    ...GOOD,
    'refused',
    'punished',
    'cleared',
    'dismissed',
    'appointed',
    'missing',
    'lookedaway',
  ],
  middle = l => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)] ?? 0;

function live(seed, years) {
  const L = new Lives(new Book(grow(seed).world)),
    { b } = L,
    words = [], // quarrels, to be looked at again a year later
    now = e => e.day > 0,
    r = { seed, crowded: 0, weeks: 0, healed: 0, asked: 0 };
  for (let d = 1; d <= years * YEAR; d++) {
    const from = b.w.events.length;
    L.step();
    for (const e of b.w.events.slice(from)) if (e.kind === 'quarrel') words.push(e);
    for (const e of words)
      if (e.day === d - YEAR && b.is(e.by) && b.is(e.to)) {
        r.asked++;
        if (L.feel(e.by, e.to) > -0.15) r.healed++;
      }
    if (d % 8 === 0) {
      r.weeks++;
      const angry = new Set(words.filter(e => e.day > d - 8).flatMap(e => [e.by, e.to]));
      if (angry.size > L.people().length / 10) r.crowded++;
    }
  }
  const did = b.w.events.filter(now),
    bad = did.filter(e => SERIOUS.includes(e.kind)),
    // What one thing led to is one matter.
    first = e => {
      const up = e.why.map(x => b.get(x)).find(x => x.day > 0 && DEEDS.includes(x.kind));
      return up ? first(up) : e.id;
    },
    ties = L.grown().flatMap(p => L.grown().filter(q => q !== p).map(q => L.feel(p, q))).filter(v => Math.abs(v) > 0.12), // prettier-ignore
    // The oldest deed of somebody's that something goes back to.
    since = e =>
      Math.max(0, ...e.why.map(x => b.get(x)).filter(x => DEEDS.includes(x.kind)).map(x => e.day - x.day)); // prettier-ignore
  r.matters = new Set(bad.map(first)).size / years;
  r.kind = ties.filter(v => v > 0).length / ties.length;
  r.good = did.filter(e => GOOD.includes(e.kind)).length;
  r.bad = did.filter(e => WRONG.includes(e.kind) || e.kind === 'quarrel').length;
  const month = new Set(bad.filter(e => e.day > (years * YEAR) - 8 * 12).flatMap(e => [e.by, e.to].filter(x => x?.[0] === 'p').map(x => x + ' ' + Math.floor(e.day / 8)))); // prettier-ignore
  r.quiet = 1 - month.size / 12 / L.grown().length;
  r.why = bad.filter(e => e.why.length || e.more?.because).length / Math.max(1, bad.length);
  r.season = did.filter(e => DEEDS.includes(e.kind) && since(e) >= 24).length;
  r.year = did.filter(e => DEEDS.includes(e.kind) && since(e) >= YEAR).length;
  return r;
}

if (!isMainThread) parentPort.on('message', ({ seed, years }) => parentPort.postMessage(live(seed, years)));
else {
  const [from = 1, to = 20, years = 3] = process.argv.slice(2).map(Number),
    left = Array.from({ length: to - from + 1 }, (_, i) => from + i),
    all = [];
  await Promise.all(
    [0, 1, 2, 3].map(
      () =>
        new Promise((done, fail) => {
          const w = new Worker(new URL(import.meta.url)),
            next = () =>
              left.length ? w.postMessage({ seed: left.shift(), years }) : (w.terminate(), done());
          w.on('message', r => (all.push(r), next()));
          w.on('error', fail);
          next();
        }),
    ),
  );
  all.sort((x, y) => x.seed - y.seed);
  console.log(
    'world matters/year  crowded weeks  ties kind  good:bad  quiet weeks  with cause  healed  after a season  after a year',
  );
  for (const r of all) console.log(String(r.seed).padEnd(6), r.matters.toFixed(1).padStart(8), `${r.crowded}/${r.weeks}`.padStart(14), `${Math.round(r.kind * 100)}%`.padStart(10), `${r.good}:${r.bad}`.padStart(10), `${Math.round(r.quiet * 100)}%`.padStart(11), `${Math.round(r.why * 100)}%`.padStart(11), `${r.healed}/${r.asked}`.padStart(9), String(r.season).padStart(12), String(r.year).padStart(14)); // prettier-ignore
  const n = all.length,
    sum = k => all.reduce((a, r) => a + r[k], 0),
    share = f => all.filter(f).length / n,
    m = middle(all.map(r => r.matters)),
    tests = [
      ['Serious disputes: 2 to 15 separate matters a year in the middle world, none above 25', `${m.toFixed(1)}, at most ${Math.max(...all.map(r => r.matters)).toFixed(1)}`, m >= 2 && m <= 15 && all.every(r => r.matters <= 25)],
      ['More than one in ten quarrelling: in at most 2% of all weeks', `${((100 * sum('crowded')) / sum('weeks')).toFixed(1)}%`, sum('crowded') / sum('weeks') <= 0.02],
      ['Of the feelings that count for something, at least 60% are good ones in the middle world, never below 50%', `${Math.round(100 * middle(all.map(r => r.kind)))}%, at least ${Math.round(100 * Math.min(...all.map(r => r.kind)))}%`, middle(all.map(r => r.kind)) >= 0.6 && all.every(r => r.kind >= 0.5)],
      ['At least two good turns for every wrong or quarrel, and 95% of all weeks of anybody without a dispute', `${(sum('good') / sum('bad')).toFixed(1)}, ${Math.round((100 * sum('quiet')) / n)}%`, sum('good') >= 2 * sum('bad') && sum('quiet') / n >= 0.95],
      ['Every serious dispute has a cause that can be named', `${(100 * Math.min(...all.map(r => r.why))).toFixed(0)}% at worst`, all.every(r => r.why === 1)],
      ['A year after a quarrel, at least half of them no longer hold it against the other', `${Math.round((100 * sum('healed')) / Math.max(1, sum('asked')))}%`, sum('healed') >= 0.5 * sum('asked')],
      ['In at least 7 worlds of 10 somebody acts on what was done a year or more before, and in 9 on what was done a season before', `${Math.round(100 * share(r => r.year))}%, ${Math.round(100 * share(r => r.season))}%`, share(r => r.year) >= 0.7 && share(r => r.season) >= 0.9],
    ]; // prettier-ignore
  console.log();
  for (const [what, is, ok] of tests) console.log(ok ? '  ok  ' : '  NO  ', what + ':', is);
  process.exitCode = tests.every(t => t[2]) ? 0 : 1;
}
