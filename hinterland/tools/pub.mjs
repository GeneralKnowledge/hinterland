// What goes on in a city's tavern among those who have no coin (base/cadgers.js), year by year. The whole land goes along, without anybody watching.
//   node hinterland/tools/pub.mjs [years=2] [seed=1] [nights=0: so many of them one by one]
import '../tests/hooks.mjs';
const [years = 2, seed = 1, nights = 0] = process.argv.slice(2).map(Number),
  { begun } = await import('../tests/thousands.mjs'),
  { company } = await import('hinterland/js/pubfolk.js'),
  t = begun(seed),
  adds = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);
t.owns.add('shop', { keeps: true, renamed() {}, gives() {}, all: () => [] });
for (const n in t.folk) company(t.works[n].tavern, t.folk[n]);
const deeds = {};
t.ledger.hears('tool', e => /slate|known for|sold it on|tavern|gave their word|kept their word|broke their word/.test(e.kind) && adds(deeds, e.kind + (e.kind === 'tavern fight' ? ` ${e.what}` : ''))); // prettier-ignore
for (let y = 0, d = 1, left = nights; y < years; y++) {
  const o = {},
    coin = t.purses.all;
  for (let k = 0; k < 96; k++, d++) {
    t.advance(d);
    for (const n in t.folk) t.folk[n].goesOn(d);
    for (const n in t.folk) {
      const N = t.works[n].tavern.s.night;
      if (!N || N.seen) continue;
      N.seen = true;
      adds(o, 'guests', N.who.length);
      adds(
        o,
        'slate',
        Object.values(N.slate).reduce((a, b) => a + b, 0),
      );
      adds(o, 'bought for', N.stands.length);
      if (N.trick) adds(o, `trick ${N.trick.went}`), adds(o, 'for tricks', N.trick.n), N.trick.by === null && adds(o, 'from outside'); // prettier-ignore
      if (N.sells) (adds(o, N.sells.kept ? 'stolen offered' : 'offered'), N.sells.gone && adds(o, 'sold'));
      if (N.trick && left-- > 0) console.log(d, n, JSON.stringify(N.trick), JSON.stringify(N.sells ?? null));
    }
  }
  console.log(`year ${y + 1}, two taverns:`, JSON.stringify(o), 'on slates', t.works.meridian.tavern.s.folk.reduce((n, p) => n + (p.slate ?? 0), 0), 'coin', (t.purses.all - coin).toFixed(3)); // prettier-ignore
}
console.log(deeds);
