// The ordinary days of the towns in the valley, the desert and the forest, whose people base/world.js keeps: the same wants and the same choosing as in Birchholt and Ashcote
// (lives/ordinary.js), put to people of whom less is known. Their kin, who is ill or has just come, who has died, whether there is enough to eat, how full the store is and what
// has happened there are what they are. Which floor is dirty today and who likes whom follows from who they are and the date. So nothing of it is kept, and a town costs nothing
// on a day on which nobody is near enough to see it: js/customs.js asks once a day for those that are.
//   today(v, date, free)   [{ p, from, to, task, why, of, it, at, with, x }] as there; p and with are `p12`, a house is `h3`
import { Ordinary } from 'lives/ordinary.js';
import { rng, hash } from 'base/random.js';

const { floor, min, max } = Math,
  OUT = new Set(['farmer', 'woodcutter', 'digger', 'gatherer', 'guard', 'merchant', 'leader']),
  NEWS = {
    born: 1,
    married: 1,
    left: 1,
    died: 1,
    newcomers: 1,
    'came home': 1,
    feud: 1,
    leads: 1,
    'took the creed': 1,
  }, // what is talked about
  LATELY = 4, // days
  GRIEF = 14,
  FRESH = 8;

class Town extends Ordinary {
  constructor(v, date, free, was) {
    const { world } = v.h,
      luck = rng(floor(hash(v.K, date, 2331) * 2 ** 31)),
      all = world.at(v.h.id).filter(p => !p.away),
      by = new Map(all.map(p => [`p${p.id}`, p])),
      houses = new Map(),
      here = new Set(free.map(p => `p${p.id}`));
    for (const [k, p] of by) {
      const h = `h${v.home(p)}`;
      if (!houses.has(h)) houses.set(h, []);
      houses.get(h).push(k);
    }
    const q = world.s.places[v.h.id],
      get = k => by.get(k),
      age = k => v.age(get(k)),
      home = k => (by.has(k) ? `h${v.home(get(k))}` : null), // whoever is gone or dead is talked about too
      parents = k => (get(k).parents ?? []).map(i => `p${i}`).filter(i => by.has(i)),
      kin = (a, b) => get(a).partner === get(b).id || parents(a).includes(b) || parents(b).includes(a),
      // one of each house with two grown people or more stays with it: whoever has a small child, or is best at it
      stays = new Map(
        [...houses].map(([h, l]) => {
          const grown = l.filter(k => age(k) >= 16 && here.has(k) && !['guard', 'leader', 'merchant'].includes(get(k).job)); // prettier-ignore
          const small = l.filter(k => age(k) < 3).flatMap(parents);
          return [h, grown.length > 1 ? grown.sort((a, b) => small.includes(b) - small.includes(a) || hash(get(b).id, 5, 2332) - hash(get(a).id, 5, 2332))[0] : null]; // prettier-ignore
        }),
      ),
      hungry = 4 * (q.hunger ?? 0),
      b = {
        day: date,
        is: k => by.has(k) || !!world.who?.(+k.slice(1)),
        get: k =>
          k[0] === 'h'
            ? { trade: 'none' }
            : { name: (get(k) ?? world.who(+k.slice(1))).name, ill: !here.has(k) },
        members: h => houses.get(h) ?? [],
        place: () => v.h.id,
        w: {
          events: (world.s.log ?? [])
            .slice(-400)
            .filter(
              e =>
                NEWS[e.kind] && e.place === v.h.id && e.who?.[0] !== undefined && world.day - e.day < LATELY,
            )
            .map(e => ({ id: e.id, w: 2, day: date, by: `p${e.who[0]}`, kind: e.kind })),
        },
      },
      L = {
        b,
        counts: false, // what each house has is not known, only the town
        chance: () => luck(),
        rest: { you: null, hungry: new Proxy({}, { get: () => hungry }) },
        faith: { s: { sky: { rain: world.s.sky?.rain > 1.15 ? 1 : 0 } } },
        marked: { low: () => false },
        poor: { is: () => false },
        age,
        home,
        head: h => houses.get(h)[0],
        job: k => (OUT.has(get(k).job) && stays.get(home(k)) !== k ? get(k).job : null),
        kin: { parents },
        temper: k => ({ kind: get(k).kind ?? 0.5 }),
        known: () => b.w.events.map(e => ({ of: e.id })),
        has: () => 9,
        // those of one blood, and here and there somebody else
        feel: (x, y) =>
          kin(x, y) ? 0.75 : 1.9 * (hash(min(get(x).id, get(y).id), max(get(x).id, get(y).id), 2333) - 0.5),
      };
    super(L);
    Object.assign(this, { v, world, q, by, houses, date, was });
    L.rest.ordinary = { day: date, due: {}, been: {}, plan: [] };
    for (const h of houses.keys()) this.#due(h);
  }
  homes() {
    return [...this.houses.keys()];
  }
  // Every house has its own round of days for the floor and for the washing.
  #due(h) {
    const i = +h.slice(1),
      n = this.houses.get(h).length,
      turn = (k, long) => floor(this.date + long * hash(this.v.K, i, k)) % long === 0,
      often = (k, from, more) => from + floor(more * hash(this.v.K, i, k + 9));
    this.s.due[h] = {
      dirt: turn(2341, often(2341, 2, 3)) ? 3 : 0,
      wash: turn(2342, max(3, often(2342, 9, 3) - n)) ? 9 : 0,
      worn: turn(2343, max(4, often(2343, 12, 4) - n)) ? 12 : 0,
      ...(hash(this.v.K * 31 + i, this.date, 2344) < 0.03 && { broke: ['a chair', 'the door', 'a bench', 'the ladder', 'a bucket', 'the chicken coop'][floor(6 * hash(i, this.date, 2345))] }), // prettier-ignore
      ...(this.was?.some(x => x.task === 'quarrels' && this.by.has(x.p) && this.L.home(x.p) === h) && { words: this.date - 1 }), // prettier-ignore
    };
  }
  // How long ago they last saw each other, or spoke of something: nobody has kept it, so it is a round of days too, but for yesterday.
  since(p, q) {
    if (this.was?.some(x => x.p === p && (x.with === q || x.x === q))) return 1;
    if (q === 'words') return hash(this.v.K * 31 + +p.slice(1), this.date, 2346) < 0.16 ? 20 : 0;
    if (typeof q === 'number') return 20; // news: once, and not on the day after
    const [a, b] = [+p.slice(1), +q.slice(1)].sort((a, b) => a - b),
      long = 7 + floor(9 * hash(a, b, 2347));
    return 1 + ((this.date + floor(long * hash(a, b, 2348))) % long);
  }
  // What goes with who they are in the place.
  own(k, t, want, { h, out }) {
    const { v, world, q, date } = this,
      p = this.by.get(k),
      log = world.s.log ?? [],
      turn = (n, long) => (date + floor(long * hash(p.id, n, 2351))) % long === 0,
      cold = world.season === 3 || (world.season === 0 && world.s.sky?.cold > 1),
      graves = v.h.graves;
    // their own dead, of whom the world remembers who they were
    const dead = (p.parents ?? [])
      .map(i => world.who?.(i))
      .find(o => o?.dead !== undefined && o.dead !== null);
    if (dead && graves && (q.graves ?? 0) > 0) {
      const long = world.day - dead.dead;
      if (long < GRIEF) want('grave', 'lately', 0.55, 1, { of: dead.name });
      else if (long % 96 < 1) want('grave', 'day', 0.9, 1, { of: dead.name });
      else if (turn(1, 40)) want('grave', 'misses', 0.4, 1, { of: dead.name });
    }
    if (p.job === 'leader') {
      const near = [...this.by].filter(([i]) => i !== k && this.L.home(i) !== h),
        ill = near.find(([i, o]) => o.health < 0.6 && v.age(o) > 13 && hash(o.id, date, 2352) < 0.7),
        fresh = near.find(([, o]) => log.some(e => e.kind === 'newcomers' && e.who?.includes(o.id) && world.day - e.day < FRESH)), // prettier-ignore
        grief = near.find(([, o]) => v.age(o) > 13 && (o.parents ?? []).some(i => world.day - (world.who?.(i)?.dead ?? -1e9) < LATELY)), // prettier-ignore
        [why, who] = ill ? ['ill', ill] : grief ? ['grief', grief] : fresh ? ['new', fresh] : [];
      if (who) want('looksin', why, 0.7, 1, { of: who[1].name, at: this.L.home(who[0]) });
    }
    if (['leader', 'merchant'].includes(p.job) && v.h.store) {
      const days = world.days?.(v.h.id) ?? 99;
      if (days < 15) want('stores', 'low', 0.6, 1);
      else if (turn(2, p.job === 'merchant' ? 3 : 5)) want('stores', 'week', 0.5, 1);
    }
    if (p.job === 'guard' && turn(3, 6)) want('oils', 'rust', 0.5, 1);
    if (['farmer', 'woodcutter', 'digger'].includes(p.job) && turn(4, 9)) want('whets', 'season', 0.36, 1);
    if (cold && turn(5, 3)) want('splits', 'cold', out ? 0.4 : 0.45, 1);
    else if ((q.stock?.timber ?? 9) < 4 && turn(5, 4)) want('splits', 'low', 0.4, 1);
  }
}
export function today(v, date, free) {
  const was = new Town(v, date - 1, free);
  was.lays();
  const t = new Town(v, date, free, was.s.plan);
  t.lays();
  return t.s.plan;
}
