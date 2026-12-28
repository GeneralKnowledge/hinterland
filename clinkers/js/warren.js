// One warren: the rock it is cut into, everybody in it, what they have, and why they do what they do. No drawing in it.
// It runs from one thing done to the next, so it gives the same whether it is watched or not, and somebody's place at any moment follows from
// what they are doing (`where`). Everything that matters is an event with its causes (`why`), in the form hinterland/DECISIONS.md asks for.
import { draw } from 'base/random.js';
import { Rock, cell, place, far, metres, C, W, H, D, OPEN, BOARD, POOL, WATER, NAMED, ORE } from './rock.js';
import * as crusade from './crusade.js';
import { name, thing, KINDS, DOES, QUIRKS } from './names.js';

export const DAY = 900, // seconds in one of their days, which is the day outside as well
  PACE = 1.5, // metres a second
  GROWN = 9, // days from the bed until one is
  SPROUT = 6, // days in the bed
  OLD = 215; // and from here on they are old
const dY = W,
  dZ = W * H,
  inside = (x, y, z, m) => x >= m && y >= 4 && z >= m && x < W - m && y < H - m && z < D - m,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  TEMPERS = ['hot', 'greedy', 'proud', 'curious', 'brave', 'kind'],
  CRAFTS = ['dig', 'smelt', 'forge', 'tend', 'haul'],
  // What makes a body broad, and what makes it long: hours of the one and of the other, by what is done.
  HEAVY = {
    dig: 1,
    carve: 0.25,
    smelt: 1,
    char: 0.8,
    wood: 1,
    slag: 1,
    bail: 1,
    bout: 3,
    fight: 6,
    charge: 2,
    mend: 0.5,
    forge: 0.35,
    bury: 0.6,
  },
  FINE = {
    forge: 0.65,
    hone: 0.5,
    carve: 0.4,
    crave: 1.6,
    cook: 0.8,
    tend: 0.9,
    nurse: 1.2,
    sow: 1.2,
    gaze: 0.5,
    sit: 0.03,
    mend: 0.5,
    visit: 1,
  };
// Made to measure, each for one of them: how many bars it takes, and what it is worth.
export const KIT = { claws: 1, helm: 1, arms: 2, plate: 3 };
export const HALLS = {
  hearth: [9, 8, 9],
  forge: [7, 6, 7],
  furnace: [6, 5, 9],
  nests: [5, 4, 4],
  cradle: [5, 4, 4],
  beds: [6, 5, 4],
  hoard: [5, 5, 6],
  loft: [3, 2, 3],
  cathedral: [9, 12, 15],
}; // half as wide, half as deep, how high, in cells
const WIDE = { forge: 3, furnace: 3, hoard: 3, cathedral: 4 }; // what is hauled there needs a wider way: the only ones a person can crawl along
const HEAR = 50, // how far off steps are heard once the first alarm is over, in cells
  FAINT = 0.3, // how much noise it takes for word to go round
  DIN = 80, // seconds until somebody has run and told those who are too busy fighting to hear
  ALARM = 90, // seconds in which nobody at all shows itself, wherever it is
  QUIET = ['bolt', 'lurk', 'peek', 'shadow'];
export const DOOR = [48, 14, 0]; // where the crack in the hillside is

export const WORD = { claws: 'claws', helm: 'helm', arms: 'arm and shin plates', plate: 'breastplate' };

export class Warren {
  // world: what several warrens share: { hear(warren, what, ...) }, see peaks.js. s: a state that was kept.
  constructor({ id = 'A', seed = 1, called = 'Underclag', born = 0 } = {}, s) {
    if (s) {
      this.s = s;
      this.rock = new Rock(s.seed, s.rock);
      delete s.rock;
    } else {
      this.s = {
        id, seed, called, born, now: born * DAY, luck: {}, next: 1, people: [], gone: [], rooms: [], spots: [], works: [], things: [], log: [], bones: [], bell: null, others: {}, battle: null, crews: [],
        have: { iron: 0, copper: 0, murk: 0, wood: 24, coal: 10, slag: 0, caps: 60, stew: 12, picks: 14, blades: 0, bars: { iron: 3, copper: 1, murk: 0 }, odd: [] },
        heads: 1, dayDone: born, planned: 0, stir: 0, peak: 0, made: { picks: 0, bars: 0, dug: 0, slag: 0, trees: 0 },
      }; // prettier-ignore
      this.rock = new Rock(seed);
      this.#found();
    }
    this.id = this.s.id;
    this.stranger = null; // somebody from above who is in here now: { at, noise }, set by whoever draws the game
    this.world = null;
    this.bangs = []; // what has just gone off, for whoever listens: { at, t, big }
    this.s.have.powder ??= 0;
  }
  save() {
    return { ...structuredClone(this.s), rock: this.rock.save() };
  }
  get day() {
    return this.s.now / DAY;
  }
  get night() {
    const h = this.day % 1;
    return h > 0.78 || h < 0.12;
  }
  #r(of) {
    return draw(this.s, of);
  }
  #of(of, l) {
    return l[Math.floor(this.#r(of) * l.length)];
  }

  // ---------------------------------------------------------------- the beginning
  #found() {
    const { s, rock } = this,
      [x, y] = DOOR;
    // a crack the frost made, and the cave behind it; the rest they dig
    const k = rock.k;
    for (let z = 0; z < 22; z++) {
      const X = x + Math.round(2.2 * Math.sin(z * 0.33)),
        h = z < 3 ? 5 : z > 15 ? 4 : 4 - +(z % 9 === 5);
      for (let i = -1; i <= 1; i++) for (let j = 0; j < h; j++) k[cell(X + i, y + j, z)] = OPEN;
    }
    const c = cell(x + 3, y, 27);
    for (const o of rock.hall(c, HALLS.hearth)) k[o] = OPEN;
    this.s.door = cell(x, y, 1);
    rock.fresh.length = 0;
    rock.index();
    this.#furnish({ kind: 'hearth', at: c });
    // with them come two crews and what they could carry
    for (let i = 0; i < 2; i++) s.crews.push({ id: i, called: this.#name() });
    for (let i = 0; i < 10; i++) {
      const p = this.#person({ crew: i % 2, born: s.born - 40 - 60 * this.#r('age') });
      p.at = this.rock.near(c + (i % 5) - 2 + dZ * ((i % 3) - 1));
      p.long = clamp(p.look * 1.1 - 0.05, 0, 1); // they have lives behind them
      p.craft[p.long > 0.5 ? 'forge' : 'dig'] += 0.25;
    }
    const e = this.event('founded', { by: s.people[0].id, who: s.people.map(p => p.id), w: 3 });
    this.first = e.id;
    for (const [kind, near] of [['nests', c], ['furnace', c], ['beds', c], ['forge', c]]) this.#work(kind, near, [e.id], true); // prettier-ignore
  }
  #name() {
    const taken = new Set([...this.s.people, ...this.s.gone].map(p => p.name));
    for (const c of this.s.crews ?? []) taken.add(c.called);
    return name(() => this.#r('names'), taken);
  }
  #person(o = {}) {
    const { s } = this,
      p = {
        id: s.id + 'p' + s.next++, of: s.id, name: this.#name(), by: null, crew: 0, born: this.day, kin: [], temper: {}, craft: {}, hp: 1, fed: 1, rest: 0.4 + 0.6 * this.#r('rest'), heart: [], ties: {}, knows: [],
        size: 0.88 + 0.24 * this.#r('looks'), look: this.#r('looks'), long: 0.4 + 0.2 * this.#r('looks'), wild: 0, did: [0, 0], kit: {}, wears: [], pick: 0, obs: null, mute: false, at: 0, act: null, ...o,
      }; // prettier-ignore
    for (const t of TEMPERS) p.temper[t] = this.#r('temper');
    for (const c of CRAFTS) p.craft[c] = 0.15 + 0.5 * this.#r('craft') ** 2;
    for (const g of ['belt', 'shawl', 'ring']) if (this.#r('looks') < 0.35) p.wears.push(g);
    s.people.push(p);
    return p;
  }
  who(id) {
    return this.s.people.find(p => p.id === id) ?? this.s.gone.find(p => p.id === id) ?? this.world?.who(id);
  }
  say = id => {
    const p = this.who(id);
    return p ? p.name : 'somebody';
  };
  grown = p => this.day - p.born >= GROWN;
  sizeOf = p => p.size * clamp(0.45 + (0.55 * (this.day - p.born)) / GROWN, 0.45, 1);
  stage = p => (this.day - p.born < GROWN ? 'button' : this.day - p.born > OLD ? 'old' : 'grown');
  // Whether what was made for somebody still goes on: a body does not stay as it was measured.
  fits = (p, k) => Math.abs(p.size / k.size - 1) < 0.09 && Math.abs(p.long - k.long) < 0.2;
  worn(p, kind) {
    const k = p.kit[kind];
    return k && this.fits(p, k) ? 0.5 + 0.5 * k.good : 0;
  }
  get own() {
    return this.s.people.filter(p => p.of === this.id);
  }

  // ---------------------------------------------------------------- what happened, and what it does to them
  // o: { by, to, who, what, n, at, w }: w is how long it is remembered: 0 days, 1 weeks, 2 seasons, 3 for ever. why: what led to it.
  event(kind, o = {}, why = []) {
    const { s } = this,
      e = {
        id: s.id + 'e' + s.next++,
        day: this.day,
        kind,
        place: s.id,
        w: 1,
        ...o,
        why: why.filter(Boolean),
      };
    s.log.push(e);
    this.world?.tell?.(this, e);
    return e;
  }
  find(id) {
    return this.s.log.find(e => e.id === id) ?? this.world?.find(id);
  }
  // Something somebody carries about with them, good or bad, and what it was.
  #feel(p, n, e) {
    if (!p) return;
    p.heart.push({ n, e: e?.id ?? e, d: this.day });
    if (p.heart.length > 14) p.heart.shift();
    if (e?.id && e.w > 1) this.#learn(p, e.id);
  }
  #learn(p, id) {
    if (!p.knows.includes(id)) p.knows.push(id);
    if (p.knows.length > 24) p.knows.shift();
  }
  mood(p) {
    let m = 0;
    for (const h of p.heart) m += h.n * Math.exp((h.d - this.day) / 7);
    return clamp(m - 0.5 * Math.max(0, 0.35 - p.fed), -1.5, 1.5);
  }
  // What weighs on somebody most (or lifts them, up: true): the event, or null.
  heaviest(p, up = false) {
    let b = null,
      m = 0.05;
    for (const h of p.heart) {
      const v = (up ? h.n : -h.n) * Math.exp((h.d - this.day) / 9);
      if (v > m && h.e) {
        m = v;
        b = h.e;
      }
    }
    return b;
  }
  tie(a, b) {
    return (
      (a.ties[b.id] ?? 0) +
      (a.crew === b.crew && a.of === b.of ? 0.12 : 0) +
      (a.kin.includes(b.id) ? 0.35 : 0)
    );
  }
  #tie(a, b, d) {
    a.ties[b.id] = clamp((a.ties[b.id] ?? 0) + d, -1, 1);
  }
  regard(p) {
    // what the others think of somebody: what they made, whom they get on with
    let n = 0.5 * p.temper.proud + 0.6 * Math.max(...Object.values(p.craft)) + (p.by ? 0.5 : 0);
    for (const t of this.s.things) if (t.by === p.id) n += 0.6 * t.good;
    for (const q of this.own) if (q !== p) n += 0.09 * (q.ties[p.id] ?? 0);
    return n + (this.s.bell === p.id ? 0.25 : 0) - (p.obs ? 0.4 : 0);
  }

  // ---------------------------------------------------------------- halls, ways and what stands in them
  room = kind => this.s.rooms.filter(r => r.kind === kind);
  spots = (kind, free) =>
    this.s.spots.filter(
      q => q.kind === kind && (!free || (!q.by && !q.broken && this.rock.k[q.at] !== POOL)),
    );
  #furnish(r) {
    const { s, rock } = this,
      [x, y, z] = place(r.at),
      id = s.next++;
    s.rooms.push({ id, kind: r.kind, at: r.at, half: HALLS[r.kind], since: this.day, ...(r.mouth && { mouth: r.mouth, of: r.of }) }); // prettier-ignore
    // a spot: where the thing is (from the middle of the hall), and on which side one stands to use it
    const spot = (kind, ox, oz, dx, dz, more) => {
      const want = cell(x + ox + dx, y, z + oz + dz),
        at = rock.near(want, 3);
      if (at < 0) return;
      const [a, , c] = place(at);
      s.spots.push({
        id: s.next++,
        kind,
        room: id,
        at,
        thing: [(x + ox + 0.5) * C, y * C, (z + oz + 0.5) * C],
        yaw: Math.atan2(x + ox - a, z + oz - c),
        by: null,
        ...more,
      });
    };
    if (r.kind === 'hearth') {
      spot('kettle', 0, 0, 0, 2);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * 6.283 + 0.2,
          q = 3.5 + 1.6 * (i % 2);
        spot('sit', 0, 0, Math.round(Math.cos(a) * q), Math.round(Math.sin(a) * q));
      }
      for (let i = 0; i < 3; i++) spot('bed', 6, -3 + i * 2.5, -2, 0, { ripe: this.day + this.#r('beds') }); // mushrooms were there before they were
      spot('bell', -6, 0, 2, 0);
      if (!s.rooms.some(o => o !== r && o.kind === 'forge')) {
        spot('anvil', -4, -5, 1, 2); // the first anvil, and the first pit for charcoal: carried in on somebody's back
        spot('pit', 5, -5, -2, 1);
      }
      spot('store', 6, 2, -2, 0);
      if (s.rooms.length < 2) spot('cradle', 3, 6, 0, -2, { rich: 1, sprout: null }); // a tub of the bed they came out of themselves
    } else if (r.kind === 'forge') {
      spot('anvil', -3, 1, 0, -2);
      spot('anvil', 3, 1, 0, -2);
      spot('bellows', 0, 4, -1, -2);
    } else if (r.kind === 'furnace') {
      spot('smelter', 0, 3, 0, -3);
      spot('pit', -4, -1, 2, 0);
    } else if (r.kind === 'nests')
      for (let i = 0; i < 10; i++) spot('nest', ((i % 5) - 2) * 2, i < 5 ? -2 : 2, 0, 0);
    else if (r.kind === 'beds')
      for (let i = 0; i < 6; i++)
        spot('bed', ((i % 3) - 1) * 4, i < 3 ? -2 : 2, 0, i < 3 ? 2 : -2, {
          ripe: this.day + 1 + this.#r('beds'),
        });
    else if (r.kind === 'cathedral') {
      spot('altar', 0, 9, 0, -2);
      for (let i = 0; i < 10; i++) spot('candles', i % 2 ? 4 : -4, -9 + 4 * (i >> 1), 0, 0);
    } else if (r.kind === 'loft')
      for (let i = 0; i < 12; i++) spot('perch', [-2, -1, 1, 2][i % 4], Math.floor(i / 4) - 1, 0, 0);
    else if (r.kind === 'cradle')
      for (let i = 0; i < 4; i++)
        spot('cradle', ((i % 2) - 0.5) * 5, i < 2 ? -2 : 2, 0, i < 2 ? 2 : -2, { rich: 0.6, sprout: null });
    else if (r.kind === 'hoard')
      for (let i = 0; i < 5; i++)
        spot('shelf', [-3, 0, 3, -3, 3][i], [-3, -4, -3, 2, 2][i], [1, 0, -1, 1, -1][i], [1, 2, 1, 0, 0][i]);
    return id;
  }
  // Plans a hall somewhere in whole rock, with a way to it.
  #work(kind, near, why = [], quick) {
    const { s, rock } = this,
      size = HALLS[kind],
      wide = WIDE[kind] ?? 2;
    let best = null,
      score = 0;
    for (let i = 0; i < (kind === 'cathedral' ? 500 : 90); i++) {
      const [x, y, z] = place(
          quick
            ? near
            : this.#of(
                'sites',
                s.rooms.filter(o => o.kind !== 'loft'),
              ).at,
        ),
        a = 6.283 * this.#r('sites'),
        d = size[0] + 9 + 13 * this.#r('sites'),
        c = [
          Math.round(x + Math.cos(a) * d),
          Math.round(y + (kind === 'furnace' ? 3 : kind === 'hoard' ? -4 : 0) + 9 * (this.#r('sites') - 0.6)),
          Math.round(z + Math.sin(a) * d),
        ];
      if (c[1] < 6 || c[1] > H - Math.max(14, size[2] + 3)) continue;
      if (c[0] < 4 || c[2] < 14 || c[0] > W - 5 || c[2] > D - 5) continue;
      const o = cell(...c),
        q =
          (kind === 'cathedral' && rock.wet(o, size) ? 0 : rock.whole(o, size)) -
          0.004 * d -
          0.012 * Math.abs(c[1] - y);
      if (q > score) {
        score = q;
        best = [o, cell(x, y, z)];
      }
    }
    if (!best || score < 0.7) return null;
    const from = this.#edge(best[1], best[0]),
      cells = [
        ...rock.bore(from, best[0], 1, wide),
        ...(kind === 'cathedral' ? crusade.nave : rock.hall.bind(rock))(
          ...(kind === 'cathedral' ? [rock] : []),
          best[0],
          size,
        ),
      ];
    return this.#begin({
      kind,
      at: best[0],
      cells,
      why,
      urge: kind === 'cathedral' ? 1.7 : kind === 'nests' || kind === 'beds' || kind === 'cradle' ? 1.2 : 1,
    });
  }
  // The place in the open nearest to where one wants to get to, from a hall outwards.
  #edge(from, to) {
    let b = from,
      e = 1e9;
    const lofts = this.room('loft').map(r => r.at); // nothing wide is ever dug from where they hide
    const d = this.rock.field(from),
      { no } = this.rock;
    for (let c = 0; c < no.length; c++)
      if (
        no[c] &&
        d[no[c]] &&
        d[no[c]] < 420 &&
        this.rock.floored(c) &&
        this.rock.wall(c) &&
        !lofts.some(o => far(o, c) < 10)
      ) {
        const q = far(c, to) + d[no[c]] * 0.035;
        if (q < e) {
          e = q;
          b = c;
        }
      }
    return b;
  }
  // A place to hide: a hole high in the wall of a hall, too small for anybody from above, with a bend in it and a hollow behind.
  #loft(r, why) {
    const { rock, s } = this,
      [x, y, z] = place(r.at),
      [a, b, h] = r.half,
      solid = c => ![OPEN, POOL, WATER].includes(rock.k[c]);
    let best = null,
      score = 0;
    for (let i = 0; i < 260; i++) {
      const [u, v] = [[1, 0], [0, 1], [-1, 0], [0, -1]][Math.floor(this.#r('lofts') * 4)], // prettier-ignore
        side = Math.round((this.#r('lofts') - 0.5) * 1.2 * (u ? b : a)),
        Y = y + 4 + Math.floor(this.#r('lofts') * (h - 4)),
        turn = this.#r('lofts') < 0.5 ? 1 : -1;
      let [X, Z] = u ? [x, z + side] : [x + side, z],
        n = 0;
      if (!inside(X + 14 * u, Y, Z + 14 * v, 6) || rock.k[cell(X, Y, Z)] !== OPEN) continue;
      while (n++ < 14 && rock.k[cell(X, Y, Z)] === OPEN && rock.k[cell(X, Y + 1, Z)] === OPEN)
        ((X += u), (Z += v));
      const mouth = cell(X, Y, Z),
        l = [],
        go = (q, w, m, up) => {
          for (let k = 0; k < m; k++) {
            l.push(cell(X, Y0, Z), cell(X, Y0 + 1, Z));
            ((X += q), (Z += w));
            if (k === m - 1 && up) (l.push(cell(X, Y0, Z), cell(X, Y0 + 1, Z)), Y0++);
          }
        };
      let Y0 = Y;
      go(u, v, 3, 1);
      go(v * turn, u * turn, 3, 1);
      go(v * turn, u * turn, 3, 0);
      if (!inside(X, Y0, Z, 7)) continue;
      const at = cell(X, Y0, Z),
        whole = rock.whole(at, HALLS.loft);
      // nothing open near the way in, after its first steps, nor near the hollow: thin rock crumbles, and it could be looked into
      const shut = (c, r) => {
        for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let d = -r; d <= r; d++) if (!solid(c + a + b * dY + d * dZ)) return false; // prettier-ignore
        return true;
      };
      if (whole < 0.9 || !l.every(solid) || !l.slice(6).every(c => shut(c, 2))) continue;
      const hollow = rock.hall(at, HALLS.loft);
      if (!hollow.every(c => shut(c, 2))) continue;
      const q = whole * 8 + (Y - y);
      if (q > score) {
        score = q;
        best = { at, mouth, cells: [...l, ...hollow] };
      }
    }
    return best && this.#begin({ kind: 'loft', of: r.id, ...best, why: [why], urge: 1.5 });
  }
  // From one of these holes to another, only for them: so that there are always two ways out of it, whatever anybody puts in the halls.
  #burrow() {
    const { rock, s } = this,
      l = this.room('loft'),
      met = (a, b) => s.burrows?.some(o => o.includes(a.id) && o.includes(b.id)),
      ways = r => (s.burrows ?? []).filter(o => o.includes(r.id)).length;
    const pairs = l.flatMap(a => l.filter(b => a !== b && ways(a) < 2 && !met(a, b)).map(b => [a, b, far(a.at, b.at) + 25 * ways(a)])); // prettier-ignore
    const hidden = new Set(s.secret);
    for (const [a, b] of pairs.sort((p, q) => p[2] - q[2]).slice(0, 8)) {
      // one step at a time, so that it is one of them wide and one of them high; and never through a hall, where it could be looked into
      let [x, y, z] = place(a.at);
      const to = place(b.at),
        cells = [];
      for (let i = 0; i < 300 && (x !== to[0] || y !== to[1] || z !== to[2]); i++) {
        cells.push(cell(x, y, z), cell(x, y + 1, z));
        const dx = to[0] - x,
          dy = to[1] - y,
          dz = to[2] - z;
        if (dy && Math.abs(dx) + Math.abs(dz) <= Math.abs(dy) * 1.2) y += Math.sign(dy);
        else if (Math.abs(dx) > Math.abs(dz) || (dx && this.#r('lofts') < 0.35)) x += Math.sign(dx);
        else z += Math.sign(dz);
      }
      const free = c => [OPEN, POOL, WATER].includes(rock.k[c]);
      if (cells.some(c => [0, 1, -1, 2, -2, dZ, -dZ, 2 * dZ, -2 * dZ, dY, -dY, 2 * dY, -2 * dY].some(o => free(c + o) && !hidden.has(c + o)))) continue; // prettier-ignore
      (s.burrows ??= []).push([a.id, b.id]);
      return this.#begin({ kind: 'burrow', at: b.at, cells: cells.filter(c => !free(c)), why: [], urge: 1.2 }); // prettier-ignore
    }
    return null;
  }
  // What is under somebody's place, or under where all ways start, is not dug away.
  #kept(c) {
    if (this.keep?.n !== this.s.spots.length) {
      this.keep = { n: this.s.spots.length, c: new Set() };
      for (const o of [this.s.rooms[0].at, ...this.s.spots.map(q => q.at)])
        for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) this.keep.c.add(o - dY + x + z * dZ);
    }
    return this.keep.c.has(c);
  }
  // Where they hide, and the ways there, with the rock round them: nobody digs into that from anywhere else, or it could be looked into.
  #secret(c) {
    const l = (this.s.secret ??= []);
    if (this.hush?.n !== l.length) {
      this.hush = { n: l.length, c: new Set() };
      for (const o of l) for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) for (let z = -2; z <= 2; z++) this.hush.c.add(o + x + y * dY + z * dZ); // prettier-ignore
    }
    return this.hush.c.has(c);
  }
  #begin(o) {
    const seen = new Set(),
      cells = o.cells.filter(c => !seen.has(c) && seen.add(c) && !this.#kept(c)),
      q = { id: this.s.next++, since: this.day, i: 0, fail: 0, by: null, ...o, cells, all: cells.length };
    this.s.works.push(q);
    if (['loft', 'burrow'].includes(q.kind)) (this.s.secret ??= []).push(...cells);
    return q;
  }
  #finish(q) {
    const { s } = this;
    s.works = s.works.filter(o => o !== q);
    if (HALLS[q.kind]) {
      this.#furnish(q);
      this.event('hall', { what: q.kind, at: q.at, w: 2 }, q.why);
    } else if (q.kind === 'road') this.world?.road?.(this, q);
    else if (q.kind === 'hum') this.#heard(q);
  }

  // ---------------------------------------------------------------- time
  // Runs on until `day`. budget: at most so many milliseconds; true when it has got there.
  advance(day, budget = 0) {
    const until = day * DAY,
      t = budget && performance.now();
    for (let n = 0; ; n++) {
      const at = this.soonest();
      if (at > until) break;
      this.step(at);
      if (budget && !(n & 7) && performance.now() - t > budget) return false;
    }
    this.s.now = Math.max(this.s.now, until);
    return true;
  }
  soonest() {
    let t = Math.min((this.s.dayDone + 1) * DAY, this.s.planned);
    for (const p of this.s.people) {
      const q = p.act ? p.act.t1 : this.s.now;
      if (q < t) t = q;
    }
    return Math.max(t, this.s.now);
  }
  step(t) {
    const { s } = this;
    s.now = Math.max(s.now, t);
    if (s.now >= (s.dayDone + 1) * DAY) {
      s.dayDone++;
      this.#dawn();
    }
    if (s.now >= s.planned) {
      s.planned = s.now + DAY / 5;
      this.#plan();
    }
    for (const p of [...s.people]) {
      if (p.gone || (p.act && p.act.t1 > s.now)) continue;
      if (p.act) this.#done(p);
      if (!p.gone && s.people.includes(p)) this.#choose(p);
    }
  }
  // Where somebody is at a moment, in metres, which way they face, how far they have walked, and whether they still walk.
  where(p, t = this.s.now) {
    const a = p.act;
    if (!a || a.path.length < 2 || t >= a.t0 + a.walk) {
      const c = a ? a.path[a.path.length - 1] : p.at;
      return { p: metres(c), yaw: a?.yaw ?? 0, walked: a?.walk * PACE || 0, moving: 0 };
    }
    const u = Math.max(0, ((t - a.t0) / a.walk) * (a.path.length - 1)),
      i = Math.floor(u),
      k = u - i,
      l = a.path,
      m = [i - 1, i, i + 1, i + 2].map(j => metres(l[clamp(j, 0, l.length - 1)])),
      q = [0, 1, 2].map(
        j =>
          0.5 *
          (2 * m[1][j] +
            (m[2][j] - m[0][j]) * k +
            (2 * m[0][j] - 5 * m[1][j] + 4 * m[2][j] - m[3][j]) * k * k +
            (3 * m[1][j] - m[0][j] - 3 * m[2][j] + m[3][j]) * k * k * k),
      ),
      d = [
        m[2][0] - m[0][0] + (m[3][0] - m[1][0]) * k,
        m[2][1] - m[0][1],
        m[2][2] - m[0][2] + (m[3][2] - m[1][2]) * k,
      ];
    return {
      p: q,
      yaw: Math.atan2(d[0], d[2]),
      climb: Math.abs(d[1]) > 1.6 * Math.hypot(d[0], d[2]) ? Math.sign(d[1]) : 0,
      walked: (t - a.t0) * PACE,
      moving: 1,
    };
  }
  // Begins to do something: goes to a place and is there for so many seconds. False when there is no way.
  #go(p, k, to, secs, o = {}) {
    const path = this.rock.route(p.at, to);
    if (!path) {
      p.lost = (p.lost ?? 0) + 1;
      return false;
    }
    let l = 0;
    for (let i = 1; i < path.length; i++) l += far(path[i - 1], path[i]) * C;
    const walk = l / (PACE * (o.pace ?? 1));
    p.act = { k, path, walk, t0: this.s.now, t1: this.s.now + walk + Math.max(0.2, secs), ...o };
    if (o.spot) {
      const q = this.s.spots.find(q => q.id === o.spot);
      if (q) {
        if (k !== 'sit' && k !== 'gaze') q.by = p.id;
        p.act.yaw = q.yaw;
      }
    }
    return true;
  }
  // Leaves off whatever it was doing, where it is now.
  stop(p) {
    const a = p.act;
    if (!a) return;
    if (a.path.length > 1 && this.s.now < a.t0 + a.walk) {
      let c = a.path[Math.floor(((this.s.now - a.t0) / a.walk) * (a.path.length - 1))];
      if (!this.rock.stand(c)) c = this.rock.near(c);
      if (c >= 0) p.at = c;
    } else p.at = a.path[a.path.length - 1];
    if (a.dead)
      for (const b of this.s.bones) if (b.id === a.dead) ((b.by = null), a.k === 'bury' && (b.at = p.at));
    if (a.back) a.back.forEach(([what, n]) => this.#add(what, n));
    if (a.k === 'pilfer') this.#pilfered(p, this.s.camp?.items.find(t => t.id === a.item) ?? { at: 'gone' });
    if (a.cells) {
      const q = this.s.works.find(q => q.id === a.work);
      if (q) q.cells.splice(q.i, 0, ...a.cells.filter(c => this.rock.k[c] !== OPEN));
    }
    this.#free(p);
    p.act = null;
  }
  #free(p) {
    for (const q of this.s.spots) if (q.by === p.id && !(p.obs && p.obs.spot === q.id)) q.by = null;
  }
  #add(what, n) {
    const h = this.s.have;
    if (what.startsWith('bar.')) h.bars[what.slice(4)] += n;
    else h[what] += n;
  }

  // ---------------------------------------------------------------- what to do next
  #choose(p) {
    const { s } = this;
    if (p.at && !this.rock.stand(p.at)) {
      const { k } = this.rock;
      let c = p.at;
      while (k[c] === OPEN && k[c - dY] === OPEN) c -= dY; // the ground it stood on has been dug away: down one goes
      c = this.rock.near(c, 6);
      if (c < 0 || this.rock.k[p.at] === POOL) {
        if (c < 0 || this.#r('drown') < 0.07) return this.#die(p, 'drowned', [s.wet]);
        this.#feel(p, -0.3, s.wet);
      }
      p.at = c;
    }
    if (p.lost > 4 || !this.rock.field(s.rooms[0].at)[this.rock.no[p.at]]) this.#unstick(p);
    if (this.stranger && this.#hush(p)) return;
    if (p.of !== this.id) return this.#visitor(p);
    if (s.battle && this.#war(p)) return;
    if (!this.stranger) {
      p.hid = null;
      const t = s.things.find(t => t.hid && t.at === p.id),
        q = t && (this.spots('shelf')[0] ?? this.spots('store')[0]);
      if (t && (!q || !this.#go(p, 'hang', q.at, 6, { thing: t.id }))) ((t.at = 'hoard'), (t.hid = false));
      if (p.act) return;
    }
    if (p.rest > 0.1 && p.fed > 0.12 && crusade.act(this, p)) return;
    const child = !this.grown(p);
    if (!child && !this.stranger && this.#gnaw(p)) return;
    if (p.hp < 1 && p.fed > 0.1) p.hp = Math.min(1, p.hp + 0.02);
    if (p.fed < 0.35 && this.#eat(p)) return;
    if (p.rest < 0.12 || (p.hp < 0.35 && p.rest < 0.8)) return this.#sleep(p);
    if (p.obs) {
      if (this.#driven(p)) return;
    }
    if (p.fed < 0.6 && this.#r('eat') < 0.4 && this.#eat(p)) return;
    if (child) {
      if (this.#r('play') < 0.6) return this.#rest(p);
      const k = this.#jobs(p).find(j => j[0] === 'tend');
      if (k && k[2]()) return;
      return this.#rest(p);
    }
    if (!this.stranger && this.#pry(p)) return;
    if (this.#r('idle') < 0.13 - 0.05 * this.mood(p)) return this.#rest(p);
    const l = this.#jobs(p)
      .map(j => [
        j[1] *
          (0.55 + p.craft[j[3]]) *
          (HEAVY[j[0]] ? 1.25 - 0.5 * p.long : 0.8 + 0.4 * p.long) *
          (0.75 + 0.5 * this.#r('jobs')),
        j,
      ])
      .sort((a, b) => b[0] - a[0]);
    for (const [n, j] of l.slice(0, 5))
      if (n > 0.12 && j[2]() !== false && p.act && p.act.t0 === s.now) return;
    this.#rest(p);
  }
  // Walled in, or left on a ledge by somebody's digging: it scrapes its way to where the others are.
  #unstick(p) {
    const home = this.s.rooms[0].at,
      { rock } = this;
    p.lost = 0;
    if (rock.fields.get(home)?.lost < rock.lost) rock.field(home, true);
    const d = rock.field(home);
    if (d[rock.no[p.at]]) return;
    let b = home;
    for (let r = 1; r < 9 && b === home; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (const k of [-r, r]) for (const o of [i + j * dY + k * dZ, i + k * dY + j * dZ, k + i * dY + j * dZ]) if (rock.stand(p.at + o) && d[rock.no[p.at + o]]) b = p.at + o; // prettier-ignore
    p.at = b;
  }
  #doing(k) {
    let n = 0;
    for (const p of this.s.people) if (p.act?.k === k) n++;
    return n;
  }
  // [what, how badly it is wanted, begin it, which craft it takes]
  #jobs(p) {
    const { s } = this,
      h = s.have,
      n = this.own.length,
      l = [],
      open = {},
      free = k => open[k] ?? [],
      take = (list, f) => {
        // what is used is taken now, and given back if it comes to nothing
        for (const [w, m] of list) this.#add(w, -m);
        const ok = f(list);
        if (!ok) for (const [w, m] of list) this.#add(w, m);
        return ok;
      };
    for (const q of s.spots)
      if (!q.by && !q.broken && this.rock.k[q.at] !== POOL) (open[q.kind] ??= []).push(q);
    const ripe = free('bed').filter(q => q.ripe <= this.day);
    if (ripe.length && h.caps < n * 5) {
      const q = ripe[0];
      l.push([
        'tend',
        0.9 + 1.4 * clamp(1 - h.caps / (n * 2), 0, 1),
        () => this.#go(p, 'tend', q.at, 40, { spot: q.id }),
        'tend',
      ]);
    }
    const kettle = free('kettle')[0];
    if (kettle && h.caps >= 6 && h.stew < n * 1.3)
      l.push([
        'cook',
        1 + 1.6 * clamp(1 - h.stew / (n * 0.7), 0, 1),
        () => take([['caps', 6]], back => this.#go(p, 'cook', kettle.at, 34, { spot: kettle.id, back })),
        'tend',
      ]);
    if (
      this.night &&
      (h.wood < 14 + n * 1.6 || h.caps < n) &&
      p.temper.brave > 0.3 &&
      this.#doing('wood') < 4
    )
      l.push([
        'wood',
        (h.caps < n ? 0.9 : 0) + 1.1 + clamp(1 - h.wood / 20, 0, 1),
        () => this.#go(p, 'wood', s.door, 95, { load: 'wood' }),
        'haul',
      ]);
    const pit = free('pit')[0];
    if (pit && h.wood >= 5 && h.coal < 12 + n)
      l.push([
        'char',
        1 + 1.2 * clamp(1 - h.coal / 14, 0, 1),
        () => take([['wood', 5]], back => this.#go(p, 'char', pit.at, 30, { spot: pit.id, back })),
        'smelt',
      ]);
    // coal dust, the yellow that comes off the ore, and the salt that grows on old walls
    if (pit && h.coal > 1 && h.powder < crusade.powder(this))
      l.push([
        'mix',
        1.5 + 0.4 * p.temper.brave,
        () => take([['coal', 1]], back => this.#go(p, 'mix', pit.at, 34, { spot: pit.id, back })),
        'smelt',
      ]);
    const melt = free('smelter')[0],
      metal = ['murk', 'iron', 'copper']
        .filter(m => h[m] >= 3)
        .sort((a, b) => h.bars[a] - h.bars[b] * (b === 'iron' ? 0.5 : 1))[0];
    if (melt && metal && h.coal > 0 && h.bars[metal] < (metal === 'iron' ? 14 : 8)) l.push(['smelt', 1.1 + 0.7 * clamp(1 - h.bars[metal] / 5, 0, 1), () => take([[metal, 3], ['coal', 1]], back => this.#go(p, 'smelt', melt.at, 62, { spot: melt.id, back, metal })), 'smelt']); // prettier-ignore
    const anvil = free('anvil')[0];
    if (anvil && s.heads && h.coal > 0) {
      const threat = Object.values(s.others).some(o => o.war || o.regard < -0.3);
      if (h.bars.iron > 0 && h.picks < 3 + n * 0.3) l.push(['pick', 1.2 + clamp(1 - h.picks / 4, 0, 1), () => take([['bar.iron', 1], ['coal', 1]], back => this.#go(p, 'forge', anvil.at, 32, { spot: anvil.id, back, make: 'pick' })), 'forge']); // prettier-ignore
      if (h.bars.iron > 1 && h.blades < Math.max(threat ? n * 0.6 : 3, crusade.blades(this))) l.push(['blade', threat || crusade.blades(this) ? 1.7 : 0.5, () => take([['bar.iron', 2], ['coal', 1]], back => this.#go(p, 'forge', anvil.at, 44, { spot: anvil.id, back, make: 'blade' })), 'forge']); // prettier-ignore
      if (h.bars.copper > 1 && p.craft.forge > 0.35) l.push(['toy', 0.45 + 0.4 * p.temper.proud, () => take([['bar.copper', 1]], back => this.#go(p, 'forge', anvil.at, 36, { spot: anvil.id, back, make: 'toy' })), 'forge']); // prettier-ignore
    }
    // whoever has nothing made to measure, or has grown out of it, is measured; diggers first, and the bold when there is a threat
    if (
      anvil &&
      s.heads &&
      h.coal > 0 &&
      p.craft.forge > 0.2 &&
      h.bars.iron + h.bars.copper + h.bars.murk > 2
    ) {
      const k = this.#wanting();
      if (k) l.push(['kit', 0.95 + 0.5 * p.long, () => take([['bar.' + k.metal, k.bars], ['coal', 1]], back => this.#go(p, 'forge', anvil.at, 70 + 40 * k.bars, { spot: anvil.id, back, make: 'kit', kind: k.kind, metal: k.metal, bars: k.bars, whose: k.p.id })), 'forge']); // prettier-ignore
    }
    // the bed: somebody has to set it, sit by it, and bring it what is left of the dead
    for (const q of free('cradle')) {
      if (!q.sprout && n + this.#coming() < this.#places() && h.caps > 8 + n * 0.6)
        l.push([
          'sow',
          1.3,
          () => take([['caps', 6]], back => this.#go(p, 'sow', q.at, 40, { spot: q.id, back })),
          'tend',
        ]);
      else if (q.sprout && this.day - q.sprout.last > 0.8)
        l.push([
          'nurse',
          1.25 + 0.5 * (this.day - q.sprout.last),
          () => this.#go(p, 'nurse', q.at, 24, { spot: q.id }),
          'tend',
        ]);
    }
    // when nothing is wanting there is still a smith who can't leave a thing alone, and there is always more wall
    if (anvil && s.heads) {
      const [o, k] = this.#worst();
      if (k) l.push(['hone', 0.35 + 0.5 * k.wear + 0.3 * p.craft.forge, () => this.#go(p, 'hone', anvil.at, 45, { spot: anvil.id, whose: o.id, kind: k.kind }), 'forge']); // prettier-ignore
    }
    if (this.#doing('carve') < n * 0.3) l.push(['carve', 0.3 + 0.3 * p.temper.proud, () => this.#carve(p), 'dig']); // prettier-ignore
    const dead = s.bones.find(b => !b.by && this.day - b.day > 0.15);
    if (dead && s.spots.some(q => q.kind === 'cradle')) l.push(['bury', 1.9 + 0.6 * p.temper.kind, () => { dead.by = p.id; const c = this.rock.near(dead.at, 3); if (c >= 0 && this.#go(p, 'lift', c, 6, { dead: dead.id })) return true; dead.by = null; dead.day += 1; return false; }, 'haul']); // prettier-ignore
    const at = s.works.length && this.#doing('dig');
    if (at < Math.max(3, n * 0.45))
      for (const [i, q] of s.works.entries()) {
        if (q.fail > 60) continue;
        if (q.only && q.only !== p.id) continue;
        l.push([
          'dig',
          (q.urge ?? 1) * (1.15 - 0.08 * at - 0.16 * Math.min(i, 3)),
          () => this.#dig(p, q),
          'dig',
        ]);
      }
    if (this.night && h.slag > 6)
      l.push([
        'slag',
        0.5 + h.slag * 0.03,
        () => take([['slag', 5]], back => this.#go(p, 'slag', s.door, 14, { load: 'sack', back })),
        'haul',
      ]);
    const wet = this.#wet();
    if (wet && this.#doing('bail') < 5)
      l.push(['bail', 2.2, () => this.#go(p, 'bail', wet, 20, { load: 'sack' }), 'haul']);
    const hurt = s.spots.find(q => q.broken && !q.by);
    if (hurt && h.bars.iron > 0)
      l.push([
        'mend',
        1.6,
        () => take([['bar.iron', 1]], back => this.#go(p, 'mend', hurt.at, 40, { spot: hurt.id, back })),
        'forge',
      ]);
    if (!s.heads && h.bars.iron > 0) l.push(['heads', 2, () => { const q = this.spots('anvil')[0]; return !!q && take([['bar.iron', 1]], back => this.#go(p, 'mend', q.at, 50, { back, heads: 1 })); }, 'forge']); // prettier-ignore
    return l;
  }
  #dig(p, q) {
    const { rock, s } = this;
    while (q.i < q.cells.length && (rock.k[q.cells[q.i]] === OPEN || rock.k[q.cells[q.i]] === POOL)) q.i++;
    if (q.i >= q.cells.length) {
      if (!s.people.some(o => o.act?.work === q.id)) this.#finish(q);
      return false;
    }
    const claws = this.worn(p, 'claws');
    if (!claws && p.pick <= 0 && s.have.picks >= 1) {
      s.have.picks--;
      p.pick = 240;
    }
    // whoever is first takes the next cells one can get at
    const home = s.rooms[0].at;
    let at = -1,
      i = q.i;
    for (; i < q.cells.length; i++) {
      const k = rock.k[q.cells[i]];
      if (k !== OPEN && k !== POOL && (at = rock.beside(q.cells[i], home)) >= 0) break;
    }
    if (at < 0) {
      // nobody can get at the rest, unless the ways are not as they were
      if (!s.people.some(o => o.act?.work === q.id)) {
        // a few corners that nobody can get at any more don't make it less of a hall
        if (HALLS[q.kind] && q.kind !== 'loft' && q.cells.length - q.i < 0.25 * q.all)
          return (this.#finish(q), false);
        if (q.vein !== undefined && q.i < 9) (s.shut ??= []).push(q.vein);
        s.works = s.works.filter(o => o !== q);
        if (q.kind === 'hum') this.#heard(q);
      }
      return false;
    }
    const cells = q.cells.splice(i, 6),
      [x, , z] = place(cells[0]),
      [a, , c] = place(at);
    if (
      this.#go(
        p,
        'dig',
        at,
        (claws ? 7 - 2 * claws : p.pick > 0 ? 7.5 : 14) *
          cells.length *
          (1.3 - 0.6 * p.craft.dig) *
          (0.85 + 0.35 * p.long),
        { work: q.id, cells, claws: !!claws, bare: !claws && p.pick <= 0, yaw: Math.atan2(x - a, z - c) },
      )
    ) {
      q.fail = 0;
      return true;
    }
    q.cells.splice(i, 0, ...cells);
    if (++q.fail > 40) {
      q.i = Math.min(q.cells.length, q.i + 6);
      q.fail = 0;
    }
    return false;
  }
  #eat(p) {
    const h = this.s.have,
      raw = h.stew < 1;
    if (raw && h.caps < 1) {
      return false;
    }
    const q = this.#seat(p);
    if (!q) return false;
    const what = raw ? 'caps' : 'stew';
    if (!this.#go(p, 'eat', q.at, 22, { spot: q.id, raw, back: [[what, 1]] })) return false;
    this.#add(what, -1);
    return true;
  }
  #seat(p) {
    const l = this.spots('sit').filter(q => this.rock.k[q.at] !== POOL),
      taken = new Set(this.s.people.map(o => o.act?.spot));
    const free = l.filter(q => !taken.has(q.id));
    // beside somebody one likes, if there is a place
    let b = null,
      e = -1e9;
    for (const q of free.length ? free : l) {
      let n = 0.6 * this.#r('seats');
      for (const o of this.s.people)
        if (o !== p && o.act && (o.act.k === 'sit' || o.act.k === 'eat') && far(o.act.path.at(-1), q.at) < 4)
          n += this.tie(p, o);
      if (n > e) {
        e = n;
        b = q;
      }
    }
    return b;
  }
  #sleep(p) {
    const l = this.spots('nest', true);
    // they sleep in heaps, each crew in its own
    const q = l.length ? l[(p.crew * 5 + Math.floor(p.look * 5)) % l.length] : null;
    if (q && this.#go(p, 'sleep', q.at, 230 * (1 - p.rest) + 40, { spot: q.id })) return true;
    p.act = null;
    this.#go(p, 'sleep', p.at, 200, { cold: 1 }) || this.#stand(p);
  }
  #stand(p, s = 12) {
    p.act = { k: 'stand', path: [p.at], walk: 0, t0: this.s.now, t1: this.s.now + s, yaw: 6.283 * p.look };
  }
  #rest(p) {
    const shelf = this.spots('shelf');
    if (shelf.length && this.s.things.some(t => t.at === 'hoard') && this.#r('gaze') < 0.3) {
      const q = this.#of('gaze', shelf);
      if (this.#go(p, 'gaze', q.at, 20 + 20 * p.temper.greedy, { spot: q.id })) return;
    }
    const q = this.#seat(p);
    if (q && this.#go(p, 'sit', q.at, 18 + 26 * this.#r('sit'), { spot: q.id })) {
      p.act.how = this.#r('sit') < 0.16 ? 'drum' : 'talk';
      return;
    }
    this.#stand(p);
  }

  // ---------------------------------------------------------------- something is done
  #done(p) {
    const { s } = this,
      a = p.act,
      h = s.have,
      busy = (s.now - a.t0) / DAY;
    p.at = a.path[a.path.length - 1];
    p.act = null;
    if (!(p.obs && p.obs.spot === a.spot)) this.#free(p);
    else for (const q of s.spots) if (q.by === p.id && q.id !== p.obs.spot) q.by = null;
    p.did[0] += busy * (HEAVY[a.k] ?? 0);
    p.did[1] += busy * (FINE[a.k] ?? 0);
    p.fed = Math.max(0, p.fed - busy * 0.95);
    if (a.k !== 'sleep') p.rest = Math.max(0, p.rest - busy * 1.35);
    const learn = (c, n = 0.003 + 0.004 * p.long) =>
      (p.craft[c] = Math.min(1.2, p.craft[c] + n * (1.3 - p.craft[c])));
    switch (a.k) {
      case 'dig':
        this.#dug(p, a);
        learn('dig');
        break;
      case 'tend': {
        const q = s.spots.find(q => q.id === a.spot);
        if (q) {
          q.ripe = this.day + 1.7 - 0.5 * p.craft.tend;
          h.caps += 11 + Math.round(4 * p.craft.tend);
        }
        learn('tend');
        break;
      }
      case 'sow': {
        const q = s.spots.find(q => q.id === a.spot);
        if (q && !q.sprout) q.sprout = { by: p.id, day: this.day, last: this.day, care: {} };
        break;
      }
      case 'nurse': {
        const c = s.spots.find(q => q.id === a.spot)?.sprout;
        if (c) {
          c.last = this.day;
          c.care[p.id] = (c.care[p.id] ?? 0) + 1;
        }
        learn('tend');
        break;
      }
      case 'lift': {
        const b = s.bones.find(b => b.id === a.dead),
          l = s.spots.filter(q => q.kind === 'cradle' && this.rock.k[q.at] !== POOL),
          q = l.length && l.sort((a, b) => (a.gave?.length ?? 0) - (b.gave?.length ?? 0))[0];
        if (b && !(q && this.#go(p, 'bury', q.at, 30, { load: 'sack', dead: b.id, into: q.id }))) b.by = null;
        break;
      }
      case 'bury':
        this.#bury(p, a);
        break;
      case 'cook':
        h.stew += 7;
        learn('tend');
        break;
      case 'wood':
        s.made.trees = (s.made.trees ?? 0) + 0.25; // four go for a tree, at night
        this.#abroad(p, a);
        break;
      case 'char':
        h.coal += 4;
        learn('smelt');
        break;
      case 'mix': {
        h.powder += 3;
        learn('smelt');
        const f = s.faith;
        if (f && !f.powder) f.powder = this.event('powder', { by: p.id, w: 2 }, [f.church]).id;
        else if (this.#r('powder') < 0.07) {
          h.powder -= 3;
          this.#blast(p.at, p, 0.5, this.event('went off', { by: p.id, w: 2 }, [f?.powder]).id);
        }
        break;
      }
      case 'throw':
        this.#blast(a.aim, p, 1);
        break;
      case 'smelt':
        h.bars[a.metal]++;
        h.slag++;
        s.made.bars++;
        learn('smelt');
        break;
      case 'forge':
        this.#made(p, a);
        learn('forge', 0.006 + 0.005 * p.long);
        break;
      case 'mend': {
        const q = s.spots.find(q => q.id === a.spot);
        if (q) q.broken = false;
        if (a.heads) s.heads = 1;
        break;
      }
      case 'hang': {
        const t = s.things.find(t => t.id === a.thing);
        if (t && t.at === p.id) ((t.at = 'hoard'), (t.hid = false));
        break;
      }
      case 'gnaw': {
        const b = this.s.boards?.find(b => b.e === a.board);
        if (!b || b.gap !== null) break;
        b.gap = a.cell;
        for (const c of [a.cell, a.cell + dY]) if (this.rock.k[c] === BOARD) this.rock.dig(c);
        this.event('gnawed', { by: p.id, w: 2 }, [b.e]);
        break;
      }
      case 'pry':
        this.#pried(p, a);
        break;
      case 'pilfer':
        this.#pilfered(p, s.camp?.items.find(t => t.id === a.item) ?? { at: 'gone' });
        break;
      case 'hone': {
        const o = s.people.find(o => o.id === a.whose),
          k = o?.kit[a.kind];
        if (k) k.wear = Math.max(0, k.wear - 0.25 - 0.3 * p.craft.forge);
        if (o && o !== p) this.#tie(o, p, 0.02);
        learn('forge', 0.002);
        break;
      }
      case 'carve': {
        // mostly rings and teeth; now and then what is on its mind
        s.made.carved = (s.made.carved ?? 0) + 1;
        const e = this.#r('carved') < 0.06 && this.heaviest(p, this.mood(p) > 0);
        if (e) this.#feel(p, 0.08, this.event('carved', { by: p.id, what: a.hall, w: 1 }, [e]));
        break;
      }
      case 'slag':
        s.made.slag += 5;
        break;
      case 'bail': {
        let n = 0;
        for (const c of [...this.rock.pools].sort((a, b) => ((b / W) | 0) % H - (((a / W) | 0) % H) || a - b)) if (n < 16 && this.rock.k[c + dY] !== POOL) { this.rock.fill(c, OPEN); n++; } // prettier-ignore
        if (n) this.rock.fields.clear();
        break;
      }
      case 'eat':
        p.fed = Math.min(1, p.fed + (a.raw ? 0.55 : 0.85));
        if (a.raw && this.#r('raw') < 0.1) this.#feel(p, -0.05, null);
        this.#company(p);
        break;
      case 'sleep':
        p.rest = 1;
        if (a.cold) this.#feel(p, -0.06, null);
        break;
      case 'sit':
        this.#company(p);
        break;
      case 'gaze':
        this.#gazed(p);
        break;
      case 'crave':
        this.#craved(p, a);
        break;
      case 'bout':
        break;
    }
  }
  #dug(p, a) {
    const { s, rock } = this;
    if (a.claws) this.#wear(p, 'claws', a.cells.length / 2600);
    else p.pick -= a.cells.length;
    const work = s.works.find(q => q.id === a.work);
    const theirs = ['loft', 'burrow'].includes(work?.kind);
    for (const c of a.cells) {
      // who digs with care hears water behind the rock and lets it be; who is driven hears nothing
      if (
        !work?.only &&
        [1, -1, dY, -dY, dZ, -dZ].some(o => rock.k[c + o] === WATER) &&
        this.#r('water') > 0.012 * (1.3 - p.craft.dig)
      )
        continue;
      if (this.#kept(c) || (!theirs && this.#secret(c))) continue; // prettier-ignore
      const was = rock.dig(c);
      s.made.dug++;
      if (NAMED[was]) s.have[NAMED[was]] += 0.7;
      if (was !== OPEN)
        for (const o of [1, -1, dY, -dY, dZ, -dZ])
          if (rock.k[c + o] === WATER) {
            this.#breach(p, c + o, a.work);
            return;
          }
    }
    if (p.pick <= 0 && this.#r('pick') < 0.08)
      this.#feel(p, -0.08, this.event('broke', { by: p.id, what: 'pick', at: p.at, w: 0 }));
    const q = s.works.find(q => q.id === a.work);
    if (q && q.i >= q.cells.length && !s.people.some(o => o !== p && o.act?.work === q.id)) this.#finish(q);
  }
  #wet() {
    const { pools, k } = this.rock;
    if (!pools.size) return 0;
    const home = this.rock.field(this.s.rooms[0].at);
    for (const c of pools) if (k[c + dY] !== POOL) for (const o of [dY, dY + 1, dY - 1, dY + dZ, dY - dZ, 2 * dY, 1, -1, dZ, -dZ]) if (this.rock.stand(c + o) && home[this.rock.no[c + o]]) return c + o; // prettier-ignore
    return 0;
  }
  #breach(p, c, work) {
    const { s, rock } = this,
      pocket = rock.pockets.find(q => q.cells.includes(c));
    if (!pocket) return;
    const q = s.works.find(q => q.id === work),
      e = this.event(
        'breach',
        { by: p.id, what: 'water', n: pocket.cells.length, at: c, w: 3 },
        q?.why?.slice(0, 1),
      );
    for (const o of pocket.cells) rock.fill(o, OPEN);
    rock.flood(c, Math.round(pocket.cells.length * 0.8));
    s.wet = e.id;
    s.works = s.works.filter(o => o !== q);
    for (const o of s.people) {
      const at = o.act ? this.rock.near(this.#cellOf(o), 1) : o.at;
      if (rock.k[this.#cellOf(o)] === POOL || at < 0) {
        this.stop(o);
      }
      this.#feel(o, -0.15, e);
    }
    this.#feel(p, -0.5, e);
    for (const o of s.people) if (o !== p) this.#tie(o, p, -0.08);
  }
  #cellOf(p) {
    const [x, y, z] = this.where(p).p;
    return cell(Math.floor(x / C), Math.floor(y / C + 0.01), Math.floor(z / C));
  }
  // Out in the open at night, for wood. It is where most goes wrong.
  #abroad(p) {
    const r = this.#r('abroad'),
      h = this.s.have;
    h.wood += 6;
    if (h.caps < this.own.length * 2) h.caps += 7; // and whatever grows on the stumps
    if (r < 0.025) {
      const what = this.#of('abroad', [
        'a hammer no longer than a finger',
        'one small boot with an iron sole',
        'a lamp',
        'a purse of nails',
      ]);
      this.#feel(p, -0.2, this.event('lost', { by: p.id, what, w: 1 }));
    } else if (r < 0.05) {
      const what = this.#of('abroad', [
        'a hen',
        'a door hinge',
        'a horseshoe',
        'somebody’s Sunday spoon',
        'a row of buttons',
        'a scythe',
      ]);
      const e = this.event('lifted', { by: p.id, what, w: 1 });
      this.#feel(p, 0.25, e);
      h.odd.push({ what, e: e.id });
      if (h.odd.length > 8) h.odd.shift();
    } else if (r < 0.056 && p.temper.brave < 0.75) {
      // stayed until the sun came up
      const e = this.event('sunstruck', { by: p.id, w: 2 });
      p.hp = Math.min(p.hp, 0.3);
      this.#feel(p, -0.7, e);
    }
  }
  #made(p, a) {
    const { s } = this,
      h = s.have;
    if (a.make === 'kit') this.#fitted(p, a);
    else if (a.make === 'pick') {
      h.picks++;
      s.made.picks++;
    } else if (a.make === 'blade') h.blades++;
    else {
      const e = this.event('toy', {
        by: p.id,
        what: this.#of('toys', [
          'a beetle that walks',
          'a whistle nobody can hear',
          'a spoon with a hinge',
          'a very small door',
          'a frog that shuts',
        ]),
        w: 0,
      });
      this.#feel(p, 0.12, e);
      const c = s.people.find(o => !this.grown(o) && o.of === this.id);
      if (c) {
        this.#feel(c, 0.2, e);
        this.#tie(c, p, 0.1);
      }
    }
  }

  // ---------------------------------------------------------------- sitting together
  #company(p) {
    const near = this.s.people.filter(
      o =>
        o !== p &&
        o.act &&
        (o.act.k === 'sit' || o.act.k === 'eat') &&
        this.s.now > o.act.t0 + o.act.walk &&
        far(o.act.path.at(-1), p.at) < 7,
    );
    if (!near.length) return;
    const o = this.#of('talk', near),
      t = this.tie(p, o);
    // what one knows, the other hears
    const news = p.knows.filter(e => !o.knows.includes(e));
    if (news.length && !p.mute) {
      const id = this.#of('talk', news),
        e = this.find(id);
      this.#learn(o, id);
      if (e) this.#told(o, e, p);
    }
    const sore =
        Math.max(0, -this.mood(p)) * 0.04 +
        0.03 * p.temper.hot * p.temper.hot +
        0.03 * p.wild -
        0.04 * p.temper.kind,
      r = this.#r('talk');
    if (r < 0.006 + Math.max(0, sore) + Math.max(0, -t) * 0.1) return this.#quarrel(p, o);
    const g = (0.035 + 0.03 * p.temper.kind) * (this.#r('talk') < 0.8 ? 1 : -0.6);
    this.#tie(p, o, g);
    this.#tie(o, p, g);
    if (g > 0 && this.mood(p) < -0.3 && t > 0.4) this.#feel(p, 0.12, null); // a friend helps
  }
  // What hearing of something does: it is taken as the hearer feels about whoever did it.
  #told(o, e, by) {
    if (e.kind === 'theft' && e.by && e.place === this.id) this.#tie(o, { id: e.by }, -0.15);
    if (
      e.other &&
      this.s.others[e.other] &&
      (e.kind === 'cheated' || e.kind === 'stolen' || e.kind === 'slain')
    )
      this.#feel(o, -0.12, e);
  }
  #quarrel(p, o) {
    const { s } = this,
      cause = this.heaviest(p),
      about = this.#of('quarrels', [
        'who left the fire low',
        'a missing spoon',
        'whose turn it was',
        'the right way to hold a hammer',
        'something said last week',
        'the last of the stew',
        'whether the humming is getting louder',
      ]),
      e = this.event('quarrel', { by: p.id, to: o.id, what: about, at: p.at, w: 1 }, [cause]);
    this.#tie(p, o, -0.22);
    this.#tie(o, p, -0.25);
    this.#feel(o, -0.12, e);
    if (this.#r('quarrels') > 0.25 + 0.5 * p.temper.hot * (1 - o.temper.kind * 0.5)) return;
    // it comes to blows
    const strong = q =>
        this.sizeOf(q) *
        (1 + 0.4 * q.wild) *
        (1.15 - 0.3 * q.long) *
        (0.6 + 0.4 * q.temper.brave) *
        (0.7 + 0.6 * this.#r('blows')),
      [w, l] = strong(p) > strong(o) ? [p, o] : [o, p],
      hard = 0.15 + 0.4 * this.#r('blows');
    l.hp -= hard;
    for (const q of [p, o]) q.wild = Math.min(1, q.wild + 0.025);
    for (const q of [p, o]) {
      this.#free(q);
      if (q !== p) this.stop(q);
      q.act = {
        k: 'bout',
        path: [q.at],
        walk: 0,
        t0: s.now,
        t1: s.now + 9,
        yaw: 0,
        foe: q === p ? o.id : p.id,
      };
    }
    const f = this.event('blows', { by: w.id, to: l.id, at: p.at, w: 1 }, [e.id]);
    this.#feel(l, -0.3, f);
    this.#tie(l, w, -0.25);
    if (l.hp <= 0 && this.#r('blows') > 0.02 + 0.07 * w.temper.hot) l.hp = 0.08; // left lying, but they'll live
    if (l.hp <= 0) {
      this.#die(l, 'slain', [f.id], w);
      this.#judge(w, l);
    }
  }
  // One of their own is dead by another's hand.
  #judge(p, l) {
    const { s } = this,
      bell = this.who(s.bell),
      cause = s.log.at(-1).id;
    if (!bell || bell === p) return;
    const mild = this.tie(bell, p) + 0.4 * bell.temper.kind - 0.3 * bell.temper.hot - this.tie(bell, l);
    if (mild > -0.1 && !(p.killed > 0)) {
      p.killed = 1;
      const e = this.event('spared', { by: bell.id, to: p.id, who: [l.id], w: 2 }, [cause]);
      for (const o of this.own) if (this.tie(o, l) > 0.3) { this.#feel(o, -0.35, e); this.#tie(o, bell, -0.35); } // prettier-ignore
    } else this.cast(p, this.event('cast out', { by: bell.id, to: p.id, who: [l.id], w: 3 }, [cause]));
  }
  // Somebody has to go. If there is another mountain that they know of, they go there, with what they know.
  cast(p, e) {
    this.#drop(p);
    this.s.people = this.s.people.filter(o => o !== p);
    if (!this.world?.refuge?.(this, p, e)) {
      p.gone = { how: 'cast out', day: this.day, e: e.id };
      this.s.gone.push(p);
    }
  }

  // ---------------------------------------------------------------- the bed, which they come out of and go back into
  #places = () => Math.min(38, this.spots('nest').length * 1.6 || 10);
  #coming = () => this.s.spots.reduce((n, q) => n + +!!q.sprout, 0);
  // Once a day: what is in the beds. It wants somebody by it; left alone it goes black.
  #sprouts() {
    for (const q of this.s.spots) {
      const c = q.sprout;
      if (!c) continue;
      if (this.day - c.last > 3.5 || this.rock.k[q.at] === POOL) {
        q.sprout = null;
        q.rich *= 0.7;
        this.event('bed spoilt', { by: c.by, w: 1 }, [
          this.rock.k[q.at] === POOL ? this.s.wet : this.#last('hunger'),
        ]);
      } else if (this.day - c.day > SPROUT * (1.35 - 0.35 * Math.min(1, q.rich))) this.#risen(q);
    }
  }
  #risen(q) {
    const c = q.sprout,
      l = Object.entries(c.care).sort((a, b) => b[1] - a[1]).map(([id]) => this.s.people.find(p => p.id === id)).filter(Boolean), // prettier-ignore
      by = l[0] ?? this.s.people.find(p => p.id === c.by),
      of = (q.gave ?? [])
        .slice(-3)
        .map(id => this.who(id))
        .filter(Boolean);
    q.sprout = null;
    // all of them come up alike: small, pale and neither one thing nor the other
    const p = this.#person({
      crew: by?.crew ?? 0,
      kin: l.slice(0, 2).map(o => o.id),
      long: 0.5,
      size: 0.86 + 0.1 * this.#r('looks'),
      stolen: c.stolen,
      from: of.map(o => o.id),
    });
    p.at = q.at;
    for (const o of l.slice(0, 2)) o.kin.push(p.id);
    const e = this.event('risen', { by: p.id, who: l.slice(0, 2).map(o => o.id), other: c.stolen, w: 2 }, [
      ...of.map(o => o.gone?.e),
      c.e,
    ]);
    // and something of whoever went into the bed is in it
    for (const o of of) {
      for (const t of TEMPERS) p.temper[t] = clamp(0.7 * p.temper[t] + 0.3 * o.temper[t], 0, 1);
      for (const id of o.knows.slice(-3)) this.#learn(p, id);
      for (const [id, n] of Object.entries(o.ties)) if (Math.abs(n) > 0.35) p.ties[id] = 0.45 * n;
      const by = this.find(o.gone?.e)?.to;
      if (by) ((p.ties[by] = -0.5), (p.minds = o.gone.e));
    }
    q.gave = [];
    q.rich = Math.max(0.5, q.rich * 0.85);
    for (const o of l.slice(0, 2)) this.#feel(o, 0.4, e);
  }
  #bury(p, a) {
    const { s } = this,
      q = s.spots.find(q => q.id === a.into),
      b = s.bones.find(b => b.id === a.dead),
      o = b && this.who(b.id);
    s.bones = s.bones.filter(x => x !== b);
    if (!q || !o) return;
    (q.gave ??= []).push(o.id);
    q.rich = Math.min(1.5, q.rich + 0.35);
    const e = this.event('buried', { by: p.id, to: o.id, w: 1 }, [o.gone?.e]);
    this.#feel(p, -0.05, e);
    for (const x of this.own) if (this.tie(x, o) > 0.3) this.#feel(x, 0.12, e);
    // what was made for it fits nobody else
    for (const [kind, k] of Object.entries(o.kit)) {
      const bell = this.who(k.by);
      if (k.good > 0.95 && s.things.length < 24) {
        const t = {
          id: s.id + 't' + s.next++,
          kind,
          metal: k.metal,
          by: k.by,
          name: `${o.name}’s ${WORD[kind]}`,
          good: k.good,
          does: 'fits nobody else',
          bite: 0.4,
          harm: 0,
          at: 'hoard',
          day: this.day,
        };
        s.things.push(t);
        t.e = this.event('kept', { by: p.id, to: o.id, what: t.name, thing: t.id, w: 2 }, [
          k.e,
          o.gone?.e,
        ]).id;
        if (bell && !bell.gone) this.#feel(bell, 0.2, t.e);
      } else s.have.bars[k.metal] += Math.floor(KIT[kind] / 2) || +(this.#r('kit') < 0.5);
    }
    o.kit = {};
  }
  // ---------------------------------------------------------------- how a life shows on a body
  // Digging, hauling and fighting make them broad and low, fine work makes them long and large-eyed, anger makes them big. The young change in days, the old hardly.
  #shape(p, usual) {
    const age = this.day - p.born,
      rate = 0.012 + 0.07 * Math.exp(-age / 45),
      [a, b] = p.did,
      n = a + b;
    // against what the others do: it is who does more of the one than they that turns into it
    if (n > 0.04) p.long += (clamp(0.5 + 1.7 * (b / n - usual), 0, 1) - p.long) * rate;
    const big = 0.86 + 0.16 * (1 - p.long) * Math.min(1, a * 3) + 0.42 * p.wild + 0.06 * p.long;
    p.size = clamp(p.size + (big - p.size) * rate * (p.fed > 0.3 ? 1 : -0.3), 0.75, 1.4);
    p.wild = clamp(p.wild * 0.975 + (this.mood(p) < -0.5 ? 0.012 * (0.4 + p.temper.hot) : 0), 0, 1);
    p.did = [a * 0.8, b * 0.8]; // one day does not make a digger
    // too big for what was made for it
    for (const k of Object.values(p.kit))
      if (!k.small && !this.fits(p, k))
        k.small = this.event('outgrown', { by: p.id, to: k.by, what: k.kind, w: 0 }, [k.e]).id;
  }
  #wanting() {
    const { s } = this,
      h = s.have,
      threat = Object.values(s.others).some(o => o.war || o.regard < -0.3);
    let b = null,
      m = 0;
    for (const p of this.own) {
      if (!this.grown(p)) continue;
      for (const kind in KIT) {
        const k = p.kit[kind];
        if (
          (k && !k.small) ||
          s.people.some(o => o.act?.make === 'kit' && o.act.whose === p.id && o.act.kind === kind)
        )
          continue;
        const n =
          (kind === 'claws' ? 1.2 + 0.8 * (1 - p.long) : kind === 'helm' ? 0.7 : 0.45) +
          (threat ? 0.7 * p.temper.brave : 0) +
          (s.bell === p.id ? 0.4 : 0) +
          0.3 * p.wild;
        if (n > m) {
          m = n;
          b = { p, kind };
        }
      }
    }
    if (!b) return null;
    b.bars = Math.max(1, KIT[b.kind] - +!!b.p.kit[b.kind]); // the old one goes into the new one
    b.metal =
      h.bars.murk >= b.bars + 2 && b.p.id === s.bell
        ? 'murk'
        : h.bars.copper >= b.bars + 3 && b.kind === 'helm' && b.p.temper.proud > 0.6
          ? 'copper'
          : 'iron';
    // when there is no iron it is made of what there is
    if (h.bars[b.metal] < b.bars) b.metal = ['murk', 'copper'].find(m => h.bars[m] >= b.bars) ?? b.metal;
    return h.bars[b.metal] >= b.bars ? b : null;
  }
  // Whose armour or claws are the most worn, and which piece, as long as nobody has it in hand.
  #worst() {
    let b = [],
      m = 0.05;
    for (const o of this.own)
      for (const k of Object.values(o.kit))
        if (
          k.wear > m &&
          !this.s.people.some(q => q.act?.k === 'hone' && q.act.whose === o.id && q.act.kind === k.kind)
        )
          ((m = k.wear), (b = [o, k]));
    return b;
  }
  // Goes to a bare piece of wall in one of the halls and cuts something into it.
  #carve(p) {
    const { rock, s } = this,
      hall = this.#of('carve', s.rooms),
      [a, b] = hall.half;
    for (let i = 0; i < 6; i++) {
      const t = 6.283 * this.#r('carve'),
        c = rock.near(
          hall.at + Math.round(Math.cos(t) * (a - 0.5)) + Math.round(Math.sin(t) * (b - 0.5)) * W * H,
          2,
        );
      if (c < 0 || s.spots.some(q => far(q.at, c) < 2)) continue;
      const side = [[1, 0], [W * H, 1], [-1, 2], [-W * H, 3]].filter(([d]) => rock.k[c + d] !== OPEN && rock.k[c + d + dY] !== OPEN); // prettier-ignore
      if (!side.length || rock.k[c + dY] !== OPEN) continue;
      return this.#go(p, 'carve', c, 50, { yaw: ((1 - side[0][1]) * Math.PI) / 2, hall: hall.id });
    }
    return false;
  }
  #fitted(p, a) {
    const o = this.s.people.find(o => o.id === a.whose),
      good = clamp(
        0.1 +
          0.75 * p.craft.forge +
          0.2 * p.long +
          (a.metal === 'murk' ? 0.2 : 0) +
          0.25 * (this.#r('kit') - 0.5),
        0.05,
        1.3,
      );
    if (!o) return a.back.forEach(([w, n]) => this.#add(w, n));
    const old = o.kit[a.kind],
      e = this.event(
        'fitted',
        { by: p.id, to: o.id, what: a.kind, metal: a.metal, n: good, again: !!old, w: good > 0.95 ? 2 : 0 },
        [old?.small],
      );
    o.kit[a.kind] = {
      kind: a.kind,
      metal: a.metal,
      by: p.id,
      good,
      size: o.size,
      long: o.long,
      day: this.day,
      e: e.id,
      wear: 0,
    };
    this.#feel(o, 0.1 + 0.25 * good, e);
    if (o !== p) this.#tie(o, p, 0.06 + 0.1 * good);
  }
  #wear(p, kind, n) {
    const k = p.kit[kind];
    if (!k || (k.wear += n / (0.5 + k.good)) < 1) return;
    delete p.kit[kind];
    this.#feel(p, -0.08, this.event('worn out', { by: p.id, to: k.by, what: kind, w: 0 }, [k.e]));
  }

  // ---------------------------------------------------------------- death
  #drop(p) {
    this.stop(p);
    p.obs && this.#over(p);
    for (const t of this.s.things) if (t.at === p.id) t.at = 'hoard';
  }
  #die(p, how, why = [], by) {
    const { s } = this;
    if (p.gone) return;
    this.#drop(p);
    const c = s.bell === p.id;
    p.gone = { how, day: this.day };
    s.people = s.people.filter(o => o !== p);
    const home = this.world?.home?.(p) ?? this;
    home.s.gone.push(p);
    const e = this.event(
      'died',
      { by: p.id, how, to: by?.id, at: p.at, other: p.of !== this.id ? p.of : undefined, w: 3 },
      why,
    );
    p.gone.e = e.id;
    if (how !== 'daylight') s.bones.push({ at: p.at, id: p.id, day: this.day });
    for (const o of home.own) {
      const t = home.tie(o, p);
      if (t > 0.12) home.#feel(o, -0.25 - 0.7 * t, e);
      if (by && t > 0.15) home.#tie(o, by, -0.5 * t);
    }
    if (c) {
      s.bell = null;
      this.#bell([e.id]);
    }
    return e;
  }

  // ---------------------------------------------------------------- once a day
  #dawn() {
    const { s } = this,
      h = s.have,
      l = this.own;
    // the first fire is never let go out
    const need = 2;
    h.fuel ??= 0;
    if (h.coal >= need) h.coal -= need;
    else if (h.wood >= 3) h.wood -= 3;
    else if (!s.cold) {
      s.cold = this.event('fire out', { at: s.rooms[0].at, w: 2 }, [s.shortage]).id;
      for (const p of l) this.#feel(p, -0.35, this.find(s.cold));
    }
    if (s.cold && h.coal >= 4) {
      const e = this.event('fire lit', { by: this.#of('fire', l)?.id, at: s.rooms[0].at, w: 1 }, [s.cold]);
      for (const p of l) this.#feel(p, 0.25, e);
      s.cold = null;
    }
    // hunger
    const thin = l.filter(p => p.fed < 0.05);
    if (thin.length > l.length * 0.3 && !s.hunger) {
      s.hunger = this.event('hunger', { n: thin.length, w: 2 }, [s.shortage]).id;
    } else if (!thin.length) s.hunger = null;
    for (const p of thin) {
      this.#feel(p, -0.15, s.hunger && this.find(s.hunger));
      p.hp -= 0.12;
      if (p.hp <= 0) this.#die(p, 'starved', [s.hunger]);
    }
    const did = l.reduce((n, p) => [n[0] + p.did[0], n[1] + p.did[1]], [0.01, 0.01]),
      usual = did[1] / (did[0] + did[1]);
    for (const p of [...l]) {
      const age = this.day - p.born;
      if (age > OLD + 40 && this.#r('age') < 0.0006 * (age - OLD - 40)) this.#die(p, 'old'); // it goes and lies down in the bed by itself
      if (p.gone) continue;
      this.#shape(p, usual);
      for (const k in p.ties) {
        p.ties[k] *= 0.996;
        if (Math.abs(p.ties[k]) < 0.01) delete p.ties[k];
      }
      p.heart = p.heart.filter(q => this.day - q.d < 40);
    }
    crusade.dawn(this);
    this.#seep();
    this.#sprouts();
    this.#bell();
    this.#moods();
    for (const t of s.things) if (t.harm && t.at !== 'gone' && this.#r('harm') < t.harm) this.#harm(t);
    if (this.#r('comers') < 0.03 && this.day - s.born > 30 && !this.stranger) this.#comer();
    this.#forget();
  }
  // Standing water finds its own way out, in time.
  #seep() {
    const { rock } = this;
    if (!rock.pools.size) return;
    const l = [...rock.pools].sort((a, b) => (((b / W) | 0) % H) - (((a / W) | 0) % H) || a - b);
    for (const c of l.slice(0, 6 + l.length * 0.12)) rock.fill(c, OPEN);
    rock.fields.clear();
  }
  #bell(why = []) {
    const { s } = this,
      l = this.own.filter(p => this.grown(p) && !p.mute);
    if (!l.length) return;
    const now = this.who(s.bell),
      b = l.map(p => [this.regard(p), p]).sort((a, b) => b[0] - a[0])[0];
    if (
      now &&
      !now.gone &&
      now.of === this.id &&
      l.includes(now) &&
      (b[1] === now || b[0] < this.regard(now) * 1.3 + 0.35)
    )
      return;
    s.bell = b[1].id;
    const old = now && !now.gone ? now : null,
      e = this.event('bell', { by: b[1].id, to: old?.id, w: 3 }, [...why, b[1].because]);
    this.#feel(b[1], 0.4, e);
    if (old) {
      this.#feel(old, -0.6 * (0.4 + old.temper.proud), e);
      this.#tie(old, b[1], -0.4);
    }
  }
  #forget() {
    const keep = [4, 45, 220, 1e9],
      used = new Set();
    const { s } = this;
    for (const p of s.people) {
      for (const q of p.heart) if (q.e) used.add(q.e);
      if (p.obs) for (const e of p.obs.why) used.add(e);
    }
    for (const w of s.works) for (const e of w.why ?? []) used.add(e);
    const live = s.log.filter(e => this.day - e.day < keep[e.w] || used.has(e.id)),
      ids = new Set(live.map(e => e.id));
    // what led to something that is remembered is remembered with it
    for (let i = live.length - 1; i >= 0; i--)
      for (const w of live[i].why) if (!ids.has(w)) { const e = s.log.find(q => q.id === w); if (e && live[i].w > 1) { ids.add(w); live.splice(i, 0, e); i++; } } // prettier-ignore
    s.log = live.sort((a, b) => a.day - b.day);
    if (s.log.length > 700) s.log = s.log.filter(e => e.w > 1 || this.day - e.day < 10);
  }

  // ---------------------------------------------------------------- what is to be dug: whoever has the bell says so
  #plan() {
    if (!this.own.length) return;
    const { s, rock } = this,
      n = this.own.length,
      h = s.have,
      bell = this.who(s.bell),
      busy = k => s.works.some(q => q.kind === k);
    for (const q of s.works)
      if (q.i >= q.cells.length && !s.people.some(o => o.act?.work === q.id)) this.#finish(q);
    if (s.works.length >= 3) return;
    const none = ['nests', 'furnace', 'beds', 'forge'].find(k => !this.room(k).length && !busy(k));
    if (none) this.#work(none, null, [this.first]);
    else if (this.spots('nest').length < n * 1.05 && !busy('nests'))
      this.#work('nests', null, [this.#last('risen')]);
    else if (this.spots('bed').length < n / 2.6 && !busy('beds'))
      this.#work('beds', null, [s.hunger ?? this.#last('risen')]);
    else if (
      this.room('beds').length &&
      this.room('forge').length &&
      !this.room('cradle').length &&
      !busy('cradle')
    )
      this.#work('cradle', null, [this.#last('risen')]);
    else if (n > 17 && this.room('forge').length < 2 && !busy('forge')) this.#work('forge', null, []);
    else if (s.things.some(t => t.at !== 'gone') && !this.room('hoard').length && !busy('hoard'))
      this.#work('hoard', null, [s.things[0].e]);
    // somebody from above has been in here once, or it is only a matter of time: one hiding hole to a hall, and more while there are too few
    if (s.rooms.length > 4 && !busy('loft')) {
      const few = this.spots('perch').length < n * 1.3,
        many = o => s.rooms.filter(q => q.of === o.id).length,
        l = s.rooms
          .filter(o => o.kind !== 'loft' && many(o) < (few ? 3 : 1))
          .sort((a, b) => many(a) - many(b));
      for (const o of l.slice(0, 5)) if (this.#loft(o, this.#last('comer'))) break;
    }
    if (!busy('burrow') && !busy('loft')) this.#burrow();
    const low = ['iron', 'copper', 'murk']
      .map(m => [m, h[m] / (m === 'iron' ? 2.4 : 1) + h.bars[m] * 2 + (s.crave === m ? -9 : 0)])
      .sort((a, b) => a[1] - b[1]);
    if (!busy('vein')) for (const [m, q] of low) if (q < 12 && this.#vein(m, s.crave === m ? s.craveWhy : null)) break; // prettier-ignore
    // when there is nothing to dig for they dig all the same
    if (!s.works.length && s.made.dug < 45000 && n > 8 && this.#r('galleries') < 0.6) {
      const to = cell(
          10 + Math.floor((W - 20) * this.#r('galleries')),
          5 + Math.floor((H - 18) * this.#r('galleries')),
          22 + Math.floor((D - 30) * this.#r('galleries')),
        ),
        from = this.#edge(s.rooms[0].at, to);
      if (far(from, to) > 12)
        this.#begin({ kind: 'gallery', at: to, cells: rock.bore(from, to, 1.8), why: [], urge: 0.7 });
    }
    // when nothing is wanting, and somebody curious has the bell
    if (!busy('road') && this.world?.wants?.(this, bell)) {
      const to = this.world.gate(this),
        from = this.#edge(s.rooms[0].at, to);
      this.#begin({
        kind: 'road',
        at: to,
        cells: rock.bore(from, to, 1.4),
        why: [this.#last('hum')],
        urge: 0.8,
        by: bell?.id,
      });
    }
  }
  #last(kind) {
    for (let i = this.s.log.length - 1; i >= 0; i--) if (this.s.log[i].kind === kind) return this.s.log[i].id;
    return null;
  }
  // They smell metal through rock. The nearest that is not dug out yet.
  #vein(metal, why) {
    const { rock, s } = this,
      home = s.rooms[0].at;
    let best = null,
      e = 1e9;
    for (const v of rock.veins) {
      if (v.kind !== ORE[metal] || s.shut?.includes(v.id) || s.works.some(q => q.vein === v.id)) continue;
      const left = v.cells.filter(c => rock.k[c] === v.kind);
      if (left.length < 6) continue;
      const d = far(home, left[0]);
      if (d < e) {
        e = d;
        best = [v, left];
      }
    }
    if (!best) return null;
    const [v, left] = best;
    let to = left[0],
      from = this.#edge(home, to);
    for (const c of left) if (far(from, c) < far(from, to)) to = c;
    left.sort((a, b) => far(a, to) - far(b, to));
    const part = left
      .slice(0, 70)
      .flatMap(c => (rock.k[c + dY] !== OPEN && rock.k[c + dY] !== WATER ? [c, c + dY] : [c]));
    return this.#begin({
      kind: 'vein',
      vein: v.id,
      metal,
      at: to,
      cells: [...rock.bore(from, to), ...part],
      why: [why],
      urge: 1.05,
    });
  }

  // ---------------------------------------------------------------- what gets hold of one of them and won't let go
  #moods() {
    const { s } = this,
      l = this.own.filter(p => this.grown(p) && !p.obs && this.day - (p.cured ?? -99) > 30);
    if (this.own.filter(p => p.obs).length >= 2) return;
    s.stir += 0.05 + 0.004 * l.length;
    for (const p of l) {
      const m = this.mood(p),
        up = this.heaviest(p, true),
        down = this.heaviest(p),
        press = Math.max(0, -m) * 0.05 + (up && m > 0.5 ? 0.012 : 0) + 0.004 * p.temper.curious;
      if (this.#r('moods') > press * Math.min(1.6, s.stir)) continue;
      s.stir = 0;
      return this.#seize(p, m < -0.15 ? down : (up ?? down));
    }
  }
  #seize(p, cause) {
    const { s } = this,
      e = cause && this.find(cause),
      t = p.temper,
      w = {
        make: 0.7 + p.craft.forge * 1.6 + (e?.kind === 'died' ? 0.6 : 0) + (e?.kind === 'wonder' ? 0.9 : 0),
        hoard:
          0.15 +
          0.8 * t.greedy * (e?.kind === 'hunger' || e?.kind === 'broke' || e?.kind === 'stolen' ? 1.6 : 0.6),
        dig: 0.25 + 0.8 * t.curious,
        quiet: 0.12 + (e?.kind === 'died' || e?.kind === 'quarrel' || e?.kind === 'blows' ? 0.5 : 0),
        fire: 0.12 + (e?.kind === 'fire out' || e?.kind === 'breach' || e?.kind === 'sunstruck' ? 1.4 : 0),
      };
    if (!this.spots('anvil').length) w.make = 0;
    let r = this.#r('moods') * Object.values(w).reduce((a, b) => a + b),
      kind = 'make';
    for (const k in w) {
      r -= w[k];
      if (r <= 0) {
        kind = k;
        break;
      }
    }
    const o = (p.obs = {
      kind,
      since: this.day,
      until: this.day + 3 + 2 * this.#r('moods'),
      why: cause ? [cause] : [],
      n: 0,
    });
    if (kind === 'make') {
      const metal = this.#r('moods') < 0.45 ? 'murk' : this.#r('moods') < 0.5 ? 'copper' : 'iron',
        odd =
          s.have.odd.length && this.#r('moods') < 0.5
            ? s.have.odd[0].what
            : this.#of('moods', [
                'a button from a living coat',
                'the sound out of the old bell',
                'a tooth',
                'something that has been in the sun',
                'a promise',
              ]);
      o.make =
        e?.kind === 'died'
          ? this.#of('moods', ['bell', 'lamp', 'hand'])
          : this.#of(
              'moods',
              Object.values(s.others).some(q => q.war) ? ['blade', 'spike', 'maul', 'thrower'] : KINDS,
            );
      o.metal = metal;
      o.wants = [{ what: 'bar.' + metal, n: 2 + Math.floor(2 * this.#r('moods')), got: 0 }, { what: 'coal', n: 3, got: 0 }, { what: odd, n: 1, got: 0, odd: 1 }]; // prettier-ignore
    }
    if (kind === 'hoard') o.what = this.#of('moods', ['stew', 'picks', 'coal', 'wood']);
    const f = this.event(
      'seized',
      { by: p.id, what: kind, make: o.make, metal: o.metal, odd: o.wants?.[2].what, thing: o.what, w: 2 },
      o.why,
    );
    o.e = f.id;
    this.#learn(p, f.id);
    if (kind === 'dig') this.#hum(p, f);
    if (kind === 'make' && o.metal !== 'iron') {
      s.crave = o.metal;
      s.craveWhy = f.id;
    }
  }
  #over(p) {
    const o = p.obs;
    p.obs = null;
    p.cured = this.day;
    for (const q of this.s.spots) if (q.by === p.id) q.by = null;
    if (this.s.craveWhy === o.e) this.s.crave = this.s.craveWhy = null;
    if (o.stash) {
      for (const [w, n] of Object.entries(o.stash)) this.#add(w, n);
      o.stash = null;
    }
    this.s.works = this.s.works.filter(q => q.only !== p.id);
  }
  // A step of it. False when there is nothing it can do about it now.
  #driven(p) {
    const { s } = this,
      o = p.obs,
      late = this.day > o.until;
    // somebody who cares may talk them out of it, for a while or for good
    if (o.kind !== 'make' && this.day - o.since > 1) {
      const f = this.own.find(
        q => q !== p && this.tie(q, p) > 0.5 && q.act?.k === 'sit' && this.#r('moods') < 0.03 * q.temper.kind,
      );
      if (f) {
        const e = this.event('talked down', { by: f.id, to: p.id, what: o.kind, w: 2 }, [o.e]);
        this.#over(p);
        this.#tie(p, f, 0.3);
        this.#feel(p, 0.3, e);
        return false;
      }
    }
    if (o.kind === 'make') {
      const q = o.spot ? s.spots.find(q => q.id === o.spot) : this.spots('anvil', true)[0];
      if (!q) return late ? this.#break(p) : false;
      o.spot = q.id;
      q.by = p.id;
      const w = o.wants.find(w => w.got < w.n);
      if (!w) return this.#go(p, 'crave', q.at, 75, { spot: q.id, what: 'work', pose: 'hammer' });
      if (late) return this.#break(p);
      const store = this.spots('store')[0];
      if (w.odd)
        return this.#go(p, 'crave', this.#r('moods') < 0.4 ? s.door : store.at, 30, {
          what: 'odd',
          pose: 'gaze',
        });
      const has = w.what.startsWith('bar.') ? s.have.bars[w.what.slice(4)] : s.have[w.what];
      if (has >= 1) return this.#go(p, 'crave', store.at, 6, { what: 'take', w: w.what, pose: 'gaze' });
      return this.#go(p, 'crave', store.at, 24, { what: 'shout', w: w.what, pose: 'rant' });
    }
    if (o.kind === 'hoard') {
      if (late || o.n > 9) return this.#caught(p);
      const store = this.spots('store')[0];
      return s.have[o.what] >= 2
        ? this.#go(p, 'crave', store.at, 8, { what: 'stash', pose: 'gaze' })
        : this.#go(p, 'crave', p.at, 40, { what: 'guard', pose: 'cower' });
    }
    if (o.kind === 'fire') {
      const k = this.spots('kettle')[0];
      if (late || (s.have.coal < 1 && s.have.wood < 1)) {
        s.shortage = this.event('burnt', { by: p.id, n: o.n, w: 2 }, [o.e]).id;
        for (const q of this.own) if (q !== p) this.#tie(q, p, -0.12);
        this.#over(p);
        return false;
      }
      return this.#go(p, 'crave', k.at, 14, { what: 'feed', pose: 'rake', yaw: k.yaw });
    }
    if (o.kind === 'quiet') {
      const b = this.spots(o.n < 2 ? 'bell' : 'anvil')[0] ?? this.spots('bell')[0];
      if (late || o.n > 3) {
        this.event('quiet over', { by: p.id, w: 1 }, [o.e]);
        this.#over(p);
        return false;
      }
      return this.#go(p, 'crave', b.at, 22, { what: 'hush', pose: 'cower', yaw: b.yaw });
    }
    // dig
    const q = s.works.find(q => q.only === p.id);
    if (!q || late) {
      if (q) this.#heard(q);
      else this.#over(p);
      return false;
    }
    return this.#dig(p, q);
  }
  #craved(p, a) {
    const { s } = this,
      o = p.obs;
    if (!o) return;
    if (a.what === 'take') {
      const w = o.wants.find(q => q.what === a.w),
        have = a.w.startsWith('bar.') ? s.have.bars[a.w.slice(4)] : s.have[a.w],
        n = Math.min(have, w.n - w.got);
      if (n > 0) this.#add(a.w, -n);
      w.got += Math.max(0, n);
    } else if (a.what === 'odd') {
      const w = o.wants[2];
      if (this.#r('moods') < 0.3) {
        w.got = 1;
        s.have.odd = s.have.odd.filter(q => q.what !== w.what);
      }
    } else if (a.what === 'work') this.#wonder(p);
    else if (a.what === 'stash') {
      const n = Math.ceil(s.have[o.what] * 0.6);
      s.have[o.what] -= n;
      (o.stash ??= {})[o.what] = (o.stash[o.what] ?? 0) + n;
      o.n++;
      if (o.n === 2) s.shortage = o.e;
    } else if (a.what === 'feed') {
      const c = s.have.coal > 0 ? 'coal' : 'wood',
        n = Math.min(5, s.have[c]);
      s.have[c] -= n;
      o.n += n;
    } else if (a.what === 'hush') {
      o.n++;
      if (o.n === 2) {
        s.heads = 0;
        const e = this.event('hushed', { by: p.id, what: 'every hammer head in the place', w: 2 }, [o.e]);
        for (const q of this.own)
          if (q !== p && q.craft.forge > 0.4) (this.#tie(q, p, -0.2), this.#feel(q, -0.15, e));
      }
    }
  }
  #wonder(p) {
    const { s } = this,
      o = p.obs,
      good = clamp(0.35 + 0.6 * p.craft.forge + (o.metal === 'murk' ? 0.3 : 0) + 0.25 * this.#r('wonders'), 0, 1.4),
      does = this.#of('wonders', DOES[o.make]),
      quirk = this.#r('wonders') < 0.7 ? this.#of('wonders', QUIRKS) : null,
      t = { id: s.id + 't' + s.next++, kind: o.make, metal: o.metal, by: p.id, name: thing(o.make, o.metal, () => this.#r('wonders')), good, does: does[0], bite: does[1] * (0.6 + 0.5 * good), quirk: quirk?.[0], harm: quirk?.[1] ?? 0, odd: o.wants[2].what, at: 'hoard', day: this.day }; // prettier-ignore
    if (s.things.some(q => q.name === t.name))
      t.name = t.name.replace('the ', `the ${this.#of('wonders', ['Second', 'Better', 'Other', 'Worse'])} `);
    s.things.push(t);
    const e = this.event('wonder', { by: p.id, what: t.name, thing: t.id, w: 3 }, [o.e]);
    t.e = e.id;
    p.because = e.id;
    p.by ??= e.id;
    p.craft.forge = Math.min(1.2, p.craft.forge + 0.25);
    this.#over(p);
    this.#feel(p, 1, e);
    for (const q of this.own)
      if (q !== p) {
        const envy = q.temper.proud * q.craft.forge - 0.25 - this.tie(q, p) * 0.4;
        this.#feel(q, envy > 0.12 ? -0.3 : 0.2, e);
        this.#tie(q, p, envy > 0.12 ? -0.25 : 0.12);
      }
  }
  // It never got what it needed.
  #break(p) {
    const { s } = this,
      o = p.obs,
      want = o.wants?.find(w => w.got < w.n)?.what.replace('bar.', '') ?? 'an anvil',
      t = p.temper,
      r = this.#r('breaks');
    const spot = o.spot && s.spots.find(q => q.id === o.spot);
    this.#over(p);
    if (t.hot > 0.5 && spot) {
      spot.broken = true;
      const e = this.event('smashed', { by: p.id, what: 'the anvil', metal: want, at: spot.at, w: 2 }, [o.e]);
      for (const q of this.own) if (q !== p) this.#tie(q, p, -0.12);
      this.#feel(p, -0.3, e);
      this.#go(p, 'fit', spot.at, 14, { pose: 'rant' });
    } else if (t.proud > 0.55 && r < 0.5) {
      const e = this.event('walked out', { by: p.id, metal: want, w: 3 }, [o.e]);
      this.#die(p, 'daylight', [e.id]);
    } else {
      p.mute = true;
      const e = this.event('silent', { by: p.id, metal: want, w: 3 }, [o.e]);
      this.#feel(p, -0.6, e);
      this.#stand(p, 30);
    }
    return true;
  }
  #caught(p) {
    const { s } = this,
      o = p.obs,
      by = this.#of(
        'moods',
        this.own.filter(q => q !== p),
      ),
      e = this.event(
        'theft',
        { by: p.id, to: by?.id, what: o.what, n: Math.round(o.stash?.[o.what] ?? 0), w: 2 },
        [o.e],
      );
    this.#over(p);
    s.shortage = null;
    for (const q of this.own)
      if (q !== p && q.knows) this.#r('moods') < 0.5 && (this.#learn(q, e.id), this.#tie(q, p, -0.18));
    this.#feel(p, -0.35, e);
    return false;
  }
  // Somebody hears a humming in the rock and has to get to it.
  #hum(p, f) {
    const { rock } = this,
      from = p.at,
      [x, y, z] = place(from),
      murk = rock.veins.filter(v => v.kind === ORE.murk && rock.k[v.cells[0]] === ORE.murk);
    let to;
    const r = this.#r('hum');
    if (r < 0.35 && murk.length) to = this.#of('hum', murk).cells[0];
    else if (r < 0.6 && rock.pockets.length) to = this.#of('hum', rock.pockets).at;
    else
      to = cell(
        clamp(Math.round(x + 34 * (this.#r('hum') - 0.5)), 8, W - 9),
        clamp(y - 3 - Math.floor(7 * this.#r('hum')), 4, H - 8),
        clamp(z + Math.round(24 * this.#r('hum')), 16, D - 8),
      );
    this.event('hum', { by: p.id, w: 2 }, [f.id]);
    this.#begin({
      kind: 'hum',
      at: to,
      only: p.id,
      by: p.id,
      cells: rock.bore(this.#edge(this.s.rooms[0].at, to), to, 1.6),
      why: [f.id],
      urge: 1,
    });
  }
  #heard(q) {
    const { s, rock } = this,
      p = this.who(q.only);
    s.works = s.works.filter(o => o !== q);
    if (!p || p.gone) return;
    let murk = 0;
    const [x, y, z] = place(q.at);
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++)
          if (
            rock.k[cell(clamp(x + i, 1, W - 2), clamp(y + j, 1, H - 2), clamp(z + k, 1, D - 2))] === ORE.murk
          )
            murk++;
    const done = q.i >= q.cells.length - 8,
      e = this.event(
        murk > 4 && done ? 'found' : 'nothing',
        { by: p.id, what: murk > 4 && done ? 'murk' : undefined, n: q.cells.length, at: q.at, w: 2 },
        q.why,
      );
    this.#over(p);
    this.#feel(p, murk > 4 && done ? 0.7 : -0.3, e);
    if (murk > 4 && done) {
      p.because = e.id;
      for (const o of this.own) if (o !== p) this.#tie(o, p, 0.08);
    }
  }
  #gazed(p) {
    const { s } = this,
      l = s.things.filter(t => t.at === 'hoard');
    if (!l.length) return;
    const t = this.#of('gaze', l);
    if (p.temper.greedy * p.temper.brave > 0.45 && this.#r('gaze') < 0.004 && t.by !== p.id) {
      t.at = p.id;
      const e = this.event('theft', { by: p.id, what: t.name, thing: t.id, w: 2 }, [t.e]);
      const o = this.who(t.by);
      if (o && !o.gone) (this.#feel(o, -0.6, e), this.#tie(o, p, -0.6));
    } else this.#feel(p, p.temper.proud * p.craft.forge > 0.45 ? -0.05 : 0.05, t.e);
  }
  #harm(t) {
    const p = this.#of('harm', this.own);
    if (!p) return;
    p.hp -= 0.45;
    const e = this.event('harmed', { by: p.id, what: t.name, thing: t.id, w: 2 }, [t.e]);
    this.#feel(p, -0.35, e);
    if (p.hp <= 0) {
      this.#die(p, 'by a thing', [e.id]);
      const m = this.who(t.by);
      if (m && !m.gone) this.#feel(m, -0.8, e);
    }
  }
  // Somebody from above comes in for the metal while nobody is playing. They mostly regret it.
  #comer() {
    const { s } = this,
      n = this.own.filter(p => this.grown(p) && p.act?.k !== 'sleep').length,
      loot = s.things.filter(t => t.at === 'hoard'),
      r = this.#r('comers'),
      sly = this.#r('comers');
    if (loot.length && sly > 0.86 && n < 12) {
      const t = this.#of('comers', loot);
      t.at = 'above';
      const e = this.event('stolen', { what: t.name, thing: t.id, w: 3 }, [t.e]);
      for (const p of this.own) this.#feel(p, p.id === t.by ? -0.9 : -0.25, e);
      return;
    }
    const how = r < 0.2 ? 'killed' : r < 0.55 ? 'stripped' : 'fled',
      what =
        how === 'fled'
          ? 'a lantern'
          : this.#of('comers', ['a helmet', 'both boots', 'every button they had', 'a sword that bent']),
      p = this.#of(
        'comers',
        this.own.filter(q => this.grown(q)),
      ),
      e = this.event('comer', { by: p?.id, how, what, w: how === 'killed' ? 3 : 2 });
    s.have.odd.push({ what, e: e.id });
    s.have.bars.iron += how === 'fled' ? 0 : 2;
    for (const q of this.own) if (this.#r('comers') < 0.5) this.#feel(q, how === 'fled' ? 0.1 : 0.18, e);
    if (p) p.temper.brave = Math.min(1, p.temper.brave + 0.05);
  }

  // ---------------------------------------------------------------- somebody from above is here now
  // They are never to be seen. From the first step in the crack word goes round: the fires are covered, what they are proud of goes with them,
  // and whoever can hear the steps runs, up the wall and into a hole, and is as quiet as it can be until the steps are far away.
  // Whoever draws the game sets `stranger` ({ at: cell, noise }) and asks for this a few times a second. All they go by is the noise: 1 is somebody
  // walking, more is running, and what is less than FAINT raises no alarm and is heard only close by. Whoever is come upon warns the others.
  notice() {
    const { stranger: x, s } = this;
    if (!x) return;
    if (!x.told && x.noise >= FAINT) this.#warn();
    // whoever is out for wood waits in the wood until it is over
    for (const { act: a } of s.people)
      if (['wood', 'slag'].includes(a?.k) && s.now > a.t0 + a.walk) a.t1 = Math.max(a.t1, s.now + 20);
    const l = s.people
      .filter(p => p.act && !(['wood', 'slag'].includes(p.act.k) && s.now > p.act.t0 + p.act.walk))
      .filter(p => !QUIET.includes(p.act.k))
      .map(p => [far(this.cellOf(p), x.at), p])
      .filter(([d, p]) => d < this.#earshot() && !this.#din(p, d))
      .sort((a, b) => a[0] - b[0]);
    for (const [, p] of l.slice(0, 5)) {
      if (!x.told) this.#warn();
      this.stop(p);
      this.#bolt(p);
    }
  }
  // Word goes round: for a while nobody shows itself anywhere, and what they treasure goes with them.
  #warn() {
    const { stranger: x, s } = this;
    x.told = true;
    x.since = s.now;
    for (const t of s.things.filter(t => t.at === 'hoard')) {
      const p = this.own.filter(p => this.grown(p)).sort((a, b) => far(a.at, x.at) - far(b.at, x.at)).at(-1); // prettier-ignore
      if (p) ((t.at = p.id), (t.hid = true));
    }
  }
  // While they fight, deep down, there is such a noise that whoever is on one side or the other hears nothing, and for a minute it goes on as if
  // nobody had come. Then somebody has run and told them.
  #din(p, d) {
    const { stranger: x, s } = this;
    return (
      s.now < x.since + DIN && d > 30 && crusade.fighting(this, p) && !this.rock.sight(this.cellOf(p), x.at)
    );
  }
  #earshot() {
    const { stranger: x, s } = this;
    return s.now < x.since + ALARM ? 1e9 : HEAR * x.noise;
  }
  // Up and away, to the nearest hole that is not towards the steps.
  #bolt(p) {
    const { stranger: x, s } = this,
      taken = new Set(s.people.filter(o => o !== p).map(o => o.hid));
    p.hid = null;
    const l = this.spots('perch')
      .filter(q => !taken.has(q.id) && this.rock.k[q.at] !== POOL && !this.rock.sight(q.at, x.at))
      .map(q => [far(q.at, p.at) + Math.max(0, 14 - far(q.at, x.at)) * 2, q])
      .sort((a, b) => a[0] - b[0]);
    for (const [, q] of l.slice(0, 6)) {
      const path = this.rock.route(p.at, q.at);
      if (!path || (far(p.at, x.at) > 8 && path.some(c => far(c, x.at) < 6))) continue;
      p.hid = q.id;
      return this.#go(p, 'bolt', q.at, 1 + 2 * this.#r('hush'), { pace: 3 });
    }
    // no hole left: as far away as there is
    for (const r of [...s.rooms].sort((a, b) => far(b.at, x.at) - far(a.at, x.at)).slice(0, 4)) {
      const c = this.rock.near(r.at + Math.round(4 * (this.#r('hush') - 0.5)), 4);
      if (c >= 0 && this.#go(p, 'bolt', c, 3, { pace: 3 })) return true;
    }
    this.#stand(p, 2);
    p.act.k = 'lurk';
    return true;
  }
  // Up there, or out of hearing. False when it may go on with what it was about.
  #hush(p) {
    const d = far(p.at, this.stranger.at);
    if (p.hid && d < this.#earshot() + 10 && !this.rock.sight(p.at, this.stranger.at)) {
      if (this.#r('hush') < 0.15 + 0.35 * p.temper.curious && this.#shadow(p)) return true;
      this.#stand(p, 5 + 14 * this.#r('hush'));
      p.act.k = 'lurk';
      return true;
    }
    p.hid = null;
    return d < this.#earshot() && !this.#din(p, d) && this.#bolt(p);
  }
  // Goes along with whoever is in here, from hole to hole, by ways that nobody else can use: to the one from which there is the most to see.
  #shadow(p) {
    const { stranger: x, s } = this,
      taken = new Set(s.people.map(o => o.hid)),
      q = this.spots('perch')
        .filter(q => !taken.has(q.id) && far(q.at, x.at) > 7 && !this.rock.sight(q.at, x.at))
        .sort((a, b) => far(a.at, x.at) - far(b.at, x.at))[0];
    if (!q || far(q.at, x.at) > far(p.at, x.at) - 6) return false;
    const path = this.rock.route(p.at, q.at),
      holes = this.room('loft');
    if (!path || path.some(c => this.#wide(c) && !holes.some(r => this.#within(c, r)))) return false;
    if (!this.#go(p, 'shadow', q.at, 4, { pace: 0.8 })) return false;
    p.hid = q.id;
    return true;
  }
  // Whether somebody from above would have room here.
  #wide(c) {
    const { k } = this.rock,
      free = c => k[c] === OPEN || k[c] === POOL;
    for (const x of [-1, 1]) for (const z of [-dZ, dZ]) if (free(c + x) && free(c + z) && free(c + x + z)) return true; // prettier-ignore
    return false;
  }
  #within(c, { at, half: [a, b, h] }, m = 0) {
    const p = place(c),
      q = place(at);
    return (
      Math.abs(p[0] - q[0]) <= a + m &&
      Math.abs(p[2] - q[2]) <= b + m &&
      p[1] >= q[1] - 1 - m &&
      p[1] < q[1] + h + m
    );
  }
  // One of those who hide looks out of its hole. Gives back who, or null; it stays until secs are over or it is told to go (duck).
  peek(secs) {
    const { stranger: x } = this;
    const l = this.room('loft').filter(r => far(r.mouth, x.at) > 9 && far(r.mouth, x.at) < 38);
    for (const p of this.own) {
      if (p.act?.k !== 'lurk' || !this.grown(p)) continue;
      const r = l.find(r => far(r.at, p.at) < 7);
      if (!r || !this.rock.stand(r.mouth)) continue;
      const hid = p.hid;
      this.stop(p);
      if (!this.#go(p, 'peek', r.mouth, secs, { pace: 0.5, yaw: this.#to(r.mouth, x.at) })) continue;
      p.hid = hid;
      return p;
    }
    return null;
  }
  duck(p) {
    this.stop(p);
    const q = this.s.spots.find(q => q.id === p.hid);
    if (!q || !this.#go(p, 'bolt', q.at, 2, { pace: 3 })) this.#bolt(p);
  }
  #to(a, b) {
    const p = place(a),
      q = place(b);
    return Math.atan2(q[0] - p[0], q[2] - p[2]);
  }

  // ---------------------------------------------------------------- what somebody from above has left in here
  // things: [{ kind, name, n, p: [x, y, z], yaw }]
  camp(things) {
    const { s } = this,
      e = this.event('camp', { w: 2 });
    s.camp = { e: e.id, items: things.map(t => ({ ...t, id: s.next++, at: 'here' })) };
    for (const p of this.own) this.#feel(p, -0.05, e);
    return s.camp;
  }
  // A way is boarded up by somebody from above. along: how the boards lie, 0 across, 1 into the mountain.
  board(cells, along) {
    for (const c of cells) this.rock.board(c);
    const e = this.event('boarded', { w: 2 });
    (this.s.boards ??= []).push({ e: e.id, cells, along, gap: null });
  }
  unboard(b) {
    for (const c of b.cells) if (this.rock.k[c] === BOARD) this.rock.dig(c);
    this.s.boards = this.s.boards.filter(o => o !== b);
  }
  // Wood is softer than what they live in. Whoever comes to it first goes through, and what is left is a hole of its own size.
  #gnaw(p) {
    const b = this.s.boards?.find(b => b.gap === null && !this.s.people.some(o => o.act?.board === b.e));
    if (!b) return false;
    const { rock } = this,
      step = b.along ? 1 : dZ;
    for (const c of b.cells) {
      if (rock.k[c - dY] === BOARD || rock.k[c + dY] !== BOARD) continue;
      for (const o of [c + step, c - step]) if (rock.stand(o) && this.#go(p, 'gnaw', o, 25, { board: b.e, cell: c, yaw: this.#to(o, c) })) return true; // prettier-ignore
    }
    return false;
  }
  // When the steps have gone they come down and look at all of it. Some goes, some is only put elsewhere, and now and then they leave something.
  #pry(p) {
    const { s } = this;
    if (!s.camp || !this.grown(p) || s.now < (s.camp.quiet ?? 0) || this.#r('camp') > 0.02 + 0.1 * p.temper.curious) return false; // prettier-ignore
    const l = s.camp.items.filter(t => t.at === 'here' && !t.gift);
    if (!l.length) return false;
    const t = this.#of('camp', l),
      c = this.rock.near(cell(...t.p.map(v => Math.floor(v / C + 0.01))), 4);
    s.camp.quiet = s.now + DAY * (0.15 + 0.5 * this.#r('camp')); // it is talked about for a while before the next one dares
    return c >= 0 && this.#go(p, 'pry', c, 7 + 9 * this.#r('camp'), { item: t.id, pace: 0.7 });
  }
  #pried(p, a) {
    const { s } = this,
      t = s.camp?.items.find(t => t.id === a.item);
    if (!t || t.at !== 'here') return;
    const want = { iron: 0.75, lamp: 0.7, pot: 0.5, food: 0.35 }[t.kind] ?? 0.25,
      dice = this.#r('camp');
    if (dice < want * (0.6 + 0.6 * p.temper.greedy)) {
      const store = this.spots('store')[0] ?? this.spots('nest')[0];
      t.at = p.id;
      if (!store || !this.#go(p, 'pilfer', store.at, 3, { item: t.id, load: 'sack' })) this.#pilfered(p, t);
    } else if (dice < 0.85) {
      const c = this.rock.near(p.at + Math.round(9 * (this.#r('camp') - 0.5)) + dZ * Math.round(9 * (this.#r('camp') - 0.5)), 5); // prettier-ignore
      if (c < 0) return;
      const [x, y, z] = place(c);
      Object.assign(t, { p: [(x + this.#r('camp')) * C, y * C, (z + this.#r('camp')) * C], yaw: 6.283 * this.#r('camp'), moved: p.id }); // prettier-ignore
      this.event('moved', { by: p.id, what: t.name, w: 1 }, [s.camp.e]);
    } else if (s.camp.items.filter(t => t.gift).length < 3) {
      const name = this.#of('camp', ['a button on a thread', 'a row of three mushrooms', 'a very small door', 'a tooth, not a person’s']); // prettier-ignore
      s.camp.items.push({ id: s.next++, kind: 'gift', name, p: t.p.map((v, i) => v + [0.35, 0, 0.1][i]), yaw: 6.283 * this.#r('camp'), at: 'here', gift: p.id }); // prettier-ignore
      this.event('gift', { by: p.id, what: name, w: 1 }, [s.camp.e]);
    }
  }
  #pilfered(p, t) {
    const { s } = this;
    if (t.at === 'gone') return;
    t.at = 'gone';
    if (t.kind === 'iron') s.have.bars.iron += t.n ?? 4;
    else if (t.kind === 'food') s.have.stew += 4;
    else s.have.odd.push({ what: t.name, e: s.camp.e });
    this.#feel(p, 0.2, this.event('pilfered', { by: p.id, what: t.name, w: 2 }, [s.camp.e]));
  }

  // ---------------------------------------------------------------- the other mountain (peaks.js decides who goes and why)
  // Those who have come in at the gate. errand: { kind: 'trade' | 'raid', from, goal, claim, e }
  arrive(party, errand) {
    const { s } = this,
      at = this.rock.near(s.gate ?? s.door, 6);
    for (const p of party) {
      Object.assign(p, { at, act: null, errand: { ...errand, step: 0 } });
      s.people.push(p);
    }
    if (errand.kind !== 'raid') return;
    s.battle = {
      other: errand.from,
      goal: errand.goal,
      e: errand.e,
      since: this.day,
      lost: 0,
      slain: 0,
      n: party.length,
      m: this.own.filter(p => this.grown(p)).length,
    };
    for (const p of this.own) if (p.act?.k !== 'sleep' || this.#r('alarm') < 0.8) this.stop(p);
  }
  #leave(p) {
    this.s.people = this.s.people.filter(o => o !== p);
    this.#free(p);
    p.act = null;
    this.world.home(p) && this.world.homeward(this, p);
  }
  #visitor(p) {
    const { s } = this,
      q = p.errand,
      gate = this.rock.near(s.gate ?? s.door, 6);
    if (!q || q.step === 9) return this.#leave(p);
    if (q.kind === 'trade') {
      const l = ['kettle', 'anvil', 'shelf', 'sit'];
      if (q.step < 3) {
        const k = this.spots(l[q.step])[0] ?? this.spots('sit')[0];
        q.step++;
        if (
          this.#go(p, 'visit', k.at, 25, { yaw: k.yaw, pose: q.step === 3 ? 'gaze' : 'talk', load: p.load })
        )
          return;
      } else if (q.step === 3) {
        q.step = 4;
        this.world.deal(this, p);
      }
      q.step = 9;
      return this.#go(p, 'visit', gate, 1, { load: p.load }) || this.#leave(p);
    }
    // a raider
    const b = s.battle;
    if (!b) q.step = 8;
    if (p.hp < 0.3 && this.#r('nerve') > p.temper.brave * 0.7) q.step = 8;
    if (q.step === 8) {
      q.step = 9;
      return this.#go(p, 'flee', gate, 0.5, { pace: 1.7 }) || this.#leave(p);
    }
    if (
      this.#fight(
        p,
        this.own.filter(o => o.act?.k !== 'sleep' || far(o.at, p.at) < 6),
      )
    )
      return;
    const goal =
        b.goal === 'thing' ? this.spots('shelf')[0] : (this.spots(b.goal)[0] ?? this.spots('anvil')[0]),
      to = goal?.at ?? s.rooms[0].at;
    if (far(p.at, to) < 3) {
      q.step = 8;
      this.world.reached(this, p, b);
      for (const o of s.people) if (o.errand?.kind === 'raid') o.errand.step = 8;
      return this.#stand(p, 4);
    }
    const path = this.rock.route(p.at, to);
    if (!path) return ((q.step = 8), this.#stand(p, 1));
    this.#go(p, 'charge', path[Math.min(path.length - 1, 10)], 0.1, { pace: 1.45 });
  }
  // Those who live here, while others are in the halls with blades.
  #war(p) {
    const { s } = this,
      foes = s.people.filter(o => o.of !== this.id && o.errand?.kind === 'raid');
    if (!foes.length) {
      this.world.fought(this, s.battle);
      s.battle = null;
      return false;
    }
    if (!this.grown(p) || p.temper.brave < 0.22 || p.hp < 0.3) {
      const q = this.spots('nest')[0];
      return !!q && this.#go(p, 'hide', q.at, 14, { pose: 'cower', pace: 1.5 });
    }
    if (this.#fight(p, foes)) return true;
    let b = null,
      e = 1e9;
    for (const o of foes) {
      const d = far(p.at, o.at);
      if (d < e) {
        e = d;
        b = o;
      }
    }
    const path = this.rock.route(p.at, b.at);
    return !!path && this.#go(p, 'charge', path[Math.min(path.length - 1, 10)], 0.1, { pace: 1.35 });
  }
  bite(p) {
    const t = this.world?.things(p.of)?.find(t => t.at === p.id);
    return (
      Math.max(t ? t.bite : p.armed ? 1.5 : 1, 1 + 0.9 * this.worn(p, 'claws')) *
      (0.6 + 0.4 * this.sizeOf(p)) *
      (1 + 0.4 * p.wild) *
      (1.1 - 0.2 * p.long)
    );
  }
  #fight(p, foes, soft = 1) {
    const near = foes.filter(o => far(o.at, p.at) < 4.2);
    if (!near.length) return false;
    const o = near.sort((a, b) => far(a.at, p.at) - far(b.at, p.at))[0],
      s = this.s;
    this.#stand(p, 1.1 + 0.5 * this.#r('fight'));
    Object.assign(p.act, { k: 'fight', yaw: this.#to(p.at, o.at), foe: o.id });
    if (this.#r('fight') < 0.3 + 0.2 * p.temper.brave) {
      const mail = 0.3 * this.worn(o, 'plate') + 0.15 * this.worn(o, 'helm') + 0.12 * this.worn(o, 'arms');
      o.hp -= (soft * (0.045 + 0.075 * this.#r('fight')) * this.bite(p) * (1 - mail)) / this.sizeOf(o);
      p.wild = Math.min(1, p.wild + 0.006);
      if (o.hp <= 0) {
        if (!s.battle) {
          this.#die(o, 'slain', [crusade.slain(this)], p);
          return true;
        }
        if (o.of === this.id) s.battle.lost++;
        else s.battle.slain++;
        const e = this.#die(o, 'slain', [s.battle.e], p);
        this.world.slain(this, o, p, e);
      }
    }
    return true;
  }
  // A potful of powder goes off: whoever is near is thrown about, whichever side it is on. The rock holds.
  #blast(at, by, big, why) {
    this.bangs.push({ at, t: this.s.now, big });
    if (this.bangs.length > 8) this.bangs.shift();
    for (const o of [...this.s.people]) {
      const d = far(this.cellOf(o), at);
      if (d > 5 || !o.act || ['wood', 'slag'].includes(o.act.k)) continue;
      const mail = 0.35 * this.worn(o, 'plate') + 0.2 * this.worn(o, 'helm');
      o.hp -= (big * (0.1 + 0.16 * this.#r('powder')) * (1 - d / 7) * (1 - mail)) / this.sizeOf(o);
      if (o.hp > 0) continue;
      if (why) o.hp = 0.1;
      else this.#die(o, o === by ? 'powder' : 'slain', [crusade.slain(this)], o === by ? undefined : by);
    }
  }
  // Where somebody is now, also on its way.
  cellOf(p) {
    return cell(...this.where(p).p.map(v => Math.floor(v / C)));
  }
  // Lights one and lets go of it, at a place that can be seen from here.
  hurl(p, at) {
    const h = this.s.have;
    if (h.powder < 1 || !this.rock.sight(p.at, at)) return false;
    h.powder--;
    this.#stand(p, 1.6);
    // some hold on to it for too long
    Object.assign(p.act, { k: 'throw', yaw: this.#to(p.at, at), aim: this.#r('powder') < 0.06 ? p.at : at });
    return true;
  }
  feel(p, n, e) {
    this.#feel(p, n, e);
  }
  like(a, b, d) {
    this.#tie(a, b, d);
  }
  // for crusade.js
  DEEP = dZ;
  go(p, k, to, secs, o) {
    return this.#go(p, k, to, secs, o);
  }
  build(kind, why) {
    return this.#work(kind, null, why);
  }
  fight(p, foes, soft) {
    return this.#fight(p, foes, soft);
  }
  luck(of) {
    return this.#r(of);
  }
}
