// The bakers and weavers of the cities over some years, by the rules alone: how much is baked and woven, what a shop earns, how many there are.
//   node hinterland/tools/shopyears.mjs [world] [years]
import '../tests/hooks.mjs';
const { net } = await import('hinterland/js/roads.js'),
  { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { Thousand } = await import('hinterland/js/thousand.js'),
  { residents } = await import('hinterland/js/residents.js');
const [seed = 1, years = 2] = process.argv.slice(2).map(Number),
  t = new Trade(net(), new Ledger({}), seed, null, 228);
const SYL = [
    ['An', 'Ber', 'Cil', 'Dor', 'Es', 'Far', 'Gun', 'Hil', 'Iv', 'Jor'],
    ['a', 'en', 'is', 'o', 'wen', 'mar', 'ric'],
  ],
  called = q => SYL.map((l, k) => l[Math.floor(q(60 + k) * l.length) % l.length]).join('');
const all = ['meridian', 'hartholm'].map(
  (name, i) => new Thousand({ name, trade: () => t, called, look: i, sand: !i }),
);
residents(
  { st: { bag: {} }, cities: all.map(T => ({ name: T.name, side: t.s.nodes[T.name].side, thousand: T })) },
  t,
);
t.advance(288);
const total = () => Object.values(t.s.nodes).reduce((n, N) => n + (N.coin ?? 0), 0);
for (let d = 289; d <= 288 + 96 * years; d++) {
  t.advance(d);
  for (const T of all) T.goesOn(d);
  if ((d - 288) % 48) continue;
  for (const T of all) {
    const N = t.s.nodes[T.name],
      row = ['baker', 'weaver', 'smith', 'carpenter'].map(c => {
        const l = Object.values(T.s.shops).filter(o => o.c === c && o.shut === undefined && o.b).map(o => o.b); // prettier-ignore
        const sum = k => l.reduce((n, b) => n + b[k], 0);
        return `${c}s ${l.length}: sold ${sum('sold').toFixed(1)}, shelf ${sum('shelf').toFixed(1)}, mat ${sum('mat').toFixed(1)}, till ${(sum('till') / l.length).toFixed(1)}, fame ${(sum('fame') / l.length).toFixed(2)}`;
      });
    console.log(
      d,
      T.name,
      `folk ${N.folk | 0} hunger ${N.hunger.toFixed(2)} food ${N.stock.food | 0} iron ${N.stock.iron | 0} arms ${t.s.sides[N.side].arms | 0} wood ${N.stock.wood | 0} blunt ${T.shops.blunt.length} waiting ${T.shops.waiting.map(o => o.k).join()} smithy ${JSON.stringify(t.works[T.name]?.store.smithy.shelf)} wool ${(N.stock.wool ?? 0).toFixed(1)} wares ${N.stock.wares | 0} coin ${N.coin | 0}`,
      '|',
      row.join(' | '),
    );
  }
}
console.log('coin in all places', total() | 0);
