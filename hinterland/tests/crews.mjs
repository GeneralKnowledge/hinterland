// A whole land whose two cities have their thousand in them, as quick as it can go and with nothing drawn: for the gangs of the cities (js/crews.js), who need shops, great houses,
// robbers on the road and hungry winters. land(seed) => { trade, folk: { city: its Thousand }, deeds: what was written down of the gangs, day() }
import './hooks.mjs';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand } = await import('hinterland/js/thousand.js'),
  { residents } = await import('hinterland/js/residents.js'),
  set = net(),
  P = [['Ser', 'Mar', 'Dav', 'Cal', 'Tam', 'Hel', 'Nur', 'Zev'], ['ana', 'ek', 'is', 'ou', 'eth', 'ian', 'or', 'a', 'ina', 'us', 'el', 'ara', 'im', 'ede']]; // prettier-ignore
export const OURS = ['wore the same cloth', 'speaks for them now', 'took off the cloth', 'broke the shutters', 'came to an understanding', 'told them which cart', 'sacks by night', 'sold it dear', 'bread in the quarter', 'paid for the music', 'took from their street', 'would not step aside', 'fought in the street', 'went over to them', 'shook hands on it', 'took the coin', 'waited in the dark', 'set it on fire', 'stirred the street', 'it had been the others', 'nobody had seen them', 'fetched from their beds']; // prettier-ignore
export const land = (seed, kept = null, cities = ['meridian', 'hartholm']) => {
  const trade = kept
      ? new Trade(set, new Ledger(kept.ledger), 0, kept.s)
      : new Trade(set, new Ledger({}), seed),
    folk = Object.fromEntries(cities.map((name, k) => [name, new Thousand({ name, look: 5 + k, trade: () => trade, called: q => P[0][Math.floor(q(5) * 8)] + P[1][Math.floor(q(6) * 14)] })])), // prettier-ignore
    deeds = [];
  residents({ village: null, countryfolk: null, farms: null, st: { bag: {} }, cities: cities.map(name => ({ name, side: trade.s.nodes[name].side, thousand: folk[name] })) }, trade); // prettier-ignore
  for (const T of Object.values(folk)) void T.hold;
  trade.ledger.hears('crews test', e => OURS.includes(e.kind) && deeds.push(e));
  let d = Math.round(trade.day);
  return {
    trade,
    folk,
    deeds,
    day() {
      trade.advance(++d);
      for (const T of Object.values(folk)) {
        T.goesOn(d);
        const C = trade.cases[T.name];
        C.on = (kind, o) => T.astray.heard(kind, o);
        C.night(d, id => T.astray.around(id));
        if (d % 8 === 6) C.sits(d, { pays: (...o) => T.astray.pays(...o), young: id => T.astray.young(id) });
      }
      return d;
    },
  };
};
