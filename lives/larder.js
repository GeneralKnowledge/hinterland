// What lies in the two places for whoever comes with a cart, and what carts bring there. A household's own store is its own; the town of the sixty
// has one more, the grain of all those whom nobody knows by name, and that is what is sold on the road once enough is kept back until the harvest.
// The village sells only what its farms can spare. Whoever keeps the book of the roads (base/trade.js) reads `lies` and says with `moved` what
// has come and gone since: the grain that leaves is really gone here, and what a hungry place is sent is eaten by those who have least.

const YEAR = 96,
  DAILY = 27, // meals a day that the bakers buy from the store of the town
  LAST = 15; // with less than so many days' food a place has nothing for others, and asks for some

export class Larder {
  constructor(L) {
    this.L = L;
  }
  get left() {
    return YEAR - (this.L.b.day % YEAR);
  }
  farms(place) {
    const { L } = this;
    return L.b.members(place).filter(h => L.b.get(h).trade === 'farmer' && L.b.members(h).length);
  }
  // { sale: meals somebody would part with, days: how long the food there lasts, LAST at most }
  lies(place) {
    const { L } = this;
    if (place === L.at.town) {
      const n = L.has(place, 'grain');
      return { sale: Math.max(0, Math.floor(n - DAILY * 1.15 * this.left)), days: Math.min(LAST, n / DAILY) };
    }
    const homes = L.b.members(place).filter(h => L.b.members(h).length),
      eat = homes.reduce((n, h) => n + L.mouths(h), 0),
      short = homes.reduce((n, h) => n + (L.lasts(h) < 1 ? L.mouths(h) : 0), 0) / Math.max(1, eat); // most buy as they eat; short is who has nothing for tomorrow
    return {
      sale: this.farms(place).reduce((n, h) => n + Math.max(0, L.spare(h)), 0),
      days: LAST * (1 - short),
    };
  }
  // So many meals have come on carts, or gone (less than 0). Says how many really did.
  moved(place, n) {
    const { L } = this;
    n = Math.round(n);
    if (!n) return 0;
    if (place === L.at.town) {
      if (n < 0) n = -Math.min(-n, L.has(place, 'grain'));
      if (n > 0) L.gain(place, 'grain', n);
      else if (n < 0) L.lose(place, 'grain', -n);
      return n;
    }
    let to = Math.abs(n);
    if (n > 0) {
      // A sack at a time to whoever has least.
      const homes = L.b.members(place).filter(h => L.b.members(h).length);
      while (to > 0 && homes.length) {
        const h = homes.reduce((x, y) => (L.lasts(y) < L.lasts(x) ? y : x)),
          k = Math.min(10, to);
        L.gain(h, 'grain', k);
        to -= k;
      }
      return n - to;
    }
    for (const h of this.farms(place).sort((x, y) => L.spare(y) - L.spare(x))) {
      const k = Math.min(to, Math.max(0, L.spare(h)));
      if (k) L.lose(h, 'grain', k);
      if (!(to -= k)) break;
    }
    return n + to;
  }
  // What nobody eats or sells in more than a year the mice have, and the fewer houses there keep a cat, the more of it.
  mice() {
    const { L } = this,
      over = L.has(L.at.town, 'grain') - DAILY * YEAR * 1.3;
    if (over <= 100) return;
    const homes = L.b.members(L.at.town).filter(h => L.b.members(h).length),
      cats = homes.filter(h => L.has(h, 'cat')).length / Math.max(1, homes.length);
    L.lose(L.at.town, 'grain', Math.ceil(over * (0.018 - 0.012 * cats)));
  }
}
