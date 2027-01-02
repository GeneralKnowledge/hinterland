// One city by itself, as quick as it can go, with its judge: for what becomes of the children who have no door (js/astray.js). city(seed, from, kept: a trade to go on with) => { trade, T, day(ends) }
import './hooks.mjs';
await import('hinterland/js/lands.js');
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { net } = await import('hinterland/js/roads.js'),
  { Thousand } = await import('hinterland/js/thousand.js'),
  { residents } = await import('hinterland/js/residents.js'),
  set = net(),
  P = [['Ser', 'Mar', 'Dav', 'Cal', 'Tam', 'Hel', 'Nur', 'Zev'], ['ana', 'ek', 'is', 'ou', 'eth', 'ian', 'or', 'a', 'ina', 'us', 'el', 'ara', 'im', 'ede']]; // prettier-ignore
export const city = (seed, from = 300, kept = null) => {
  const trade = kept
      ? new Trade(set, new Ledger(kept.ledger), 0, kept.s)
      : new Trade(set, new Ledger({}), seed, null, from),
    T = new Thousand({ name: 'meridian', look: 5, trade: () => trade, called: q => P[0][Math.floor(q(5) * 8)] + P[1][Math.floor(q(6) * 14)] }), // prettier-ignore
    step = trade.s.t / trade.day,
    C = trade.cases.meridian;
  residents({ village: null, countryfolk: null, farms: null, st: { bag: {} }, cities: [{ name: 'meridian', side: trade.s.nodes.meridian.side, thousand: T }] }, trade); // prettier-ignore
  void T.hold;
  let d = from;
  return {
    trade,
    T,
    // a day, and the night after it. ends: counts what came of what was taken
    day(ends = {}) {
      trade.s.t = ++d * step;
      T.goesOn(d);
      C.on = (kind, o) => {
        const k = kind === 'judged' ? `${o.end}${o.who === o.c.by ? '' : ', the wrong one'}` : kind;
        ends[k] = (ends[k] ?? 0) + 1;
        T.astray.heard(kind, o);
      };
      C.night(d, id => T.astray.around(id));
      if (d % 8 === 6) C.sits(d, { pays: (...o) => T.astray.pays(...o), young: id => T.astray.young(id) });
      return d;
    },
  };
};
