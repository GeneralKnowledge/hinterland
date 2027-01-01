// What people say of the sea and of what comes from it, out of how things stand there (base/ports.js, kitchens.js): the cook of a tavern or an inn, and those
// who work on the quay of Saltwick. Nothing is decided here.
import { hash } from 'base/random.js';
import { GOODS } from 'base/everyday.js';
import { because } from './told.js';

const DISH = { fish: 'Fish from the pan, with bread', 'salted fish': 'Salted fish and barley', cheese: 'Bread and toasted cheese' }; // prettier-ignore

// What is in the pot today: { name, says }, or null where the house says it in its own words. id: of the inn or the city.
export function pot(trade, id, name) {
  const K = trade?.kitchens?.of(id);
  if (!K) return null;
  const e = K.e && trade.ledger?.get(K.e),
    why = e && trade.day - K.day < 12 && because(e, name, trade.ledger);
  if (e && trade.day - K.day < 12)
    return {
      name: DISH[K.pot] ?? (K.pot === 'game' ? 'Venison and barley' : 'Barley porridge'),
      says: `“It should have been ${GOODS[K.was].many}. I am not paying that for ${GOODS[K.was].many}.”${why ? ` ${why}` : ''}`,
    };
  if (!(K.pot in DISH)) return null;
  const says = { fish: 'From the sea, in a cart, by night. Mind the bones.', 'salted fish': 'Hard as a board yesterday. It has been in water since.', cheese: 'It burns the tongue, and you have some more.' }[K.pot]; // prettier-ignore
  return { name: DISH[K.pot], says };
}

// What weighs on somebody of the harbour, most pressing first. slot: as ports.js has it.
export function weighs(port, slot, name) {
  const { s, trade, day } = port,
    p = port.at(slot),
    h = p && s.houses[p.house],
    L = [];
  if (!h) return L;
  const B = slot[0] === 'b' ? s.boats[+slot[1]] : null,
    e = id => id && trade.ledger?.get(id),
    lost = (s.word ?? []).filter(w => day - w.day < 30).at(-1),
    near = lost && e(lost.e);
  if (near?.dead)
    L.push(lost.house === p.house ? `The bed is still made. ${lost.name} always made it badly, so I did it again.` : `${near.names.join(' and ')}. ${near.dead > 1 ? 'They went out like any other day' : 'The other one came in, and does not talk'}. We have left the place on the quay as it was.`); // prettier-ignore
  else if (near) L.push(`${near.name} came in without the boat. One can get another boat, they say. They do not say from what.`); // prettier-ignore
  if (h.owes) L.push(`Half of what we catch belongs to ${h.owes.name} of ${name(h.owes.node)}, until the boat is paid for. ${Math.ceil(h.owes.n)} coin. I count in fish.`); // prettier-ignore
  if (h.thin > 3) L.push(h.boat !== undefined && s.boats[h.boat]?.gone ? 'No boat, and nobody lends. We eat what the others leave in the net.' : 'There is not much in the house. So if it blows, well. Then it blows, and we go.'); // prettier-ignore
  // what everybody there knows is said by some of them, each in their own way
  const some = hash(p.id, Math.floor(day / 3), 3021);
  const salt = e(s.noSalt);
  if (salt && day - salt.day < 15 && (slot[0] === 't' || some > 0.6)) L.push(s.salt < 2 ? 'There is no salt. Look up: that is why. The pans want sun, and the fish will not wait for it.' : 'We had to throw it back, baskets of it. No salt. I have never heard the gulls so pleased.'); // prettier-ignore
  const spoilt = s.spoilt && day - s.spoilt[0] < 12 && e(s.spoilt[1]);
  if (spoilt && some > 0.5) L.push(`The cart stood in the storm with everything on it. In ${name(spoilt.node)} they smelled it before they saw it.`); // prettier-ignore
  if (B?.gear === 'lines' && day - (B.turned ?? -99) < 30) L.push('We are on lines now. Fewer fish, and they keep. Nobody ever had to throw a line’s catch back.'); // prettier-ignore
  if (port.shoals() < 0.62 && some < 0.45)
    L.push(['The nets come up with water in them. Good water. Nobody buys it.', 'They have gone somewhere else this fortnight. They did not say where.', 'Four hours out, four hours back, and a crab.'][p.id % 3]); // prettier-ignore
  const dear = Object.entries(s.asked ?? {}).find(([, [d]]) => day - d < 12);
  if (dear && some > 0.35) L.push(`In ${name(dear[0])} they are paying more than twice for a fish, the carter says. One looks at the sky differently.`); // prettier-ignore
  return L;
}
