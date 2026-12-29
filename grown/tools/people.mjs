// Who lives where after 150 years: node grown/tools/people.mjs from to ['{"rain":0.5}']
import '../tests/hooks.mjs';
const { Ground, STEPS } = await import('grown/js/ground.js'),
  { COVER } = await import('grown/js/cover.js'),
  { begin, places, SPAN } = await import('grown/js/people.js'),
  names = Object.keys(COVER),
  [, , from = 1, to = 3, dials = '{}'] = process.argv;
for (let seed = +from; seed <= +to; seed++) {
  const g = new Ground(seed, JSON.parse(dials));
  for (let i = 0; i < STEPS; i++) g.grow();
  g.settle();
  const t = performance.now(),
    y = begin(g);
  for (let i = 0; i < SPAN; i++) y.step();
  const l = places(y.s),
    all = l.reduce((a, p) => a + p.n, 0),
    big = l.filter(p => !p.small),
    dry = l.filter(p => g.mm[p.at] < 350),
    near = big.filter(p => y.land.fresh[p.at] < 5).length;
  console.log(`seed ${seed}: ${all} people, ${big.length} places, ${l.length - big.length} farms and huts, ${near} of ${big.length} within 400 m of fresh water; ${dry.reduce((a, p) => a + p.n, 0)} people in dry country (under 350 mm of rain), at most ${Math.max(0, ...dry.map(p => p.n))} together; ${Math.round(performance.now() - t)} ms\n   ` + big.slice(0, 6).map(p => `${p.name} ${p.n} (${names[g.cover[p.at]]}, ${p.at % g.n},${(p.at / g.n) | 0}, ${p.why})`).join('; '));
}
