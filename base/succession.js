// Who goes on with a shop, an inn, a smithy or a bench in a street when whoever worked there is dead, too old, or gone. One rule for everywhere: whoever keeps the
// people of a place says who there is, and is told who of them has it now, or that nobody has. Not every shop goes on: a good one in a town that can pay is
// wanted by many, one that only just fed its people is let go.
//   follows(list, { custom, price, r }) => one of the list, or null: it closes
//   list: [{ as: one of AS, skill: 0 to 1, feels: -1 to 1 (what whoever had it thinks or thought of them), coin, wants: -1 to 1 (drawn to something else, or to this), ... }]
//   old: whoever has it still works there, and only thinks of stopping. custom: how much there is to do, 0 to 1. price: what somebody pays who is no kin and never worked there. r(): chance, 0 to 1, always asked as often for the same list
// A widow or a widower who never learned it can keep a shop if there is somebody in the house who can work (hand: true).
const { min, max } = Math,
  cap = (v, a = 0, b = 1) => min(b, max(a, v));

export const FIT = 0.55, // from here on somebody can stand at the bench alone
  EARLY = 0.3, // and from here on somebody may have to, because there is nobody else: of the house, or who was learning there
  LONG = 2.6 * 96, // days until somebody who learns knows a trade, more or less
  YOUNG = 15; // years: nobody younger has a shop
// What speaks for each, before anything is known of them.
export const AS = {
  partner: 1.1, // works there as somebody's equal
  child: 0.95,
  apprentice: 0.7,
  spouse: 0.65,
  kin: 0.45, // a brother, a niece, somebody of the same family from another house
  buyer: 0.35, // pays for it
};
// How much somebody gets done who is so good at it, of what there is to do: a beginner keeps some of the custom, and the rest goes elsewhere until they have learned it.
export const does = skill => 0.45 + 0.55 * cap(skill / 0.9);
// Whether they could at all.
export const able = (c, price = 0) =>
  (c.age ?? 30) >= YOUNG &&
  (c.skill >= FIT || (c.as === 'spouse' && !!c.hand)) &&
  (c.as !== 'buyer' || c.coin >= price);

export function follows(list, { custom = 0.5, price = 0, old = false, r }) {
  const all = list.map(c => ({
    c,
    // the best of them, and not always: there are houses in which the wrong one gets it
    worth: AS[c.as] + 0.5 * c.skill + 0.45 * (c.feels ?? 0) + 0.3 * (c.wants ?? 0) + 0.3 * r(),
    // and do they want it? For a shop nobody comes to, hardly anybody does
    takes: r() < cap(0.3 + 0.75 * custom + 0.35 * (c.wants ?? 0) + (c.as === 'buyer' ? -0.25 : 0.1)),
  }));
  const best = l => l.sort((a, b) => b.worth - a.worth)[0]?.c ?? null;
  // too early for it, and the master is dead: it is that or the shutters
  const soon = o =>
    !old &&
    ['partner', 'child', 'apprentice'].includes(o.c.as) &&
    (o.c.age ?? 30) >= YOUNG &&
    o.c.skill >= EARLY;
  return best(all.filter(o => o.takes && able(o.c, price))) ?? best(all.filter(o => o.takes && soon(o)));
}
// What the place has most need of: kinds: { kind: how many there should be for a hundred people }, has: { kind: how many there are }, folk. Every shop of a kind takes some
// of the custom of the others: custom() says how much is left for one more.
export function custom(kind, kinds, has, folk) {
  const room = ((kinds[kind] ?? 1) * folk) / 100;
  return cap(1 - (0.62 * (has[kind] ?? 0)) / max(0.5, room));
}
export function lacks(kinds, has, folk, r) {
  return Object.keys(kinds)
    .map(k => [k, custom(k, kinds, has, folk) + 0.25 * r()])
    .sort((a, b) => b[1] - a[1])[0][0];
}
