// What becomes of a city's households and shops over the years, with nothing else of the game: quick, for finding figures that hold. The real thing is tools/longrun.mjs.
//   node hinterland/tools/households.mjs [years=30] [seeds=1,2,3]
import '../tests/hooks.mjs';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand, jobOf } = await import('hinterland/js/thousand.js'),
  { shopAt } = await import('hinterland/js/shops.js'),
  { residents } = await import('hinterland/js/residents.js'),
  [years = 30, seeds = '1,2,3'] = process.argv.slice(2),
  set = net(),
  P = [['Ser', 'Mar', 'Dav', 'Cal', 'Tam', 'Hel', 'Nur', 'Zev'], ['ana', 'ek', 'is', 'ou', 'eth', 'ian', 'or', 'a', 'ina', 'us', 'el', 'ara', 'im', 'ede']]; // prettier-ignore
const count = (l, f) => l.reduce((n, x) => ((n[f(x)] = (n[f(x)] ?? 0) + 1), n), {});
for (const seed of seeds.split(',').map(Number)) {
  const ledger = new Ledger({}),
    trade = new Trade(set, ledger, seed, null, 300),
    T = new Thousand({ name: 'meridian', look: 5, trade: () => trade, called: q => P[0][Math.floor(q(5) * 8)] + P[1][Math.floor(q(6) * 14)] }), // prettier-ignore
    deeds = {},
    H = T.houses,
    died = {};
  ledger.hears('tool', e => (deeds[e.kind + (e.as ? ' ' + e.as : '') + (e.for ? ' ' + e.for : '')] = (deeds[e.kind + (e.as ? ' ' + e.as : '') + (e.for ? ' ' + e.for : '')] ?? 0) + 1)); // prettier-ignore
  const dies = T.dies.bind(T);
  T.dies = (p, how, by) => ((died[how] = (died[how] ?? 0) + 1), dies(p, how, by));
  residents(
    {
      village: null,
      countryfolk: null,
      farms: null,
      st: { bag: {} },
      cities: [{ name: 'meridian', side: trade.s.nodes.meridian.side, thousand: T }],
    },
    trade,
  );
  void T.hold;
  const coin = trade.purses.all,
    firsts = new Set(Object.keys(T.hold.homes)),
    first = new Set(H.of.keys()),
    step = trade.s.t / trade.day,
    shops = Object.fromEntries(Object.entries(T.s.shops).map(([i, o]) => [i, o.c]));
  console.log(`\nseed ${seed}`);
  const t0 = performance.now();
  for (let d = 301; d <= 300 + years * 96; d++) {
    trade.s.t = d * step;
    T.goesOn(d);
    if ((d - 300) % (96 * Math.max(1, Math.floor(years / 6))) === 0) {
      const l = [...H.of.keys()],
        h = Object.values(T.hold.homes),
        age = l.map(p => H.age(p)),
        open = Object.entries(T.s.shops).filter(([, o]) => o.shut === undefined);
      console.log(
        `year ${(d - 300) / 96}: ${l.length} people, ${age.filter(a => a < 14).length} under 14, ${age.filter(a => a >= 60).length} over 60, ${l.filter(p => first.has(p)).length} from the beginning; ${h.length} houses, ${h.filter(o => o.w).length} couples, ${h.filter(o => o.f.length > 7).length} over 7, ${Object.keys(T.hold.homes).filter(k => firsts.has(k)).length} first houses; empty ${JSON.stringify(count(Object.keys(T.s.dead).map(Number), jobOf))}; at home grown ${l.filter(p => T.place(p) < 0 && H.age(p) >= 14 && H.age(p) < 60).length}; open shops ${open.filter(([i]) => i >= 200).length}/133, ${open.filter(([i]) => i < 200).length}/96 stalls; written ${Object.keys(T.s.homes).length}; road ${trade.residents.road.length}; coin ${(trade.purses.all - coin).toFixed(3)}; save ${(JSON.stringify(T.s).length / 1000).toFixed(0)} K`,
      );
    }
  }
  console.log(`${(performance.now() - t0).toFixed(0)} ms`, deeds, died);
  const now = Object.entries(T.s.shops).filter(([i]) => i >= 200 && i < 330);
  console.log('crafts at first', count(Object.values(shops), c => c), '\ncrafts now', count(now.filter(([, o]) => o.shut === undefined), ([, o]) => o.c)); // prettier-ignore
  // everybody in one house, every place with one person
  const bad = [];
  for (const [id, h] of Object.entries(T.hold.homes)) for (const p of h.f) if (H.of.get(p) !== +id) bad.push([id, p]); // prettier-ignore
  for (let i = 0; i < 1000; i++) { const p = T.who(i); if (p && T.place(p) !== i) bad.push([i, p, T.place(p)]); } // prettier-ignore
  for (const i in T.s.shops) if (shopAt(+i) && T.s.shops[i].shut === undefined && !T.who(+i)) bad.push(['shop', i]); // prettier-ignore
  console.log('wrong:', bad.length, bad.slice(0, 5));
}
