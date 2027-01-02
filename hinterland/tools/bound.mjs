// How often a city comes to live off people who belong to its great houses, how long it stays so, and how it ends (base/bound.js).
//   node hinterland/tools/bound.mjs 1-8 30          worlds 1 to 8, 30 years each: one line for each city
//   node hinterland/tools/bound.mjs 1-8 30 quick    only the two cities and their courts, without the roads and the land: seconds and not minutes, for finding figures
//   node hinterland/tools/bound.mjs 3 30 tell       one world, and everything that is written down about it
import '../tests/hooks.mjs';
const { begun } = await import('../tests/thousands.mjs'),
  { YEAR } = await import('base/world.js'),
  [worlds = '1-4', years = 30, ...how] = process.argv.slice(2),
  tell = how.includes('tell'),
  quick = how.includes('quick'),
  [a, b = a] = worlds.split('-').map(Number),
  OURS = new Set(['gave their hands', 'most are bound', 'born to it', 'unbound', 'bonds broken', 'land taken', 'ran from their lord', 'fetched back', 'taken for it', 'bought out']), // prettier-ignore
  sum = { cities: 0, old: 0, strict: 0, laws: 0, ended: 0, now: 0 };
for (let seed = a; seed <= b; seed++) {
  const t = begun(seed),
    from = t.day,
    n = {},
    rows = Object.fromEntries(t.sides.map(s => [s, []]));
  t.ledger.hears('tool', e => {
    if (
      !OURS.has(e.kind) &&
      !(['riot', 'put down', 'would not strike'].includes(e.kind) && (e.over ?? 'bonds') === 'bonds')
    )
      return;
    const side = e.side ?? e.to;
    (n[side] ??= {})[e.kind] = (n[side][e.kind] ?? 0) + 1;
    if (tell) console.log(((e.day - from) / YEAR).toFixed(1), side, e.kind, '|', e.by ?? '', '|', e.name ?? '', e.what ?? '', e.n ?? '', e.of ?? ''); // prettier-ignore
  });
  const all = t.purses.all,
    strict = {};
  for (let d = Math.floor(from) + 1; d <= from + years * YEAR; d++) {
    if (quick) {
      t.s.t = d * 96; // quarters of an hour, as trade.js counts
      for (const side of t.sides) {
        const C = t.court(side);
        if (!C.S.ruler && d > (C.S.empty?.ruler ?? 0) + 3) C.choose();
        C.dawn();
      }
    } else t.advance(d);
    for (const k in t.folk) t.folk[k].goesOn(d);
    for (const side of t.sides) {
      const B = t.court(side).bound;
      if (B.strict) strict[side] = (strict[side] ?? 0) + 1;
      if ((d - Math.floor(from)) % ((Math.max(1, Math.round(years / 15)) * YEAR)) === 0) rows[side].push(Math.round(100 * B.share)); // prettier-ignore
    }
  }
  for (const side of t.sides) {
    const C = t.court(side),
      B = C.bound,
      N = C.N;
    sum.cities++;
    sum.old += !!B.s.filled;
    sum.strict += !!strict[side];
    sum.laws += n[side]?.['born to it'] ?? 0;
    sum.ended += (n[side]?.unbound ?? 0) + (n[side]?.['bonds broken'] ?? 0);
    sum.now += B.strict;
    console.log(`world ${seed} ${side}${B.s.filled ? ' (always was)' : ''}: ${rows[side].join(' ')} % | strict ${((strict[side] ?? 0) / YEAR).toFixed(1)} years | care ${B.s.care} sour ${B.s.sour} farms ${Object.keys(B.s.land).length} | people ${N.folk.toFixed(0)} coin ${N.coin.toFixed(0)} houses ${C.houses.map(h => Math.round(h.coin)).join('/')} |`, JSON.stringify(n[side] ?? {})); // prettier-ignore
  }
  console.log(`   coin in the land ${all.toFixed(1)} -> ${t.purses.all.toFixed(1)}`);
}
console.log(sum);
