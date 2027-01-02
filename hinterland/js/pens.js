// Animals in the pens beside a homestead (homesteads.js), in the walled pastures of its hamlet, and in the stalls of a stable, where there is one. To keeping.js such a pen is a village of
// one house: whose animals they are, what was bought, stolen or brought, and what those people think of whoever did it, all go the same way.
// Hens that go loose about a yard are a pen without a fence: `keeps` says who they are, `plots` what they walk round, their own house first.
//
// Saved is only a pen where something has happened: st.book.yard.pens, { id: { coin, you, lost, got } }.
import { own } from 'base/herds.js';

const FARM = [['cow'], ['cow', 'cow'], ['goat', 'goat'], ['goat', 'goat', 'goat'], ['sheep', 'sheep', 'sheep'], ['pig', 'pig'], ['pig', 'pig', 'pig'], ['donkey'], ['ox', 'ox']], // prettier-ignore
  STALL = [['donkey'], ['donkey'], ['donkey'], ['ox'], ['goat'], ['cow']],
  sheep = n => Array(n).fill('sheep'),
  // what a hamlet keeps together: mostly sheep, since a cow is worth a winter's bread
  CLOSE = [sheep(4), sheep(5), sheep(6), sheep(7), [...sheep(4), 'cow'], ['cow', 'cow'], ['goat', 'goat', 'goat', 'goat'], ['ox', 'ox']], // prettier-ignore
  SAND = [
    ['goat', 'goat', 'goat'],
    ['goat', 'goat', 'goat', 'goat', 'goat'],
    ['donkey', 'donkey'],
  ], // where nothing else would find enough
  HENS = 3;

// What stands in the pen of a farm. who: `farm <site>/<plot> <name>`.
export function kinds(who, may = FARM) {
  return [...may[Math.floor(own(who, 61) * may.length)]];
}
// A house of a farm, and what it has to milk today: what stands in its pen, without what was driven off, and with what it has of somebody else's (base/driven.js).
export const penOf = (o, h) => `farm ${o.id}/${h.i} the ${h.line}s`;
export const gone = { lacks: () => [], extra: () => [], taken: () => [] }; // taken: by whoever is playing (homesteads.js)
export function inPen(o, h) {
  const pen = penOf(o, h),
    out = [...gone.lacks(pen), ...gone.taken(pen)];
  return kinds(pen).filter((k, n) => !out.includes(n)).concat(h.mine?.beasts ?? [], gone.extra(h.folk.map(p => `farm:${p.id}`))); // prettier-ignore
}
export class Pens {
  constructor(g) {
    this.g = g;
    this.known = new Map();
    this.from = null;
  }
  // The world as base/herds.js wants one, with a place in it for every pen.
  #world() {
    const { g } = this,
      places = {},
      { yard } = g.st.book;
    return (this.world = {
      s: { places },
      set: { places: {} },
      kept: {},
      get day() {
        return Math.floor(g.date());
      },
      get year() {
        return Math.floor(g.date() / 96);
      },
      def: () => null,
      at: () => [],
      keeper: id => ({ id: null, name: this.world.set.places[id].name, many: id.startsWith('farm') }), // a whole family
      you: id => places[id]?.you ?? 0,
      wrong: (id, n) => {
        if (places[id]) places[id].you = Math.max(-1, Math.min(1, (places[id].you ?? 0) + n));
      },
      yard,
    });
  }
  // [{ land, key, h }], like the villages in keeping.js. Those within r of the traveller.
  places(r = 420) {
    const { g } = this,
      { st } = g,
      yard = (st.book.yard ??= {});
    // another game was loaded: what is remembered belongs to the last one
    if (!this.world || this.world.yard !== yard) {
      this.known.clear();
      st.book.yard = yard;
      this.#world();
    }
    const l = [];
    for (const [land, pens, may] of [
      ['farm', g.farms?.pens?.(), FARM],
      ['close', g.farms?.closes?.(r), CLOSE],
      ['stable', g.stables?.pens?.(), STALL],
    ])
      for (const p of pens ?? []) {
        if (Math.hypot(p.x - st.x, p.z - st.z) > r) continue;
        const id = `${land} ${p.id}`,
          shared = land === 'close', // the hamlet's: it is the same flock whatever the place comes to be called
          name = p.owner?.name ?? p.name ?? 'the village';
        let e = this.known.get(id);
        if (e && shared) this.world.set.places[id].name = name;
        else if (e && (e.name !== name || (land === 'farm' && e.gone !== gone.lacks(e.who).join()))) e = null; // others live there now, with animals of their own, or one has been driven off
        if (!e)
          this.known.set(
            id,
            (e = this.#pen(id, name, p, shared && p.for?.startsWith('sand') ? SAND : may, land)),
          );
        l.push({ land, key: id, h: e.h });
      }
    return l;
  }
  #pen(id, name, p, may, land) {
    const { world } = this,
      who = land === 'close' ? id : `${id} ${name}`,
      l = p.keeps ? [...p.keeps] : kinds(who, may); // or whoever has the pen says what is in it
    const out = land === 'farm' ? gone.lacks(who) : [];
    if (land === 'farm' && own(who, 62) < 0.6) l.push(...Array(HENS).fill('hen'));
    world.set.places[id] = {
      name,
      keeps: l
        .map((kind, i) => ({ id: `0.${kind}.${i}`, kind, house: 0 }))
        .filter((o, i) => !out.includes(i)),
    };
    world.s.places[id] = { ...world.yard.pens?.[who], houses: p.plots?.length ?? 1, folk: id };
    world.s.places[id].coin ??= Math.round(10 + 50 * own(who, 63));
    return {
      name,
      gone: out.join(),
      who,
      h: { id, x: p.x, z: p.z, world, spots: [], fields: [], pen: p, plots: p.plots ?? (p.line ? [] : [{ x: 0, z: 0, r: Math.max(p.w, p.d) / 2, yaw: p.yaw, w: p.w, d: p.d, seed: own(who, 64) }]) }, // prettier-ignore
    };
  }
  // Something has happened in one of them.
  keep(id) {
    const e = this.known.get(id);
    if (!e) return;
    const { coin, you, lost, got } = this.world.s.places[id];
    this.world.yard.pens = { ...this.world.yard.pens, [e.who]: { coin, you, lost, got } };
  }
}
