// Do the deer last with nobody playing? node hinterland/tools/deer.mjs [years] [worlds]
// Every herd of a stretch of forest some 20 km across, with the hunters who live there and the wolves, year after year.
import '../tests/hooks.mjs';
const { Stock, DEER } = await import('base/stock.js'),
  { squares } = await import('../js/deer.js'),
  years = +(process.argv[2] ?? 100),
  worlds = +(process.argv[3] ?? 5),
  { list, huts } = squares(-24, -8, 24, 40);
console.log(
  `${list.length} herds and ${huts} hunters' huts; ${list.filter(q => q.hunters).length} herds have a hunter within reach`,
);
export function lived(list, years, seed, how = DEER) {
  let n = seed * 7919 + 1;
  const s = new Stock(list, how),
    sum = { born: 0, starved: 0, wolves: 0, hunters: 0 },
    first = s.all;
  let least = first;
  for (let y = 0; y < years; y++) {
    const r = s.year(() => (n = (n * 16807) % 2147483647) / 2147483647);
    for (const k in sum) sum[k] += r[k] / years;
    least = Math.min(least, s.all);
  }
  const with_ = s.list.filter(q => q.hunters);
  return {
    first,
    last: s.all,
    least,
    sum,
    empty: s.list.filter(q => q.n < 1).length,
    hunted: with_.reduce((a, q) => a + q.n / q.room, 0) / with_.length,
  };
}
for (let w = 1; w <= worlds; w++) {
  const r = lived(list, years, w);
  console.log(
    `world ${w}: ${r.first.toFixed(0)} deer at first, ${r.last.toFixed(0)} after ${years} years, never under ${r.least.toFixed(0)}; ${r.empty} empty squares; where people hunt ${Math.round(100 * r.hunted)}% of what the grass feeds; in a year ${r.sum.born.toFixed(0)} born, ${r.sum.starved.toFixed(0)} dead of winter and hunger, ${r.sum.wolves.toFixed(0)} by wolves, ${r.sum.hunters.toFixed(0)} by hunters`,
  );
}
