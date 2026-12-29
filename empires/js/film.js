// The years as they went, kept so that one can go back: what every town and realm was like every second year, whose ground was whose, and the roads.
import { Ages } from './ages.js';
import { titleOf } from './realms.js';
const lvl = v => Math.min(255, Math.round(18 * Math.log2(1 + v / 40)));
export const EVERY = 2;

export class Film {
  constructor(isle, seed, placed) {
    this.isle = isle;
    this.w = new Ages(isle, seed, placed);
    this.frames = []; // one every EVERY years
    this.links = []; // every way there ever was: { way, wet }
    this.byYear = []; // the events of a year
    this.now = -1;
    this.region = new Uint16Array(isle.N);
  }
  get year() {
    return this.w.year;
  }
  // Goes on until that year, or until so many milliseconds are gone.
  grow(year, ms = 1e9) {
    const { w } = this,
      t = performance.now();
    while (w.year < year && performance.now() - t < ms) {
      const n = w.events.length;
      w.step();
      this.byYear[w.year] = w.events.slice(n);
      if (w.year % EVERY === 0) this.#keep();
    }
  }
  #keep() {
    const { w } = this,
      l = w.alive,
      n = l.length,
      f = { year: w.year, id: new Uint16Array(n), pop: new Uint32Array(n), realm: new Uint16Array(n), creed: new Uint8Array(n), folk: new Uint8Array(n), court: new Uint8Array(n), temple: new Uint8Array(n), school: new Uint8Array(n), wall: new Uint8Array(n), realms: new Map(), moved: w.moved, roads: [], wars: w.wars?.map(x => [x.a, x.b]) ?? [], row: w.rows.at(-1) }; // prettier-ignore
    w.moved = [];
    l.forEach((p, k) => {
      f.id[k] = p.id;
      f.pop[k] = p.pop;
      f.realm[k] = p.realm;
      f.creed[k] = p.creed;
      f.folk[k] = p.folk;
      f.wall[k] = p.wall;
      for (const s of ['court', 'temple', 'school']) f[s][k] = lvl(p[s]);
      for (const { l: q } of p.links) {
        if (q.a !== p) continue;
        q.no ??= this.links.push({ way: q.way, wet: q.wet }) - 1;
        const v = q.road + 1;
        if (q.said !== v) f.roads.push(q.no, (q.said = v));
        q.seen = w.year;
      }
    });
    for (const r of w.realms) {
      if (!r || r.end !== null || (r.places.length < 2 && r.rule === 'elders')) continue;
      f.realms.set(r.id, { id: r.id, title: titleOf(w, r), rule: r.rule, seat: r.seat.id, n: r.places.length, pop: Math.round(r.pop), tax: r.tax, paid: r.paid, mean: r.mean ?? 0.9, ruler: r.ruler, bent: r.bent, creed: r.creed, folk: r.folk, titled: r.titled, edge: r.edge, hands: { officials: r.officials, soldiers: r.army * 1.25, keep: r.keep, court: r.glory.court, temple: r.glory.temple, school: r.glory.school, works: r.glory.works } }); // prettier-ignore
    }
    this.frames.push(f);
  }
  // The frame of a year, with region and roads as they were then.
  at(year) {
    const k = Math.min(this.frames.length - 1, Math.floor(year / EVERY) - 1);
    if (k < 0) return null;
    if (k < this.now) {
      this.region.fill(0);
      this.now = -1;
      this.road = [];
    }
    this.road ??= [];
    let ways = false;
    while (this.now < k) {
      const f = this.frames[++this.now];
      for (let i = 0; i < f.moved.length; i += 2) this.region[f.moved[i]] = f.moved[i + 1];
      for (let i = 0; i < f.roads.length; i += 2) this.road[f.roads[i]] = f.roads[i + 1];
      ways ||= f.roads.length > 0;
    }
    return this.frames[k];
  }
}
