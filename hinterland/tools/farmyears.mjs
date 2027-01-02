// How the families on the farms get on over the years, in numbers: node hinterland/tools/farmyears.mjs [world] [years]
// For every year: farms with people, homes, coin in the middle house, who owes dues, what was bought, worn out and taken, and coin in all. For comparing one way of reckoning with another.
import '../tests/hooks.mjs';
const { net } = await import('hinterland/js/roads.js'),
  { sites } = await import('hinterland/js/steading.js'),
  { Farms } = await import('hinterland/js/homesteads/life.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  [seed = 1, years = 6] = process.argv.slice(2).map(Number),
  set = net(),
  t = new Trade(set, new Ledger({}), seed, null, 200),
  f = new Farms(sites, () => t);
t.advance(260);
f.begin(seed, 260);
const homes = () => sites.flatMap(o => f.s.at[o.id].homes),
  mid = l => l.sort((a, b) => a - b)[l.length >> 1] ?? 0;
let bought = 0,
  broke = 0,
  taken = 0;
for (let d = 261; d <= 260 + 96 * years; d++) {
  t.advance(d);
  f.advance(d);
  for (const h of homes()) {
    if (h.bought?.day === d) bought++;
    if (h.broke?.day === d) h.broke.taken ? taken++ : broke++;
  }
  if ((d - 260) % 96) continue;
  const l = homes();
  console.log(`world ${seed} year ${(d - 260) / 96}: farms ${sites.filter(o => f.s.at[o.id].homes.length).length}, homes ${l.length}, coin ${mid(l.map(h => h.coin)).toFixed(1)}, things ${(l.reduce((n, h) => n + h.has.length, 0) / l.length).toFixed(2)}, owing ${l.filter(h => h.owes > 0.01).length}, bought ${bought}, worn out ${broke}, taken ${taken}, thin ${l.filter(h => h.thin > 0.6).length}, hunger ${t.s.nodes ? mid(set.nodes.filter(n => n.kind === 'town').map(n => t.s.nodes[n.id].hunger)).toFixed(2) : ''}`); // prettier-ignore
  bought = broke = taken = 0;
}
