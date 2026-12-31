// A world of trade whose two cities have their thousand in them, each with somebody who can be asked to box: for the tests of the fighting pit.
import './hooks.mjs';
const { Trade } = await import('base/trade.js'),
  { Ledger } = await import('base/ledger.js'),
  { Thousand, jobOf } = await import('hinterland/js/thousand.js'),
  { net } = await import('hinterland/js/roads.js');
export const set = net();
// seed: a whole number; days: so many have gone by already.
export const begun = (seed, days = 0) => {
  const t = new Trade(set, new Ledger(), seed),
    folk = {};
  for (const name of ['meridian', 'hartholm']) {
    const T = (folk[name] = new Thousand({ name, trade: () => t, door: i => i >> 2, called: q => 'P' + Math.floor(1e5 * q(1)) })); // prettier-ignore
    t.residents.add(name, { at: () => null, of: id => T.of(id), any: (node, u) => (node === name ? T.any(u) : null), pay: (id, n) => T.pay(id, n), feed: (id, n) => T.feed(id, n), goes: (...o) => T.goes(...o), kin: id => T.family(T.at(id)).map(k => T.mind(k)) }); // prettier-ignore
    t.works[name].pit.fits = id => jobOf(T.at(id)) === 'townsman';
    t.works[name].tavern.who = i => T.mind(705 + i); // the regulars of the tavern are some of the thousand, as in the game
  }
  for (let d = 1; d <= days; d++) {
    t.advance(d);
    for (const n in folk) folk[n].goesOn(d);
  }
  return Object.assign(t, { folk });
};
