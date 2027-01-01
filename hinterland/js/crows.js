// Crows and magpies near whoever walks there, and what they are up to. By day the crows go about in small parties, on the fields and at the wood's edge;
// where something has died they come over it one party after another, go round high above for a while and come down, so circling crows say where to
// look. When the sun goes down they all fly to one wood, others from further off join them there, and they go round over it until it is dark. Magpies
// keep to people's houses in twos and threes, and come to a carcass after the crows. In the dry lands there are none.
// A camp that nobody has been at for five minutes draws them as well (camps()): they sit in the trees and look for a while, one comes down and then the others, and
// each carries off a piece to a branch, with somebody after it who would rather have that one. Whoever comes back sends them up.
// What they do follows from the hour and from what lies there; nothing is saved.
//   carrion()   { id, x, z, y, n, r } for each: what lies there now, how many parties it is worth, how far round it they sit. finds.js and fields.js have
//               more than what was killed just now: a deer that wolves had in the night, and a place where people fought.
import { Birds } from 'base/birds.js';
import { cry } from 'base/calls.js';
import { hash } from 'base/random.js';
import { TOUCH } from 'base/stage.js';
import { YEAR } from 'base/world.js';
import { loneNear } from './lone.js';
import { herdAt, SQUARE } from './deer.js';
import { kill } from './finds.js';
import { shares, VERDURE, WEALD } from './lands.js';
import { sample, water } from './map.js';
import { rooks } from './treetops.js';

const SMELL = 420, // from how far off they come to it
  AWAY = 170, // whoever is further off than this did not see how they got there
  MEMORY = 40, // days that they know a place where wolves have killed
  NOTICE = 14, // seconds until the first of them has seen it
  LEFT = 300, // seconds until they dare to come to a camp
  ROOM = 15, // nearer than this somebody is there
  { sin, cos, floor, hypot, max, min, random, sqrt } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z),
  // look, how many, how near one may come
  PARTIES = [
    ['dark', 13, 17],
    ['dark', 10, 19],
    ['dark', 8, 16],
    ['pied', 3, 12],
    ['pied', 2, 12],
  ];
// What they are doing at an hour, 0 at sunrise: out for the day, on the way to the wood where they sleep, asleep there.
export const hour = part => (part > 0.655 || part < 0.004 ? 'sleep' : part > 0.565 ? 'home' : 'out');
// The wood where all of them round here sleep, one for each square of 700 m, the same for ever. wood(x, z): 0..1, how thick it stands.
export function roost(x, z, wood) {
  let best = null;
  const S = 700,
    ci = floor(x / S),
    cj = floor(z / S);
  for (let i = ci - 1; i <= ci + 1; i++)
    for (let j = cj - 1; j <= cj + 1; j++)
      for (let k = 0; k < 6; k++) {
        const p = { x: (i + hash(i, j, 2300 + k)) * S, z: (j + hash(j, i, 2300 + k)) * S, r: 38 };
        if (wood(p.x, p.z) < 0.55) continue;
        // close enough to be seen, and not over whoever is there
        if (D(p, { x, z }) < 420 && (!best || D(p, { x, z }) < D(best, { x, z }))) best = p;
        break;
      }
  return best;
}
const over = c => ({ x: c.x, z: c.z, r: 13 + c.r });

export class Crows {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.seen = new Map(); // what lies there: when it was first seen
    this.alone = new Map(); // camps, and for how many seconds nobody has been there
    this.told = null;
    const { stage } = g.edge;
    this.birds = new Birds(stage, {
      max: TOUCH ? 60 : 110,
      ground: (x, z) => Math.max(sample(x, z), water(x, z)),
      perches: (x, z, r, n) => g.grove.tops(x, z, r, n),
      call: (what, x, y, z, f) => this.#call(what, x, y, z, f),
    });
    const put = ([look, n, shy], i) => {
      const f = this.birds.flock({ n, look, size: look === 'pied' ? 0.4 : 0.64, home: { x: 0, z: 1e6, r: 40 }, high: 15, shy, speed: look === 'pied' ? 8 : 9.5 }); // prettier-ignore
      f.i = i;
      f.spots = m => this.#spots(f, m);
      return f;
    };
    this.parties = PARTIES.map(put);
    // those from further off, who are only here for the night
    this.strangers = (TOUCH ? [20] : [26, 22]).map((n, i) => put(['dark', n, 17], 10 + i));
  }
  // On the ground: round what lies there, or here and there on a field. Otherwise in the trees.
  #spots(f, n) {
    const { at } = f,
      { x, z } = f.home;
    if (f.nests) {
      // two to a nest, one on it and one beside it
      f.pecks = false;
      const { nests } = f.nests;
      return Array.from({ length: n }, (_, i) => {
        const o = nests[floor(i / 2) % nests.length],
          a = 6.283 * hash(i, floor(o.k * 999), 2320),
          d = i % 2 ? 0.33 : 0.05;
        return { x: o.x + sin(a) * d, y: o.y + (i % 2 ? 0.06 : 0.02), z: o.z + cos(a) * d, exact: true };
      });
    }
    if (at?.camp) {
      // first into the trees, to look
      f.pecks = false;
      const l = this.g.grove.tops(at.x, at.z, 30, n);
      f.ready = this.now + 9 + 12 * random();
      return l.length ? l : null;
    }
    f.pecks = !(f.asleep || (!at && (!f.field || random() < 0.35)));
    if (!f.pecks) return null;
    return Array.from({ length: n }, (_, i) => {
      const a = i * 2.4 + z + (at ? 0 : random()),
        // two of them on it, the others hop about it and wait
        on = at && f.i < 1 && i < 2 && at.y,
        d = on ? 0.25 : at ? at.r + 0.9 + 0.38 * i : 13 * sqrt(random()),
        X = x + sin(a) * d,
        Z = z + cos(a) * d;
      return { x: X, y: sample(X, Z) + (on || 0.01), z: Z };
    }).filter(p => water(p.x, p.z) < p.y);
  }
  #call(what, x, y, z, f) {
    const { g } = this,
      { eye } = g.stage,
      dx = x - eye.x,
      dz = z - eye.z,
      near = 1 / (1 + (hypot(dx, y - eye.y, dz) / 28) ** 1.6),
      pan = sin(Math.atan2(dx, -dz) + eye.yaw) * 0.7;
    f.seed ??= random();
    if (f.kind === 'pied') cry(g.sound, 'magpie', f.seed, near, pan);
    else g.sound.bird(what, f.size, f.seed, near, pan);
  }
  // Everything dead that lies about in the open, by day.
  carrion() {
    const { g } = this,
      l = [];
    for (const b of [...g.woods.beasts.dead, ...g.woods.wild.dead, ...(g.vale.wild?.dead ?? []), ...g.yard.farm.dead, ...(g.rovers?.dead ?? []), ...(g.ibex?.dead ?? [])])
      if (b.meat !== 0 && (b.meat > 1 || b.kind === 'sheep' || b.kind === 'goat'))
        l.push({ id: (b.crow ??= {}), x: b.x, z: b.z, y: b.kind === 'cow' || b.kind === 'ox' || b.kind === 'bear' ? 0.6 : 0.42, n: 2, r: 0.3, eat: () => this.#eat(b) }); // prettier-ignore
    const o = g.fields.fresh;
    if (o) l.push({ id: o, x: o.x, z: o.z, y: 0, n: 3, r: Math.min(9, 2 + o.n * 0.4) });
    const f = g.fallen?.fresh;
    if (f) l.push({ id: f, x: f.x, z: f.z, y: 0.3, n: 2, r: 0.5 });
    return l;
  }
  // What they carry off is gone: a piece of meat for every ninety beakfuls, about a quarter of an hour, unless somebody stands by it.
  #eat(b) {
    if (!(b.meat > 0) || D(b, this.g.st) < 30) return;
    b.pecked = (b.pecked ?? 0) + 1;
    if (b.pecked % 90 === 0) b.meat--;
  }
  // Where somebody has eaten and gone away: the traveller's own fires, those of people on the road, the yards of whoever lives alone. [{ id, x, z, food }]
  camps() {
    const { g } = this,
      { st } = g,
      day = g.date(),
      l = g.ledger.made(st.x, st.z, 330, 'fire').filter(o => o.by === 'you' && day - (o.day ?? 0) < 3).map(o => ({ id: 'yours ' + o.id, x: o.x, z: o.z, mine: true })); // prettier-ignore
    for (const o of loneNear(st.x, st.z, 330))
      if (o.kind === 'hunt' || o.kind === 'fish' || o.kind === 'coal' || o.kind === 'lads') l.push({ id: o.id, x: o.x - sin(o.yaw) * 6, z: o.z - cos(o.yaw) * 6 }); // prettier-ignore
    for (const p of g.folk()) for (const c of p.people?.camps ?? []) l.push({ id: `fire ${c.x.toFixed(0)},${c.z.toFixed(0)}`, x: c.x, z: c.z }); // prettier-ignore
    return l;
  }
  attended(p, r = ROOM) {
    const { g } = this;
    if (!g.watch?.on && D(p, g.st) < r) return true;
    return g
      .folk()
      .some(f => f.people?.list.some(o => !o.dead && Math.abs(o.x - p.x) < r && Math.abs(o.z - p.z) < r));
  }
  // How long each camp has been left alone, and which of them is worth a visit now.
  #left() {
    const { st } = this.g,
      l = [],
      seen = new Set();
    for (const c of this.camps()) {
      seen.add(c.id);
      let e = this.alone.get(c.id);
      // nobody knows how long the ones have been empty that one has only just come near
      if (!e) this.alone.set(c.id, (e = { ...c, camp: true, r: 0.7, n: 1, food: 7, t: c.mine || D(c, st) < 60 ? 0 : LEFT * 1.4 * random() })); // prettier-ignore
      Object.assign(e, { x: c.x, z: c.z });
      if (this.attended(e)) {
        if (e.robbed && e.mine && this.g.shell?.playing && D(e, st) < ROOM) this.g.hint('Crows have been at your camp. There is not a crumb left.', 5); // prettier-ignore
        Object.assign(e, { t: 0, food: 7, robbed: false });
      } else e.t++;
      if (e.t > LEFT && e.food > 0) l.push(e);
    }
    for (const k of this.alone.keys()) if (!seen.has(k)) this.alone.delete(k);
    return l.sort((a, b) => D(a, st) - D(b, st)).slice(0, 2);
  }
  // A party at a camp or on something dead, once a second.
  #feast(f) {
    const { at } = f,
      { birds } = f;
    if (at.camp && !f.pecks) {
      if (f.mood !== 'sit' || this.now < f.ready) return;
      // one goes first, then the bold ones, then the rest
      f.pecks = true;
      const P = birds.map((_, i) => {
        const a = i * 2.4 + at.x,
          d = 0.5 + 0.33 * i,
          [x, z] = [at.x + sin(a) * d, at.z + cos(a) * d];
        return { x, y: sample(x, z) + 0.01, z };
      });
      this.birds.to(f, P, i => (i ? 4 + 1.3 * i + 2 * random() : 0.5));
      return;
    }
    for (const b of birds)
      if (b.back && b.down && this.now > b.back) {
        b.loot = b.back = 0;
        if (at.food > 0 || !at.camp) {
          const a = 6.28 * random(),
            d = at.r + 0.6 + 2 * random();
          Object.assign(b, { spot: { x: at.x + sin(a) * d, y: sample(at.x + sin(a) * d, at.z + cos(a) * d) + 0.01, z: at.z + cos(a) * d }, down: false }); // prettier-ignore
        }
      }
    const on = birds.filter(b => b.down && !b.back && D(b, at) < at.r + 3.4);
    if (!on.length || random() > 0.3 || !(at.camp ? at.food > 0 : random() < 0.3)) return;
    const b = on[floor(random() * on.length)],
      [p, q] = this.g.grove.tops(b.x, b.z, 32, 2);
    if (at.camp) {
      at.food--;
      at.robbed = true;
    } else at.eat?.();
    if (!p) return;
    Object.assign(b, {
      loot: true,
      back: this.now + 14 + 10 * random(),
      spot: p,
      down: false,
      hop: null,
      up: 0.3,
      away: null,
    });
    // and somebody would rather have that one
    const o = birds.find(o => o !== b && o.down && !o.back && random() < 0.4);
    if (o)
      Object.assign(o, {
        spot: q ?? p,
        down: false,
        hop: null,
        wait: 0.35,
        up: 0,
        away: null,
        back: this.now + 9 + 6 * random(),
      });
    if (o && random() < 0.6) this.#call('alarm', o.x, o.y, o.z, f);
  }
  // The nearest of their doings to a place, for a film: what is 'tree', 'dead' or 'camp'. { x, y, z, n }
  nearest(what, x, z) {
    let best = null;
    for (const f of [...this.parties, ...this.strangers]) {
      const is = f.at?.camp ? 'camp' : f.at ? 'dead' : f.mood === 'sit' && !f.pecks ? 'tree' : '';
      if (is !== what || f.home.z > 1e5) continue;
      const [b] = f.birds,
        d = hypot(b.x - x, b.z - z);
      if (!best || d < best.d) best = { d, x: b.x, y: b.y, z: b.z, n: f.birds.length };
    }
    return best;
  }
  // Where a party spends an hour or two when nobody has died: by the houses, on the fields, at the edge of the wood.
  // They do not follow the wolves. They know the places where wolves have killed before, and look in there again.
  #known() {
    const { st } = this.g,
      day = floor(this.g.date()),
      [i, j] = [floor(st.x / SQUARE), floor(st.z / SQUARE)],
      key = `${day} ${i},${j}`;
    if (this.kills?.key !== key) {
      const l = [];
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++) {
          const h = herdAt(a, b);
          if (h) for (let k = 1; k <= MEMORY; k++) l.push(kill({ i: a, j: b }, [h.x, h.z], day - k));
        }
      this.kills = { key, l: l.filter(Boolean) };
    }
    return this.kills.l.filter(p => D(p, st) < 330);
  }
  #haunt(f) {
    const { g } = this,
      { st } = g,
      pied = f.kind === 'pied',
      k = (f.moves = (f.moves ?? f.i * 17) + 1),
      by = [
        ...g.woods.villages.filter(h => D(h, st) < 380).map(h => ({ x: h.x, z: h.z, r: pied ? 45 : 95 })),
        ...g.farms.closes(300).map(c => ({ x: c.x, z: c.z, r: pied ? c.r + 6 : c.r * 0.6 })),
      ];
    const known = pied ? [] : this.#known();
    if (known.length && hash(k, f.i, 2313) < 0.35) {
      const p = known[floor(hash(k, f.i, 2314) * known.length)];
      f.field = false;
      return { x: p.x, z: p.z, r: 24 };
    }
    for (let i = 0; i < 12; i++) {
      const c = by.length && i < 7 ? by[floor(hash(k, f.i + i, 2310) * by.length)] : null,
        a = 6.283 * hash(k, f.i + i, 2311),
        d = c ? c.r * (0.6 + 0.4 * hash(k, f.i + i, 2312)) : 70 + 150 * hash(k, f.i + i, 2312),
        p = { x: (c ?? st).x + sin(a) * d, z: (c ?? st).z + cos(a) * d, r: 26 },
        w = shares(p.x, p.z);
      // magpies are never far from a house
      if ((pied && !c) || w[WEALD] + w[VERDURE] < 0.6 || water(p.x, p.z) > sample(p.x, p.z) - 0.05) continue;
      f.field = !!c;
      return p;
    }
    return null;
  }
  // Sends one of them there; it is simply there already, if nobody could have seen it come.
  #to(f, home, { high = 15, round = 12, there = false } = {}) {
    const { st } = this.g,
      far = o => hypot(o.x - st.x, o.z - st.z) > AWAY;
    if (there || (far(f.home) && (far(home) || D(f.home, home) > 700)))
      this.birds.put(f, home, { high, round: there ? 0 : round }); // prettier-ignore
    else this.birds.go(f, home, { high, round });
    f.until = this.now + 60 + 120 * random();
  }
  #away(f) {
    f.home = { x: 0, z: 1e6, r: 40 };
    f.at = null;
    f.asleep = false;
    for (const b of f.birds) b.z = 1e6;
  }
  #look() {
    const { g, now } = this,
      { st } = g,
      what = hour(g.date() % 1),
      w = shares(st.x, st.z),
      green = w[WEALD] + w[VERDURE] > 0.5,
      all = [...this.parties, ...this.strangers];
    if (!green || g.inside()) return all.forEach(f => f.home.z < 1e5 && this.#away(f));
    if (what !== 'out') {
      for (const f of this.strangers) f.nests = null;
      const thick = (x, z) => Math.min(1, g.grove.about(x, z, 24).length / 7);
      if (!this.night || D(this.night, st) > 520) this.night = roost(st.x, st.z, thick);
      const n = this.night;
      if (!n) return all.forEach(f => f.home.z < 1e5 && !f.asleep && this.#away(f));
      for (const f of all) {
        if (f.home === n) {
          // round and round over the wood, and into it when it is dark
          if (what === 'home') f.left = Math.max(f.left, 4);
          else if (!f.asleep) {
            f.asleep = true;
            f.left = Math.min(f.left, 3 * random());
          } else if (f.mood === 'sit') f.left = 60;
          if (what === 'home' && f.mood === 'fly' && random() < 0.3) this.#call('song', f.birds[0].x, f.birds[0].y, f.birds[0].z, f); // prettier-ignore
          continue;
        }
        if (f.kind === 'pied') {
          // magpies sleep where they are
          f.at = null;
          f.asleep = true;
          if (f.home.z > 1e5) continue;
          if (f.mood === 'sit' && what === 'sleep') f.left = 60;
          continue;
        }
        const late = f.i < 10 ? f.i * 9 : 12 + (f.i - 10) * 16;
        if (what === 'home' && now < (this.dusk ??= now) + late) continue;
        f.at = null;
        f.field = false;
        if (f.i >= 10 && what === 'home') {
          // out of the evening sky, from the far side
          const a = Math.atan2(n.x - st.x, n.z - st.z) + (f.i % 2 ? 0.9 : -0.8);
          this.birds.put(f, { x: n.x + sin(a) * 330, z: n.z + cos(a) * 330, r: 30 }, { high: 42, round: 9 });
          this.birds.go(f, n, { high: 34, round: 9 });
        } else this.#to(f, n, { high: 32, there: what === 'sleep' });
        f.asleep = what === 'sleep';
      }
      return;
    }
    this.night = this.dusk = null;
    // from the end of winter until the young are out, those that sleep here stay by day too, at their nests; a few are always off for a stick or for food
    const wood = rooks(g.date() % YEAR) ? g.treetops?.rookery : null;
    for (const f of this.strangers) {
      if (wood && D(wood, st) < 420) {
        f.asleep = false;
        if (f.nests !== wood) {
          const here = D(f.home, wood) < 5;
          f.nests = wood;
          f.home = here ? wood : f.home;
          f.left = min(f.left, 5);
          if (!here) this.#to(f, wood, { high: 26, round: 6 });
        } else if (f.mood === 'sit') f.left = random() < 0.01 ? 0 : max(f.left, 5);
        else if ((f.left = min(f.left, 9)) && random() < 0.4) this.#call('song', f.birds[0].x, f.birds[0].y, f.birds[0].z, f); // prettier-ignore
        continue;
      }
      f.nests = null;
      if (f.home.z > 1e5) continue;
      if (f.asleep) {
        // at first light they go back where they came from
        f.asleep = false;
        const a = Math.atan2(f.home.x - st.x, f.home.z - st.z) + 0.8 * (f.i % 2 ? 1 : -1);
        this.birds.go(f, { x: f.home.x + sin(a) * 600, z: f.home.z + cos(a) * 600, r: 30 }, { high: 34, round: 1e3 }); // prettier-ignore
      } else if (hypot(f.birds[0].x - st.x, f.birds[0].z - st.z) > 500) this.#away(f);
    }
    // what lies there, the nearest first
    const dead = this.carrion()
        .filter(c => D(c, st) < SMELL)
        .sort((a, b) => D(a, st) - D(b, st)),
      ids = new Set(dead.map(c => c.id));
    for (const k of this.seen.keys()) if (!ids.has(k)) this.seen.delete(k);
    for (const c of dead)
      if (!this.seen.has(c.id)) this.seen.set(c.id, { t: now, old: D(c, st) > AWAY * 0.6 });
    for (const c of this.#left()) {
      dead.push(c);
      ids.add(c.id);
      this.seen.set(c.id, { t: -1e9, old: false });
    }
    for (const f of this.parties) if (f.at && ids.has(f.at.id)) this.#feast(f);
    const left = [...dead];
    for (const f of this.parties) {
      f.asleep = false;
      if (f.at && !ids.has(f.at.id)) {
        f.at = null;
        f.until = 0;
      }
      // the crows by how many it is worth, then the magpies
      const pied = f.kind === 'pied',
        c = f.at
          ? null
          : left.find(c => {
              const s = this.seen.get(c.id),
                n = this.parties.filter(o => o.at?.id === c.id && (o.kind === 'pied') === pied).length;
              if (c.camp && (pied || n || D(c, st) > 330)) return false;
              return n < (pied ? 1 : c.n) && (s.old || now - s.t > NOTICE + n * 16 + (pied ? 30 : 0));
            });
      if (c) {
        const there = this.seen.get(c.id).old && D(c, st) > 60;
        f.at = c;
        f.field = false;
        if (c.camp) {
          f.pecks = false;
          this.#to(f, { x: c.x, z: c.z, r: 20 }, { high: 17, round: 5 });
          continue;
        }
        this.#to(f, over(c), { high: pied ? 24 : 36, round: pied ? 4 : 26, there });
      } else if (!f.at && (now > (f.until ?? 0) || D(f.home, st) > 420)) {
        const h = this.#haunt(f);
        if (h) this.#to(f, h, { high: pied ? 7 : 15, round: 8 * random() });
        else if (f.home.z < 1e5) this.#away(f);
        else f.until = now + 20;
      }
    }
    const c = this.parties[0].at;
    if (
      c &&
      !this.told &&
      D(c, st) > 45 &&
      D(c, st) < 260 &&
      this.parties[0].mood === 'fly' &&
      g.shell?.playing
    ) {
      this.told = true;
      g.hint('Crows, going round and round over one place. Something has died there.', 6);
    }
  }
  update(dt, { v = 0, calm = 1 } = {}) {
    const { st } = this.g;
    this.now = (this.now ?? 0) + dt;
    if ((this.t -= dt) <= 0) {
      this.t = 1;
      this.#look();
    }
    const winter = (this.g.date() % YEAR) / YEAR > 0.75;
    this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v }, winter ? calm * 0.6 : calm);
  }
}
