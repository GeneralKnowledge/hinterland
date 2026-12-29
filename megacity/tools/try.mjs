// Grows one world and says what happened: node megacity/tools/try.mjs [seed] [years] [picture folder]
import '../../hinterland/tests/hooks.mjs';
import fs from 'node:fs';
const { Growth, YEARS } = await import('../js/grow.js'),
  { picture } = await import('./picture.mjs'),
  [, , seed = 1, years = YEARS, dir] = process.argv,
  t0 = performance.now(),
  g = new Growth(+seed);
for (const y of g.run(+years)) {
  if (dir && (y % 40 === 0 || y === +years)) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      `${dir}/${seed}-${String(y).padStart(3, '0')}.svg`,
      picture(g, y, process.env.BOX ? { box: JSON.parse(process.env.BOX) } : {}),
    );
  }
  if (y % 40 === 0) console.log(y, Math.round((performance.now() - t0) / 1000) + ' s', 'homes', g.count.at(-1).join(' '), 'ways', g.ways.length, 'coin', g.towns.map(t => Math.round(t.coin)).join(' '), 'fear', g.towns.map(t => t.fear.toFixed(2)).join(' '), 'crowd', g.towns.map(t => t.crowd.toFixed(0)).join(' ')); // prettier-ignore
}
for (const e of g.tale) if (!process.env.QUIET) console.log(e.year, e.kind, '|', e.text);
const n = {};
for (const p of g.places) if (p.died === null) n[p.kind + (p.trade ? ` ${p.trade} ${p.rank}` : '')] = (n[p.kind + (p.trade ? ` ${p.trade} ${p.rank}` : '')] ?? 0) + 1; // prettier-ignore
console.log(
  JSON.stringify(n),
  'records',
  g.houses.length,
  'plots',
  g.plots.length,
  'met',
  g.met,
  'union',
  g.union,
);
