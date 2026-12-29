// The day on which a city buries one of its great ones, as one sees it. Who has died, how many come for them, what they wear and whom they blame has been worked out in
// base/dear.js; where everybody walks is base/funeral.js and base/backlash.js. Here it gets a city: which of its thousand carry, march, weep and throw, by which streets they go,
// where the coffin halts, what is said over it, and what is on fire afterwards. The people are those who live there anyway: they leave off what they do, and go back to it.
import { Mason, push } from 'base/blocks.js';
import { Funeral } from 'base/funeral.js';
import { Backlash } from 'base/backlash.js';
import { bier, coffin, dais, pyre, stand } from 'base/bier.js';
import { START } from 'base/dear.js';
import { pomp } from 'base/pomp.js';
import { rows, some as few } from 'base/acting.js';
import { Flame } from 'base/flame.js';
import { Puffs } from 'base/water.js';
import { GEAR } from 'base/crowd.js';
import { hash } from 'base/random.js';
import { COURT, ROW, STEP } from './court.js';
import { court } from './greats.js';
import { within } from './cities.js';
import { Comers, Places } from './comers.js';
import { Keening } from './keening.js';
import { Mourning, bowl, canopy, open as panes } from './mourning.js';

const { hypot, floor, min, max, sin, cos, PI, sqrt, atan2 } = Math,
  SLOT = 0.06, // of a day: how long somebody does one thing (city.js)
  EARLY = 0.16, // so long before, everybody knows where they will stand
  HIGH = 0.75, // the boards on which somebody speaks
  FLAMES = 13,
  TORCHES = 6,
  NEAR = 420;

// What somebody touches, out of the city's own frame into the world.
const moved = ({ hands, load, ...more }, C) => {
  const at = p => p && { ...p, x: p.x + C.x, z: p.z + C.z };
  return { ...more, hands: hands?.map(at), load: at(load) };
};
// How many there is room for besides the thousand; and what they do as those see it who are far off, a few ways for each (Moves.table).
export const GUESTS = 7000;
const LONG = { mourns: 6, wails: 4, hushed: 5 },
  AFAR = { bowed: 'hushed', weeps: 'mourns', looksout: 'hushed' };
export const FARS = [...Object.entries(LONG).flatMap(([k, n]) => few(k, n)), ...rows('honour')];

export class Funerals {
  constructor(city) {
    this.city = city;
    this.f = null;
    this.was = new Map(); // where those stood who have not yet gone back to their day
    this.meshes = new Map();
    this.comers = new Comers(city); // from the country
    this.mourning = new Mourning(city);
    this.keening = new Keening(city);
    this.carry = new Map(); // who holds up what
    this.held = new Map(); // and where that is now
  }
  get dear() {
    const { city } = this;
    return city.trade?.court(city.side)?.dear;
  }
  // ---------------------------------------------------------------- the preacher, while they live
  // Which of the thousand they are is always the same; who they are is not.
  dress(m) {
    const L = this.dear?.lead;
    if (!m) return;
    m.gone = !L && !m.p.dead;
    if (!L || m.p.name === L.name) return;
    Object.assign(m.p, { name: L.name, trade: 'faithful', rank: 0.4, dye: 5, born: (L.born - this.city.now) / 96, health: 1, dead: false }); // prettier-ignore
    delete this.city.dead[m.i];
  }
  // Where one stands to be heard: on the market, not in the middle of it.
  get mound() {
    const M = this.city.site.place('market');
    return (this.stands ??= this.#middle(M, 3.2, [M.wide * 0.22, -M.deep * 0.2]));
  }
  // Twice a day they speak on the market. In between they are at the church, or on their way to somebody.
  preaches(m, k, make) {
    const { site } = this.city,
      part = (((k * SLOT) % 1) + 1) % 1,
      C = site.place('church'),
      M = site.place('market'),
      door = site.from(C, 1.8, C.deep / 2 + 2.2);
    if (part > 0.64 && part < 0.97) return make(...site.from(C, 0, C.deep / 2 - 2), 'in', { in: true });
    if (!speaks(part)) return make(...door, 'idle-listening', { yaw: C.yaw + PI });
    const [x, z] = this.mound;
    return make(x, z, 'speaks', { yaw: atan2(x - M.x, z - M.z), exact: true });
  }
  // Those who go to hear it: more of them, the dearer they are to the city, and more when there is something to be angry about.
  listens(m, k) {
    const part = (((k * SLOT) % 1) + 1) % 1;
    if (!speaks(part) || m.role || m.round || m.job === 'guard') return null;
    const L = this.dear?.lead;
    if (!L || this.city.folk[983]?.p.dead) return null;
    const most = 0.12 * L.dear * (1 + L.quarrel);
    if (hash(m.i, 7, 2660) > most) return null; // always the same people, and more of them
    const h = n => hash(m.i, k, 2661 + n),
      M = this.city.site.place('market'),
      [x, z] = this.mound,
      to = atan2(M.x - x, M.z - z);
    for (let i = 0; i < 6; i++) {
      const a = to + 2.4 * (hash(m.i, k * 7 + i, 2666) - 0.5),
        r = 2.4 + 5.5 * sqrt(h(1)) * sqrt(most * 9) + 0.5 * i,
        X = x + sin(a) * r,
        Z = z + cos(a) * r;
      if (this.free(X, Z)) return { x: X, z: Z, act: 'idle-listening', yaw: atan2(X - x, Z - z), gear: GEAR.none, h: 0 }; // prettier-ignore
    }
    return null;
  }
  sermon(n) {
    const { dear, city } = this,
      L = dear.lead,
      R = city.office('ruler');
    if (!L) return null;
    const l = [];
    if (L.quarrel > 0.25 && R) l.push(`${R.name} has a full table. I only said so. I said it loudly.`, 'They have asked me to speak about something else. The weather, perhaps.'); // prettier-ignore
    if (L.quarrel > 0.45) l.push('If I am not here tomorrow, you will know why. Tell the others.');
    if (L.gave) l.push('The church gave what was in the store. It is empty now. It looks better empty.');
    if (L.dear > 0.5) l.push('I used to talk to four people and a dog. The dog still comes.');
    l.push('You came to look, or to listen? Both are allowed.', 'I say the same thing every day. One day somebody will have heard it.'); // prettier-ignore
    return l[n % l.length];
  }
  // Seconds since it began.
  secs(day) {
    return (day - this.R.on - START) * this.city.secs;
  }
  begins(day) {
    if (this.R && day > this.R.on + START - EARLY - 0.001 && day < this.end) return;
    const { city } = this,
      due = R => day >= R.on + START - EARLY && day < R.on + 0.95 && !R.off,
      R = this.only && due(this.only) ? this.only : this.dear?.s.rites.find(due);
    if (R && R === this.R) return;
    // no bread is reason enough, without anybody dead (base/softly.js), as long as there are enough of them
    const c = city.trade?.court(city.side)?.c,
      today = floor(day),
      riot = !R && c?.riot?.heat > 0.12 && day % 1 > START - EARLY && day % 1 < 0.6 && today;
    if (riot && this.R?.on === riot) return;
    if (!R && !riot && !this.R) return;
    this.clear();
    if (R) this.#plan(R);
    else if (riot) this.#crowd(c.riot, riot);
  }
  // Somebody of the city is buried who was nobody at court, or somebody who might have ruled more than there is to rule: for whoever wants to see how that would be (Watch).
  // o: { of, power, coin, taste, dear, on: which day, m: whoever of the thousand it is, title, few: true: nobody of the city comes to look }
  trial({ of = 'free', power = 0, coin = 20, taste = 0.5, dear = 0.4, on, m, title, few }) {
    const P = pomp({ of, power, coin, taste, dear }),
      door = m?.home;
    this.clear();
    if (m) m.gone = true; // they lie in it
    return (this.only = {
      id: 9000 + floor(on) * 7 + (m?.i ?? 0),
      on, of, title, dear, few, pomp: P, level: 0, gave: 0, how: null, kind: 'coffin', at: 'seat',
      name: m?.p.name ?? this.city.office('ruler')?.name ?? 'Nobody',
      age: m ? floor(-m.p.born) : 61,
      dead: m,
      home: door && [door.x, door.z],
      turn: 0.02 + 0.5 * dear * P.grade,
      plain: 0.5 * dear,
      army: 0,
      cloth: 0x1b191e,
    }); // prettier-ignore
  }
  // They come together on the market, and go from there to the gate of whoever rules, to shout and to throw what lies about. The guard stands before it.
  #crowd({ heat, name, since }, on) {
    const { city } = this,
      { folk } = city,
      n = 26 + 120 * heat,
      M = city.site.place('market'),
      [x, z] = (this.middle = this.#middle(M, 3.6)),
      R = { id: 7000 + floor(since), on, of: 'bread', kind: 'riot', at: 'seat', level: 1, name, dear: 0, crowd: true }, // prettier-ignore
      up = (x, z) => city.up(x + city.at.x, z + city.at.z),
      l = folk
        .filter(m => fit(m) && !m.role && !['guard', 'child'].includes(m.job))
        .sort((a, b) => hash(a.i, R.id, 2670) - hash(b.i, R.id, 2670))
        .slice(0, n),
      who = new Map();
    for (const m of l)
      for (let i = 0; i < 8 && !who.has(m.i); i++) {
        const a = 6.283 * hash(m.i, i, 2671),
          r = 1 + sqrt(hash(m.i, i, 2672) * n) * 0.8,
          [X, Z] = [x + cos(a) * r, z + sin(a) * r];
        if (this.free(X, Z)) who.set(m.i, { role: 'watch', x: X, z: Z, yaw: atan2(X - x, Z - z) });
      }
    const from = 100 + 60 * hash(R.id, on, 2673);
    // as much of a procession as the rest of this needs to know about
    this.f = {
      who, up, long: from, armed: false,
      at: (id, t) => {
        const o = who.get(id);
        if (!o || t > from) return null;
        const angry = hash(id, floor((t + 9 * hash(id, 1, 2674)) / 9), 2675) < 0.35;
        return { ...o, y: up(o.x, o.z), go: 0, act: angry ? 'shakesfist' : 'idle-listening', exact: true };
      },
      body: () => ({ x, z, y: 0, yaw: 0, on: 'gone', fire: 0, burnt: 1 }),
      along: () => 0,
      T: { on: from, halt: 0, says: 1e9 },
      says: 1,
    }; // prettier-ignore
    this.R = R;
    this.wears = new Map();
    this.taken = new Set();
    this.speech = { l: [] };
    this.#angry(R);
    this.end = on + START + (from + (this.b?.long ?? 0)) / city.secs + 2.2 * SLOT;
  }

  // ---------------------------------------------------------------- where it goes, and who is who
  #plan(R) {
    const { city, comers } = this,
      { site, folk } = city,
      S = site.place('seat'),
      M = site.place('market'),
      C = site.place('church'),
      far = R.of === 'preacher',
      // what is spent on it; an older game does not know that yet
      P = (R.pomp ??= pomp({ of: R.of, power: R.of === 'ruler' ? 0.3 : 0.05, coin: 60, dear: R.dear })),
      grand = P.grade > 0.35 || P.guests > 0,
      pyred = R.kind === 'pyre',
      free = (x, z, by = 0) => this.free(x, z) && !city.stalls.some(s => hypot(s.x - x, s.z - z) < 1.7 + by),
      bare = city.packs(grand), // nobody sells anything that day, and there is room
      T = court(S).throne,
      from = R.home ? [R.home] : far ? [site.from(C, 0, C.deep / 2 - 1), site.from(C, 0, C.deep / 2 + 1.5)] : [site.from(S, 0, T + 2.4), site.from(S, 0, S.deep / 2 + 0.8)], // prettier-ignore
      door = city.minster?.d
        ? [city.minster.to(0, -9), city.minster.to(0, -2.6), city.minster.to(0, 2)].map(([x, z]) => [x - city.at.x, z - city.at.z]) // prettier-ignore
        : [site.from(C, 0, C.deep / 2 + 6), site.from(C, 0, C.deep / 2 + 0.4)],
      // in the middle of the market, or as near to it as there is room; whoever had nothing is taken to the church and no further about
      middle = P.grade < 0.16 ? site.from(C, 0, C.deep / 2 + 9) : this.#middle(M, pyred ? 5.5 : 3.6);
    const first = [...from, ...site.net.way(from.at(-1), middle), middle],
      way = clean(pyred ? first : [...first, ...site.net.way(middle, door[0]), ...door]),
      halt = long(clean(first)),
      wide = this.#widths(way, [[M, 7], [S, 5], [C, 5]]); // prettier-ignore
    const h = (m, n) => hash(m.i, R.id, 2640 + n),
      up = fit,
      some = (test, n, k) => folk.filter(m => up(m) && !this.taken.has(m.i) && test(m)).sort((a, b) => h(a, k) - h(b, k)).slice(0, n).map(m => (this.taken.add(m.i), m.i)), // prettier-ignore
      hall = city.hall;
    this.taken = new Set();
    const lords = R.of === 'free' ? [] : Object.keys(COURT).map(Number).filter(i => hall.has(COURT[i].role) && up(folk[i]) && !(R.how === 'condemned' && COURT[i].role === 'judge')); // prettier-ignore
    if (R.of !== 'free' && city.office('commander') && up(folk[998])) lords.unshift(998);
    const ruler =
        R.of !== 'ruler' &&
        R.of !== 'free' &&
        city.office('ruler') &&
        !city.office('ruler').you &&
        up(folk[999])
          ? [999]
          : [],
      kind = m => m.job === 'faithful' && !m.role,
      grown = m => !m.role && !['guard', 'child'].includes(m.job);
    for (const i of far ? [] : [...lords, ...ruler]) this.taken.add(i);
    // Those of the dead one's own house are nobody whom one meets in the street: they get a body of the thousand for that day, and are called by their name.
    const near = this.#kin(R),
      kin = far ? some(m => kind(m) && m.p.born < -25, 3, 1) : some(m => m.job === 'townsman' && !m.role, R.of === 'free' ? floor(2 + 5 * P.grade) : min(6, near.length), 1); // prettier-ignore
    this.names = new Map(far || R.of === 'free' ? [] : kin.map((i, n) => [i, near[n]]));
    const guard = m => m.job === 'guard' && !m.role && m.i > 63 && !m.round,
      six = l => l.map(i => folk[i]).sort((a, b) => city.tall(b) - city.tall(a)).slice(0, P.bearers).map(m => m.i); // prettier-ignore
    let bearers = far || R.army < 0.2 ? some(m => (far ? kind(m) : grown(m)), 14, 2) : some(guard, 14, 2);
    const all = bearers;
    bearers = six(bearers);
    for (const i of all) if (!bearers.includes(i)) this.taken.delete(i);
    // where there are not soldiers enough in the city, they come from the towns that belong to it
    const men = (n, k) => {
        const l = some(guard, n, k);
        return [...l, ...comers.come(n - l.length, 'guard').map(m => m.i)];
      },
      front = far ? some(kind, 10, 3) : men(P.before, 3),
      back = far ? some(kind, 12, 4) : men(P.behind, 4),
      lines = far ? [] : this.#lines(way, halt, wide, P, men),
      // whoever is thought to find the right words
      speaker = far ? some(kind, 1, 5)[0] : ([...lords].filter(i => i !== 998 && COURT[i].role !== 'regent').sort((a, b) => skill(hall.has(COURT[b].role)) - skill(hall.has(COURT[a].role)))[0] ?? kin[0] ?? null); // prettier-ignore
    this.middle = middle;
    const D = P.says ? this.#dais(middle, way, free, P.grade > 0.5 ? 1.1 : HIGH) : null,
      ids = new Set([...bearers, ...front, ...back, ...kin, ...lords, ...ruler]);
    if (speaker !== null && speaker !== undefined) ids.add(speaker);
    this.taken = ids;
    for (const { id } of lines) ids.add(id);
    this.f = new Funeral({
      id: R.id,
      way,
      up: (x, z) => city.up(x + city.at.x, z + city.at.z),
      wide,
      kind: R.kind,
      halt,
      says: P.says,
      lines,
      honours: P.honours && !far,
      dais: D,
      bearers,
      tall: i => city.tall(folk[i]),
      front,
      back,
      kin,
      court: far ? [] : [...ruler, ...lords].filter(i => i !== speaker),
      speaker: P.says ? (speaker ?? null) : null,
      watch: this.#watch(R, P, way, halt, wide, middle, D, free, up, lines),
      armed: !far,
      burns: 260,
    });
    void bare;
    this.R = R;
    this.#carries(R, P, front, back, lines);
    this.mourning.dais = D;
    this.mourning.dress({ P, way, middle, halt, dye: city.def.dye, dear: R.dear });
    this.#sills(P);
    // those from the country are on their way by now, or in their places
    for (const [id] of this.f.who) {
      const m = comers.of(id),
        o = m && this.f.at(id, 0);
      if (o) comers.sets(m, o.x, o.z);
    }
    this.speech = this.#words(R, speaker);
    this.#angry(R);
    const secs = max(this.f.long, this.b ? this.b.from + this.b.long : 0);
    this.end = R.on + START + secs / city.secs + 2.2 * SLOT;
  }
  // Where it halts: as near to the middle of the market as there is room between the stalls, or wherever there is most.
  #middle(M, room, [mu, mv] = [0, 0]) {
    const { site, stalls } = this.city;
    let best = null,
      most = -99;
    for (let u = -M.wide / 2 + 4; u <= M.wide / 2 - 4; u += 1)
      for (let v = -M.deep / 2 + 4; v <= M.deep / 2 - 4; v += 1) {
        const [x, z] = site.from(M, u, v),
          r = min(...stalls.map(s => hypot(s.x - x, s.z - z)), 99);
        const k = min(r, room) * 6 - hypot(u - mu, v - mv);
        if (k <= most) continue;
        if (site.water(x, z, room) !== null || ![0, 1, 2, 3, 4, 5, 6, 7, 8].every(k => this.free(x + (k && (room - 1.6) * cos(k * 0.785)), z + (k && (room - 1.6) * sin(k * 0.785))))) continue; // prettier-ignore
        [most, best] = [k, [x, z]];
      }
    return best ?? [M.x, M.z];
  }
  // Whoever has another way today does not walk through it: they are turned a little aside. o: whoever it is, where they are in the world.
  aside(m, o) {
    const { f, R, was } = this;
    if (!f || o.hid || was.has(m.i)) return;
    const t = this.secs(this.city.now),
      C = this.city.at;
    if (R.crowd || t < -30 || t > f.long) return;
    const pyred = R.kind === 'pyre';
    if (pyred) round(o, C.x + this.middle[0], C.z + this.middle[1], 2.6);
    const B = f.body(max(0, t));
    // nor through those who go before it and behind it: they wait beside the way until it is past
    if (t > 0 && t < f.T.over && hypot(o.x - C.x - B.x, o.z - C.z - B.z) < f.behind + f.ahead + 12) {
      const l = f.line.of(o.x - C.x, o.z - C.z, 2.9),
        c = f.along(t);
      if (l && l[0] > c - f.behind - 2 && l[0] < c + f.ahead + 3) {
        const [, , fx, fz] = f.line.at(l[0]),
          k = (l[1] < 0 ? -1 : 1) * (2.9 - Math.abs(l[1])) * min(1, (c + f.ahead + 3 - l[0]) / 3);
        o.x -= fz * k;
        o.z += fx * k;
      }
    }
    if (B.on !== 'gone' && !(pyred && t > f.T.halt)) round(o, C.x + B.x, C.z + B.z, min(1.7, (t + 30) / 15));
  }
  // The row for bread, which nobody walks through (court.js).
  #inRow(x, z) {
    const { dole: D } = this.city;
    if (!D) return false;
    const [a, b] = [x - D.x, z - D.z],
      s = -a * sin(D.yaw) - b * cos(D.yaw);
    return s > -1.5 && s < ROW * STEP + 0.6 && Math.abs(a * cos(D.yaw) - b * sin(D.yaw)) < 0.8;
  }
  // Whether somebody could stand there: no wall, no shed, no heap, no water.
  free(x, z) {
    const { quarter, at, site } = this.city,
      X = x + at.x,
      Z = z + at.z;
    if (quarter.over(x, z) || site.water(x, z, 0.3) !== null || this.#inRow(x, z)) return false;
    const y = this.city.up(X, Z);
    return !this.city.around(X, Z, 0.5).some(({ d, solids }) => {
      const [c, s, a, b] = [cos(d.yaw), sin(d.yaw), X - d.x, Z - d.z];
      return push(solids, { x: a * c - b * s, y: y - d.y, z: a * s + b * c }, 0.3);
    });
  }
  #kin(R) {
    const c = this.city.trade.court(this.city.side),
      h = c.houses.find(h => h.name === R.house);
    return h ? c.members(h).filter(p => p !== c.ruler && c.age(p) > 6 && !c.post(p)).map(p => p.name) : []; // prettier-ignore
  }
  // How much room there is beside the way, every two metres of it.
  #widths(way, places) {
    const { site, quarter } = this.city,
      l = [];
    let s = 0;
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1],
        [bx, bz] = way[i],
        e = hypot(bx - ax, bz - az);
      for (; s * 2 <= this.#sum(way, i); s++) {
        const u = min(1, max(0, (s * 2 - this.#sum(way, i - 1)) / (e || 1))),
          x = ax + (bx - ax) * u,
          z = az + (bz - az) * u,
          fx = (bx - ax) / (e || 1),
          fz = (bz - az) / (e || 1);
        let half = site.net.knots[site.net.near(x, z)]?.half ?? 2;
        for (const [p, w] of places) {
          const [a, b] = site.to(p, x, z);
          if (Math.abs(a) < p.wide / 2 && Math.abs(b) < p.deep / 2) half = max(half, w);
        }
        // houses that have been built closer since
        for (let v = 0.8; v < half; v += 0.4)
          if ([-v, v].some(q => quarter.over(x - fz * q, z + fx * q) || (site.water(x - fz * q, z + fx * q, 0.2) !== null && v > 1.3))) half = v - 0.2; // prettier-ignore
        l[s] = half;
      }
    }
    return s => l[max(0, min(l.length - 1, Math.round(s / 2)))] ?? 2;
  }
  #sum(way, n) {
    let s = 0;
    for (let i = 1; i <= n; i++) s += hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]);
    return s;
  }
  // The boards for whoever speaks: beside the place where it halts, on whichever side there is room, and looking at those who came along behind.
  #dais([x, z], way, free, high) {
    const { city } = this,
      i = way.findIndex(p => p[0] === x && p[1] === z),
      p = way[max(0, i - 1)],
      e = hypot(x - p[0], z - p[1]) || 1,
      [fx, fz] = [(x - p[0]) / e, (z - p[1]) / e],
      pyred = i === way.length - 1,
      l = [1, -1].flatMap(s => [pyred ? 5.4 : 3.4, pyred ? 6.4 : 4.6].map(v => [x - fz * s * v + fx * 1.2, z + fx * s * v + fz * 1.2])), // prettier-ignore
      [X, Z] = l.find(p => free(...p)) ?? l[0];
    return { x: X, z: Z, yaw: atan2(X - (x - fx * 5), Z - (z - fz * 5)), high, y: city.up(X + city.at.x, Z + city.at.z) }; // prettier-ignore
  }
  // Everybody else who comes: along the streets, in rows as deep as leaves room for those who pass, and round the place where it halts.
  #watch(R, P, way, halt, wide, [mx, mz], D, free, up, lines) {
    D ??= { x: 1e9, z: 1e9 }; // nobody speaks
    const { city, dear } = this,
      { folk, trade, site } = city,
      M = site.place('market'),
      pyred = R.kind === 'pyre',
      grand = P.grade > 0.35 || P.guests > 0,
      aside = lines.length ? 3.15 : 2.5,
      // on the market, before the seat and the church, and as far across a street as it goes
      open = (x, z) =>
        [M, site.place('seat'), site.place('church')].some(p => within(p.out ?? [], x, z)) ||
        this.#street(x, z) > 0.4,
      places = (this.places = new Places([mx, mz], (x, z) => hypot(x - mx, z - mz) > (pyred ? 8.6 : 4.4) && hypot(x - D.x, z - D.z) > 2.3 && !this.#onWay(way, x, z, aside) && open(x, z) && this.free(x, z))), // prettier-ignore
      room = (x, z) => places.has(x, z) && free(x, z, -0.4) && hypot(x - D.x, z - D.z) > 2.2,
      l = [],
      stop = long(way);
    this.wears = new Map();
    for (const o of lines) places.takes(o.x, o.z);
    for (const m of folk) {
      if (R.few || !up(m) || m.role || this.taken.has(m.i) || m.job === 'guard') continue;
      const fond = trade.lives.feels(city.mind(m.p), R.name) || 0;
      const h = n => hash(m.i, R.id, 2650 + n);
      // the grander it is, the more come to have seen it
      if (!dear.comes(R, m.i, fond) && h(5) > (grand ? P.grade * 0.85 : 0)) continue;
      let at = null;
      for (let k = 0; k < 14 && !at; k++) {
        const u = n => h(10 + k * 4 + n);
        if (h(1) < (pyred ? 0.42 : 0.52) && k < 11) {
          // beside the way
          const s = 9 + u(0) * (max(halt, pyred ? 0 : stop * 0.93) - 14),
            half = wide(s),
            v = half + 0.1 - 0.62 * floor(u(1) * 3) - 0.2 * u(2);
          if (v < (lines.length && half > 2.9 ? 3.1 : 1.75) || Math.abs(s - halt) < 6) continue;
          const [x, z, fx, fz] = this.#at(way, s),
            q = u(3) < 0.5 ? -1 : 1,
            X = x - fz * v * q,
            Z = z + fx * v * q;
          if (room(X, Z)) at = { x: X, z: Z, yaw: atan2(X - x, Z - z), s };
        } else if (grand) {
          const p = places.next();
          if (p) at = { x: p[0], z: p[1] };
          break;
        } else {
          const a = u(0) * 2 * PI,
            most = min(M.wide, M.deep) * 0.5 + 3,
            r = (pyred ? 8.6 : 4.4) + (most - 4) * sqrt(u(1)) * (0.45 + 0.55 * u(2)),
            X = mx + cos(a) * r,
            Z = mz + sin(a) * r;
          if (room(X, Z) && !this.#onWay(way, X, Z, halt)) at = { x: X, z: Z };
        }
      }
      if (!at) continue;
      places.takes(at.x, at.z);
      l.push({ id: m.i, ...at, joins: at.s < halt - 8 && h(2) < 0.35 + 0.5 * R.dear, fond: min(1, max(0, R.dear + 0.5 * (h(3) - 0.5) + fond)) }); // prettier-ignore
      if (dear.wears(R, m.i, fond)) this.wears.set(m.i, R.cloth);
    }
    for (const m of this.comers.come(P.guests)) {
      const w = this.#comes(m, R);
      if (!w) break;
      l.push(w);
    }
    return l;
  }
  // Somebody from the country finds a place, or there is none left.
  #comes(m, R) {
    const p = this.places.next();
    if (!p) return null;
    if (m.q(30) < R.plain * 0.6) this.wears.set(m.i, R.cloth);
    return { id: m.i, x: p[0], z: p[1], fond: min(1, max(0, R.dear + 0.6 * (m.q(31) - 0.5))) };
  }
  // As many onlookers as that, more if there are fewer; here: they are in their places at once. Gives how many there are, which is less if there is no more room.
  fills(n, here = false) {
    const { f, R, comers, places } = this;
    if (!f || !places) return 0;
    let all = 0;
    for (const q of f.who.values()) if (q.role === 'watch') all++;
    for (; all < n && comers.list.length < GUESTS; all++) {
      const [m] = comers.come(1),
        w = this.#comes(m, R);
      if (!w) break;
      f.who.set(m.i, { role: 'watch', w });
      comers.sets(m, w.x, w.z);
      if (here) m.trip.from = -1e9;
    }
    return (this.crowd = all);
  }
  // Metres from the edge of the street that goes by there; less than 0 beside it.
  #street(x, z) {
    const { net } = this.city.site,
      k = net.knots[net.near(x, z)];
    return k ? (k.half ?? 2) + 0.7 - hypot(k.x - x, k.z - z) : -1;
  }
  // Soldiers along both sides of the way, where it is wide enough for them, as far as there are any.
  #lines(way, halt, wide, P, men) {
    const l = [];
    if (P.lines <= 0) return l;
    for (let s = 5; s < long(way) - 9; s += 2.2)
      for (const q of [-1, 1]) {
        if (wide(s) < 2.6 || Math.abs(s - halt) < 4.5 || hash(floor(s), q, 2680) > P.lines) continue;
        const [x, z, fx, fz] = this.#at(way, s),
          v = min(2.62, wide(s) - 0.3),
          [X, Z] = [x - fz * v * q, z + fx * v * q];
        if (this.free(X, Z)) l.push({ x: X, z: Z, yaw: atan2(X - x, Z - z) });
      }
    men(l.length, 6).forEach((id, i) => (l[i].id = id));
    return l;
  }
  // The army has its cloths with it: the first row before the coffin and the first behind it, then those at the edges, then along the way. And those who had something to say
  // about it have painted it on a board.
  #carries(R, P, front, back, lines) {
    const { carry, f, mourning, city } = this,
      { dye } = city.def,
      n = f.files,
      edges = l => l.filter((_, i) => i >= n && floor(i / n) % 3 === 0 && (i % n === 0 || i % n === n - 1));
    carry.clear();
    [...front.slice(0, n), ...back.slice(0, n), ...edges(front), ...edges(back), ...lines.filter((_, i) => i % 6 < 2).map(o => o.id)]
      .slice(0, P.standards)
      .forEach((id, i) => carry.set(id, mourning.colour('cloth', i, dye))); // prettier-ignore
    const [x, z] = this.middle;
    [...f.who]
      .filter(
        ([, q]) => q.role === 'watch' && !q.w.joins && q.w.fond > 0.45 && hypot(q.w.x - x, q.w.z - z) < 30,
      )
      .sort((a, b) => hash(a[0], R.id, 2681) - hash(b[0], R.id, 2681))
      .slice(0, P.signs)
      .forEach(([id], i) => carry.set(id, mourning.colour('sign', i, dye)));
  }
  // People at the windows, who have come to those who live there.
  #sills(P) {
    const l = this.mourning.sills;
    if (P.windows > 0) this.comers.come(l.length).forEach((m, i) => (m.sill = l[i]));
  }
  #at(way, s) {
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1],
        [bx, bz] = way[i],
        e = hypot(bx - ax, bz - az);
      if (s <= e || i === way.length - 1) {
        const u = min(1, s / (e || 1));
        return [ax + (bx - ax) * u, az + (bz - az) * u, (bx - ax) / (e || 1), (bz - az) / (e || 1)];
      }
      s -= e;
    }
    return [0, 0, 1, 0];
  }
  // Whether somebody would stand where it passes. On the market it comes from one side and goes on to another.
  #onWay(way, x, z, far = 2.3) {
    for (let i = 1; i < way.length; i++) {
      const [ax, az] = way[i - 1],
        [bx, bz] = way[i],
        e = hypot(bx - ax, bz - az) || 1,
        u = max(0, min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (e * e)));
      if (hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u) < far) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- when they have had enough
  #angry(R) {
    this.b = null;
    if (!R.level) return;
    const { city, f } = this,
      { site, folk } = city,
      T = f.T,
      from = R.crowd ? T.on : R.kind === 'pyre' ? T.lit + 110 : T.on + 4,
      at = R.at === 'judge' ? this.#judge(R) : this.#seat();
    if (!at) return;
    const who = [];
    for (const [id, q] of f.who) {
      if (
        q.role !== 'watch' ||
        id >= folk.length ||
        folk[id].job === 'child' ||
        !(R.crowd || this.dear.rages(R, id))
      )
        continue;
      const o = f.at(id, from);
      if (o) who.push({ id, x: o.x, z: o.z, yaw: o.yaw });
    }
    if (who.length < 5) return;
    const front = [at.x + sin(at.yaw) * (at.deep / 2 + 3), at.z + cos(at.yaw) * (at.deep / 2 + 3)],
      way = clean([this.middle, ...site.net.way(this.middle, front), front]),
      up = fit,
      guard = R.at === 'seat' || R.level > 1 ? folk.filter(m => m.job === 'guard' && !m.role && !m.round && up(m) && m.i > 31 && !this.taken.has(m.i)).sort((a, b) => hash(a.i, R.id, 2647) - hash(b.i, R.id, 2647)).slice(0, R.at === 'seat' ? 16 : 5).map(m => m.i) : []; // prettier-ignore
    this.b = Object.assign(new Backlash({ id: R.id, way, up: f.up, who, guard, at, free: (x, z) => this.free(x, z), level: R.level, held: R.level < 3 ? R.at === 'seat' : !!R.held, tall: at.tall }), { from, front: at }); // prettier-ignore
  }
  // Before the gate of the seat; what burns is the front of the great building behind its court.
  #seat() {
    const S = this.city.site.place('seat');
    return { x: S.x, z: S.z, yaw: S.yaw, wide: S.wide * 0.8, deep: S.deep, tall: 9, in: court(S).from };
  }
  // Which house the judge lives in: a good one, not far from the seat, and always the same.
  #judge(R) {
    const { quarter, site } = this.city,
      S = site.place('seat'),
      doors = new Map(quarter.list.map(d => [d.i, d])),
      l = (quarter.fabric?.s.houses ?? []).filter(h => h.state === 'stands' && !['shed', 'lean'].includes(h.kind) && doors.has(1000 + h.id)); // prettier-ignore
    let h = l.find(h => h.id === R.home);
    // One goes there to be seen: before whichever side has the most open ground, the one with the door if they are alike.
    const side = (h, k) => {
        const yaw = doors.get(1000 + h.id).yaw + (k * PI) / 2,
          [fx, fz] = [sin(yaw), cos(yaw)],
          [x, z] = h.mid,
          far = (a, b) => max(...h.out.map(p => (p[0] - x) * a + (p[1] - z) * b)),
          front = far(fx, fz),
          wide = 2 * min(far(fz, -fx), far(-fz, fx));
        let n = k ? 0 : 2;
        for (let v = 2; v <= 11; v += 1.5)
          for (let u = -6; u <= 6; u += 2)
            if (this.free(x + fx * (front + v) + fz * u, z + fz * (front + v) - fx * u)) n++;
        return { x, z, yaw, deep: 2 * front, wide: max(4, wide), tall: 5.5, house: h, in: front, room: n / 49 }; // prettier-ignore
      },
      best = h => [0, 1, 2, 3].map(k => side(h, k)).sort((a, b) => b.room - a.room)[0];
    h ??= l
      .map(h => [
        hypot(h.mid[0] - S.x, h.mid[1] - S.z) * (h.mat === 'stone' ? 0.6 : 1) + 25 * hash(h.id, 1, 2648),
        h,
      ]) // prettier-ignore
      .filter(q => q[0] > 14)
      .sort((a, b) => a[0] - b[0])
      .slice(0, 9)
      .map(([d, h]) => [d + 90 * (1 - best(h).room), h])
      .sort((a, b) => a[0] - b[0])[0]?.[1];
    if (!h) return null;
    R.home = h.id;
    return best(h);
  }

  // ---------------------------------------------------------------- everybody, whenever they are asked for
  // For spot() of the city: where somebody goes in a stretch of the day that begins at `from`, if they have to be in their place soon.
  spot(m, from) {
    const { f, R } = this;
    if (this.#besieged(m, from)) {
      const S = this.city.site.place('seat'),
        [x, z] = this.city.site.from(S, 0, court(S).throne - 1.4);
      return { x, z, yaw: S.yaw, act: 'in', in: true, gear: GEAR.none, h: 0 };
    }
    if (!f || from + SLOT < R.on + START - 0.07 || from > R.on + START) return null;
    if (!this.taken.has(m.i) && !f.who.has(m.i)) return null;
    const o = f.at(m.i, 0);
    return o && { x: o.x, z: o.z, act: o.act ?? 'idle-subtle', yaw: o.yaw, gear: GEAR.none, h: 0 };
  }
  // Nobody sits before the seat while a crowd is on its way there: whoever rules goes in, and the ministers with them, until it is over.
  #besieged(m, from) {
    const { b, R } = this;
    if (R?.at !== 'seat' || !b || !(m.role === 'ruler' || m.i in COURT)) return false;
    const day = s => R.on + START + (b.from + s) / this.city.secs;
    return from + SLOT > day(b.there * 0.5) && from < day(b.long);
  }
  // For where() of the city. Fills in o and gives true, or false: they have their own day.
  at(m, day, o) {
    const { f, b, R } = this;
    if (!f) return false;
    const t = this.secs(day);
    if (t < 0) return false;
    let q = null;
    if (b && t >= b.from) q = b.at(m.i, t - b.from);
    if (!q && !(b?.who.has(m.i) && t >= b.from)) q = f.at(m.i, t);
    const off = m.q(21) * SLOT,
      k = floor((day + off) / SLOT);
    if (!q) {
      // it is over for them: they stay where they are until they would have gone somewhere else in any case
      const w = this.was.get(m.i);
      if (!w) return false;
      if (w.k === undefined) w.k = k;
      if (w.k === k) q = { x: w.x, z: w.z, y: w.y, yaw: w.yaw, go: 0, act: 'idle-subtle' };
      else {
        this.was.delete(m.i);
        m.B = { x: w.x, z: w.z, h: 0, act: 'idle-subtle', yaw: w.yaw, gear: GEAR.none };
        m.k = k - 1;
        m.way = null;
        return false;
      }
    } else this.was.set(m.i, { x: q.x, z: q.z, y: q.y, yaw: q.yaw });
    this.#fill(m, q, t, o);
    return true;
  }
  #fill(m, q, t, o) {
    const { f, b, R } = this,
      { at: C } = this.city,
      role = f.who.get(m.i)?.role,
      own = role === 'kin' || role === 'court',
      soldier = m.job === 'guard' && (f.armed || b?.who.get(m.i)?.role === 'guard') && role !== 'bears';
    o.x = C.x + q.x;
    o.z = C.z + q.z;
    o.y = q.y;
    o.yaw = q.yaw;
    o.go = q.go ?? 0;
    o.act = q.torch && !q.plays && q.act !== 'lights' ? 'torch' : (q.act ?? null);
    o.plays = q.plays;
    o.touch = q.touch && moved(q.touch, C);
    o.kneel = undefined;
    o.gear = soldier ? GEAR.spear : GEAR.none;
    o.hid = false;
    o.seat = o.high = o.time = undefined;
    o.exact = q.exact;
    o.unarmed = !soldier;
    o.ranks = true;
    o.cloth = this.wears.get(m.i) ?? (R.pomp?.grade < 0.1 ? undefined : own || role === 'bears' ? (soldier || (role === 'bears' && m.job === 'guard') ? undefined : R.cloth) : !f.armed && role && role !== 'watch' ? R.cloth : undefined); // prettier-ignore
    if (m.role === 'ruler') o.cloth = undefined;
    o.torch = !!q.torch;
    const holds = this.carry.get(m.i);
    if (holds && !(b?.who.has(m.i) && t >= b.from)) {
      Object.assign(o, { act: 'bears', exact: true, gear: GEAR.none, unarmed: true, plays: undefined, time: undefined }); // prettier-ignore
      this.held.set(m.i, { ...holds, x: o.x, y: o.y, z: o.z, yaw: o.yaw, id: m.i, tall: this.city.tall(m) });
    }
  }
  // Whether they are in it today: they come, whatever else has happened to the city.
  mourns(m) {
    return !!this.f?.who.has(m.i);
  }
  // And who doesn't run, whatever they hear: whoever has the coffin on their shoulder, and those at a window, who are indoors already.
  keeps(m) {
    return !!m.sill || this.held.has(m.i);
  }
  // Those who are only there for this: on their way, in their places, or at a window.
  each(day, show) {
    const { f, comers, held } = this;
    if (f && comers.list.length) {
      const t = this.secs(day),
        o = (this.o ??= {}),
        C = this.city.at;
      for (const m of comers.list) {
        if (m.p.dead) continue;
        const q = m.sill ? null : f.at(m.i, max(0, t)),
          role = m.sill ? null : f.who.get(m.i)?.role;
        for (const k of ['act', 'plays', 'cloth', 'torch', 'seat', 'high', 'time', 'kneel']) o[k] = undefined;
        Object.assign(o, { gear: GEAR.none, hid: false, exact: false, ranks: false, unarmed: false, go: 0 });
        if (m.sill) {
          // they come to the window at another moment each, and have something else to do in between
          const k = floor(t / 70 + m.q(33));
          if (t < -160 || t > f.long + 40 || hash(m.i, k, 2682) < (t > 0 && t < f.T.on ? 0.06 : 0.35))
            continue;
          Object.assign(o, m.sill, { act: 'looksout', exact: true });
          o.cloth = hash(m.i, 1, 2683) < 0.4 ? this.R.cloth : undefined;
          show(m, o);
          continue;
        }
        // whoever walked in it goes home from where it ended for them
        if (t > f.long && !m.ends && role && role !== 'watch') {
          const e = f.at(m.i, f.long);
          m.ends = true;
          comers.sets(m, e.x, e.z);
          m.trip.from = -1e9;
        }
        const way = comers.on(m, t, o, f.long);
        if (way === null) continue;
        if (way) {
          if (m.job === 'guard') Object.assign(o, { gear: GEAR.spear, act: 'march' });
          o.cloth = this.wears.get(m.i);
        } else if (q) this.#fill(m, q, t, o);
        else {
          const { x, z } = m.trip;
          this.#fill(m, { x, z, y: f.up(x, z), yaw: atan2(x - this.middle[0], z - this.middle[1]), act: 'hushed', exact: false }, t, o); // prettier-ignore
        }
        show(m, o);
      }
      void C;
    }
    this.mourning.show([...held.values()]);
    held.clear();
  }
  // What somebody does as it is seen from far off: [clip, how fast, how far into it], or null if that is known already (habit).
  far(m, o) {
    if (o.act === 'honours') return ['honour', 1, o.time];
    const kind = AFAR[o.act] ?? o.act,
      n = LONG[kind];
    if (!n || o.go > 0.2) return null;
    const { eye } = this.city.stage,
      // a few dots tall, two ways of it will do (pictures.js has only so much room)
      d = hypot(o.x - eye.x, o.z - eye.z);
    return [kind + floor(hash(m.i, 1, 2684) * (d < 60 ? n : 2)), 0.7 + 0.6 * hash(m.i, 2, 2684)];
  }
  // Somebody from the country who is asked something else.
  away(m, n) {
    const from = m.from ? `I am from ${m.from}. ` : '';
    return [`${from}It took us half a day to get here.`, 'I have never seen so many people. I did not know there were so many.', 'Is it always this loud here?', 'We sleep in a stable tonight. So does everybody.', 'My feet are wet, and it was worth it.'][floor(hash(m.i, n, 2685) * 5)]; // prettier-ignore
  }
  // What somebody there says about it, or null.
  says(m, n) {
    const { R, f, b } = this;
    if (!f || !R) return null;
    const t = this.secs(this.city.now),
      role = f.who.get(m.i)?.role,
      one = l => l[floor(hash(m.i, n, 2645) * l.length)],
      { name } = R;
    if (t < -200 || t > this.f.long + (b?.long ?? 0)) return null;
    if (R.crowd) return role || b?.who.get(m.i)?.role === 'mob' ? one(['Bread. It is not a long word.', 'They gave it, and then they stopped giving it.', ...(name && name !== 'you' ? [`${name} fed us. What have they done?`] : []), 'I have never thrown anything before. It goes further than you think.']) : null; // prettier-ignore
    if (b && t > b.from && b.who.get(m.i)?.role === 'mob')
      return one([`For ${name}!`, 'They thought we would go home.', R.at === 'judge' ? 'Let the judge come out and say it again.' : 'Let them come out and look at us.', 'Who did it? Everybody knows who did it.']); // prettier-ignore
    if (role === 'bears') return one(['Not now. Mind the step.', 'Heavier than you would think.']);
    if (role === 'kin')
      return one(['Thank you for coming.', `${name} would have liked to see all these people.`]);
    if (!role) return null;
    if (R.dear < 0.25)
      return one([`${name}. Well. Somebody has to stand here.`, 'I came to be sure.', 'They gave us the morning off.']); // prettier-ignore
    return one([
      ...(R.gave > 2 ? [`We had bread from ${name} when there was none anywhere.`] : []),
      ...(R.age < 16 ? [`${R.age} years old. ${R.age} years.`] : []),
      ...(R.how && R.how !== 'slain' && !R.known
        ? ['They say nobody knows who it was. Everybody knows who it was.']
        : []),
      ...(R.how === 'condemned' ? [`${R.by} never even looked up from the table.`] : []),
      `I never spoke to ${name}. I am here all the same.`,
      this.wears.has(m.i) ? 'We all said we would come in the same cloth. So that they can count us.' : 'I have nothing to wear for this.', // prettier-ignore
    ]);
  }
  // What is said over them. All of it is so: it comes out of what the city remembers.
  #words(R, who) {
    const { city } = this,
      { trade, hall } = city,
      by = who in COURT ? hall.has(COURT[who].role)?.name : (this.names?.get(who) ?? city.folk[who]?.p.name),
      since = R.on - (R.reigned ?? 0) * 96 - 96,
      did = k => city.g.ledger.deeds({ kind: k, since }, 60),
      l = [],
      mine = did(['fed the poor', 'spoke against', 'opened the granary']).filter(
        e => e.by === R.name || e.name === R.name,
      );
    if (R.of === 'ruler') {
      l.push(`${R.name} ruled this city ${R.reigned > 1 ? `for ${R.reigned} years` : 'for a short time'}, and was ${R.age} years old.`); // prettier-ignore
      const won = did('taken').filter(e => e.by === city.side || e.by === R.name).length,
        peace = did('peace').length,
        dry = did('bad harvest').length;
      if (dry) l.push(dry > 1 ? `The rains failed ${dry} times. We are still here.` : 'There was a year in which the rains failed. We are still here.'); // prettier-ignore
      if (peace) l.push('There was a war, and it was ended.');
      if (won) l.push('The city is larger than it was.');
      if (R.dear < 0.3) l.push('Some of you have come to be sure. I will not tell you what to feel.');
      else if (R.dear > 0.6) l.push('I have looked down this street every morning for years, and never seen so many of you in it.'); // prettier-ignore
    } else if (R.of === 'preacher') {
      l.push(`You know what ${R.name} said, for you were all there.`);
      if (mine.some(e => e.kind === 'spoke against')) l.push('Somebody had to say it aloud. Nobody else did.');
      if (R.how === 'condemned') l.push(`${R.by} had this done, in daylight, and went home to eat.`);
      else if (R.how && R.known && R.by !== 'you') l.push(`We know whose hand it was. ${R.by} knows that we know.`);
      else if (R.how) l.push('Nobody will tell us who did this. So we shall ask, all of us together.');
      else l.push('It was an illness, and it was quick.');
    } else if (R.of === 'free') {
      l.push(`${R.name} was ${R.age}, and ${/^[aeiou]/.test(R.title ?? '') ? 'an' : 'a'} ${R.title ?? 'neighbour'}.`);
      l.push(...(R.pomp.grade > 0.4 ? ['Most of you have owed them money. Some of you still do.', 'All this has been paid for. That was important to them.', 'They could have had anything in this city, and mostly they did.'] : R.pomp.grade > 0.2 ? ['The door was open in the mornings. You could smell the bread as far as the well.', 'They never gave short weight. I weighed it once, at home. I am sorry about that.'] : ['They worked until Tuesday.', 'There is not much to say, and I have not been given much time.'])); // prettier-ignore
    } else if (R.age < 16) l.push(`${R.name} was ${R.age === 1 ? 'one year' : `${R.age} years`} old.`, 'There is nothing to say that makes that better.'); // prettier-ignore
    else l.push(`${R.name} was ${R.age} years old, and had no need to know any of your names.`, 'And knew a good many of them.'); // prettier-ignore
    if (R.gave > 2) l.push(`When there was no bread, ${R.name} gave away what was in the house. I have seen the empty shelves.`); // prettier-ignore
    if (R.how === 'slain' && R.of !== 'preacher') l.push(R.known ? 'This was no illness. We know that, and we shall not forget it.' : 'This was no illness.'); // prettier-ignore
    l.push(R.kind === 'pyre' ? 'Now give them the fire.' : `Let us take ${R.name} home.`);
    return { by, l };
  }

  // ---------------------------------------------------------------- what stands there
  #put(id, make, d) {
    let q = this.meshes.get(id);
    if (!q) {
      const b = new Mason(0.37);
      make(b);
      const e = this.city.homes.thing('funeral ' + id, d, b, {});
      this.meshes.set(id, (q = { d, on: e.on.map(o => o.object), solids: e.solids, R: 3 }));
    }
    return q;
  }
  #drop(id) {
    if (this.meshes.delete(id)) this.city.homes.drop('funeral ' + id);
  }
  clear() {
    for (const id of [...this.meshes.keys()]) this.#drop(id);
    for (const f of this.fires ?? []) f.out();
    if (this.smoke) this.smoke.list = [];
    if (this.R?.dead) this.R.dead.gone = false;
    this.comers.clear();
    this.mourning.clear();
    this.keening.clear();
    this.carry.clear();
    this.places = this.crowd = null;
    this.city.packs(false);
    this.f = this.b = this.R = null;
    this.was.clear();
    this.heard = -1;
  }
  update(dt, day) {
    this.begins(day);
    this.#settles();
    const { f, b, R, city } = this;
    if (!f) return;
    const { at: C, g } = city,
      { eye } = g,
      far = hypot(this.middle[0] + C.x - eye.x, this.middle[1] + C.z - eye.z);
    if (far > NEAR) {
      for (const id of [...this.meshes.keys()]) this.#drop(id);
      for (const q of this.fires ?? []) q.out();
      if (this.smoke) this.smoke.list = [];
      return;
    }
    const t = this.secs(day),
      B = f.body(max(0, t)),
      W = (x, y, z, yaw = 0) => ({ x: x + C.x, y, z: z + C.z, yaw }),
      pyred = R.kind === 'pyre',
      [mx, mz] = this.middle,
      my = f.up(mx, mz);
    // it is brought out only when those who carry it are there
    if (t > -45 && t < f.long && B.on !== 'gone' && !(B.burnt > 0.35)) {
      const q = this.#put('body', b => (R.kind === 'coffin' && R.pomp?.box !== 0 ? coffin(b, { dye: ['ruler', 'mate'].includes(R.of) ? 6 : 15, edge: 14, rank: (R.pomp?.box ?? 2) / 3, crown: R.of === 'ruler' }) : bier(b, { dye: 5, edge: R.of === 'child' ? 14 : undefined, small: R.age < 14 ? 1 - R.age / 16 : 0 })), W(B.x, B.y, B.z, B.yaw)); // prettier-ignore
      Object.assign(q.d, W(B.x, B.y, B.z, B.yaw));
      this.#turns('body', B.yaw, B.pitch);
    } else this.#drop('body');
    if (t > -1200 && t < this.f.long + 300) {
      const D = f.dais;
      if (D) this.#put('dais', b => dais(b, D.high, R.of === 'preacher' ? 5 : 15), W(D.x, D.y, D.z, D.yaw));
      const yaw = f.body(f.T.halt + 6).yaw;
      if (!pyred) this.#put('stand', b => stand(b), W(mx, my, mz, yaw));
      if (R.pomp?.canopy) this.#put('roof', b => canopy(b, 15, 14), W(mx, my, mz, yaw));
      if (this.mourning.panes.length) this.#put('panes', b => panes(b, this.mourning.panes), W(mx, my, mz)); // prettier-ignore
      this.mourning.fires.forEach((p, i) => this.#put('bowl' + i, b => bowl(b), W(...p)));
    } else {
      for (const id of [...this.meshes.keys()]) if (/^(dais|stand|roof|panes|bowl)/.test(id)) this.#drop(id);
    }
    if (pyred) {
      const n = floor(4 * B.burnt);
      if (this.stage !== n) this.#drop('pyre');
      this.stage = n;
      this.#put('pyre', b => pyre(b, { burnt: n / 4, k: R.id }), W(mx, my, mz, f.body(f.T.halt + 6).yaw));
    }
    this.mourning.goes(f.along(t), !pyred && t > f.T.out && t < f.T.over);
    this.#fire(dt, t, B, W);
    this.#thrown(t, W);
    this.#hear(t, far);
    if (R.pomp) this.keening.update(t, { f, R, P: R.pomp, mid: [mx + C.x, mz + C.z], n: this.crowd ??= [...f.who.values()].filter(q => q.role === 'watch').length }); // prettier-ignore
    if (b && R.at === 'judge' && R.level > 1 && !R.razed && t > b.from + b.lit + 150) this.#raze(R);
  }
  #turns(id, yaw, pitch = 0) {
    for (const o of this.meshes.get(id)?.on ?? []) {
      o.rotation.order = 'YXZ';
      o.rotation.set(pitch, yaw, 0);
    }
  }
  // What one cannot walk through.
  around(x, z, r, out) {
    for (const id of ['dais', 'stand', 'pyre']) {
      const q = this.meshes.get(id);
      if (q?.solids?.length && hypot(q.d.x - x, q.d.z - z) < r + q.R) out.push(q);
    }
  }
  // Fires: the pyre, the front of whatever they have set alight, and the torches of those who are close.
  #fire(dt, t, B, W) {
    const { city, b, f } = this,
      { stage } = city;
    this.fires ??= [
      ...Array.from({ length: FLAMES }, (_, i) => new Flame(stage)), // prettier-ignore
      ...Array.from({ length: TORCHES }, () => new Flame(stage, [0.42, 0.5], { bare: true })),
    ];
    this.smoke ??= new Puffs(stage, 72, 9, 0.85);
    const l = [],
      puffs = [];
    if (B.fire > 0.01) {
      const [x, z] = this.middle,
        y = f.up(x, z);
      for (let i = 0; i < 4; i++)
        l.push([
          x + 0.75 * cos(i * 1.7),
          y + 0.9 + 0.7 * (i & 1),
          z + 0.75 * sin(i * 1.7),
          B.fire,
          1.5 + 0.35 * i,
        ]);
      for (let i = 0; i < 16; i++) puffs.push({ x, y: y + 1.6, z, k: B.fire, i });
    }
    if (t > -1200 && t < f.long + 300) for (const [x, y, z] of this.mourning.fires) l.push([x, y + 1.1, z, 0.75, 0.8]); // prettier-ignore
    const k = b ? b.fire(t - b.from) : 0;
    if (k > 0.01) {
      const { front: at } = b,
        [sx, sz] = [sin(at.yaw), cos(at.yaw)],
        y = f.up(at.x + sx * at.in, at.z + sz * at.in);
      for (let i = 0, n = FLAMES - l.length; i < n; i++) {
        // it begins where a torch has fallen, climbs the front and comes out through the roof
        const up = (i + 0.5) / n,
          roof = up > 0.6,
          u = (((i * 0.618) % 1) - 0.5) * at.wide * (roof ? 0.6 : 0.85),
          v = roof ? at.in * (0.9 - 1.1 * hash(i, 4, 2646)) : at.in + 0.35,
          x = at.x + sx * v + sz * u,
          z = at.z + sz * v - sx * u;
        l.push([x, y + 0.9 + at.tall * (roof ? 0.95 : 1.2 * up), z, smooth((k * 1.8 - up) * 2.5), (1.6 + 2 * up + 0.8 * hash(i, 5, 2646)) * max(1, at.tall / 5)]); // prettier-ignore
        for (let j = 0; j < 4; j++) puffs.push({ x, y: y + at.tall * (0.5 + up), z, k, i: i * 5 + j });
      }
    }
    this.fires.slice(0, FLAMES).forEach((q, i) => {
      const o = l[i];
      if (o && o[3] > 0.02) {
        const p = W(o[0], o[1], o[2]);
        q.u.uSize.value.set(o[4] * 0.72, o[4]);
        q.burn(p.x, p.y, p.z, dt, o[3], b && t > b.from ? 8 : 3);
      } else q.out();
    });
    // the sticks themselves are drawn in their hands (drill.js); here is what burns on them
    const hot = (this.torches ?? []).slice(0, TORCHES);
    this.fires.slice(FLAMES).forEach((q, i) => (hot[i] ? q.burn(...hot[i], dt, 1, 0) : q.out()));
    const T = stage.U.uTime.value;
    this.smoke.list = puffs.map(p => {
      const h = n => hash(p.i, n, 2643),
        u = (T * (0.07 + 0.03 * h(1)) + h(2)) % 1,
        q = W(p.x + (h(3) - 0.5) * 1.5 + u * u * 7, p.y + u * 15, p.z + (h(4) - 0.5) * 1.5 + u * u * 3);
      return { ...q, w: 1.2 + 4.5 * u, h: 1.2 + 4 * u, thick: 0.9 * p.k * min(1, u * 6) * (1 - u), climb: 0, seed: h(5) }; // prettier-ignore
    });
  }
  // Stones and torches in the air.
  #thrown(t, W) {
    const { b } = this,
      l = b ? b.thrown(t - b.from).slice(0, 14) : [],
      is = new Set(l.map(o => 'air ' + o.id));
    for (const id of [...this.meshes.keys()]) if (id.startsWith('air ') && !is.has(id)) this.#drop(id);
    for (const o of l) {
      const q = this.#put('air ' + o.id, b => (o.torch ? b.round([0, -0.3, 0], [0, 0.3, 0], 0.02, 0.05, { mat: 2, solid: false }, 6) : b.block(0, -0.05, 0, 0.1, 0.09, 0.12, { solid: false })), W(o.x, o.y, o.z)); // prettier-ignore
      Object.assign(q.d, W(o.x, o.y, o.z, o.spin));
      if (o.torch) (this.torches ??= []).push([q.d.x, q.d.y, q.d.z]);
    }
  }
  // Whoever stands close hears what is said, a sentence at a time; and whoever comes into the city learns what day it is.
  #hear(t, far) {
    const { city, f, R, speech, middle } = this,
      { st, shell } = city.g,
      { T } = f;
    if (R.crowd) {
      if (this.told !== R.on && t > 0 && t < T.on && far < 260 && shell?.hint) {
        this.told = R.on;
        shell.hint(R.name && R.name !== 'you' ? `There is shouting on the market. They want bread, and they want ${R.name}.` : 'There is shouting on the market. They want bread.', 7); // prettier-ignore
      }
      return;
    }
    if (!this.told && !((R.pomp?.grade ?? 1) < 0.2) && t > -200 && t < T.on && far < 260 && shell?.hint) {
      this.told = R.id;
      const what = R.title ?? 'one of the court';
      shell.hint(R.of === 'preacher' ? `The bells are ringing. ${R.name}, who preached here, is dead.` : `The bells are ringing. ${R.name}, ${what === 'king' || what === 'queen' ? `the ${what}` : `the ${what}`}, is being carried to the grave.`, 7); // prettier-ignore
    }
    const d = hypot(st.x - city.at.x - middle[0], st.z - city.at.z - middle[1]),
      n = floor(((t - T.says) / f.says) * speech.l.length);
    if (n < 0 || n >= speech.l.length || n === this.heard || d > 32) return;
    this.heard = n;
    shell?.hint?.(`${speech.by ? speech.by + ': ' : ''}“${speech.l[n]}”`, f.says / speech.l.length - 0.5);
  }
  // The judge's house is a house like any other, and burns like one: the quarter remembers it, and somebody builds there again one day. Whether anybody looks on or not.
  #settles() {
    if ((this.next = (this.next ?? 0) - 1) > 0) return;
    this.next = 200;
    const { dear, city } = this;
    for (const R of dear?.s.rites ?? []) if (R.done && !R.razed && R.at === 'judge' && R.level > 1 && city.quarter.fabric) this.#raze(R); // prettier-ignore
  }
  #raze(R) {
    const { fabric } = this.city.quarter;
    R.razed = 1;
    if (R.home === undefined) this.#judge(R);
    const h = fabric.s.houses.find(h => h.id === R.home);
    if (h?.state === 'stands') fabric.burn(h, 'a crowd', 1);
  }
}
const // pushed out of a circle, and the less the further out they are, so that nobody jumps
  round = (o, x, z, r) => {
    const [a, b] = [o.x - x, o.z - z],
      d = hypot(a, b);
    if (d > 2 * r || d < 0.01) return;
    const k = (r + d / 2) / d;
    o.x = x + a * k;
    o.z = z + b * k;
  },
  smooth = v => ((v = max(0, min(1, v))), v * v * (3 - 2 * v)),
  // whoever can be asked to come: those who stand in the row for bread have something better to do
  fit = m => !m.p.dead && !m.moved && !m.gone && !m.called && !(m.i > 929 && m.i < 939),
  speaks = part => (part > 0.2 && part < 0.31) || (part > 0.44 && part < 0.55),
  skill = p => (p ? p.skill + 0.3 * p.just : -1),
  long = l => l.reduce((s, p, i) => s + (i ? hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0), 0),
  // no two points on the same spot, and no step back at a corner
  clean = l => l.filter((p, i) => !i || hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.4);
