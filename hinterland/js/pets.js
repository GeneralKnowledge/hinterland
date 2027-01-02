// The cats and dogs of a city that are nobody's to lead about. Its cats go after rats on the middens, sit in doorways and on the market's boxes, come and
// look at a stranger, and towards evening gather in one quiet place that the city's own building gives them: up on the wall where it has one. A few stray
// dogs sit and look up at whoever passes, and one that has been looked back at may be taken in. Outside, in the trees, a few dogs that were somebody's once
// keep their distance. Only near the walker, and nothing is saved but a dog that was taken in.
// Most of the cats and dogs know one of the old people who feed them (feeders.js): they are at the place before the hour, crowd round when the bag comes,
// and wait on when it does not. Pigeons come down to the same places. By night each has somewhere to sleep.
import { Birds } from 'base/birds.js';
import { looks } from 'base/farmyard.js';
import { own } from 'base/herds.js';
import { toWorld } from 'base/within.js';
import { hash } from 'base/random.js';
import { sample, water } from './map.js';

const { sin, cos, atan2, hypot, min, max, random, floor } = Math,
  R = (a, b) => a + (b - a) * random(),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  WILD = 3,
  PIGEONS = 26;
export const CATS = 11,
  STRAYS = 7;

export class CityPets {
  // birds(ground): what draws the pigeons
  constructor(
    g,
    birds = ground =>
      g.stage.scene ? new Birds(g.stage, { max: PIGEONS, ground, perches: () => [] }) : null,
  ) {
    // prettier-ignore
    this.g = g;
    this.birdsOf = birds;
    this.birds = null;
    this.spots = [];
    this.city = null;
    this.cats = [];
    this.strays = [];
    this.wild = [];
    this.wait = 0;
  }
  // The quiet place: the middle of the longest walk on the wall, or else the door farthest from the middle of the city.
  secret(c) {
    const way = c.rampart?.ways?.reduce((a, w) => (w.length > (a?.length ?? 1) ? w : a), null);
    if (way) {
      const p = way[floor(way.length / 2)];
      return { x: c.at.x + p[0], z: c.at.z + p[1], high: true };
    }
    const d = c.doors.filter(d => !d.aloft).reduce((a, b) => (hypot(b.x, b.z) > hypot(a.x, a.z) ? b : a));
    return { x: c.at.x + d.x, z: c.at.z + d.z };
  }
  #make(kind, id, x, y, z) {
    const look = looks(kind, id, undefined, kind === 'dog' ? 9 : 6);
    return this.g.smalls.put(kind, x, y, z, R(0, 6.28), { id, coat: look.coat, pied: look.pied, size: R(0.85, 1.1), seed: own(id, 5), lie: 0, t: 0, goal: null, do: null }); // prettier-ignore
  }
  #drop(l) {
    for (const b of l) this.g.smalls.take(b);
    l.length = 0;
  }
  hide() {
    this.#drop(this.cats);
    this.#drop(this.strays);
    this.#drop(this.wild);
    if (this.flock) {
      this.flock.birds.length = 0;
      if (this.birds.mesh) this.birds.mesh.visible = false;
    }
    this.spots = [];
    this.city = null;
  }
  #settle(c) {
    this.hide();
    const doors = c.doors.filter(d => !d.aloft);
    if (!doors.length) return;
    this.city = c;
    const name = c.at.id,
      door = i => doors[floor(hash(i, name.length, 3201) * doors.length)],
      at = d => ({ x: c.at.x + d.x, z: c.at.z + d.z });
    this.spot = this.secret(c);
    for (let i = 0; i < CATS; i++) {
      const home = at(door(i)),
        b = this.#make('cat', `${name}cat${i}`, home.x, c.up(home.x, home.z), home.z);
      b.home = home;
      this.cats.push(b);
    }
    for (let i = 0; i < STRAYS; i++) {
      const home = at(door(40 + i)),
        id = `${name}stray${i}`;
      if (this.taken(id)) continue;
      const b = this.#make('dog', id, home.x, c.up(home.x, home.z), home.z);
      b.home = home;
      this.strays.push(b);
    }
    [...this.cats, ...this.strays].forEach(b => (b.bed = this.#bed(b, c)));
    this.#pigeons(c);
  }
  // Where each sleeps. Some cats are let in by somebody's fire (null); the rest have the wall or a step. A dog has the lee of a stall, the arch of a gate or
  // a doorstep, and two of them lie close together.
  #bed(b, c) {
    const r = own(b.id, 3302),
      nth = this.strays.indexOf(b),
      jitter = k => own(b.id, k) - 0.5,
      beside = (p, d = 0.9) => ({ x: p.x + jitter(3303) * d, z: p.z + jitter(3304) * d, y: p.y });
    if (b.kind === 'cat') {
      if (r < 0.3) return null;
      if (r < 0.6 && this.spot.high) return beside({ x: this.spot.x, z: this.spot.z, high: true }, 2.2);
      return { ...beside(b.home, 1.2) };
    }
    if (nth % 2 === 1 && this.strays[nth - 1]?.bed) {
      const o = this.strays[nth - 1].bed;
      return { x: o.x + 0.45, z: o.z + 0.2 };
    }
    const stall = c.stalls?.[floor(r * 7 * c.stalls.length) % c.stalls.length],
      gate = c.site?.gates?.[floor(r * 97) % c.site.gates.length];
    // (a stall is three metres wide: against its end, not in under the counter)
    if (stall && r < 0.4)
      return beside(
        { x: c.at.x + stall.x + 1.9 * cos(stall.yaw ?? 0), z: c.at.z + stall.z - 1.9 * sin(stall.yaw ?? 0) },
        0.5,
      );
    if (gate && r < 0.7) {
      const [x, z] = gate.at(-2.5, (r < 0.55 ? 1 : -1) * (gate.half - 0.7));
      return beside({ x: c.at.x + x, z: c.at.z + z }, 0.5);
    }
    return beside(b.home, 1.4);
  }
  // A flock that keeps to the market: on the stalls and the ground, and all round whoever is feeding.
  #pigeons(c) {
    const M = c.site?.place('market');
    if (!M) return;
    this.birds ??= this.birdsOf((x, z) => this.city?.up(x, z) ?? 0);
    if (!this.birds) return;
    const home = { x: c.at.x + M.x, z: c.at.z + M.z, r: 22 };
    if (!this.flock) {
      this.flock = this.birds.flock({ n: 0, look: 'pigeon', size: 0.46, home, high: 9, shy: 2.6, speed: 7 });
      this.flock.spots = n => this.#roost(n);
    }
    const f = this.flock;
    if (this.birds.mesh) this.birds.mesh.visible = true;
    f.home = home;
    f.birds = Array.from({ length: PIGEONS }, (_, i) => ({ x: home.x + R(-9, 9), y: c.up(home.x, home.z) + R(5, 9), z: home.z + R(-9, 9), vx: R(-6, 6), vy: 0, vz: R(-6, 6), beat: R(0, 6), fold: 0, spot: null, wait: 0, yaw: 0, roll: 0, pitch: 0, seed: own(`${c.at.id} pigeon ${i}`, 3305) })); // prettier-ignore
    Object.assign(f, { mood: 'fly', left: 1, fed: '' });
  }
  #roost(n) {
    const c = this.city,
      fed = this.spots.filter(s => s.here),
      up = (x, z) => c.up(x, z);
    return Array.from({ length: n }, (_, i) => {
      const a = i * 2.39996 + R(-0.3, 0.3);
      if (fed.length) {
        const s = fed[i % fed.length],
          r = R(0.5, 2.3),
          x = s.x + sin(a) * r,
          z = s.z + cos(a) * r;
        return { x, y: up(x, z), z, exact: true };
      }
      const s = c.stalls?.length && i % 2 ? c.stalls[i % c.stalls.length] : null;
      if (s) return { x: c.at.x + s.x + R(-0.6, 0.6), y: up(c.at.x + s.x, c.at.z + s.z) + 2.35, z: c.at.z + s.z + R(-0.2, 0.2), exact: true }; // prettier-ignore
      const x = this.flock.home.x + sin(a) * R(1, 12),
        z = this.flock.home.z + cos(a) * R(1, 12);
      return { x, y: up(x, z), z, exact: true };
    });
  }
  // Which of the feeders this one knows, if any.
  #knows(b) {
    return this.spots[floor(own(b.id, 3301) * (this.spots.length + 1.2))] ?? null;
  }
  // At the place: waiting, or crowding round whoever has come.
  #feed(b, s, dt, who, up) {
    const a = own(b.id, 3) * 6.28,
      r = (s.here ? 0.5 : 1.3) + 0.6 * own(b.id, 4),
      to = { x: s.x + sin(a) * r, z: s.z + cos(a) * r };
    b.do = 'fed';
    b.hop = b.pitch = 0;
    if (far(b, who) > 25 && far(to, who) > 8) Object.assign(b, { x: to.x, z: to.z, y: up(to.x, to.z) });
    if (!this.#go(b, to, s.here ? 2 : 1.2, dt, up) && far(b, to) > 0.6) return void (b.low = 0);
    this.#rest(b, dt, 0);
    // at the feeder, or else down the way they will come
    const look = s.here ? s : s.from;
    b.yaw = atan2(b.x - look.x, b.z - look.z);
    b.low = s.here ? 0.35 + 0.3 * sin(performance.now() / 260 + own(b.id, 9) * 6) : 0;
    if (b.kind === 'dog') b.wag = s.here ? 0.1 * sin(performance.now() / 70) : 0;
  }
  // Whether somebody can lie at p, turned so: nothing solid under any part of them, and nobody else's bed there.
  #clear(b, p, up) {
    const y = up(p.x, p.z) + 0.25,
      long = b.kind === 'dog' ? 0.55 : 0.3,
      [fx, fz] = [-sin(p.yaw), -cos(p.yaw)];
    for (const u of [-1, -0.5, 0, 0.5, 1])
      for (const v of [-0.22, 0, 0.22])
        if (this.g.stage.inWall?.(p.x + fx * u * long - fz * v, y, p.z + fz * u * long + fx * v))
          return false;
    // side by side they may lie close; crosswise, not
    return [...this.cats, ...this.strays].every(o => o === b || !o.bed?.made || o.bed.high || far(o.bed, p) >= (cos(o.bed.yaw - p.yaw) > 0.99 && Math.abs((p.x - o.bed.x) * fx + (p.z - o.bed.z) * fz) < 0.2 ? 0.55 : 2 * long)); // prettier-ignore
  }
  // The bed as chosen may be inside a wall or a heap of jars, which is only known once the place has been built, with somebody near: then the nearest clear
  // spot is taken. The second of a pair tries first for the other's side.
  #makeUp(b, up) {
    const bed = b.bed,
      nth = this.strays.indexOf(b),
      other = nth % 2 === 1 ? this.strays[nth - 1].bed : null,
      turn = own(b.id, 3306) * 6.28,
      tries = function* () {
        if (other?.made)
          for (const s of [1, -1]) yield { x: other.x + cos(other.yaw) * 0.6 * s, z: other.z - sin(other.yaw) * 0.6 * s, yaw: other.yaw }; // prettier-ignore
        for (const r of [0, 0.5, 1, 1.5, 2.2, 3])
          for (let i = 0; i < (r ? 8 : 1); i++)
            for (let k = 0; k < 8; k++)
              yield { x: bed.x + sin(i * 0.785) * r, z: bed.z + cos(i * 0.785) * r, yaw: turn + k * 0.785 };
      };
    for (const p of tries())
      if (this.#clear(b, p, up)) {
        Object.assign(bed, p);
        break;
      }
    bed.yaw ??= turn;
    bed.made = true;
  }
  // Night: to bed, and curled there. A dog lifts its head at whoever comes very close.
  #sleep(b, dt, who, up) {
    const bed = b.bed;
    b.do = 'sleep';
    b.hop = b.wag = b.low = b.pitch = 0;
    if (!bed.high && !bed.made && far(bed, who) < 45) this.#makeUp(b, up);
    if (far(b, who) > 25 && far(bed, who) > 8) Object.assign(b, { x: bed.x, z: bed.z, y: up(bed.x, bed.z) });
    if (!this.#go(b, bed, 1, dt, up) && far(b, bed) > 0.6) return;
    if (bed.high) b.y = this.city.at.y + (this.city.rampart.walk(b.x - this.city.at.x, b.z - this.city.at.z) ?? up(b.x, b.z) - this.city.at.y); // prettier-ignore
    if (bed.made && !bed.high) Object.assign(b, { x: bed.x, z: bed.z, y: up(bed.x, bed.z), yaw: bed.yaw });
    this.#rest(b, dt, far(b, who) < 1.5 ? 0.35 : 1);
  }
  taken(id) {
    return !!this.g.st.book.yard?.away?.some(o => o.id === id);
  }
  // Walks towards somewhere; true when there.
  #go(b, to, v, dt, up) {
    const d = hypot(to.x - b.x, to.z - b.z);
    if (d < 0.25) {
      b.v = 0;
      return true;
    }
    b.yaw = atan2(b.x - to.x, b.z - to.z);
    const s = min(d, v * dt);
    const x = b.x + ((to.x - b.x) / d) * s,
      z = b.z + ((to.z - b.z) / d) * s;
    // at a wall it stops, and that will do
    if (this.g.stage.inWall?.(x, up(x, z) + 0.2, z)) {
      b.v = 0;
      return true;
    }
    b.x = x;
    b.z = z;
    b.y = up(b.x, b.z);
    b.v = v;
    b.step += s * (v > 3 ? 4 : 6);
    b.lie = 0;
    return false;
  }
  #rest(b, dt, lie) {
    b.v = 0;
    b.lie += (lie - b.lie) * min(1, dt * 1.5);
  }
  #cat(b, dt, c, who, part) {
    const up = (x, z) => c.up(x, z),
      fed = this.#knows(b);
    if (fed?.due) return this.#feed(b, fed, dt, who, up);
    if (b.do === 'fed' || b.do === 'sleep') Object.assign(b, { do: null, low: 0 }); // what it was about before is over
    if (part > 0.5 && part < 0.72) {
      // the gathering: each to its own place, a little apart, and up onto it at the last
      const a = own(b.id, 3) * 6.28,
        to = { x: this.spot.x + sin(a) * 0.8, z: this.spot.z + cos(a) * 0.8 };
      b.do = 'gather';
      // (where nobody sees, it is there at once: no cat is watched climbing through houses)
      if (hypot(b.x - who.x, b.z - who.z) > 25 && hypot(to.x - who.x, to.z - who.z) > 8)
        [b.x, b.z] = [to.x, to.z];
      if (this.#go(b, to, 1.4, dt, up) || far(b, to) < 1.2) {
        const y = this.spot.high ? c.at.y + (c.rampart.walk(b.x - c.at.x, b.z - c.at.z) ?? up(b.x, b.z) - c.at.y) : up(b.x, b.z); // prettier-ignore
        b.y = y;
        this.#rest(b, dt, own(b.id, 4) < 0.6 ? 1 : 0);
      }
      return;
    }
    if (b.do === 'gather')
      Object.assign(b, { do: null, x: b.home.x, z: b.home.z, y: up(b.home.x, b.home.z) });
    if ((b.t -= dt) < 0 || !b.do) {
      const r = random(),
        heap = [...(this.g.edge?.middens?.at.values() ?? [])].find(m => m && far(m, b.home) < 30),
        box = c.stalls?.length ? c.stalls[floor(random() * c.stalls.length)] : null;
      if (heap && r < 0.45)
        Object.assign(b, { do: 'hunt', goal: { x: heap.x + R(-3, 3), z: heap.z + R(-3, 3) }, t: R(12, 30) });
      else if (box && r < 0.65)
        Object.assign(b, { do: 'box', goal: { x: c.at.x + box.x + 0.7, z: c.at.z + box.z + 0.5 }, t: R(30, 70) }); // prettier-ignore
      else if (hypot(b.x - who.x, b.z - who.z) < 14 && r < 0.8)
        Object.assign(b, { do: 'curious', t: R(8, 16) });
      else
        Object.assign(b, {
          do: 'door',
          goal: { x: b.home.x + R(-1, 1), z: b.home.z + R(-1, 1) },
          t: R(20, 50),
        });
    }
    if (b.do === 'curious') {
      const d = hypot(b.x - who.x, b.z - who.z);
      if (d > 1.1) this.#go(b, who, 0.9, dt, up);
      else this.#rest(b, dt, 0);
    } else if (b.do === 'hunt') {
      if (b.pounce > 0) {
        b.pounce -= dt;
        this.#go(b, b.goal, 3, dt, up);
        b.hop = max(0, sin((b.pounce / 0.5) * Math.PI)) * 0.25;
      } else if (far(b, b.goal) > 1.5) this.#go(b, b.goal, 0.45, dt, up);
      else {
        this.#rest(b, dt, 0);
        b.low = 0.5;
        if ((b.still = (b.still ?? R(1, 3)) - dt) < 0) Object.assign(b, { pounce: 0.5, still: R(2, 5), low: 0, goal: { x: b.goal.x + R(-2, 2), z: b.goal.z + R(-2, 2) } }); // prettier-ignore
      }
    } else if (this.#go(b, b.goal, 0.8, dt, up))
      this.#rest(b, dt, b.do === 'box' || own(b.id, 6) < 0.3 ? 1 : 0);
  }
  #stray(b, dt, c, who) {
    const up = (x, z) => c.up(x, z),
      d = hypot(b.x - who.x, b.z - who.z),
      brave = own(b.id, 8) < 0.7,
      fed = this.#knows(b);
    if (fed?.due) return this.#feed(b, fed, dt, who, up);
    b.low = 0;
    if (brave && d < 11) {
      if (d > 1.6) this.#go(b, who, min(2.2, 0.8 + d * 0.15), dt, up);
      else {
        // sits and looks up, tail going
        this.#rest(b, dt, 0);
        b.yaw = atan2(b.x - who.x, b.z - who.z);
        b.wag = 0.08 * sin(performance.now() / 70);
        b.begged = (b.begged ?? 0) + dt;
      }
      return;
    }
    b.wag = 0;
    if (!brave && d < 6) return void this.#go(b, { x: b.x * 2 - who.x, z: b.z * 2 - who.z }, 3, dt, up);
    if ((b.t -= dt) < 0 || !b.goal)
      Object.assign(b, { goal: { x: b.home.x + R(-9, 9), z: b.home.z + R(-9, 9) }, t: R(10, 30) });
    if (this.#go(b, b.goal, 0.8, dt, up)) this.#rest(b, dt, 1);
  }
  // Dogs gone wild: a few in thick trees not too far from a village. They watch, and are gone if one comes near.
  #wilds(dt, who) {
    const { g } = this,
      up = (x, z) => sample(x, z);
    if ((this.wait -= dt) < 0) {
      this.wait = 20;
      if (this.wild.length && far(this.wild[0], who) > 130) this.#drop(this.wild);
      const v = !this.wild.length && ['sands', 'vale', 'woods'].flatMap(n => g[n]?.villages ?? []).find(h => far(h, who) < 250 && far(h, who) > 90); // prettier-ignore
      if (v)
        for (let k = 0; k < 24; k++) {
          const x = v.x + (100 + 3 * k) * sin(k * 2.399),
            z = v.z + (100 + 3 * k) * cos(k * 2.399);
          if (
            g.grove.around(x, z, 9).length < 4 ||
            water(x, z) > sample(x, z) - 0.2 ||
            far({ x, z }, who) < 45
          )
            continue;
          for (let i = 0; i < WILD; i++) {
            const b = this.#make('dog', `wild${floor(v.x)}-${i}`, x + i * 1.6, up(x + i * 1.6, z), z + i);
            b.home = { x, z };
            this.wild.push(b);
          }
          break;
        }
    }
    for (const b of this.wild) {
      const near = far(b, who) < 18;
      if (near) this.#go(b, { x: b.x * 2 - who.x, z: b.z * 2 - who.z }, 5, dt, up);
      else {
        if ((b.t -= dt) < 0 || !b.goal)
          Object.assign(b, { goal: { x: b.home.x + R(-14, 14), z: b.home.z + R(-14, 14) }, t: R(8, 25) });
        if (this.#go(b, b.goal, 0.9, dt, up)) this.#rest(b, dt, far(b, who) > 35 ? 1 : 0);
      }
    }
  }
  // Indoors: about two houses in five have a cat, a few a dog. By day and in the evening it lies by the fire; at night the cat is on a bed.
  #indoors(dt, part) {
    const n = this.g.indoors?.now,
      room = n && this.g.indoors.inside ? n.h.room : null,
      plan = room && n.parts?.[n.part ?? 0]?.plan,
      hearth = plan?.hearth ?? room?.hearth,
      r = room ? own(n.h.id, 3202) : 1,
      kind = r < 0.4 ? 'cat' : r < 0.55 ? 'dog' : null,
      night = part > 0.72 || part < 0.02,
      bed = kind === 'cat' && night && plan?.spots?.find(s => s.act === 'sleep'),
      spot = bed || hearth,
      key = kind && spot ? `${n.h.id} ${bed ? 'bed' : 'fire'}` : null;
    if (key !== this.at?.key) {
      if (this.at) this.g.smalls.take(this.at.b);
      this.at = null;
      if (!key) return;
      // on the floor before the fire and a little to one side: from the hearth towards the middle of the room
      const L = hypot(spot.x, spot.z) || 1,
        [u, w] = bed ? [0, 0] : [(-spot.x * 0.95 - spot.z * 0.55) / L, (-spot.z * 0.95 + spot.x * 0.55) / L],
        [x, z] = toWorld(n.h.d, spot.x + u, spot.z + w),
        b = this.#make(kind, `home${n.h.id}`, x, n.h.d.y + (bed ? 0.55 : 0.02), z);
      b.lie = 1;
      this.at = { key, b };
    }
  }
  // While the walker is in a room the other small creatures are not drawn: this one still is.
  draw() {
    const b = this.at?.b;
    if (b) this.g.smalls.bodies.draw([b]);
  }
  update(dt) {
    const { g } = this,
      { st } = g,
      part = g.date() % 1,
      c = (g.cities ?? []).find(c => c.doors?.length && hypot(c.at.x - st.x, c.at.z - st.z) < c.at.wide + 60);
    if (c !== this.city) c ? this.#settle(c) : this.hide();
    this.#wilds(dt, st);
    this.#indoors(dt, part);
    if (!this.city) return;
    const night = part > 0.72 || part < 0.02,
      up = (x, z) => c.up(x, z);
    this.spots = c.feeders?.spots(g.date()) ?? [];
    for (const b of this.cats) {
      b.hidden = night && !b.bed;
      if (b.hidden)
        b.y = -999; // in by somebody's fire
      else {
        if (b.y < -900) b.y = c.up(b.x, b.z);
        if (night) this.#sleep(b, dt, st, up);
        else this.#cat(b, dt, c, st, part);
      }
    }
    for (const b of this.strays) night && b.bed ? this.#sleep(b, dt, st, up) : this.#stray(b, dt, c, st);
    this.#flock(dt, st, night);
  }
  #flock(dt, st, night) {
    const f = this.flock;
    if (!f?.birds.length) return;
    // up and over when somebody comes to feed, or has done
    const fed = this.spots
      .filter(s => s.here)
      .map(s => s.n)
      .join();
    if (fed !== f.fed) Object.assign(f, { fed, mood: 'fly', left: 0.8, hold: 0 });
    f.pecks = !!fed;
    this.birds.update(dt, { x: st.x, y: st.y ?? 0, z: st.z, v: fed ? Math.max(0, (st.speed ?? 0) - 1) : (st.speed ?? 0) }, night || fed ? 0 : 1); // prettier-ignore
  }
  // What the walker can do: take in a stray that has sat before them a while.
  hands(st) {
    const out = [];
    for (const b of this.strays) {
      const d = hypot(b.x - st.x, b.z - st.z);
      if (d < 2 && (b.begged ?? 0) > 4)
        out.push({
          d,
          label: 'Take the stray in',
          act: () => {
            const day = floor(this.g.date());
            this.g.yard.adopt({ id: b.id, kind: 'dog', young: 0, coat: b.coat, mark: -1, name: 'Stray', x: b.x, z: b.z, yours: true, led: 'you', since: day, from: { key: null, owner: null, person: null, folk: null, stolen: false } }); // prettier-ignore
            this.g.smalls.take(b);
            this.strays = this.strays.filter(q => q !== b);
          },
        });
    }
    return out;
  }
}
