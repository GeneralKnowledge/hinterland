// How often a stranger from a far land, or somebody of their blood, comes to rule a city, and how far down their ways go (base/manners.js).
//   node hinterland/tools/farkings.mjs 1-8 30          worlds 1 to 8, 30 years each: counts
//   node hinterland/tools/farkings.mjs 3 30 tell       one world, and what it says of it
import '../tests/hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { YEAR } = await import('base/world.js'),
  { net } = await import('hinterland/js/roads.js'),
  [worlds = '1-4', years = 30, tell] = process.argv.slice(2),
  [a, b = a] = worlds.split('-').map(Number),
  nodes = net(),
  OURS = [
    'came to court',
    'does as they do',
    'done here now',
    'live apart',
    'all are to',
    'need not any more',
  ],
  all = {
    cities: 0,
    came: 0,
    first: 0,
    reigns: 0,
    far: 0,
    stranger: 0,
    apart: 0,
    whole: 0,
    neither: 0,
    law: 0,
    stay: 0,
  };
for (let seed = a; seed <= b; seed++) {
  const t = new Trade(nodes, new Ledger(), seed),
    from = t.day,
    runs = {},
    note = t.note.bind(t);
  if (tell)
    t.note = (kind, at, o) => {
      if (OURS.includes(kind) || ['crowned', 'overthrown', 'house ended'].includes(kind)) console.log(((t.day - from) / YEAR).toFixed(1), o.to, kind, o.by ?? '', '|', o.name ?? '', o.what ?? '', o.of ?? '', o.from ?? ''); // prettier-ignore
      return note(kind, at, o);
    };
  for (const side of t.sides) all.first += Object.values(t.court(side).ways.s.of).some(o => o.root) ? 1 : 0;
  while (t.day < from + years * YEAR) {
    t.advance(t.day + 3);
    for (const side of t.sides) {
      const c = t.court(side),
        R = c.ruler,
        W = c.ways;
      if (!R) continue;
      const k = `${side}:${R.id}`,
        o = W.of(R),
        g = (runs[k] ??= { side, name: R.name, gen: o?.root ? o.gen : null, had: W.s.ours.length, since: t.day, only: 0, done: 0, law: 0 }); // prettier-ignore
      g.to = t.day;
      g.only = Math.max(g.only, W.only.length);
      g.done = Math.max(g.done, W.s.ours.length - g.had);
      g.low = Math.max(g.low ?? 0, ...Object.values(W.s.low));
      g.trust = c.c.trust;
      if (W.s.law) g.law = 1;
    }
  }
  for (const side of t.sides) {
    const s = t.court(side).ways.s;
    all.cities++;
    all.came += s.came.length;
    all.stay += s.ours.length;
  }
  for (const g of Object.values(runs)) {
    all.reigns++;
    if (g.gen === null) continue;
    all[g.gen ? 'far' : 'stranger']++;
    all[g.done ? 'whole' : g.only >= 3 ? 'apart' : 'neither']++;
    all.law += g.law;
    console.log(seed, g.side, g.name, `gen ${g.gen}`, `year ${((g.since - from) / YEAR).toFixed(1)}-${((g.to - from) / YEAR).toFixed(1)}`, `only up there ${g.only}, now the city's ${g.done}, most down here ${g.low.toFixed(2)}, trust ${g.trust.toFixed(2)}`, g.law ? 'ordered' : ''); // prettier-ignore
  }
}
console.log(all);
