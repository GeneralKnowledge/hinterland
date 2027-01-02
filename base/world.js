// A world that goes on by itself: peoples, places, food, trade, quarrels, and a memory of what led to what.
// It knows nothing of drawing. A game gives it a setting (who lives where, which roads there are) and asks it how things stand.
// Everything it remembers is in `s`, plain data that can be written down and read back, and the same seed always goes the same way.
//
// Three levels of detail. Once a day: stores, work, hunger, births, weather, what each people decides. Once an hour: whoever is on a road.
// Any moment: where(person, day) works out what one person is doing, for a game that wants to show it. Nobody is spared because they are watched.
import { easiest } from './easiest.js';
import { stray, stroll } from './winding.js';
import { draw, hash } from './random.js';
import { quarter } from './climate.js';
import { blood, hungry } from './stature.js';
import { hues } from './hues.js';
import { land as far } from './faraway.js';
import { KEPT } from './memory.js';
import { Perils } from './perils.js';
import { herding, gain, lack, spend } from './herds.js';
export const GOODS = { grain: 1, timber: 1.2, tools: 5, cures: 3 };
export const YEAR = 96,
  WHOLE = 9, // so many of one family may come where one is wanted, if they keep together
  SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const HOURS = 24,
  WORTH = Object.keys(GOODS),
  KEEP = { grain: 45, timber: 30, tools: 50, cures: 50 },
  GROW = [0.75, 1.25, 2.3, 0.08],
  CAP = 22,
  WARY = 30, // days that a place keeps closer to home after one of its own was killed out there; what it knows of that road lasts longer (perils.js)
  SMALL = 12, // whoever has a child younger than this goes out only where nobody else can
  // how likely somebody from elsewhere comes through a land, four times a day, by season. At 0.8 there are as many as may be, always, whatever became of the last ones
  COME = [0.35, 0.45, 0.35, 0.2],
  FAR = 500; // coin gone beyond the map that makes everything twice as dear there
const GIVES = { grain: 3.7, timber: 4, tools: 0.4, cures: 1.3 }; // what a day's work brings in where the place is good for it
const WORK = { grain: 'farmer', timber: 'woodcutter', tools: 'digger', cures: 'gatherer' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  sum = (l, f) => l.reduce((a, v) => a + f(v), 0);

export const bearing = { of: null }; // a Standing, if the game has one
export class World {
  // setting: { folks: { id: { name, chooses, wants: { rule, wood, free }, ... } }, places: { id: { name, at, folk, people, soil, woods, herbs, ... } },
  //   roam: { spots: [[x, z], ...], solid: [[x, z, radius], ...] } where bands go when they leave the roads, and what they walk round. Without it they keep to the roads.
  //     box: [x, z, size], folks: [ids of those in folks who live nowhere] and these come in at one edge, cross, and go out at another },
  //   roads: [{ id, a, b, way: [[x, z], ...], crossing, weak }], ruins: { id: { at, iron } }, mouth: id of the place the rest of the world is reached by, names: [first parts, last parts] }
  constructor(setting, seed = 1, state = null, from = 0, over = seed) {
    // from: the day it all begins. over: the number of the sky it lies under (climate.js), if that is over other places too
    this.set = setting;
    this.books = {}; // towns that are counted elsewhere too, and where: share()
    this.tells = null; // whoever keeps a book of people for the whole game: { hurt(p, hurt, dead), dies(p, of, by), leaves(p, place, why, all), comes(place, most, bound, whole), called(id) }
    // what people do about a road that kills them
    this.perils = new Perils(this, {
      roll: () => this.#r('perils'),
      log: (...a) => this.#log(...a),
      regard: (...a) => this.#regard(...a),
      last: l => this.#last(l),
      roams: (...a) => this.#roams(...a),
    });
    this.kept = {}; // places whose people somebody else looks after: tended() says who lives there, and nobody is born, marries, moves or falls ill by itself
    this.ways = new Map();
    for (const r of setting.roads) {
      let l = 0;
      const d = [0];
      for (let i = 1; i < r.way.length; i++)
        d.push((l += Math.hypot(r.way[i][0] - r.way[i - 1][0], r.way[i][1] - r.way[i - 1][1])));
      this.ways.set(r.id, { ...r, d, long: l });
    }
    if (state) {
      this.s = state;
      state.gone ??= {};
      this.#bury(); // a save from before the dead were kept apart
      for (const [id, f] of Object.entries(setting.folks))
        if (!state.folks[id]) {
          state.folks[id] = { leader: null, regard: { ...f.regard }, shut: {}, truce: {}, why: {}, weary: 0 };
          for (const o in state.folks)
            if (o !== id) {
              state.folks[id].regard[o] ??= 0;
              state.folks[o].regard[id] = this.def(o).regard?.[id] ?? 0;
            }
        }
    } else this.#begin(seed, from, over);
  }
  save() {
    return JSON.stringify(this.s);
  }
  // The little that has to be remembered of a world that is let go and will be grown again from its seed: whose each place was, how it stood, who
  // had fallen out with whom, and what they all thought of whoever is playing. recall() lays it over the new one.
  digest() {
    const { s } = this,
      r2 = v => Math.round(v * 100) / 100;
    return {
      day: this.day,
      you: Object.fromEntries(
        Object.entries(s.you)
          .filter(([, v]) => Math.abs(v) > 0.02)
          .map(([k, v]) => [k, r2(v)]),
      ),
      places: Object.fromEntries(
        Object.entries(s.places)
          .filter(([, q]) => q.folk || q.left !== null)
          .map(([k, q]) => [
            k,
            [q.folk, q.houses, q.burnt, q.graves, ...(q.lost || q.got ? [q.lost ?? {}, q.got ?? []] : [])],
          ]),
      ),
      regard: Object.fromEntries(
        Object.entries(s.folks)
          .filter(([f]) => this.set.folks[f])
          .map(([f, F]) => [
            f,
            Object.fromEntries(
              Object.entries(F.regard)
                .filter(([o]) => this.set.folks[o])
                .map(([o, v]) => [o, r2(v)]),
            ),
          ]),
      ),
      marks: s.marks.slice(-6),
    };
  }
  recall(d) {
    const { s } = this,
      keep = Math.pow(0.992, Math.max(0, this.day - d.day));
    for (const f in d.you) if (s.folks[f]) s.you[f] = d.you[f] * keep;
    for (const f in d.regard)
      for (const o in d.regard[f])
        if (s.folks[f] && o in s.folks[f].regard) s.folks[f].regard[o] = d.regard[f][o];
    for (const id in d.places) {
      const q = s.places[id],
        [folk, houses, burnt, graves, lost, got] = d.places[id];
      if (!q) continue;
      q.graves = Math.max(q.graves, graves);
      if (lost) Object.assign(q, { lost, got });
      if (folk && this.set.folks[folk] && q.folk && q.folk !== folk) {
        const was = q.folk;
        q.folk = folk;
        for (const p of this.at(id)) if (p.folk === was && p.job !== 'leader') p.folk = folk;
      }
      if (q.folk) q.houses = Math.max(1, houses);
      q.burnt = Math.min(q.burnt, burnt);
    }
    s.marks.unshift(...d.marks.map(m => ({ ...m, why: null })));
  }
  def(f) {
    return this.set.folks[f] ?? this.s.made[f];
  } // what a people is like: as the setting says, or as it came to be since
  kin(p) {
    return this.def(p.folk)?.kin ?? 'human';
  } // 'machine': eats nothing, mends itself with iron, is made and not born. 'old': few, strong, and in no hurry to die
  get day() {
    return Math.floor(this.s.hour / HOURS);
  }
  get season() {
    return Math.floor((this.day % YEAR) / (YEAR / 4));
  }
  get year() {
    return Math.floor(this.day / YEAR);
  }
  // Chance, a stream for each kind of thing (random.js).
  #r(of) {
    return draw(this.s, of);
  }
  #one(of, l) {
    return l[Math.floor(this.#r(of) * l.length)];
  }

  // ---------------------------------------------------------------- the start
  #begin(seed, from, over) {
    const { set } = this,
      s = (this.s = {
        seed,
        luck: {},
        hour: from * HOURS,
        next: 1,
        people: {}, // everybody alive, by id. An id is given once and never again.
        gone: {}, // those who have died or left for good, as far as anybody still speaks of them: { name, folk, born, dead } by the same id
        places: {},
        roads: {},
        folks: {},
        ruins: {},
        made: {},
        you: {},
        parties: [],
        log: [],
        marks: [],
        sky: { rain: 1, cold: 1, why: null, of: over },
      });
    for (const [id, f] of Object.entries(set.folks)) {
      s.folks[id] = { leader: null, regard: {}, shut: {}, truce: {}, why: {}, weary: 0 };
      for (const o in set.folks) if (o !== id) s.folks[id].regard[o] = f.regard?.[o] ?? 0;
    }
    for (const r of set.roads) s.roads[r.id] = { whole: 1, holder: null, toll: 0, post: [], why: null };
    for (const [id, r] of Object.entries(set.ruins ?? {})) s.ruins[id] = { iron: r.iron, dug: 0 };
    for (const [id, p] of Object.entries(set.places)) {
      const q = (s.places[id] = {
        folk: p.people ? p.folk : null,
        stock: { grain: 0, timber: 0, tools: 0, cures: 0 },
        coin: 0,
        houses: 0,
        burnt: 0,
        huts: 0,
        more: 0,
        wall: 0,
        woods: 1,
        graves: 0,
        hunger: 0,
        unrest: 0,
        sick: 0,
        why: {},
        heard: {},
        know: {},
        since: p.people ? from - YEAR * 20 : null,
        left: null,
      });
      if (!p.people) continue;
      const adults = Math.round(p.people * 0.68);
      let couple = null;
      for (let i = 0; i < p.people; i++) {
        const n = this.#person(
          id,
          p.folk,
          i < adults ? 18 + this.#r('births') ** 1.4 * 44 : this.#r('births') * 15,
        );
        if (i < adults) {
          if (couple && Math.abs(couple.born - n.born) < 16 * YEAR && this.#r('births') < 0.8) {
            couple.partner = n.id;
            n.partner = couple.id;
            couple = null;
          } else couple = n;
        }
      }
      const pairs = this.at(id).filter(n => n.partner && n.id < n.partner);
      for (const c of this.at(id))
        if (this.age(c) < 16 && pairs.length) {
          const a = this.#one('births', pairs);
          c.parents = [a.id, a.partner];
          c.grows = this.#blood(c.id, c.parents);
          c.hues = this.#hues(c.id, c.folk, c.parents);
        }
      q.houses = p.houses ?? Math.ceil(p.people / 4) + 1;
      q.coin = 60;
      const use = this.uses(id);
      for (const g of WORTH) q.stock[g] = use[g] * KEEP[g] * 0.8;
      q.stock.tools += adults * 0.8;
    }
    for (const id in s.places)
      if (s.places[id].folk) {
        this.#work(id, true);
        this.#hear(id);
      }
    for (const f in s.folks) this.#choose(f, []);
  }
  #name(f) {
    const [a, b] = this.def(f)?.names ?? this.set.names,
      used = new Set(Object.values(this.s.people).map(p => p.name));
    for (let i = 0; i < 60; i++) {
      const n = this.#one('names', a) + this.#one('names', b);
      if (!used.has(n)) return n;
    }
    return this.#one('names', a) + this.#one('names', b);
  }
  #blood(id, parents) {
    return blood(id, parents.map(i => this.who(i)?.grows), Math.floor(this.s.seed * 7919) % 1e6); // prettier-ignore
  }
  #hues(id, folk, parents) {
    return hues(id, parents.map(i => this.who(i)?.hues), { sun: this.set.sun, folk, salt: Math.floor(this.s.seed * 7919) % 1e6 }); // prettier-ignore
  }
  // What somebody has a hand for: now and then it is what one of their parents had it for.
  #knack(own, id, parents) {
    const k = hash(id, Math.floor(this.s.seed * 7919) % 1e6, 3631);
    return (k < 0.45 && this.who(parents[k < 0.225 ? 0 : 1])?.knack) || own;
  }
  #person(home, folk, age, parents = []) {
    const { s } = this,
      id = s.next++,
      r = () => this.#r('births'),
      like = k => {
        const l = parents.map(i => s.people[i]?.[k]).filter(v => v !== undefined);
        return l.length ? clamp(sum(l, v => v) / l.length + (r() - 0.5) * 0.6, 0, 1) : r();
      };
    return (s.people[id] = {
      id,
      name: this.#name(folk),
      born: this.day - age * YEAR,
      home,
      folk,
      job: age < 14 ? 'child' : 'farmer',
      knack: this.#knack(this.#one('births', WORTH), id, parents),
      bold: like('bold'),
      kind: like('kind'),
      greed: like('greed'),
      faith: like('faith'),
      health: 1,
      partner: null,
      parents,
      grows: this.#blood(id, parents), // how tall: stature.js
      hues: this.#hues(id, folk, parents), // skin, hair and eyes: hues.js
      esteem: r() * 0.4,
      grudge: {},
      away: null,
    });
  }

  // ---------------------------------------------------------------- asking
  age(p, day = this.day) {
    return ((p.dead ?? day) - p.born) / YEAR;
  }
  at(place) {
    return Object.values(this.s.people).filter(p => !p.dead && p.home === place);
  }
  here(place) {
    return this.at(place).filter(p => !p.away);
  }
  // Anybody there is or has been, for their name.
  who(id) {
    return this.s.people[id] ?? this.s.gone[id];
  }
  living() {
    return Object.values(this.s.people).filter(p => !p.dead && p.home);
  }
  folk(f) {
    return this.living().filter(p => p.folk === f);
  }
  holds(f) {
    return Object.keys(this.s.places).filter(id => this.s.places[id].folk === f);
  }
  uses(place) {
    const l = this.at(place),
      cold = this.season === 3 ? 0.3 * this.s.sky.cold : this.season === 0 ? 0.1 : 0.03,
      w = l.filter(p => this.age(p) >= 14).length;
    return {
      grain: sum(l, p => ({ machine: 0, old: 0.3 })[this.kin(p)] ?? (this.age(p) < 10 ? 0.55 : 1)),
      timber: l.length * (0.06 + cold),
      tools: w * 0.018 + 0.03 * l.filter(p => this.kin(p) === 'machine').length,
      cures: l.length * 0.018,
    };
  }
  // What a thing is worth somewhere: dear when there is little left for as long as people like to have in hand.
  price(place, g, use = this.uses(place), many = this.at(place).length) {
    if (place === this.set.mouth)
      return GOODS[g] * { grain: 1.7, timber: 1.5, tools: 1.35, cures: 1.6 }[g] * this.#beyond();
    const q = this.s.places[place],
      want = use[g] * KEEP[g] + (g === 'tools' ? many * 0.6 : 0) + 0.5;
    return GOODS[g] * clamp((want / (Math.max(0, q.stock[g]) + want * 0.12)) ** 0.85, 0.3, 7);
  }
  // Whoever is beyond the map has as much coin more as this country has spent there, and things get dearer with it: they pay more for what comes, and ask more for
  // what is theirs. So the coin finds its way back, and a country that is counted in one world with others is neither emptied through the mouth nor filled.
  #beyond() {
    return 2 ** clamp((this.s.away ?? 0) / FAR, -1.2, 1.2);
  }
  // A place no cart of the roads comes to has nobody who takes dues or buys there, so what it has put by goes to the nearest that is on them, for what it lacks.
  #spends(id) {
    const { s, set } = this,
      q = s.places[id],
      over = q.coin - 6 * this.at(id).length,
      far = o =>
        Math.hypot(set.places[o].at[0] - set.places[id].at[0], set.places[o].at[1] - set.places[id].at[1]);
    if (!(over > 0)) return;
    const l = Object.keys(this.books).filter(o => s.places[o].folk);
    if (!l.length) return;
    const n = over * 0.06;
    q.coin -= n;
    s.places[l.reduce((a, o) => (far(o) < far(a) ? o : a))].coin += n;
  }
  #prices(place) {
    const [use, many] = place === this.set.mouth ? [null, 0] : [this.uses(place), this.at(place).length],
      l = { day: this.day };
    for (const g of WORTH) l[g] = this.price(place, g, use, many);
    return l;
  }
  days(place) {
    return this.s.places[place].stock.grain / Math.max(0.1, this.uses(place).grain);
  }
  might(l) {
    return sum(
      l,
      p =>
        (0.35 + p.bold) *
        p.health *
        (p.job === 'guard' ? 1.6 : 1) *
        ({ machine: 1.3, old: 3 }[this.kin(p)] ?? (this.age(p) > 55 ? 0.5 : 1)),
    );
  }
  fighters(place) {
    return this.here(place).filter(p => {
      const a = this.age(p);
      return (
        a > 16 &&
        (a < 62 || this.kin(p) !== 'human') &&
        p.health > 0.5 &&
        (p.job === 'guard' || p.bold > 0.45)
      );
    });
  }
  // Has small children at home.
  small(p) {
    return this.at(p.home).some(c => c.parents?.includes(p.id) && this.age(c) < SMALL);
  }
  // The same people in the same order, but for those with small children: they are asked last.
  #last(l) {
    const small = new Set(l.filter(p => this.small(p)));
    return small.size ? [...l.filter(p => !small.has(p)), ...small] : l;
  }
  // How careful a place is of the roads and the woods, 0 to 1: for one dead a half at first, and less every day. What nobody came home to tell of, nobody fears.
  wary(id) {
    const { fell } = this.s;
    if (!fell) return 0;
    const l = Object.keys(fell).filter(e => fell[e].of === id && this.day - fell[e].day < WARY);
    return l.length && this.here(id).some(p => l.some(e => p.fears?.[e]))
      ? clamp(
          sum(l, e => 0.5 * fell[e].n * (1 - (this.day - fell[e].day) / WARY)),
          0,
          1,
        )
      : 0;
  }
  event(id) {
    return this.byId?.get(id) ?? (this.byId = new Map(this.s.log.map(e => [e.id, e]))).get(id);
  }
  // The way somewhere, as roads, for people of one folk. Broken crossings and those who would turn them back are gone round.
  // wary: who leads them, if they go round what that one dreads.
  way(from, to, folk, force = false, wary = null) {
    if (from === to) return null;
    const l = easiest(
      from,
      (n, go) => {
        for (const r of this.set.roads) {
          const o = r.a === n ? r.b : r.b === n ? r.a : null;
          if (!o) continue;
          const q = this.s.roads[r.id];
          if (this.stopped(r.id) || (!force && this.barred(r.id, folk))) continue;
          go(
            o,
            this.ways.get(r.id).long * (r.rough ?? 1) * (wary ? 1 + 2 * this.perils.road(wary, r.id) : 1) +
              (q.holder && q.holder !== folk ? q.toll * 60 : 0),
            r.id,
          );
        }
      },
      { to },
    ).steps(to);
    return l && l.map(({ by, n }) => ({ road: by, to: n }));
  }
  stopped(id) {
    const r = this.set.roads.find(q => q.id === id),
      q = this.s.roads[id];
    return q.whole < 0.35 || (r.crossing === 'ford' && this.s.sky.high > 0);
  }
  barred(id, folk) {
    const h = this.s.roads[id].holder;
    return (
      !!h &&
      h !== folk &&
      this.s.roads[id].post.length > 0 &&
      (this.s.folks[h].regard[folk] ?? 0) < -0.55 &&
      !this.calm(h, folk)
    );
  }
  calm(a, b) {
    return (this.s.folks[a]?.truce[b] ?? -1) > this.day;
  }
  // Where someone is at a moment, and what they are doing. day is a whole number and a part: 0 is sunrise and night falls about 0.63.
  where(p, day = this.s.hour / HOURS) {
    if (typeof p.away === 'number') {
      const c = this.s.parties.find(q => q.id === p.away);
      if (c) return { party: c, ...this.along(c, day), doing: 'travelling', rank: c.who.indexOf(p.id) };
    }
    if (typeof p.away === 'string') {
      const w = this.ways.get(p.away),
        e = w.gate ?? w.way[Math.floor(w.way.length / 2)];
      return { x: e[0], z: e[1], post: p.away, doing: 'keeping watch' };
    }
    const out = this.kept[p.home] && this.abouts?.(p, day); // whoever looks after them may know better
    if (out) return { place: p.home, ...out };
    const rite = this.rite(p, day);
    if (rite) return { place: p.home, doing: 'worship', k: rite.k };
    const t = day - Math.floor(day) + (((p.id * 37) % 100) / 100 - 0.5) * 0.035,
      base = { place: p.home };
    if (t > 0.7 || t < 0.01)
      return {
        ...base,
        doing: p.job === 'guard' && (p.id + Math.floor(day)) % 2 ? 'keeping watch' : 'asleep',
      };
    if (p.health < 0.55) return { ...base, doing: 'ill' };
    const own = this.custom?.(p, day); // what a game has its villagers do besides their work: a record for 'there' in people.js
    if (own) return { ...base, doing: 'there', ...own };
    if (t < 0.05 || t > 0.58) return { ...base, doing: 'by the fire' };
    return { ...base, doing: t > 0.29 && t < 0.34 ? 'by the fire' : p.job };
  }
  // A people may have a rite in its setting: { home, way: [[x, z], ...], from, until, walk }. Those who live at home go along the way together at
  // one hour (from), stay until another, and come back; walk is how long the way takes, all in parts of a day. A few go by day instead, so that somebody is always there.
  rite(p, day = this.s.hour / HOURS) {
    const r = this.def(p.folk)?.rite;
    if (!r || p.home !== r.home || p.away || p.health < 0.55 || this.age(p) < 7) return null;
    const t = day - Math.floor(day) - ((p.id * 0.618) % 1) * 0.022,
      by = p.id % 6 === 0,
      from = by ? 0.12 : r.from,
      until = by ? 0.44 : r.until;
    if (t < from || t > until + r.walk) return null;
    return t < until
      ? { k: Math.min(1, (t - from) / r.walk), back: false, way: r.way, doing: 'worship' }
      : { k: 1 - (t - until) / r.walk, back: true, way: r.way, doing: 'worship' };
  }
  along(c, day = this.s.hour / HOURS) {
    if (c.free) {
      const [x, z] = c.P,
        dx = c.Q[0] - x,
        dz = c.Q[1] - z,
        go = this.abroad(),
        k = go ? clamp(day * HOURS - this.s.hour, 0, 1) : 1,
        far = Math.hypot(dx, dz),
        q = stroll(x, z, ...c.Q, k, c.id + this.s.hour, 5);
      return {
        x: q.x,
        z: q.z,
        yaw: far > 1 ? Math.atan2(-q.dx, -q.dz) : c.id,
        still: !go || far < 1,
      };
    }
    const L = c.path[c.leg];
    if (!L) {
      const a = this.set.places[c.at]?.at ?? [0, 0];
      return { x: a[0], z: a[1], yaw: 0, still: true };
    }
    const w = this.ways.get(L.road),
      back = w.a === L.to,
      go = this.abroad(),
      m = clamp(c.gone + (go ? (day * HOURS - this.s.hour) * c.pace : 0), 0, w.long),
      u = back ? w.long - m : m;
    let i = 1;
    while (i < w.d.length - 1 && w.d[i] < u) i++;
    const A = w.way[i - 1],
      B = w.way[i],
      k = (u - w.d[i - 1]) / (w.d[i] - w.d[i - 1] || 1),
      s = back ? -1 : 1;
    return {
      x: A[0] + (B[0] - A[0]) * k,
      z: A[1] + (B[1] - A[1]) * k,
      yaw: Math.atan2(-(B[0] - A[0]) * s, -(B[1] - A[1]) * s),
      still: !go || c.wait > 0,
    };
  }
  abroad() {
    const h = this.s.hour % HOURS;
    return h < 15;
  } // who is on the road at night has made a camp

  // ---------------------------------------------------------------- what is remembered
  // weight: 0 small, 1 talked about, 2 remembered for years, 3 remembered always. causes: what it came of.
  #log(kind, o = {}, causes = [], weight = 1) {
    const { s } = this,
      e = {
        id: s.next++,
        day: this.day,
        kind,
        w: weight,
        ...o,
        ...(Array.isArray(o.at) && { at: o.at.map(Math.round) }),
        why: [...new Set(causes.filter(c => typeof c === 'number'))].slice(0, 4),
      };
    s.log.push(e);
    this.byId?.set(e.id, e);
    if (weight > 0)
      for (const p of [o.place, o.from, o.to]) if (p && s.places[p]) s.places[p].heard[e.id] = this.day;
    return e.id;
  }
  #mark(kind, at, why, o = {}) {
    this.s.marks.push({ kind, at: at.map(Math.round), day: this.day, why, ...o });
    if (this.s.marks.length > 60) this.s.marks.shift();
  }
  // Prices, and news, are only as fresh as the last person who came from there.
  #hear(place, from = null) {
    const { s } = this,
      k = s.places[place];
    if (from && k) k.know[from] = this.#prices(from);
    if (!from)
      for (const o in s.places)
        if ((o !== place && s.places[o].folk) || o === this.set.mouth) k.know[o] = this.#prices(o);
  }
  chain(id, deep = 6) {
    const seen = new Set(),
      l = [],
      go = (i, d) => {
        const e = this.event(i);
        if (!e || seen.has(i) || d > deep) return;
        seen.add(i);
        l.push({ d, e });
        for (const w of e.why) go(w, d + 1);
      };
    go(id, 0);
    return l;
  }

  // ---------------------------------------------------------------- time
  // To a day, which may be part of one. Never backwards.
  advance(day) {
    const to = Math.floor(day * HOURS);
    let n = 0;
    while (this.s.hour < to) {
      this.#hour();
      n++;
    }
    if (n) this.#count();
    return n;
  }
  #hour() {
    const { s } = this;
    s.hour++;
    if (this.abroad()) for (const c of [...s.parties]) if (s.parties.includes(c)) this.#move(c);
    if (s.hour % HOURS === 0) this.#day();
  }
  #day() {
    const { s } = this,
      d = this.day;
    if (d % (YEAR / 4) === 0) this.#weather();
    if (s.sky.high > 0) s.sky.high--;
    this.#count();
    for (const id in s.places) if (s.places[id].folk) this.#live(id);
    this.#lives();
    this.perils.forgets();
    for (const id in s.places)
      if (s.places[id].folk) {
        if ((d + id.length) % 4 === 0 && !this.kept[id]) this.#work(id);
        if (d % 2 === 0) this.#trade(id);
        this.perils.spreads(id);
        if ((d + id.length) % 3 === 0) this.perils.tries(id);
        if ((d + id.length) % 6 === 0 && !this.kept[id] && !this.books[id]) this.#stay(id);
        if (!this.books[id]) this.#spends(id);
      }
    Object.keys(s.folks).forEach((f, i) => {
      if ((d + i * 2) % 6 === 0) this.#council(f);
      this.#posts(f);
      if (!s.folks[f].gone && !this.def(f).wants.apart) this.#band(f);
    });
    this.#pass();
    if (d % 9 === 0) this.#strangers();
    for (const id in s.roads) {
      const r = this.set.roads.find(q => q.id === id);
      if (r.crossing) s.roads[id].whole = Math.max(0, s.roads[id].whole - 0.0006 * (r.weak ?? 1));
    }
    for (const f in s.folks) {
      const F = s.folks[f];
      F.weary = Math.max(0, F.weary - 0.012);
      F.shaken = Math.max(0, (F.shaken ?? 0) - 0.012);
      if (s.you[f]) s.you[f] *= 0.992;
      for (const o in F.regard) {
        const b = this.def(f).regard?.[o] ?? 0;
        F.regard[o] += (b - F.regard[o]) * 0.0035;
      }
    }
    this.#bury();
    if (d % (YEAR / 4) === 0) this.#forget();
  }
  #forget() {
    // small things go; what they led to keeps its reason
    const { s } = this,
      d = this.day,
      // What strangers did to each other out in the open, and nobody who lives here was in it, is not talked about for a week.
      theirs = e => e.w < 2 && !(e.place ?? e.from ?? e.to ?? e.road) && !e.who?.some(i => s.people[i]?.home),
      long = e => (theirs(e) ? 6 : YEAR * [0.5, 2, 12, Infinity][e.w]),
      used = new Set(s.log.filter(e => !theirs(e) && (e.w > 1 || d - e.day < YEAR)).flatMap(e => e.why));
    for (const e in s.fell ?? {}) used.add(+e); // somebody still thinks of it
    s.log = s.log.filter(e => used.has(e.id) || d - e.day < long(e));
    this.byId = null;
    const have = new Set(s.log.map(e => e.id));
    for (const p of Object.values(s.places)) for (const i in p.heard) if (!have.has(+i)) delete p.heard[i];
    const kept = new Set([
      ...s.log.flatMap(e => e.who ?? []),
      ...this.living().flatMap(p => [p.partner, ...p.parents]),
    ]);
    for (const id in s.gone) if (!kept.has(+id)) delete s.gone[id];
  }
  // Whoever died, or crossed this country and left it, is by the next day no longer one of its people, only somebody who was. For that day they
  // stay, because a game may be showing how it happened.
  #bury() {
    const { s } = this;
    for (const p of Object.values(s.people))
      if ((p.dead ?? (p.home ? Infinity : p.gone) ?? Infinity) < this.day - 1) {
        const { name, folk, born, dead } = p;
        s.gone[p.id] = { name, folk, born: Math.round(born), dead };
        delete s.people[p.id];
      }
  }
  #weather() {
    const { s } = this,
      k = this.season,
      sky = s.sky,
      is = quarter(this.day, sky.of);
    sky.why = null;
    sky.rain = is.rain;
    sky.cold = is.cold;
    if (is.dry) {
      sky.why = this.#log('drought', { season: k }, [], 2);
    } else if (is.flood) {
      sky.high = 8 + Math.floor(this.#r('weather') * 12);
      const e = (sky.why = this.#log('flood', { season: k }, [], 1));
      for (const x of this.set.roads)
        if (x.crossing === 'bridge') {
          const q = s.roads[x.id],
            hit = this.#r('weather') ** 2 * 1.0 * (1.35 - q.whole * 0.55);
          q.whole = Math.max(0, q.whole - hit);
          if (q.whole < 0.35) {
            this.event(e).w = 2;
            q.why = this.#log('bridge fell', { road: x.id }, [e, q.why], 3);
          }
        }
    } else if (is.hard) {
      sky.why = this.#log('hard winter', {}, [], 2);
    }
    for (const id in s.places)
      if (s.places[id].folk) {
        if (sky.why) s.places[id].heard[sky.why] = this.day;
        s.places[id].blight = 1;
        if (k === 1 && this.#r('weather') < 0.07) {
          s.places[id].blight = 0.35;
          s.places[id].why.food = this.#log('blight', { place: id }, [], 2);
        } else if (sky.rain < 0.6) s.places[id].why.food = sky.why;
      }
    for (const id in s.places) {
      const w = s.places[id];
      w.woods = Math.min(1, w.woods + 0.012);
    }
  }

  // ---------------------------------------------------------------- a day in a place
  #live(id) {
    const { s } = this,
      q = s.places[id],
      P = this.set.places[id],
      all = this.at(id),
      here = all.filter(p => !p.away),
      use = this.uses(id),
      k = this.season;
    if (!all.length) return this.#empty(id);
    const book = this.books[id]?.(),
      ours = g => !book || !(g in book.stock); // what is not counted elsewhere
    if (this.kept[id]) return this.#rest(id, all);
    const hands = here.filter(p => p.job !== 'child'),
      gear = 0.7 + 0.45 * Math.min(1, q.stock.tools / (hands.length * 0.8 + 1)),
      able = p => p.health * (this.age(p) > 58 ? 0.6 : 1),
      yard = 1 - 0.15 * lack(this, id), // less milk, fewer eggs, and nothing to dung the fields with
      n = { farmer: 0 };
    for (const p of hands) {
      const w = able(p) * gear * (WORK[p.knack] === p.job ? 1.2 : 1);
      if (p.job === 'farmer') {
        if (!ours('grain')) continue;
        n.farmer++;
        q.stock.grain +=
          GIVES.grain *
          P.soil *
          GROW[k] *
          Math.min(1.1, s.sky.rain) *
          (q.blight ?? 1) *
          yard *
          w *
          Math.min(1, (P.fields ?? 12) / n.farmer);
      } else if (p.job === 'woodcutter') {
        const c = GIVES.timber * w * Math.min(1, q.woods * 1.4) * P.woods;
        if (ours('timber')) q.stock.timber += c;
        q.woods = Math.max(0, q.woods - c * 0.00022);
      } else if (p.job === 'gatherer') {
        q.stock.cures += GIVES.cures * P.herbs * q.woods * w;
        if (ours('grain')) q.stock.grain += 0.7 * q.woods * w * (k === 3 ? 0.3 : 1);
      } // roots and nuts too
      else if (p.job === 'digger') this.#dig(id, ours('tools') ? GIVES.tools * w : 0);
    }
    q.woods = Math.min(1, q.woods + 0.00022);
    for (const g of WORTH) if (g !== 'grain' && ours(g)) q.stock[g] = Math.max(0, q.stock[g] - use[g]);
    const left = q.stock.grain / use.grain,
      eat = use.grain * (left < 12 ? 0.8 : 1),
      short = eat > 0 ? Math.max(0, eat - q.stock.grain) / eat : 0;
    if (!book) {
      q.stock.grain = Math.max(0, q.stock.grain - eat);
      q.stock.grain *= 0.9992; // rats
    }
    const was = book ? (q.fared ?? 0) : q.hunger;
    if (book) q.fared = q.hunger;
    else q.hunger = clamp(q.hunger + (short > 0.02 ? short * 0.075 : -0.05) + (left < 12 ? 0.004 : 0), 0, 1);
    if (was < 0.35 && q.hunger >= 0.35)
      q.why.hunger = this.#log('hunger', { place: id }, [q.why.food, q.why.trade, q.why.raid], 2);
    if (was > 0 && q.hunger === 0) {
      q.why.food = q.why.trade = q.why.raid = q.why.hunger = null;
    }
    if (herding.of && !book && q.hunger > 0.4 && this.#r('beasts') < 0.12)
      for (const o of spend(this, id)) q.stock.grain += o.kind === 'cow' ? 30 : o.kind === 'hen' ? 1 : 7; // they eat what they have
    if (k === 3 && q.stock.timber < 1) q.chill = (q.chill ?? 0) + 1;
    else q.chill = 0;
    if (
      !q.sick &&
      (this.def(q.folk).kin ?? 'human') === 'human' &&
      !(q.safe > this.day) &&
      this.#r('places') < 0.0009 * (1 + 4 * q.hunger + (q.chill > 5 ? 3 : 0) + all.length / 30)
    ) {
      q.sick = 10 + Math.floor(this.#r('places') * 16);
      q.why.sick = this.#log('sickness', { place: id }, [q.why.hunger, q.why.sickFrom], 2);
    } else if (q.sick && !--q.sick) q.safe = this.day + YEAR * 1.5; // whoever has had it does not take it again soon
    for (const p of all) {
      hungry(p, this.age(p), q.hunger, YEAR);
      const heal = 0.02 * (q.stock.cures > 0.5 ? 1.6 : 0.8);
      p.health = clamp(
        p.health +
          (q.hunger > 0.3 ? -0.022 * q.hunger : heal) -
          (q.sick && !p.away && this.#r('places') < 0.3 ? (q.stock.cures > 1 ? 0.05 : 0.11) : 0) -
          (q.chill > 6 ? 0.008 : 0),
        0,
        1,
      );
      if (p.health < 0.5 && q.stock.cures > 0) q.stock.cures = Math.max(0, q.stock.cures - 0.05);
    }
    // strangers over them: they bear it while they eat
    const others = all.filter(p => p.folk !== q.folk),
      stay = others.length / all.length;
    q.unrest = clamp(q.unrest + (stay > 0.4 ? 0.004 + 0.02 * q.hunger : -0.01), 0, 1.2);
    if (q.unrest > 0.7 && others.length && this.#r('places') < 0.06) {
      const f = others[0].folk,
        R = others.filter(p => p.folk === f && !p.away && this.age(p) > 16),
        G = this.fighters(id).filter(p => p.folk === q.folk);
      if (this.might(R) > this.might(G) * 1.1 + 0.3) {
        const was2 = q.folk,
          e = this.#log(
            'rising',
            { place: id, folk: f, against: was2, who: R.slice(0, 3).map(p => p.id) },
            [q.why.taken, q.why.hunger],
            3,
          );
        this.#hurt(G, 0.5, e, f);
        q.folk = f;
        q.unrest = 0;
        q.why.taken = e;
        this.#regard(was2, f, -0.25, e);
        for (const p of this.at(id))
          if (p.folk === was2) this.#send('leaving', id, this.#haven(p, id) ?? this.set.mouth, [p], {}, [e]);
      }
    }
    if (
      this.def(q.folk).kin === 'machine' &&
      q.stock.tools > all.length * 0.9 + 7 &&
      all.length < (P.room ?? 24) &&
      this.#r('places') < 0.02
    ) {
      q.stock.tools -= 6;
      const n = this.#person(id, q.folk, 20);
      this.#log('made', { who: [n.id], place: id }, [], 0);
    }
    if (!book && all.length > q.houses * 5 && q.stock.timber > 34 && this.#r('places') < 0.12) {
      q.stock.timber -= 28;
      if (q.burnt) q.burnt--;
      q.houses++;
      this.#log('house built', { place: id }, [], 0);
    }
    for (const p of others)
      if (this.#r('places') < 0.0004 + (p.partner && s.people[p.partner]?.folk === q.folk ? 0.001 : 0))
        p.folk = q.folk;
  }
  // ---------------------------------------------------------------- one book for a town that somebody else counts too
  // A town that goes on while this country is shut (trade.js) has its book there, and here is only who the people are. book() gives
  // { folk, hunger, houses, burnt, side } and in stock whatever of WORTH it counts, all to be read and written. From then on these are the same numbers.
  share(id, book) {
    const q = this.s.places[id],
      link = (o, k, of) =>
        Object.defineProperty(o, k, {
          enumerable: true,
          configurable: true,
          get: () => of()[k],
          set: v => void (of()[k] = v),
        });
    this.books[id] = book;
    for (const k of ['hunger', 'houses', 'burnt', 'huts', 'more', 'coin']) if (k in book()) link(q, k, book);
    for (const g of WORTH) if (g in book().stock) link(q.stock, g, () => book().stock);
    if (this.kept[id]) return;
    if (q.count != null) return; // a game that was read back: they have their number and their work already
    q.count = null;
    this.#match(id);
    if (q.folk) this.#work(id, true);
  }
  // Towns of one crown do not take the field against each other, nor against anybody their crown is at peace with.
  #lawful(a, b) {
    const A = this.books[a]?.(),
      B = this.books[b]?.();
    return !!A && !!B && !A.foe(B.side);
  }
  #count() {
    for (const id in this.books) if (!this.kept[id]) this.#match(id);
  }
  // As many people as the book says. Whoever was killed, or came or went on foot since the last time, is written in it first.
  #match(id) {
    const { s } = this,
      q = s.places[id],
      b = this.books[id](),
      first = q.count === null;
    if (!first) b.folk = Math.max(0, b.folk + this.at(id).length - q.count);
    // in a place that has been given up nobody is counted, unless some of this country have gone there and mean to stay (again.js)
    const bare = () => b.again && b.again.last !== null && b.again.since === null,
      here = bare() ? this.at(id) : [];
    if (here.length) b.found(Math.round(b.folk), id, this.#kin(id, here[0].folk));
    let want = bare() ? 0 : Math.round(b.folk);
    if (!want) {
      // they do not stop being anybody: each of them is on the road
      for (const p of this.at(id)) {
        if (p.home !== id || s.people[p.id] !== p) continue; // gone already, with theirs
        const all = this.family(p);
        if (!first && (all.length > 1 || this.age(p) > 12)) this.tells?.leaves(p, id, b.again ? 'left empty' : 'empty', all); // prettier-ignore
        for (const o of all) this.#gives(o);
      }
      q.count = 0;
      return this.#empty(id);
    }
    if (!q.folk) {
      q.folk = this.#heirs(id);
      q.left = null;
      q.since = this.day;
    }
    let l = this.at(id);
    if (l.length < want) {
      this.#comers(id, want - l.length, first);
      // there was room for one, and a family came that keeps together
      const more = this.at(id).length - want;
      if (more > 0 && !first) ((b.folk += more), (want += more));
    }
    while ((l = this.at(id)).length > want) this.#leaver(id, l, first);
    if (b.again) this.#parted(id, b.again, l);
    q.count = want;
  }
  // The nearest place where people of the same folk live.
  #kin(id, f) {
    const at = o => this.set.places[o].at,
      far = o => Math.hypot(at(o)[0] - at(id)[0], at(o)[1] - at(id)[1]),
      l = Object.keys(this.books).filter(o => o !== id && this.s.places[o].folk === f);
    return l.length ? l.reduce((a, o) => (far(o) < far(a) ? o : a)) : null;
  }
  // In a town that others have moved into (again.js) everybody belongs to one of its parts, and lives in one of the houses of it. p.ward, p.house, and p.came:
  // where they are from, if they were not born here.
  #parted(id, A, l) {
    const { people } = this.s,
      ward = w => A.wards.find(o => o.id === w),
      lots = w => A.lots.flatMap((o, i) => (o[0] === w ? [i] : [])),
      n = {};
    for (const p of l) if (ward(p.ward)) n[p.ward] = (n[p.ward] ?? 0) + 1;
    for (const p of [...l].sort((a, b) => a.born - b.born || a.id - b.id)) {
      if (ward(p.ward)) continue;
      const near = [p.partner, ...p.parents, ...l.filter(c => c.parents.includes(p.id)).map(c => c.id)].map(i => people[i]).find(o => o?.home === id && ward(o.ward)), // prettier-ignore
        w = near ? ward(near.ward) : (A.wards.find(o => p.came && o.from === p.came) ?? A.wards.reduce((a, o) => (o.n - (n[o.id] ?? 0) > a.n - (n[a.id] ?? 0) ? o : a), A.wards[0])); // prettier-ignore
      if (!w) return;
      p.ward = w.id;
      n[w.id] = (n[w.id] ?? 0) + 1;
      if (p.came !== undefined) continue;
      p.came = (!p.parents.length && w.from) || null;
      if (!p.came) continue;
      p.hues = hues(p.id, [], { sun: w.sun ?? this.set.sun, folk: w.from, ...(/^far /.test(w.from) && { pools: far(w.from).pools }), salt: Math.floor(this.s.seed * 7919) % 1e6 }); // prettier-ignore
      if (w.head && this.age(p) > 17 && !l.some(o => o.ward === w.id && o.name === w.head)) p.name = w.head;
    }
    // whoever has married moves in, whichever part they are from
    for (const p of l) {
      const o = people[p.partner];
      if (o?.home === id && o.id < p.id && (o.house !== p.house || o.ward !== p.ward)) {
        p.ward = o.ward;
        delete p.house;
      }
    }
    // whoever belongs together has one house, and the others the one with the most room
    const at = {};
    for (const p of l) {
      const mine = lots(p.ward);
      if (!mine.includes(p.house)) delete p.house;
      else at[p.house] = (at[p.house] ?? 0) + 1;
    }
    for (const p of l) {
      if (p.house !== undefined) continue;
      const mine = lots(p.ward),
        all = mine.length ? mine : A.lots.map((_, i) => i),
        o = [p.partner, ...p.parents].map(i => people[i]).find(o => o?.home === id && o.house !== undefined && all.includes(o.house)); // prettier-ignore
      if (!all.length) continue;
      p.house = o ? o.house : all.reduce((a, i) => ((at[i] ?? 0) < (at[a] ?? 0) ? i : a));
      p.ward = A.lots[p.house][0];
      at[p.house] = (at[p.house] ?? 0) + 1;
    }
  }
  // Whose place it is when it is settled again: that of whoever had it, or of the nearest who are people like others.
  #heirs(id) {
    const { places } = this.set,
      own = f =>
        f && !this.s.folks[f]?.gone && (this.def(f).kin ?? 'human') === 'human' && !this.def(f).wants.apart,
      far = o => Math.hypot(places[o].at[0] - places[id].at[0], places[o].at[1] - places[id].at[1]);
    if (own(places[id].folk)) return places[id].folk;
    const l = Object.keys(places).filter(o => o !== id && own(this.s.places[o].folk));
    return l.length
      ? this.s.places[l.reduce((a, o) => (far(o) < far(a) ? o : a))].folk
      : (Object.keys(this.set.folks).find(own) ?? Object.keys(this.set.folks)[0]);
  }
  // One, or a family, who have names already, from where they lived before: how many they are.
  // bound: of those who have set out for this very place.
  #known(id, f, most, bound) {
    const l = this.tells?.comes(id, most, bound, WHOLE) ?? [];
    for (const o of l) {
      const p = (o.p = this.#person(id, f, o.age));
      for (const k of ['name', 'sex', 'kind', 'bold', 'hues']) if (o[k] !== undefined) p[k] = o[k];
      p.came = o.from ?? null;
      if (o.flock) p.flock = o.flock;
      o.settles(p);
    }
    for (const o of l) Object.assign(o.p, o.kin?.(o.p));
    if (l.length) this.#log('newcomers', { place: id, who: l.map(o => o.p.id) }, [], 0);
    return l.length;
  }
  #comers(id, n, quiet) {
    const f = this.s.places[id].folk;
    if (n < 3 && !quiet) {
      // a child, where there is a couple for it; or else somebody who has heard that there is room
      for (; n; n--) {
        const m = this.here(id).find(p => {
          const o = this.s.people[p.partner];
          return o && !o.dead && o.home === id && this.kin(p) === 'human' && this.age(p) < 43 && this.age(o) < 43 && p.id < o.id && !this.at(id).some(c => c.parents.includes(p.id) && this.age(c) < 1.5); // prettier-ignore
        });
        if (!m && this.#known(id, f, 1)) continue;
        const p = m
          ? this.#person(id, m.folk, 0, [m.id, m.partner])
          : this.#person(id, f, 18 + this.#r('births') * 16);
        if (m) this.#log('born', { who: [p.id, m.id, m.partner], place: id }, [], 0);
        else this.#log('newcomers', { place: id, who: [p.id] }, [], 0);
      }
      return;
    }
    // those who have said where they are going, then whoever else is on the road already, before anybody new
    for (let k; n > 0 && !quiet && (k = this.#known(id, f, n, true));) n -= k;
    for (let k; n > 0 && !quiet && (k = this.#known(id, f, n));) n -= k;
    const all = [];
    while (n > 0) {
      const a = this.#person(id, f, 19 + this.#r('births') ** 1.4 * 40);
      all.push(a);
      if (--n < 1 || this.#r('births') < 0.2) continue;
      const c = this.#person(id, f, Math.max(18, this.age(a) - 4 + 8 * this.#r('births')));
      all.push(c);
      a.partner = c.id;
      c.partner = a.id;
      n--;
      for (let k = Math.floor(this.#r('births') * 4); k > 0 && n > 0; k--, n--)
        all.push(this.#person(id, f, this.#r('births') * Math.min(15, this.age(a) - 17), [a.id, c.id]));
    }
    if (!quiet && all.length) this.#log('newcomers', { place: id, who: all.slice(0, 4).map(p => p.id), n: all.length }, [], 1); // prettier-ignore
  }
  // One fewer: hunger takes the weakest; otherwise somebody young and bold goes to look for something better.
  #leaver(id, l, quiet) {
    const q = this.s.places[id],
      weak = l.reduce((a, p) => (p.health < a.health ? p : a));
    if (!quiet && q.hunger > 0.6 && weak.health < 0.5) return this.#die(weak, 'hunger', [q.why.hunger]);
    const free = l.filter(p => p.job !== 'leader' && this.age(p) > 15),
      go = p => p.bold + (p.partner ? 0 : 0.6) - Math.abs(this.age(p) - 22) * 0.03,
      p = free.length ? free.reduce((a, o) => (go(o) > go(a) ? o : a)) : l[0];
    const all = quiet ? [p] : this.family(p);
    if (!quiet) this.#log('left', { place: id, who: all.map(o => o.id), n: all.length }, [q.why.hunger, q.why.raid], 0); // prettier-ignore
    if (!quiet) this.tells?.leaves(p, id, q.why.raid ? 'raid' : q.hunger > 0.3 ? 'hunger' : 'work', all);
    for (const o of all) this.#gives(o);
  }
  // Whoever goes when p goes, p first. Those who had to leave their home together (p.flock, base/residents.js) try to stay together: for two years all of them; after that
  // a grown child may go their own way, but whoever is at the head of the family takes the small and the old along, and no small child goes alone.
  family(p) {
    const at = p.flock ? this.at(p.home) : [],
      own = at.filter(o => o.flock?.id === p.flock.id),
      l = at.filter(o => o !== p && (own.includes(o) || own.some(q => q.partner === o.id || o.parents.includes(q.id)))); // prettier-ignore
    if (!l.length || this.day - p.flock.day < 2 * YEAR) return [p, ...l];
    const small = o => this.age(o) < 16,
      heads = [p, ...l].filter(o => !small(o)).sort((a, b) => a.born - b.born);
    return !small(p) && (heads.indexOf(p) < 2 || l.some(o => small(o) && o.parents.includes(p.id)))
      ? [p, ...l.filter(o => small(o) || o.id === p.partner || this.age(o) > 62)]
      : [p];
  }
  // A child of such a family, who does not go anywhere without them.
  minded(p) {
    return !!p.flock && this.age(p) < 16 && this.at(p.home).some(o => o.flock?.id === p.flock.id && this.age(o) >= 16); // prettier-ignore
  }
  // Somebody is gone for a reason that lies elsewhere: 'dead', or away for good, with whoever why says or by the road.
  // How many of a place lie ill, 0 to 1; and somebody has brought it there.
  ails(id) {
    const n = this.s.places[id].sick;
    return n ? 0.06 + 0.24 * Math.sin((Math.PI * clamp(n, 0, 24)) / 25) : 0;
  }
  catches(id, from) {
    const q = this.s.places[id];
    if (q.sick || q.safe > this.day || !this.at(id).length) return false;
    q.sick = 12 + Math.floor(this.#r('places') * 8);
    q.why.sick = this.#log('sickness', { place: id, brought: true, from }, [], 2);
    return true;
  }
  parts(p, why, how = 'violence') {
    if (why === 'dead')
      return void this.#die(
        p,
        { illness: 'sickness', cold: 'sickness', hunger: 'hunger' }[how] ?? 'violence',
      );
    // with robbers, in the wild or under arms one is by oneself
    const all = KEPT.has(why) ? [p] : this.family(p);
    if (!KEPT.has(why)) this.tells?.leaves(p, p.home, why, all);
    this.#log('left', { place: p.home, who: all.map(o => o.id), n: all.length }, [], 0);
    for (const o of all) this.#gives(o);
  }
  // Somebody comes to live in a place, now, from outside this country: one of its own again (o.id), or somebody new. o: { name, age, kind, bold, hues, folk, own
  // (self), partner, parents: ids here }. Null where nobody lives any more.
  takes(place, o) {
    const { s } = this,
      q = s.places[place],
      { living } = { living: i => s.people[i] && !s.people[i].dead };
    if (!q?.folk || this.kept[place] || !this.at(place).length || living(o.id)) return null;
    const p = this.#person(
      place,
      q.folk,
      o.age,
      (o.parents ?? []).filter(i => i in s.people || i in s.gone),
    );
    if (o.id !== undefined) {
      delete s.people[p.id];
      delete s.gone[o.id];
      s.people[(p.id = +o.id)] = p;
    }
    // a copy: what the book says of them stays as it was when they came, and is not theirs to change
    Object.assign(p, structuredClone(o.own), {
      name: o.name ?? p.name,
      kind: o.kind ?? p.kind,
      bold: o.bold ?? p.bold,
      hues: o.hues ?? p.hues,
    });
    if (!s.folks[p.folk] || s.folks[p.folk].gone) p.folk = q.folk;
    // whoever they were married to is so still, unless there has been somebody else since
    const w = s.people[o.partner];
    if (w && !w.dead && !w.partner && w.home === place) ((w.partner = p.id), (p.partner = w.id));
    this.#log('came home', { place, who: [p.id] }, [], 0);
    return p;
  }
  // What goes with somebody, and only this country understands: what they were good at, and what they held against whom.
  self(p) {
    const { greed, faith, knack, grudge, grows, folk, esteem } = p;
    return { greed, faith, knack, grudge: { ...grudge }, grows, folk, esteem };
  }
  // Somebody goes out of this country altogether.
  #gives(p) {
    const { s } = this;
    this.#lets(p);
    if (s.people[p.partner]) s.people[p.partner].partner = null;
    if (s.folks[p.folk]?.leader === p.id) s.folks[p.folk].leader = null;
    s.gone[p.id] = { name: p.name, folk: p.folk, born: Math.round(p.born), dead: null };
    delete s.people[p.id];
  }
  // A place that somebody else looks after: wounds close, and it wants for nothing here.
  #rest(id, all) {
    const q = this.s.places[id];
    if (!this.books[id]) q.hunger = 0;
    q.unrest = q.sick = 0;
    for (const p of all) p.health = Math.min(1, p.health + 0.03);
  }
  // Who lives in a place that somebody else looks after, from now on: [{ id, name, born, job, partner, parents, ... }]. Whoever is not in it is gone.
  tended(id, people) {
    const { s } = this,
      q = s.places[id],
      stay = new Set(people.map(p => p.id));
    this.kept[id] = true;
    q.count = null;
    q.folk ??= this.set.places[id].folk;
    q.left = null;
    for (const p of this.at(id))
      if (!stay.has(p.id)) {
        this.#lets(p);
        s.gone[p.id] = { name: p.name, folk: p.folk, born: Math.round(p.born), dead: null };
        delete s.people[p.id];
      }
    for (const o of people) {
      const p = (s.people[o.id] ??= {
        folk: q.folk,
        knack: 'grain',
        faith: 0.5,
        health: 1,
        esteem: 0.2,
        grudge: {},
        away: null,
      });
      if (p.dead) continue;
      const { job } = p;
      Object.assign(p, o, { home: id });
      if (p.away !== null && job) p.job = job; // whoever is on the road finishes what they set out for
    }
    const lead = people.find(p => p.job === 'leader'),
      F = s.folks[q.folk];
    if (lead && F.leader !== lead.id) {
      const was = s.people[F.leader];
      if (was?.job === 'leader') was.job = 'idle';
      F.leader = lead.id;
    }
  }
  // Out of whatever party or post they were in.
  #lets(p) {
    const { s } = this;
    if (typeof p.away === 'string') s.roads[p.away].post = s.roads[p.away].post.filter(i => i !== p.id);
    for (const c of s.parties) if (c.who.includes(p.id)) c.who = c.who.filter(i => i !== p.id);
    for (const c of s.parties) if (!c.who.length && c.coin > 0) this.#found(c);
    s.parties = s.parties.filter(c => c.who.length);
  }
  // Nobody is left of a party. What coin they had is found sooner or later, and spent where people live nearest to there.
  #found(c) {
    const { s, set } = this,
      [x, z] = c.P ?? set.places[c.to]?.at ?? set.places[c.from].at,
      far = id => Math.hypot(set.places[id].at[0] - x, set.places[id].at[1] - z),
      l = Object.keys(s.places).filter(id => id !== set.mouth && s.places[id].folk);
    if (l.length) s.places[l.reduce((a, o) => (far(o) < far(a) ? o : a))].coin += c.coin;
    c.coin = 0;
  }
  // Iron is not made here any more: it is taken out of what others left. When one ruin gives out the next is opened, and some people mind.
  #dig(id, n) {
    const { s } = this,
      q = s.places[id],
      at = this.set.places[id].at,
      open = Object.entries(this.set.ruins ?? {})
        .filter(([r]) => s.ruins[r].iron > 0)
        .sort(
          (a, b) =>
            Math.hypot(a[1].at[0] - at[0], a[1].at[1] - at[1]) -
            Math.hypot(b[1].at[0] - at[0], b[1].at[1] - at[1]),
        )[0];
    if (!open) {
      q.stock.tools += n * 0.15;
      return;
    }
    const [r] = open,
      R = s.ruins[r];
    q.dig = r;
    if (!R.dug) R.why = this.#log('ruin opened', { ruin: r, place: id, folk: q.folk }, [q.why.dig], 2);
    const t = n * (this.set.places[id].forge ?? 0.6);
    R.dug += t;
    R.iron -= t;
    q.stock.tools += t;
    if (R.iron <= 0) q.why.dig = this.#log('ruin empty', { ruin: r, place: id }, [R.why], 2);
  }
  #empty(id, causes = []) {
    const { s } = this,
      q = s.places[id];
    if (!q.folk) return;
    const f = q.folk;
    q.folk = null;
    q.left = this.books[id]?.().again?.last ?? this.day;
    q.unrest = q.hunger = q.sick = 0;
    this.#log(
      'abandoned',
      { place: id, folk: f },
      [...causes, q.why.leaving, q.why.hunger, q.why.trade, q.why.sick, q.why.taken],
      3,
    );
    if (s.folks[f].leader && !this.folk(f).length) s.folks[f].leader = null;
    q.why = {};
  }
  // Who does what: whatever is worth most here, or is wanted where it can be carried to.
  #work(id, first) {
    const { s } = this,
      q = s.places[id],
      P = this.set.places[id],
      hands = this.at(id).filter(p => this.age(p) >= 14 && (!p.away || first) && p.job !== 'leader'),
      F = this.def(q.folk);
    for (const p of hands) if (p.job === 'child') p.job = 'idle';
    const reach = {};
    for (const o in q.know)
      if (this.open(id, o)) for (const g of WORTH) reach[g] = Math.max(reach[g] ?? 0, q.know[o][g]);
    const k = this.season,
      w = {
        grain: GIVES.grain * P.soil * 1.1 * Math.min(1, s.sky.rain),
        timber: GIVES.timber * P.woods * q.woods,
        tools: GIVES.tools * (P.forge ?? 0.6),
        cures: GIVES.cures * P.herbs * q.woods,
      },
      prices = this.#prices(id),
      worth = g => {
        const near = prices[g] / GOODS[g],
          far = (reach[g] ?? 0) / GOODS[g];
        return (
          GOODS[g] *
          w[g] *
          Math.max(near, Math.min(far * 0.62, near * 4)) *
          (g === 'timber' ? 1 - 0.7 * (F.wants.wood ?? 0) : 1)
        );
      };
    const fear = this.#fear(q.folk),
      guards = Math.round(
        clamp(hands.length * (0.05 + 0.24 * fear) * (0.6 + (F.wants.rule ?? 0.3)), 0, hands.length * 0.34),
      ),
      carts = hands.length > 5 ? (hands.length > 13 ? 2 : 1) : 0;
    const fill = (job, n, by) => {
      const have = hands.filter(p => p.job === job && !p.away),
        spare = hands
          .filter(p => p.job !== job && !p.away && !['guard', 'merchant'].includes(p.job))
          .sort((a, b) => by(b) - by(a)),
        all = hands.filter(p => p.job === job).length;
      for (let i = all; i < n && spare.length; i++) spare.shift().job = job;
      for (let i = all; i > n && have.length; i--) have.pop().job = 'idle';
    };
    fill('guard', guards, p => p.bold - (this.age(p) > 50 ? 1 : 0));
    fill('merchant', carts, p => p.greed + 0.4 * p.bold - (this.age(p) > 58 ? 1 : 0));
    const free = hands.filter(p => !['guard', 'merchant'].includes(p.job) && !p.away),
      n = {};
    for (const g of WORTH) n[g] = free.filter(p => p.job === WORK[g]).length;
    const val = g =>
      worth(g) /
      (1 + (g === 'grain' ? 0.25 * Math.max(0, n.grain - (P.fields ?? 12)) + 0.02 * n.grain : 0.32 * n[g]));
    let moves = first ? 40 : 2;
    for (const p of free)
      if (p.job === 'idle') {
        const g = WORTH.reduce((a, b) => (val(b) > val(a) ? b : a));
        p.job = WORK[g];
        n[g]++;
      }
    while (moves-- > 0) {
      const best = WORTH.reduce((a, b) => (val(b) > val(a) ? b : a)),
        worst = WORTH.filter(g => n[g] > 0).reduce((a, b) => (val(b) < val(a) ? b : a), best);
      if (val(best) < val(worst) * 1.35 || best === worst) break;
      const p = free.find(p => p.job === WORK[worst]);
      if (!p) break;
      p.job = WORK[best];
      n[best]++;
      n[worst]--;
    }
    if (k === 0 && this.day % YEAR < 4) q.why.trade = null;
  }
  open(a, b) {
    const f = this.s.places[a]?.folk,
      g = this.s.places[b]?.folk;
    return (
      !!f &&
      (b === this.set.mouth || (!!g && !(this.s.folks[g].shut[f] || this.s.folks[f].shut[g]))) &&
      !!this.way(a, b, f)
    );
  }
  #fear(f) {
    const F = this.s.folks[f];
    let v = 0;
    for (const o in F.regard) if (this.holds(o).length && !this.calm(o, f)) v = Math.max(v, -F.regard[o]);
    return clamp(v + 0.3 * F.weary, 0, 1);
  }

  // ---------------------------------------------------------------- lives
  #lives() {
    const { s } = this;
    for (const p of this.living()) {
      if (this.kept[p.home]) continue;
      const a = this.age(p),
        q = s.places[p.home],
        kin = this.kin(p),
        old =
          kin !== 'human'
            ? 0.000006
            : a > 48
              ? 0.0000022 * Math.exp((a - 48) * 0.24) * 12
              : a < 3
                ? 0.0004
                : 0.00004;
      if (this.#r('lives') < old || (p.health < 0.12 && this.#r('lives') < 0.1)) {
        if (q?.count > 0 && p.health >= 0.3) q.count--; // of age, or by mishap: the book reckons with that already
        this.#die(p, p.health < 0.3 ? (q?.sick ? 'sickness' : 'hunger') : a > 48 ? 'age' : 'mishap', [
          p.health < 0.3 ? (q?.sick ? q.why.sick : q?.why.hunger) : null,
        ]);
        continue;
      }
      if (p.away || a < 17 || kin !== 'human') continue;
      if (!p.partner && a < 60 && this.#r('lives') < 0.02) {
        const o = this.here(p.home).find(
          o =>
            o !== p &&
            !o.partner &&
            Math.abs(this.age(o) - a) < 13 &&
            this.age(o) > 17 &&
            this.kin(o) === 'human' &&
            !o.parents.includes(p.id) &&
            !p.parents.includes(o.id) &&
            !o.parents.some(x => p.parents.includes(x)),
        );
        if (o) {
          o.partner = p.id;
          p.partner = o.id;
          this.#log('married', { who: [p.id, o.id], place: p.home }, [], 0);
        }
      }
      const o = s.people[p.partner];
      if (
        o &&
        p.id < o.id &&
        !this.books[p.home] &&
        !o.dead &&
        o.home === p.home &&
        !o.away &&
        a < 43 &&
        this.age(o) < 43 &&
        q.hunger < 0.12 &&
        this.days(p.home) > 9 &&
        this.at(p.home).length < (this.set.places[p.home].room ?? 24) &&
        this.#r('lives') < 0.0036
      ) {
        const c = this.#person(p.home, this.#r('lives') < 0.5 ? p.folk : o.folk, 0, [p.id, o.id]);
        this.#log('born', { who: [c.id, p.id, o.id], place: p.home }, [], 0);
      }
      p.esteem = clamp(p.esteem + (p.job === 'leader' ? -0.006 * q.hunger : 0.00006 * (0.5 + p.kind)), 0, 2);
    }
  }
  #die(p, of, causes = [], at = null, by) {
    const { s } = this;
    if (p.dead) return;
    p.dead = this.day;
    this.tells?.dies(p, of, by);
    const led = Object.keys(s.folks).find(f => s.folks[f].leader === p.id),
      q = s.places[p.home],
      e = this.#log(
        'died',
        { who: [p.id], of, by, place: p.home, at, led },
        causes,
        led ? 3 : of === 'age' || of === 'mishap' ? 0 : 1,
      );
    if (q && !at) q.graves++;
    if (s.people[p.partner]) s.people[p.partner].partner = null;
    if (typeof p.away === 'string') {
      const r = s.roads[p.away];
      r.post = r.post.filter(i => i !== p.id);
    }
    for (const c of s.parties) if (c.who.includes(p.id)) c.who = c.who.filter(i => i !== p.id);
    if (led) this.#fall(led, e, of === 'violence');
    if (this.kept[p.home]) this.onDie?.(p, of, by, e);
    return e;
  }
  // The one who spoke for a people is gone. Once, and another steps up, though not everyone may agree who. Again and again, and there is
  // soon no people left to speak for: whoever is strongest near by takes what they can, or someone nobody had heard of does.
  #fall(f, e, violent) {
    const { s } = this,
      F = s.folks[f];
    F.leader = null;
    F.shaken = (F.shaken ?? 0) + (violent ? 1 : 0.2);
    const able = this.folk(f).filter(p => this.age(p) > 20),
      mine = this.holds(f);
    if (!mine.length) return this.#choose(f, [e]);
    if (F.shaken > 2.6 || able.length < 2) return this.#apart(f, e);
    this.#choose(f, [e]);
    const n = this.leader(f),
      rival = able
        .filter(p => p !== n && p.bold + p.greed > 0.9)
        .sort((a, b) => b.bold + b.esteem - a.bold - a.esteem)[0];
    if (
      !n ||
      !rival ||
      (!violent && this.#r('peoples') > 0.12) ||
      (violent && F.shaken < 1.5 && this.#r('peoples') > 0.45)
    )
      return;
    if (rival.home !== n.home && s.places[rival.home]?.folk === f)
      this.#rise(rival, rival.home, f, e, 'broke away');
    else if (violent) {
      const l = able.filter(p => p.home === n.home && !p.away && p.bold > 0.5).slice(0, 6),
        k = this.#log('feud', { folk: f, place: n.home, who: [n.id, rival.id] }, [e], 2);
      F.weary += 0.2;
      for (const p of l)
        if (this.#r('peoples') < 0.4) {
          p.health -= 0.3 + 0.6 * this.#r('peoples');
          if (p.health < 0.1 && p !== n) this.#die(p, 'violence', [k], 'fight');
          else p.health = Math.max(0.15, p.health);
        }
    }
  }
  #rise(p, place, from, e, kind) {
    // someone and a place become a people of their own
    const { s } = this,
      id = 'm' + s.next++,
      old = this.def(from),
      F = (s.folks[id] = {
        leader: null,
        regard: {},
        shut: {},
        truce: {},
        why: {},
        weary: 0,
        since: this.day,
      });
    s.made[id] = {
      name: `${p.name}'s people`,
      from,
      chooses: this.#one('peoples', ['strength', 'esteem']),
      kin: old.kin,
      names: old.names,
      wants: { ...old.wants, rule: clamp((old.wants.rule ?? 0) + p.bold - 0.4, 0, 1) },
      colour: Math.floor(this.#r('peoples') * 1e6),
      regard: {},
    };
    for (const o in s.folks)
      if (o !== id) {
        F.regard[o] = o === from ? -0.45 : (s.folks[from].regard[o] ?? 0) * 0.5;
        s.folks[o].regard[id] = o === from ? -0.5 : -0.1;
        if (o === from) {
          F.why[o] = e;
          s.folks[o].why[id] = e;
        }
      }
    const q = s.places[place];
    q.folk = id;
    q.unrest = 0;
    for (const o of this.at(place))
      if (o.folk === from && (o === p || kind !== 'broke away' || this.#r('peoples') < 0.75)) o.folk = id;
    const k = this.#log(kind, { folk: id, against: from, place, who: [p.id] }, [e], 3);
    q.why.taken = k;
    p.job = 'leader';
    F.leader = p.id;
    if (p.away) this.#fetch(p);
    return id;
  }
  #fetch(p) {
    const { s } = this;
    for (const r of Object.values(s.roads)) r.post = r.post.filter(i => i !== p.id);
    for (const c of s.parties) c.who = c.who.filter(i => i !== p.id);
    p.away = null;
  }
  #apart(f, e) {
    const { s } = this,
      k = this.#log('fell apart', { folk: f, place: this.holds(f)[0] }, [e], 3);
    s.folks[f].gone = this.day;
    s.folks[f].leader = null;
    for (const r of Object.values(s.roads))
      if (r.holder === f) {
        r.holder = null;
        r.toll = 0;
        for (const i of r.post) s.people[i].away = null;
        r.post = [];
      }
    for (const id of this.holds(f)) {
      const here = this.at(id)
          .filter(p => p.folk === f && this.age(p) > 18)
          .sort((a, b) => b.bold + b.greed * 0.5 - a.bold - a.greed * 0.5),
        near = Object.keys(s.folks)
          .filter(
            o =>
              o !== f &&
              !s.folks[o].gone &&
              !this.def(o).wants.apart &&
              s.folks[o].leader &&
              this.holds(o).some(h => this.way(h, id, o, true)),
          )
          .sort((a, b) => this.might(this.folk(b)) - this.might(this.folk(a)))[0];
      if (near && (this.#r('peoples') < 0.45 || !here.length || Object.keys(s.folks).length > 14)) {
        const q = s.places[id];
        q.folk = near;
        q.unrest = 0.3;
        q.why.taken = this.#log(
          'taken',
          {
            place: id,
            from: this.holds(near)[0],
            folk: near,
            against: f,
            won: near,
            who: [s.folks[near].leader],
          },
          [k],
          3,
        );
        for (const p of this.here(this.holds(near).find(h => h !== id) ?? id)
          .filter(p => p.job === 'guard' && p.folk === near)
          .slice(0, 3))
          p.home = id;
      } else if (here.length) this.#rise(here[0], id, f, k, 'took over');
    }
    for (const p of this.folk(f))
      if (s.places[p.home]?.folk && this.#r('peoples') < 0.5) p.folk = s.places[p.home].folk;
  }
  // ---------------------------------------------------------------- the one who plays
  // What a people thinks of the stranger, -1 to 1. Below about -0.35 they do not talk, they reach for what is at hand.
  // What a people thinks of whoever is playing: what they have seen for themselves, who else that is friends with, and what the greater powers say (standing.js).
  own(f) {
    return this.s.you[f] ?? this.def(f)?.you ?? 0;
  }
  you(f) {
    const v = this.own(f);
    if (!bearing.of) return v;
    const r = this.s.folks[f]?.regard;
    let w = v + bearing.of.sway(this.def(f));
    if (r)
      for (const o in r) if (r[o] < -0.25 && this.s.you[o] > 0.2) w += r[o] * (this.s.you[o] - 0.2) * 1.1;
    return clamp(w, -1, 1);
  }
  wrong(f, by) {
    if (this.def(f)) {
      this.s.you[f] = clamp(this.own(f) + by, -1, 1);
      bearing.of?.done(this.def(f), by);
    }
  }
  // The stranger has hurt someone. Returns true if they will not get up. Nobody is safe from this, whoever they are.
  strike(p, hurt) {
    const fresh = p.health;
    if (bearing.of && fresh > 0 && p.job !== 'guard' && this.you(p.folk) > -0.4)
      bearing.of.wicked(p.health - hurt <= 0.05 ? 0.22 : 0.05);
    p.health -= hurt;
    if (this.kept[p.home] && fresh > 0) this.onStruck?.(p);
    this.tells?.hurt(p, hurt, p.health <= 0.05);
    this.wrong(p.folk, fresh > 0 ? -0.22 : 0);
    if (p.health > 0.05) return false;
    const f = p.folk,
      led = this.leader(f) === p;
    this.wrong(f, led ? -1 : -0.4);
    for (const o in this.s.folks)
      if (o !== f && (this.s.folks[o].regard[f] ?? 0) < -0.35) this.wrong(o, led ? 0.4 : 0.1);
    this.#die(p, 'violence', [], null, 'you');
    return true;
  }
  take(g, n, place) {
    const q = this.s.places[place],
      k = Math.min(n, q.stock[g]);
    q.stock[g] -= k;
    return k;
  }
  // Each people has its own way of finding who speaks for it, so it matters who dies.
  #choose(f, causes) {
    if (this.s.folks[f].gone) return;
    const { s } = this,
      by = this.def(f).chooses,
      l = this.folk(f).filter(
        p => this.age(p) > 21 && (this.age(p) < 72 || this.kin(p) !== 'human') && s.places[p.home],
      ),
      score = p =>
        by === 'strength'
          ? p.bold * 1.3 + p.greed * 0.4 + p.esteem * 0.4
          : by === 'age'
            ? this.age(p) / 60 + p.faith * 0.7 + p.esteem * 0.3
            : p.esteem + p.kind * 0.7 + (s.places[p.home].folk === f ? 0.1 : 0),
      was = s.people[s.folks[f].leader];
    if (was && !was.dead) was.job = 'idle';
    if (!l.length) {
      s.folks[f].leader = null;
      return;
    }
    const n = l.reduce((a, b) => (score(b) > score(a) ? b : a));
    if (typeof n.away === 'string') {
      const r = s.roads[n.away];
      r.post = r.post.filter(i => i !== n.id);
      n.away = null;
    }
    n.job = 'leader';
    s.folks[f].leader = n.id;
    if (causes.length || this.day) this.#log('leads', { who: [n.id], folk: f, place: n.home }, causes, 3);
  }
  leader(f) {
    return this.s.people[this.s.folks[f].leader];
  }
  #regard(a, b, by, why) {
    if (!a || !b || a === b || !this.s.folks[a] || !this.s.folks[b]) return;
    const F = this.s.folks[a];
    F.regard[b] = clamp(F.regard[b] + by, -1, 1);
    if (by < -0.04 && why) F.why[b] = why;
    if (by < 0) F.truce[b] = F.truce[b] > this.day && by > -0.08 ? F.truce[b] : 0;
  }
  #hurt(l, hard, why, by, soft) {
    // some are cut about, some do not get up
    const { s } = this,
      dead = [];
    for (const p of [...l])
      if (this.#r('fights') < hard * (soft && p.home ? 0.3 : 1)) {
        p.health -= 0.2 + this.#r('fights') * 0.75;
        if (p.health <= 0.08) dead.push(p);
        else p.health = Math.max(0.1, p.health);
      }
    for (const p of dead) {
      const e = this.#die(p, 'violence', [why], s.places[p.home] ? 'fight' : null);
      this.#regard(p.folk, by, -0.07, e);
      for (const k of this.living())
        if (k.partner === p.id || k.parents.includes(p.id) || p.parents.includes(k.id) || p.partner === k.id)
          k.grudge[by] = (k.grudge[by] ?? 0) + 1;
      if (s.places[p.home]) s.places[p.home].graves++;
    }
    return dead;
  }

  // ---------------------------------------------------------------- on the road
  #send(kind, from, to, who, o = {}, causes = [], force = false) {
    if (!who.length) return null;
    const { s } = this,
      folk = who[0].folk,
      path = this.way(from, to, folk, force, kind === 'trade' || kind === 'aid' ? who[0] : null);
    if (!path) return null;
    for (const p of who) {
      if (typeof p.away === 'string') {
        const r = s.roads[p.away];
        r.post = r.post.filter(i => i !== p.id);
      }
    }
    const c = {
      id: s.next++,
      kind,
      folk,
      from,
      to,
      at: from,
      path,
      leg: 0,
      gone: 0,
      pace: kind === 'raid' || kind === 'war' ? 125 : 105,
      who: who.map(p => p.id),
      load: {},
      coin: 0,
      why: causes.filter(Boolean),
      news: Object.keys(s.places[from]?.heard ?? {}),
      wait: 0,
      ...o,
    };
    for (const p of who) p.away = c.id;
    if (from === this.set.mouth) this.#paid(-c.coin); // what newcomers bring comes from there
    s.parties.push(c);
    return c;
  }
  #home(c) {
    const { s } = this,
      h = s.places[c.from];
    if (h) this.perils.tells(c);
    if (!c.who.length && c.coin > 0) this.#found(c);
    for (const i of c.who) {
      const p = s.people[i];
      if (p.away === c.id) p.away = null;
    }
    if (c.watch) this.perils.ends(c);
    s.parties = s.parties.filter(q => q !== c);
  }
  #back(c) {
    if (c.free) {
      c.homeward = true;
      c.goal = c.out ?? this.set.places[c.from].at;
      return;
    }
    const h = c.from,
      f = c.folk,
      { s } = this;
    c.path =
      this.way(c.at, h, f, true, c.kind === 'trade' || c.kind === 'aid' ? s.people[c.who[0]] : null) ??
      this.way(c.at, h, f) ??
      null;
    if (!c.path) {
      c.wait = 6;
      c.path = [];
    }
    c.leg = 0;
    c.gone = 0;
    c.to = h;
    c.homeward = true;
  }
  #move(c) {
    if (c.free) return this.#wander(c);
    const { s } = this;
    if (!c.who.length) {
      if (WORTH.some(g => c.load[g] > 1)) this.#mark('wreck', this.#spot(c), c.last);
      return this.#home(c);
    }
    if (c.wait > 0) {
      c.wait--;
      return;
    }
    const L = c.path[c.leg];
    if (!L) return c.at === c.to ? this.#arrive(c) : this.#back(c);
    const w = this.ways.get(L.road),
      r = s.roads[L.road],
      was = c.gone;
    c.gone += c.pace;
    if (w.crossing && was < w.long * 0.45 && c.gone >= w.long * 0.45) {
      // at the water
      if (this.stopped(L.road)) {
        c.gone = was;
        const back = c.gone,
          alt = this.way(c.at, c.to, c.folk);
        if (alt && alt[0].road !== L.road) {
          c.path = alt;
          c.leg = 0;
          c.gone = 0;
        } else if ((c.held = (c.held ?? 0) + 1) > 30) {
          c.held = 0;
          c.gone = back;
          this.#turned(c, r.why ?? s.sky.why);
        } else c.wait = 5;
        return;
      }
      if (r.holder && r.holder !== c.folk && r.post.length) {
        const H = r.holder,
          rg = s.folks[H].regard[c.folk],
          hot = c.kind === 'war' || c.kind === 'raid';
        if ((hot && !this.calm(H, c.folk)) || (rg < -0.55 && !this.calm(H, c.folk) && !c.homeward)) {
          if (hot) {
            if (
              !this.#clash(
                c,
                r.post.map(i => s.people[i]),
                L.road,
              )
            )
              return;
          } else return this.#turned(c, s.folks[H].why[c.folk]);
        } else if (r.toll && ['trade', 'aid'].includes(c.kind)) {
          const v = sum(WORTH, g => (c.load[g] ?? 0) * GOODS[g]),
            t = v * r.toll,
            h = this.holds(H)[0];
          let owed = t;
          if (c.coin > 0) {
            const paid = Math.min(c.coin, owed);
            c.coin -= paid;
            owed -= paid;
            if (h) s.places[h].coin += paid;
          }
          if (owed > 0)
            for (const g of WORTH)
              if (c.load[g] > 0) {
                const n = Math.min(c.load[g], owed / GOODS[g]);
                c.load[g] -= n;
                owed -= n * GOODS[g];
                if (h) s.places[h].stock[g] += n;
                break;
              }
          r.took = (r.took ?? 0) + t;
          this.#regard(c.folk, H, -0.007 * (0.5 + (this.def(c.folk).wants.free ?? 0)), r.whyHeld);
        }
      }
    }
    if (c.kind === 'raid' || c.kind === 'war' || c.kind === 'patrol' || c.kind === 'band')
      for (const o of [...s.parties])
        if (o !== c && o.folk !== c.folk && o.path[o.leg]?.road === L.road && !this.calm(c.folk, o.folk)) {
          const back = o.path[o.leg].to !== L.to,
            there = back ? w.long - o.gone : o.gone;
          if (
            Math.abs(there - c.gone) < c.pace * 1.1 &&
            ((s.folks[c.folk].regard[o.folk] ?? 0) < (c.kind === 'band' ? -0.2 : -0.45) ||
              o.kind === 'raid') &&
            !o.met
          ) {
            o.met = this.day;
            if (
              !this.#clash(
                c,
                o.who.map(i => s.people[i]),
                L.road,
                o,
              )
            )
              return;
          }
        }
    if (c.gone >= w.long) {
      c.at = L.to;
      if (!c.ways?.includes(L.road)) (c.ways ??= []).push(L.road);
      c.leg++;
      c.gone = 0;
      if (c.leg >= c.path.length) this.#arrive(c);
    }
  }
  // ---------------------------------------------------------------- out in the open
  // A few people out looking: for scrap, for game, for whoever is out there. They go from place to place for a day or three, and whom they
  // meet nobody has planned. Two bands that see each other walk up to each other, and what follows depends on what lies between their peoples.
  #band(f) {
    const { s, set } = this,
      out = s.parties.filter(c => c.kind === 'band' && c.folk === f).length;
    for (const id of this.holds(f)) {
      const men = this.fighters(id).filter(p => p.folk === f && p.job !== 'leader' && p.health > 0.7),
        q = s.places[id];
      if (q.hunger > 0.05 || (q.stock.grain && this.days(id) < 16)) continue;
      const wary = this.wary(id);
      if (out > 1 || men.length < 3 || this.#r('roads') > (out ? 0.03 : 0.16) * (1 - 0.7 * wary)) continue;
      const l = this.#last(men.sort((a, b) => ((a.id * 7 + this.day) % 11) - ((b.id * 7 + this.day) % 11))),
        free = l.filter(p => !this.small(p)).length,
        many = Math.min(men.length - 1, 2 + Math.floor(this.#r('roads') * 4) + Math.round(2 * wary)),
        who = l.slice(0, free > 1 ? Math.min(many, free) : many);
      if (!set.roam) {
        const to = this.#one(
          'roads',
          Object.keys(s.places).filter(o => o !== id),
        );
        this.#send('band', id, to, who);
        return;
      }
      const at = set.places[id].at,
        all = set.roam.spots.filter(q => Math.hypot(q[0] - at[0], q[1] - at[1]) < 1700),
        // where somebody fell lately they do not go, if there is anywhere else
        safe = all.filter(q => this.perils.fears(who[0], q) < 0.25),
        near = safe.length ? safe : all,
        stops = Array.from({ length: 2 + Math.floor(this.#r('roads') * 3) }, () =>
          this.#one('roads', near),
        ).filter(Boolean);
      if (!stops.length) continue;
      this.#roams('band', id, who, stops);
      return;
    }
  }
  // A party that leaves the roads and goes from one spot to the next, and home. Where a land has no such spots they go along a road and back.
  #roams(kind, id, who, stops, causes = [], o = {}) {
    const { s, set } = this,
      at = set.places[id].at;
    if (!set.roam) {
      const near = Object.keys(s.places).filter(
          q => q !== id && set.places[q].at && this.way(id, q, who[0].folk),
        ),
        far = q => Math.hypot(set.places[q].at[0] - stops[0][0], set.places[q].at[1] - stops[0][1]);
      return near.length
        ? this.#send(
            kind,
            id,
            near.reduce((a, q) => (far(q) < far(a) ? q : a)),
            who,
            { ...o, went: who.length },
            causes,
          )
        : null;
    }
    const c = {
      id: s.next++,
      kind,
      free: true,
      folk: who[0].folk,
      from: id,
      to: id,
      at: id,
      path: [],
      leg: 0,
      gone: 0,
      pace: 105,
      who: who.map(p => p.id),
      load: {},
      coin: 0,
      why: causes.filter(Boolean),
      news: Object.keys(s.places[id].heard),
      wait: 0,
      P: [...at],
      Q: [...at],
      goal: stops.shift(),
      stops,
      met: {},
      ...o,
      ...(o.watch && { went: who.length }),
    };
    for (const p of who) p.away = c.id;
    s.parties.push(c);
    return c;
  }
  #wander(c) {
    const { s } = this,
      who = c.who.map(i => s.people[i]).filter(p => p && !p.dead);
    c.P = c.Q;
    if (!who.length || (c.out && this.day - c.since > 12)) return this.#gone(c);
    if (c.meet) {
      const m = c.meet,
        o = s.parties.find(q => q.id === m.id);
      c.meet = null;
      if (o) {
        if (o.meet?.id === c.id) o.meet = null;
        if (o.free) {
          o.P = o.Q;
        }
        if (m.fight) {
          const ok = this.#clash(
            c,
            o.who.map(i => s.people[i]),
            null,
            o,
          );
          if (ok && who.filter(p => !p.dead && p.health > 0.5).length < 2) this.#back(c);
          c.Q = [...c.P];
          if (o.free) o.Q = [...o.P];
          o.stood = c.stood = s.hour;
          return;
        }
        const h = s.places[c.from],
          g = s.places[o.from];
        if (h && g)
          for (const [a, b] of [
            [c, o],
            [o, c],
          ])
            a.news = [...new Set([...a.news, ...b.news.slice(-8)])];
        if (h && g) {
          const [a, b] = [c, o].map(x => x.who.map(i => s.people[i]));
          this.perils.warns(a, b);
          this.perils.warns(b, a);
        }
        this.#regard(c.folk, o.folk, 0.012);
        this.#regard(o.folk, c.folk, 0.012);
        this.#log('met', { folk: c.folk, with: o.folk, who: [c.who[0], o.who[0]], at: [...c.P] }, [], 0);
        c.rest = 1;
        if (o.free) o.rest = 1;
        return;
      }
    }
    if (c.stood === s.hour) return;
    const here = c.P;
    if (!c.homeward || c.who.length > 1)
      for (const o of s.parties) {
        if (o === c || o.folk === c.folk || !o.who.length || o.meet || (c.met[o.id] ?? -9) > this.day - 1)
          continue;
        const q = o.free ? o.Q : this.#spot(o),
          d = Math.hypot(q[0] - here[0], q[1] - here[1]);
        if (d > 190) continue;
        c.met[o.id] = this.day;
        if (!o.free && this.#r('roads') < 0.6) continue;
        if (o.met && typeof o.met === 'object') o.met[c.id] = this.day;
        const A = s.folks[c.folk],
          rg = Math.min(A.regard[o.folk] ?? 0, s.folks[o.folk]?.regard[c.folk] ?? 0),
          us = this.might(who),
          them = this.might(o.who.map(i => s.people[i])),
          goods = WORTH.some(g => o.load?.[g] > 2);
        const foul =
          !this.calm(c.folk, o.folk) &&
          (!(c.watch || o.watch) || this.perils.after(c, o)) && // whoever looks after a road robs nobody's cart
          (o.kind === 'raid' ||
            o.kind === 'war' ||
            rg < -0.18 ||
            this.#r('roads') < 0.18 + (goods ? 0.25 * (this.leader(c.folk)?.greed ?? 0.5) : 0) - rg * 0.3);
        if (foul && us < them * 0.55) {
          const k = 105 / (d || 1);
          c.Q = this.#round(here[0] - (q[0] - here[0]) * k, here[1] - (q[1] - here[1]) * k);
          return this.#back(c);
        } // outnumbered, and they know it
        let at;
        if (o.free) {
          at = [(here[0] + q[0]) / 2, (here[1] + q[1]) / 2];
          o.P = o.Q;
          const k = 1.6 / (d || 1),
            vx = (q[0] - here[0]) * k,
            vz = (q[1] - here[1]) * k;
          o.Q = [at[0] + vx, at[1] + vz];
          at = [at[0] - vx, at[1] - vz];
          o.stood = s.hour;
          o.meet = { id: c.id, fight: foul };
        } else {
          const w = this.along(o, (s.hour + 1) / HOURS);
          at = [w.x + 2.5, w.z];
        }
        c.Q = at;
        c.meet = { id: o.id, fight: foul };
        return;
      }
    if (c.rest > 0) {
      c.rest--;
      return;
    }
    const gx = c.goal[0] - here[0],
      gz = c.goal[1] - here[1],
      far = Math.hypot(gx, gz);
    if (far < 12) {
      if (c.homeward) {
        if (c.out) return this.#gone(c);
        this.#hear(c.from);
        for (const i of c.news) if (this.event(+i)) s.places[c.from].heard[i] ??= this.day;
        for (const g of WORTH) s.places[c.from].stock[g] += c.load[g] ?? 0;
        return this.#home(c);
      }
      c.rest = (c.watch ? 14 : 1) + Math.floor(this.#r('roads') * 4);
      c.load.tools = (c.load.tools ?? 0) + this.#r('roads') * 0.4;
      if (c.stops.length) c.goal = c.stops.shift();
      else this.#back(c);
      return;
    }
    const k = Math.min(1, c.pace / far),
      a = Math.atan2(gz, gx) + stray(c.id, s.hour, far, c.pace);
    c.Q = this.#round(
      here[0] + Math.cos(a) * far * k,
      here[1] + Math.sin(a) * far * k,
      far * (1 - k) < 1 ? null : [gz / far, -gx / far],
      c.goal,
      here,
    );
  }
  // toward: a game may say where its traveller is, and some of them will happen to come by. The rest go where they like.
  // Those who live nowhere: they come from somewhere else, cross, and are not seen again, unless something happens to them here.
  #pass() {
    const { s, set } = this,
      R = set.roam;
    if (!R?.folks?.length) return;
    for (let k = 0; k < 4; k++) {
      if (s.parties.filter(c => c.out).length >= (R.most ?? 9) || this.#r('roads') > COME[this.season])
        continue;
      const f = this.perils.comes(R.folks);
      if (!f) continue;
      const d = this.def(f),
        [X, Z, S] = R.box,
        edge = n => {
          const t = 0.12 + 0.76 * this.#r('roads');
          return n === 0
            ? [X, Z + t * S]
            : n === 1
              ? [X + S, Z + t * S]
              : n === 2
                ? [X + t * S, Z]
                : [X + t * S, Z + S];
        },
        a = Math.floor(this.#r('roads') * 4),
        P = edge(a),
        n = d.few + Math.floor(this.#r('roads') * (d.many - d.few + 1)),
        who = [];
      for (let i = 0; i < n; i++) {
        const p = this.#person(null, f, 19 + this.#r('roads') * 36);
        p.job = d.arms > 0.3 ? 'guard' : 'merchant';
        who.push(p);
      }
      const stops = Array.from({ length: 1 + Math.floor(this.#r('roads') * 3) }, () => this.perils.goes(f)),
        w = this.toward;
      if (w && this.#r('roads') < 0.6) {
        const b = this.#r('roads') * 6.283,
          l = 40 + 160 * this.#r('roads');
        stops[0] = [w[0] + Math.sin(b) * l, w[1] + Math.cos(b) * l];
      }
      const c = {
        id: s.next++,
        kind: 'band',
        free: true,
        folk: f,
        from: null,
        to: null,
        at: null,
        path: [],
        leg: 0,
        gone: 0,
        pace: 105,
        who: who.map(p => p.id),
        load: d.goods ? { grain: 8 + 10 * this.#r('roads'), tools: 2 * this.#r('roads') } : {},
        coin: 0,
        why: [],
        news: [],
        wait: 0,
        P,
        Q: [...P],
        goal: stops.shift(),
        stops,
        met: {},
        out: edge((a + 1 + Math.floor(this.#r('roads') * 3)) % 4),
        since: this.day,
        rest: Math.floor(this.#r('roads') * 12),
      };
      for (const p of who) p.away = c.id;
      s.parties.push(c);
    }
  }
  #gone(c) {
    if (!c.out) return this.#home(c);
    const { s } = this,
      told = new Set(s.log.flatMap(e => e.who ?? []));
    for (const i of c.who)
      if (told.has(i)) {
        s.people[i].gone = this.day;
        s.people[i].away = null;
      } else delete s.people[i];
    s.parties = s.parties.filter(q => q !== c);
  }
  #round(x, z, side, ...in1) {
    for (const [a, b, r] of this.set.roam?.solid ?? []) {
      const dx = x - a,
        dz = z - b,
        d = Math.hypot(dx, dz);
      if (d < r && !in1.some(q => Math.hypot(q[0] - a, q[1] - b) < r - 1)) {
        const u = d < 1 && side ? side : [dx / (d || 1), dz / (d || 1)];
        x = a + u[0] * r;
        z = b + u[1] * r;
      }
    }
    return [x, z];
  }
  #spot(c) {
    const p = this.along(c);
    return [p.x, p.z];
  }
  #turned(c, why) {
    if (c.homeward) {
      c.wait = 24;
      return;
    }
    const e = this.#log(
        'turned back',
        { folk: c.folk, place: c.from, who: c.who.slice(0, 2), at: this.#spot(c) },
        [why],
        1,
      ),
      h = this.s.places[c.from];
    if (h) h.why.trade = e;
    if (c.kind === 'leaving') {
      c.to = c.from;
    }
    this.#back(c);
  }
  // Two companies on a road. True if the first can go on.
  #clash(c, them, road, other) {
    const { s } = this;
    them = them.filter(p => p && !p.dead);
    if (!them.length) return true;
    const us = c.who.map(i => s.people[i]).filter(p => p && !p.dead);
    if (!us.length) return false; // the last of them fell a moment ago, against somebody else on the same road
    const B = them[0].folk,
      a = this.might(us) * (0.6 + this.#r('fights') * 0.8),
      b = this.might(them) * (0.6 + this.#r('fights') * 0.8) * (other ? 1 : 1.25),
      won = a > b,
      at = this.#spot(c),
      kind = other
        ? other.kind === 'trade' || other.kind === 'aid'
          ? 'robbed'
          : 'skirmish'
        : 'fight at the crossing',
      e = this.#log(
        kind,
        {
          folk: c.folk,
          against: B,
          who: [us[0].id, them[0].id],
          sides: [c.who.slice(), them.map(p => p.id)],
          road,
          at,
          place: c.from,
          to: other?.from,
          won: won ? c.folk : B,
          ...(c.watch && { watch: c.watch.by }),
        },
        [...c.why, s.folks[c.folk].why[B]],
        c.free ? 1 : 2,
      );
    c.last = e;
    if (other) other.last = e;
    const k = c.free ? 0.3 : 1;
    this.#regard(B, c.folk, (kind === 'robbed' ? -0.22 : -0.12) * k, e);
    this.#regard(c.folk, B, -0.06 * k, e);
    const lost = [
      ...this.#hurt(us, won ? 0.25 : 0.6, e, B, c.free),
      ...this.#hurt(them, won ? 0.6 : 0.25, e, c.folk, c.free),
    ];
    s.folks[c.folk].weary += 0.05 + 0.1 * lost.length;
    s.folks[B].weary += 0.05 + 0.1 * lost.length;
    if (lost.length) this.#mark('cairn', at, e, { n: lost.length });
    for (const [o, l] of [
      [c, us],
      [other, them],
    ]) {
      const n = l.filter(p => p.dead).length;
      if (o && (n || (o === other && won && kind === 'robbed')))
        (o.fell ??= []).push({
          e,
          n,
          day: this.day,
          at: at.map(Math.round),
          kin: l
            .filter(p => p.dead)
            .flatMap(p =>
              this.living()
                .filter(
                  k =>
                    k.partner === p.id ||
                    p.partner === k.id ||
                    k.parents.includes(p.id) ||
                    p.parents.includes(k.id),
                )
                .map(k => k.id),
            ),
        }); // told at home by whoever gets there
      if (o?.watch) o.watch[(o === c) === won ? 'n' : 'lost']++;
      if (o) this.perils.fared(o.folk, at, (o === c) === won, kind === 'robbed', n);
    }
    us[0].esteem += won ? 0.12 : -0.05;
    if (won) {
      if (other) {
        if (kind === 'robbed') {
          for (const g of WORTH)
            if (other.load[g]) {
              const n = other.load[g] * (c.free ? 0.3 : 0.8);
              c.load[g] = (c.load[g] ?? 0) + n;
              other.load[g] -= n;
            }
          this.#mark('wreck', at, e);
          const h = s.places[other.from];
          if (h) h.why.trade = e;
        }
        this.#back(other);
        if (c.kind === 'raid' && kind === 'robbed') this.#back(c);
      } else {
        const r = s.roads[road];
        for (const i of [...r.post]) {
          s.people[i].away = null;
        }
        r.post = [];
        r.holder = null;
        r.toll = 0;
      }
      return true;
    }
    this.#back(c);
    return false;
  }
  #arrive(c) {
    const { s } = this,
      q = s.places[c.to],
      who = c.who.map(i => s.people[i]);
    if (c.to !== this.set.mouth && q) {
      this.#hear(c.to, c.fromFar ?? c.from);
      if (c.homeward && c.saw) q.know[c.saw.id] = c.saw.know;
      if (q.folk) {
        for (const i of c.news) if (this.event(+i)) q.heard[i] ??= this.day;
      }
      c.news = Object.keys(q.heard);
      // who is on the way is told at the inn what has happened round there, and tells what has happened where they are from
      if (!c.homeward && s.places[c.from]) {
        const there = this.perils.at(c.to);
        this.perils.warns(there, who);
        this.perils.warns(who, there.slice(0, 3));
      }
    }
    if (q?.sick && this.#r('roads') < 0.5) c.ill = q.why.sick;
    if (
      c.ill &&
      c.homeward &&
      s.places[c.from] &&
      !s.places[c.from].sick &&
      !(s.places[c.from].safe > this.day)
    ) {
      s.places[c.from].sick = 12;
      s.places[c.from].why.sick = this.#log('sickness', { place: c.from, brought: true }, [c.ill], 2);
      c.ill = null;
    }
    if (c.homeward && c.from === this.set.mouth) {
      for (const p of who) {
        p.home = null;
        p.gone = this.day;
        p.away = null;
      }
      this.#paid(c.coin);
      s.parties = s.parties.filter(o => o !== c);
      return;
    } // newcomers who thought better of it: nobody settles at the edge of the map
    if (c.homeward) {
      if (q) {
        for (const g of WORTH) q.stock[g] += c.load[g] ?? 0;
        q.coin += c.coin;
        for (const o of c.drove ?? []) gain(this, c.to, o);
        if (!q.folk) {
          q.folk = c.folk;
          q.left = null;
        }
        if (c.kind === 'trade') {
          q.why.lastTrade = this.day;
          who[0].esteem += 0.02;
        }
      }
      return this.#home(c);
    }
    const again = c.wait === -1;
    switch (c.kind) {
      case 'trade':
        this.#deal(c);
        c.wait = 4;
        return this.#back(c);
      case 'aid':
        for (const g of WORTH) {
          if (q) q.stock[g] += c.load[g] ?? 0;
          c.load[g] = 0;
        }
        if (q?.folk) {
          this.#regard(q.folk, c.folk, 0.3);
          this.#regard(c.folk, q.folk, 0.08);
          this.#log(
            'help came',
            { place: c.to, from: c.from, folk: c.folk, who: c.who.slice(0, 1) },
            c.why,
            2,
          );
        }
        return this.#back(c);
      case 'leaving':
        if (c.to === this.set.mouth) {
          for (const p of who) {
            p.home = null;
            p.gone = this.day;
            p.away = null;
          }
          this.#paid(c.coin);
          s.parties = s.parties.filter(o => o !== c);
          return;
        }
        for (const p of who) p.home = c.to;
        if (!q.folk) {
          q.folk = c.folk;
          q.left = null;
        }
        for (const g of WORTH) q.stock[g] += c.load[g] ?? 0;
        return this.#home(c);
      case 'founding':
        if (q.folk && q.folk !== c.folk) {
          for (const g of WORTH) q.stock[g] += c.load[g] ?? 0;
        } else {
          const again = q.left !== null;
          q.folk = c.folk;
          q.left = null;
          q.since = this.day;
          q.houses = Math.max(q.houses - q.burnt, 2);
          q.burnt = 0;
          for (const g of WORTH) q.stock[g] += c.load[g] ?? 0;
          q.coin += c.coin;
          this.#log(
            again ? 'settled again' : 'founded',
            { place: c.to, from: c.from, folk: c.folk, who: c.who.slice(0, 3) },
            c.why,
            3,
          );
        }
        for (const p of who) {
          p.home = c.to;
          if (p.job !== 'child') p.job = 'idle';
        }
        this.#home(c);
        this.#hear(c.to);
        return this.#work(c.to, true);
      case 'mend': {
        const r = s.roads[c.road];
        r.whole = Math.min(1, r.whole + 0.11 * who.length);
        c.days = (c.days ?? 0) + 1;
        if (r.whole >= 1 || c.days > 9) {
          this.#log(
            'bridge mended',
            { road: c.road, folk: c.folk, who: c.who.slice(0, 3), place: c.from },
            [r.why, ...c.why],
            3,
          );
          r.why = null;
          for (const o in s.folks) if (o !== c.folk) this.#regard(o, c.folk, 0.1);
          return this.#back(c);
        }
        c.wait = 22;
        return;
      }
      case 'claim': {
        const r = s.roads[c.road];
        if (
          r.holder &&
          r.holder !== c.folk &&
          r.post.length &&
          !this.#clash(
            c,
            r.post.map(i => s.people[i]),
            c.road,
          )
        )
          return;
        this.#hold(c);
        return;
      }
      case 'patrol':
      case 'band':
        if (again || c.days) return this.#back(c);
        c.days = 1;
        c.wait = 6;
        return;
      case 'raid':
      case 'war':
        return this.#assault(c);
    }
    this.#back(c);
  }
  #paid(n) {
    if (Object.keys(this.books).length) this.s.away = (this.s.away ?? 0) + n; // what has gone beyond the map, and not come back
  }
  #deal(c) {
    const { s } = this,
      q = s.places[c.to],
      out = c.to === this.set.mouth,
      H = s.places[c.from];
    if (!out && (!q.folk || s.folks[q.folk].shut[c.folk])) {
      const e = this.#log(
        'refused',
        { folk: c.folk, place: c.from, to: c.to, by: q.folk },
        [q.folk ? s.folks[q.folk].why[c.folk] : null],
        1,
      );
      H.why.trade = e;
      return;
    }
    for (const g of WORTH)
      if (c.load[g] > 0) {
        const p = this.price(c.to, g) * (out ? 1 : 0.92),
          owes = this.books[c.to] ? 0 : 25, // a place on the roads pays out of its purse (purses.js), and there is never less than nothing in that
          n = out ? c.load[g] : Math.min(c.load[g], Math.max(0, q.coin + owes) / p);
        c.load[g] -= n;
        c.coin += n * p;
        if (out) this.#paid(-n * p);
        else {
          q.stock[g] += n;
          q.coin -= n * p;
        }
      }
    const best = WORTH.map(g => [g, this.price(c.from, g) - this.price(c.to, g) * 1.05, g])
      .filter(b => b[1] > 0)
      .sort((a, b) => b[1] / GOODS[b[0]] - a[1] / GOODS[a[0]]);
    for (const [g] of best.slice(0, 2)) {
      const p = this.price(c.to, g),
        n = Math.min(
          c.cap - sum(WORTH, k => c.load[k] ?? 0),
          c.coin / p,
          out ? 60 : Math.max(0, q.stock[g] - this.uses(c.to)[g] * (g === 'grain' ? 26 : 12)),
        );
      if (n > 0.5) {
        c.load[g] = (c.load[g] ?? 0) + n;
        c.coin -= n * p;
        if (out) this.#paid(n * p);
        else {
          q.stock[g] -= n;
          q.coin += n * p;
        }
      }
    }
    c.saw = {
      id: c.to,
      know: this.#prices(c.to),
    };
    if (!out) {
      this.#regard(q.folk, c.folk, 0.018);
      this.#regard(c.folk, q.folk, 0.018);
    }
  }
  // One merchant looks at what is known of prices and of the road, and goes if it pays.
  #trade(id) {
    const { s } = this,
      q = s.places[id],
      l = this.#last(this.here(id).filter(p => p.job === 'merchant' && p.health > 0.6));
    if (!l.length || this.stuck) return;
    const m = this.perils.sorts(l);
    const use = this.uses(id),
      home = this.#prices(id);
    let best = null;
    for (const to in q.know) {
      if (to === id || !this.open(id, to)) continue;
      const path = this.way(id, to, q.folk, false, m[0]),
        dread = this.perils.way(m[0], path),
        far = sum(path, l => this.ways.get(l.road).long) / 1600,
        toll = sum(path, l => {
          const r = s.roads[l.road];
          return r.holder && r.holder !== q.folk ? r.toll : 0;
        }),
        K = q.know[to];
      let gain = 0;
      const load = {};
      let cap = CAP * 2;
      for (const g of WORTH.slice().sort(
        (a, b) => (K[b] - home[b]) / GOODS[b] - (K[a] - home[a]) / GOODS[a],
      )) {
        const mine = home[g],
          over =
            q.stock[g] - use[g] * (g === 'grain' ? 30 : 14) - (g === 'tools' ? this.at(id).length * 0.35 : 0),
          n = Math.min(cap, over);
        if (K[g] > mine * 1.12 && n > 1) {
          load[g] = n;
          cap -= n;
          gain += n * (K[g] - mine) - n * K[g] * toll;
        }
      }
      for (const g of WORTH) {
        const mine = home[g];
        if (mine > K[g] * 1.15)
          gain += Math.min(CAP, (q.coin + gain) / Math.max(0.2, K[g])) * (mine - K[g]) * 0.7;
      }
      gain -= 5 + 7 * far * (1 + 1.5 * dread) + 0.02 * (this.day - K.day);
      if (gain > 0 && gain > (best?.gain ?? 0)) best = { to, load, gain, path };
    }
    if (!best) {
      const cut = Object.keys(q.know).find(
        o => o !== id && (o === this.set.mouth || s.places[o].folk) && !this.open(id, o),
      );
      if (cut && !q.why.trade) {
        const b = this.set.roads.find(r => r.crossing === 'bridge' && s.roads[r.id].whole < 0.35);
        q.why.trade = b ? s.roads[b.id].why : (s.folks[q.folk].why[s.places[cut]?.folk] ?? null);
      }
      return;
    }
    const g = this.#last(this.here(id).filter(p => p.job === 'guard'));
    best.guards = this.#fear(q.folk) > 0.3 ? 1 : 0;
    const go = this.perils.sets(id, best, m, g);
    if (!go) return; // they wait for somebody to go with
    const coin = Math.max(0, Math.min(q.coin, 60 * go.less) - go.fee),
      c = this.#send('trade', id, best.to, go.who, { load: go.load, coin, cap: CAP * 2 }, go.causes);
    if (!c) return;
    for (const k in go.load) q.stock[k] -= go.load[k];
    q.coin -= coin;
  }

  // ---------------------------------------------------------------- staying and going
  #haven(p, not) {
    const { s } = this;
    let best = null,
      v = 0.15;
    for (const id in s.places) {
      const q = s.places[id];
      if (id === not || !q.folk || this.kept[id] || !this.way(p.home, id, p.folk)) continue;
      const kin = this.at(id).some(o => o.parents.includes(p.id) || p.parents.includes(o.id)),
        like = q.folk === p.folk ? 0.5 : (s.folks[q.folk].regard[p.folk] ?? 0) * 0.8,
        n =
          like +
          (kin ? 0.3 : 0) +
          clamp(this.days(id) / 60, 0, 0.5) -
          q.hunger -
          (this.at(id).length >= (this.set.places[id].room ?? 24) ? 0.35 : 0);
      if (n > v) {
        v = n;
        best = id;
      }
    }
    return best;
  }
  #stay(id) {
    const { s } = this,
      q = s.places[id],
      all = this.at(id),
      heads = all.filter(
        p =>
          !p.away && this.age(p) > 17 && !(p.partner && p.partner < p.id && s.people[p.partner]?.home === id),
      );
    let went = 0;
    for (const p of heads) {
      const tired =
        q.hunger * 1.1 +
        (q.sick ? 0.1 : 0) +
        (p.folk !== q.folk ? 0.15 + q.unrest * 0.3 : 0) +
        (all.length < 6 ? 0.25 : 0) -
        p.faith * 0.25 -
        (p.job === 'leader' ? 0.35 : 0);
      if (tired < 0.3 || this.#r('lives') > tired * 0.7) continue;
      const to =
        this.#haven(p, id) ??
        (q.hunger > 0.4 && this.way(id, this.set.mouth, p.folk) ? this.set.mouth : null);
      if (!to) continue;
      const fam = all.filter(
        o => !o.away && (o === p || o.id === p.partner || (this.age(o) < 16 && o.parents.includes(p.id))),
      );
      const e = this.#log(
        'left',
        { place: id, to, who: fam.map(o => o.id).slice(0, 4), n: fam.length },
        [q.why.hunger, q.why.sick, q.why.taken, q.why.raid, q.why.trade],
        1,
      );
      q.why.leaving = e;
      if (s.folks[p.folk].leader === p.id && to === this.set.mouth) {
        p.job = 'idle';
        s.folks[p.folk].leader = null;
      }
      this.#send('leaving', id, to, fam, {}, [e]);
      if (++went > 1) break;
    }
    for (const f in s.folks)
      if (!s.folks[f].leader && this.folk(f).length > 2) this.#choose(f, [q.why.leaving]);
    // too many for the place: some of the young go and try another
    const room = this.set.places[id].room ?? 24;
    if (all.length > room * 0.86 && q.hunger < 0.1 && this.days(id) > 22 && this.#r('lives') < 0.1) {
      const free = Object.keys(s.places).filter(
          o =>
            !s.places[o].folk &&
            o !== this.set.mouth &&
            this.way(id, o, q.folk) &&
            !s.parties.some(c => c.to === o),
        ),
        w = this.def(q.folk).wants;
      if (!free.length) return;
      const to = free.reduce((a, b) => (this.#suits(b, w) > this.#suits(a, w) ? b : a)),
        young = heads
          .filter(p => this.age(p) < 40 && !['leader'].includes(p.job))
          .sort((a, b) => b.bold - a.bold)
          .slice(0, 3),
        who = [
          ...new Set(
            young.flatMap(p =>
              all.filter(
                o =>
                  !o.away &&
                  (o === p || o.id === p.partner || (this.age(o) < 16 && o.parents.includes(p.id))),
              ),
            ),
          ),
        ];
      if (who.length < 4) return;
      const n = who.length,
        load = {
          grain: Math.min(q.stock.grain * 0.4, n * 26),
          timber: Math.min(q.stock.timber * 0.4, 30),
          tools: Math.min(q.stock.tools * 0.3, n * 0.8),
          cures: q.stock.cures * 0.2,
        };
      const c = this.#send('founding', id, to, who, { load, coin: q.coin * 0.2 }, [
        s.places[to].left !== null
          ? this.s.log.findLast(e => e.kind === 'abandoned' && e.place === to)?.id
          : null,
      ]);
      if (c) {
        for (const g of WORTH) q.stock[g] -= load[g];
        q.coin *= 0.8;
      }
    }
  }
  #suits(id, w) {
    const P = this.set.places[id];
    return (
      P.soil * (1 + (w.free ?? 0)) +
      (P.herbs + P.woods) * 0.4 * (w.wood ?? 0) +
      (P.crossing ? 1.2 * (w.rule ?? 0) : 0)
    );
  }
  #strangers() {
    // people from elsewhere, who have heard there is room
    const { s } = this,
      m = this.set.mouth,
      n = this.living().filter(p => !this.books[p.home]).length || 1;
    if (this.#r('roads') > 0.2 * clamp((this.set.most ?? 60) / n - 0.75, 0, 1.6)) return;
    const from = this.set.places[m];
    if (!from) return;
    const live = Object.keys(s.places).filter(
      id => s.places[id].folk && id !== m && !this.kept[id] && !this.books[id],
    );
    if (!live.length) {
      const id = Object.keys(this.set.places).find(i => i !== m && this.set.places[i].people),
        f = this.set.places[id].folk;
      const who = Array.from({ length: 6 }, () => this.#person(m, f, 18 + this.#r('roads') * 20));
      this.#send('founding', m, id, who, { load: { grain: 260, timber: 40, tools: 6, cures: 3 }, coin: 30 });
      return;
    }
    const fit = id => {
        const q = s.places[id];
        const busy = Object.values(s.roads).filter(r => r.holder === q.folk && r.toll > 0).length;
        return (
          Math.min(1, this.days(id) / 60) -
          q.hunger * 2 -
          (q.sick ? 0.5 : 0) +
          0.45 * busy +
          this.#r('roads') * 0.8 -
          this.at(id).length / 40
        );
      },
      id = live.reduce((a, b) => (fit(b) > fit(a) ? b : a)),
      f = s.places[id].folk;
    if (!this.way(m, id, f)) return;
    const a = this.#person(m, f, 19 + this.#r('roads') * 16),
      b = this.#person(m, f, 19 + this.#r('roads') * 16);
    a.partner = b.id;
    b.partner = a.id;
    const who = [a, b];
    if (this.#r('roads') < 0.5) who.push(this.#person(m, f, this.#r('roads') * 9, [a.id, b.id]));
    const e = this.#log('newcomers', { place: id, who: who.map(p => p.id) }, [], 1);
    this.#send('leaving', m, id, who, {}, [e]);
  }

  // ---------------------------------------------------------------- what a people decides
  #council(f) {
    const { s, set } = this,
      F = s.folks[f],
      L = this.leader(f),
      mine = this.holds(f);
    if (F.gone) return;
    if (!L || L.dead || !mine.length) {
      if (mine.length && this.folk(f).length > 2) this.#choose(f, []);
      return;
    }
    const W = this.def(f).wants,
      seat = s.places[L.home]?.folk === f ? L.home : mine[0],
      others = Object.keys(s.folks).filter(o => o !== f && this.holds(o).length),
      angry = o => -F.regard[o] + 0.12 * Object.keys(L.grudge).filter(k => k === o).length,
      men = this.fighters(seat).filter(p => p !== L),
      might = this.might(men),
      busy = k => s.parties.some(c => c.folk === f && c.kind === k);
    // those who believe. Machines are an offence to them, and there is always someone in the next town who is ready to listen
    if (W.creed) {
      for (const o of others) if (this.def(o).kin === 'machine') this.#regard(f, o, -0.02 * W.creed);
      if (this.#r('peoples') < 0.35) {
        const id = this.#one(
            'peoples',
            Object.keys(s.places).filter(
              i =>
                s.places[i].folk &&
                s.places[i].folk !== f &&
                this.open(seat, i) &&
                !this.def(s.places[i].folk).wants.apart,
            ),
          ),
          p =
            id &&
            this.here(id)
              .filter(
                p =>
                  p.folk !== f &&
                  this.kin(p) === 'human' &&
                  this.age(p) > 15 &&
                  p.job !== 'leader' &&
                  p.faith > 0.45,
              )
              .sort((a, b) => b.faith - a.faith)[0];
        if (p) {
          const was = p.folk;
          p.folk = f;
          const e = this.#log('took the creed', { who: [p.id], folk: f, against: was, place: id }, [], 1);
          this.#regard(s.places[id].folk, f, -0.05, e);
        }
      }
    }
    if (W.apart) return; // they want nothing from anyone, and ask only to be left
    // the ways things grate: felled woods, opened ruins, a hand on the crossing
    for (const o of others)
      for (const id of this.holds(o)) {
        const q = s.places[id];
        if (W.wood && q.woods < 0.72) {
          const e =
            q.woods < 0.6 && !q.feltOf
              ? (q.feltOf = this.#log('woods felled', { place: id, folk: o }, [], 2))
              : q.feltOf;
          this.#regard(f, o, -0.022 * W.wood * (0.8 - q.woods) * 5, e);
        }
        if (W.wood && q.dig) {
          const R = s.ruins[q.dig];
          if (R?.why && this.day - this.event(R.why)?.day < YEAR) this.#regard(f, o, -0.012 * W.wood, R.why);
        }
      }
    for (const r of set.roads)
      if (r.crossing && s.roads[r.id].holder && s.roads[r.id].holder !== f && s.roads[r.id].toll)
        this.#regard(
          f,
          s.roads[r.id].holder,
          -0.01 * (W.free ?? 0) - 0.006 * (W.rule ?? 0),
          s.roads[r.id].whyHeld,
        );
    // peace, when it has cost enough
    for (const o of others)
      if (
        F.regard[o] < -0.3 &&
        !this.calm(f, o) &&
        (F.weary > 0.45 || (L.kind > 0.75 && F.weary > 0.2)) &&
        s.folks[o].weary > 0.15 &&
        this.#r('peoples') < 0.25 + 0.5 * L.kind
      ) {
        const O = this.leader(o);
        if (O && this.#r('peoples') < 0.3 + O.kind * 0.6) {
          const e = this.#log(
              'peace',
              { folk: f, with: o, who: [L.id, O.id], place: seat, to: this.holds(o)[0] },
              [F.why[o], s.folks[o].why[f]],
              3,
            ),
            until = this.day + YEAR * (0.6 + this.#r('peoples'));
          for (const [a, b] of [
            [f, o],
            [o, f],
          ]) {
            s.folks[a].truce[b] = until;
            s.folks[a].regard[b] = Math.max(s.folks[a].regard[b], -0.12);
            s.folks[a].shut[b] = 0;
            s.folks[a].weary = 0;
          }
          L.esteem += 0.15;
          void e;
        }
      }
    // not selling to them any more, or again
    for (const o of others)
      if (!F.shut[o] && angry(o) > 0.5 - 0.12 * (W.free ?? 0) && !this.calm(f, o)) {
        F.shut[o] = this.#log(
          'gates shut',
          { folk: f, against: o, who: [L.id], place: seat, to: this.holds(o)[0] },
          [F.why[o]],
          2,
        );
        this.#regard(o, f, -0.08, F.shut[o]);
      } else if (F.shut[o] && F.regard[o] > -0.28) {
        this.#log(
          'gates opened',
          { folk: f, to: this.holds(o)[0], against: o, who: [L.id], place: seat },
          [F.shut[o]],
          2,
        );
        F.shut[o] = 0;
        this.#regard(o, f, 0.05);
      }
    // the fallen bridge
    for (const r of set.roads)
      if (
        r.crossing === 'bridge' &&
        s.roads[r.id].whole < 0.75 &&
        !s.parties.some(c => c.kind === 'mend') &&
        s.sky.high !== undefined &&
        !(s.sky.high > 0) &&
        this.season !== 3
      ) {
        const q = s.places[seat],
          hands = this.here(seat).filter(
            p =>
              !['child', 'leader', 'guard', 'merchant'].includes(p.job) && p.health > 0.6 && this.age(p) < 60,
          );
        if (q.stock.timber > 46 && q.stock.tools > 3 && hands.length > 5 && q.hunger < 0.4) {
          const c = this.#send('mend', seat, r.near ?? r.a, hands.slice(0, 4), { road: r.id }, [
            s.roads[r.id].why,
          ]);
          if (c) {
            q.stock.timber -= 34;
            q.stock.tools -= 1.5;
          }
          break;
        }
      }
    // hunger: ask those who like us, or take from those we do not
    const food = this.days(seat),
      poor = mine.reduce((a, b) => (this.days(b) < this.days(a) ? b : a));
    if (mine.length > 1 && this.days(poor) < 7 && poor !== seat && food > 45 && !busy('aid'))
      this.#help(f, seat, poor);
    if ((food < 5 && this.season !== 2) || s.places[seat].hunger > 0.2)
      for (const o of others) {
        const from = this.holds(o).find(id => this.days(id) > 34),
          O = this.leader(o);
        if (
          from &&
          O &&
          s.folks[o].regard[f] > 0.02 + 0.5 * (0.5 - O.kind) &&
          this.#r('peoples') < 0.6 * O.kind &&
          !s.parties.some(c => c.kind === 'aid' && c.to === seat)
        ) {
          this.#help(o, from, seat);
          break;
        }
      }
    const rich = others
        .flatMap(o => this.holds(o).map(id => [o, id]))
        .filter(([o, id]) => !this.calm(f, o) && !this.#lawful(seat, id) && this.way(seat, id, f, true)),
      odds = id => might / (0.6 + this.might(this.fighters(id)) * (1 + 0.22 * s.places[id].wall));
    if (men.length > 2 && !busy('raid') && !busy('war'))
      for (const [o, id] of rich) {
        const need = clamp((16 - food) / 16, 0, 1) + s.places[seat].hunger,
          will =
            angry(o) * 0.9 +
            need * 0.75 +
            L.bold * 0.35 +
            L.greed * 0.15 -
            L.kind * 0.4 -
            F.weary * 0.8 -
            (W.free ?? 0) * 0.35 -
            (W.wood ?? 0) * 0.15 +
            0.4 * Math.min(1, s.folks[o].shaken ?? 0) +
            clamp(Math.log(odds(id)) * 0.35, -0.6, 0.35);
        if (will > 0.72 && angry(o) > 0.12 && this.#r('peoples') < will - 0.35) {
          const take =
              angry(o) > 0.55 &&
              odds(id) > 1.5 &&
              (L.bold > 0.55 || L.greed > 0.7) &&
              this.folk(f).length > 12,
            who = men.sort((a, b) => b.bold - a.bold).slice(0, take ? 8 : 5),
            e = this.#log(
              take ? 'marched' : 'raid set out',
              { folk: f, against: o, place: seat, target: id, who: [L.id] },
              [
                need > 0.3
                  ? (s.places[seat].why.hunger ?? s.places[seat].why.food ?? s.places[seat].why.trade)
                  : null,
                F.why[o],
              ],
              1,
            );
          this.#send(take ? 'war' : 'raid', seat, id, who, {}, [e], true);
          break;
        }
      }
    // a hand on the crossing
    if (!busy('claim') && men.length > 3)
      for (const r of set.roads)
        if (r.crossing) {
          const q = s.roads[r.id],
            H = q.holder;
          if (H === f || q.whole < 0.35 || (H && this.calm(f, H))) continue;
          const hurt = H && this.barred(r.id, f) ? 0.6 : 0,
            will =
              (W.rule ?? 0) * 0.8 +
              L.greed * 0.3 +
              this.#fear(f) * 0.3 +
              hurt +
              (H ? angry(H) * 0.5 - 0.35 : 0) -
              (W.free ?? 0) * 0.2 -
              F.weary * 0.6;
          if (will > 0.62 && this.#r('peoples') < 0.3) {
            const who = men.slice(0, H ? 4 : 3),
              c = this.#send(
                'claim',
                seat,
                r.near ?? r.a,
                who,
                { road: r.id },
                [H ? F.why[H] : null, s.places[seat].why.trade],
                true,
              );
            if (c) break;
          }
        }
    if (this.#fear(f) > 0.4)
      for (const id of mine)
        if (s.places[id].wall < 3 && s.places[id].stock.timber > 50 && this.#r('peoples') < 0.3) {
          s.places[id].stock.timber -= 30;
          s.places[id].wall++;
          s.places[id].walled = Math.max(s.places[id].walled ?? 0, s.places[id].wall);
          this.#log(
            'wall raised',
            { place: id, folk: f },
            others.map(o => F.why[o]),
            1,
          );
        }
    if (!busy('patrol') && men.length > 3 && this.#fear(f) > 0.2) {
      const n = this.#one('peoples', set.roads);
      this.#send(
        'patrol',
        seat,
        n.b === seat ? n.a : n.b,
        this.#last(men).slice(0, 2 + Math.round(2 * this.wary(seat))),
        {},
        others.map(o => F.why[o]),
      );
    }
  }
  #help(f, from, to) {
    const { s } = this,
      q = s.places[from],
      who = this.#last(
        this.here(from).filter(p => ['merchant', 'farmer', 'guard'].includes(p.job) && p.health > 0.6),
      ).slice(0, 2 + Math.round(2 * this.wary(from))),
      n = Math.min(90, q.stock.grain * 0.3);
    if (this.open(from, to) || this.way(from, to, f)) {
      const c = this.#send('aid', from, to, who, { load: { grain: n } }, [
        s.places[to].why.hunger ?? s.places[to].why.food,
      ]);
      if (c) q.stock.grain -= n;
      return c;
    }
  }
  #hold(c) {
    const { s } = this,
      r = s.roads[c.road],
      who = c.who.map(i => s.people[i]),
      was = r.holder;
    r.holder = c.folk;
    r.toll = 0.1 + 0.12 * (this.leader(c.folk)?.greed ?? 0.5);
    if ((this.def(c.folk).wants.free ?? 0) > 0.5) r.toll = 0;
    r.took = 0;
    r.post = [];
    r.home = c.from;
    const e = (r.whyHeld = this.#log(
      'crossing taken',
      { road: c.road, folk: c.folk, from: c.from, was, who: c.who.slice(0, 2) },
      c.why,
      3,
    ));
    s.parties = s.parties.filter(o => o !== c);
    for (const p of who) {
      p.away = c.road;
      r.post.push(p.id);
      p.job = 'guard';
    }
    for (const o in s.folks)
      if (o !== c.folk) this.#regard(o, c.folk, -0.06 - 0.12 * (this.def(o).wants.free ?? 0), e);
  }
  #posts(f) {
    // those who keep a crossing are relieved, or give it up
    const { s } = this;
    for (const id in s.roads) {
      const r = s.roads[id];
      if (r.holder !== f) continue;
      const mine = this.holds(f),
        h = mine.includes(r.home) ? r.home : mine[0];
      for (const i of [...r.post]) {
        const p = s.people[i];
        if (p.health < 0.5 || (this.day + i) % 26 === 0 || !h) {
          r.post = r.post.filter(k => k !== i);
          p.away = null;
        }
      }
      if (h && r.post.length < 2) {
        const g = this.here(h).filter(p => p.job === 'guard' && p.health > 0.6)[0];
        if (g) {
          g.away = id;
          r.post.push(g.id);
        }
      }
      if (!r.post.length || !h) {
        r.bare = (r.bare ?? 0) + 1;
        if (r.bare > 8 || !h) {
          this.#log(
            'crossing left',
            { road: id, folk: f },
            [r.whyHeld, h ? s.places[h].why.hunger : null],
            2,
          );
          r.holder = null;
          r.toll = 0;
          r.bare = 0;
          for (const i of r.post) s.people[i].away = null;
          r.post = [];
        }
      } else r.bare = 0;
    }
  }
  #assault(c) {
    const { s } = this,
      q = s.places[c.to],
      A = c.who.map(i => s.people[i]);
    if (!q.folk || q.folk === c.folk) return this.#back(c);
    const B = q.folk,
      D = this.fighters(c.to),
      war = c.kind === 'war',
      a = this.might(A) * (0.65 + this.#r('fights') * 0.7),
      b = this.might(D) * (0.65 + this.#r('fights') * 0.7) * (1 + 0.22 * q.wall),
      won = a > b,
      take = war && won && a > b * 1.15 && !this.books[c.to], // whose a town is, is settled between the crowns
      e = this.#log(
        take ? 'taken' : war ? 'assault' : 'raid',
        {
          place: c.to,
          from: c.from,
          folk: c.folk,
          against: B,
          won: won ? c.folk : B,
          who: [A[0].id, D[0]?.id].filter(Boolean),
          lines: [c.who.slice(), D.map(p => p.id)], // who stood there on either side
        },
        [...c.why, s.folks[c.folk].why[B]],
        take ? 3 : 2,
      );
    c.last = e;
    // where nobody can stand up to them nobody of theirs is hurt
    const lost = [
      ...(D.length ? this.#hurt(A, won ? 0.22 : 0.6, e, B) : []),
      ...this.#hurt(D, won ? 0.5 : 0.2, e, c.folk),
    ];
    for (const f of [c.folk, B]) s.folks[f].weary += 0.12 + 0.1 * lost.length;
    this.#regard(B, c.folk, war ? -0.4 : -0.28, e);
    if (A[0]) A[0].esteem += won ? 0.25 : -0.1;
    if (D[0] && !won) D[0].esteem += 0.3;
    q.why.raid = e;
    q.wall = Math.max(0, q.wall - (won ? 1 : 0));
    if (won) {
      const angry = -s.folks[c.folk].regard[B];
      if (!take)
        for (const g of ['grain', 'tools', 'cures']) {
          const n = Math.min(
            q.stock[g] * (g === 'grain' ? 0.45 : 0.3),
            g === 'grain' ? c.who.length * 26 : 6,
          );
          c.load[g] = (c.load[g] ?? 0) + n;
          q.stock[g] -= n;
        }
      // and they drive home what walks, which keeps the name it had
      if (!take && herding.of)
        c.drove = spend(this, c.to, { best: true, many: 2 }).map(({ id, kind }) => ({
          id: id.includes('/') ? id : `${c.to}/${id}`,
          kind,
        }));
      if (!take && angry + this.#r('fights') * 0.5 > 0.8 && q.houses > 1) {
        q.burnt++;
        q.houses--;
        this.#log('burnt', { place: c.to, folk: c.folk }, [e], 2);
      }
      if (take) {
        q.folk = c.folk;
        q.unrest = 0.15;
        q.why.taken = e;
        for (const o in s.folks) if (o !== c.folk && o !== B) this.#regard(o, c.folk, -0.15, e);
        const stay = A.filter(p => !p.dead).slice(0, 4);
        for (const p of stay) {
          p.home = c.to;
          p.job = 'guard';
          this.#fetch(p); // from the road they held, too
        }
        c.who = c.who.filter(i => !stay.some(p => p.id === i));
        for (const p of this.here(c.to))
          if (p.folk === B && (p.bold > 0.7 || p.job === 'leader')) {
            const h = this.#haven(p, c.to);
            if (h) this.#send('leaving', c.to, h, [p], {}, [e], true);
          }
        if (!c.who.length) return this.#home(c);
      }
    }
    this.#back(c);
  }
}
