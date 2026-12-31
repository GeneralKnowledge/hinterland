// The cats and dogs of a city that are nobody's to lead about. Its cats go after rats on the middens, sit in doorways and on the market's boxes, come and
// look at a stranger, and towards evening gather in one quiet place that the city's own building gives them: up on the wall where it has one. A few stray
// dogs sit and look up at whoever passes, and one that has been looked back at may be taken in. Outside, in the trees, a few dogs that were somebody's once
// keep their distance. Only near the walker, and nothing is saved but a dog that was taken in.
import { looks } from 'base/farmyard.js';
import { own } from 'base/herds.js';
import { toWorld } from 'base/within.js';
import { hash } from 'base/random.js';
import { sample, water } from './map.js';

const { sin, cos, atan2, hypot, min, max, random, floor } = Math,
  R = (a, b) => a + (b - a) * random(),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  CATS = 6,
  STRAYS = 3,
  WILD = 3;

export class CityPets {
  constructor(g) {
    this.g = g;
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
    const up = (x, z) => c.up(x, z);
    if (part > 0.5 && part < 0.72) {
      // the gathering: each to its own place, a little apart, and up onto it at the last
      const a = own(b.id, 3) * 6.28,
        to = { x: this.spot.x + sin(a) * 0.8, z: this.spot.z + cos(a) * 0.8 };
      b.do = 'gather';
      // (where nobody sees, it is there at once: no cat is watched climbing through houses)
      if (hypot(b.x - who.x, b.z - who.z) > 25 && hypot(to.x - who.x, to.z - who.z) > 8) [b.x, b.z] = [to.x, to.z];
      if (this.#go(b, to, 1.4, dt, up) || far(b, to) < 1.2) {
        const y = this.spot.high ? c.at.y + (c.rampart.walk(b.x - c.at.x, b.z - c.at.z) ?? up(b.x, b.z) - c.at.y) : up(b.x, b.z); // prettier-ignore
        b.y = y;
        this.#rest(b, dt, own(b.id, 4) < 0.6 ? 1 : 0);
      }
      return;
    }
    if (b.do === 'gather') Object.assign(b, { do: null, x: b.home.x, z: b.home.z, y: up(b.home.x, b.home.z) });
    if ((b.t -= dt) < 0 || !b.do) {
      const r = random(),
        heap = [...(this.g.edge?.middens?.at.values() ?? [])].find(m => m && far(m, b.home) < 30),
        box = c.stalls?.length ? c.stalls[floor(random() * c.stalls.length)] : null;
      if (heap && r < 0.45) Object.assign(b, { do: 'hunt', goal: { x: heap.x + R(-3, 3), z: heap.z + R(-3, 3) }, t: R(12, 30) });
      else if (box && r < 0.65) Object.assign(b, { do: 'box', goal: { x: c.at.x + box.x + 0.7, z: c.at.z + box.z + 0.5 }, t: R(30, 70) }); // prettier-ignore
      else if (hypot(b.x - who.x, b.z - who.z) < 14 && r < 0.8) Object.assign(b, { do: 'curious', t: R(8, 16) });
      else Object.assign(b, { do: 'door', goal: { x: b.home.x + R(-1, 1), z: b.home.z + R(-1, 1) }, t: R(20, 50) });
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
    } else if (this.#go(b, b.goal, 0.8, dt, up)) this.#rest(b, dt, b.do === 'box' || own(b.id, 6) < 0.3 ? 1 : 0);
  }
  #stray(b, dt, c, who) {
    const up = (x, z) => c.up(x, z),
      d = hypot(b.x - who.x, b.z - who.z),
      brave = own(b.id, 8) < 0.7;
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
    if ((b.t -= dt) < 0 || !b.goal) Object.assign(b, { goal: { x: b.home.x + R(-9, 9), z: b.home.z + R(-9, 9) }, t: R(10, 30) });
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
          if (g.grove.around(x, z, 9).length < 4 || water(x, z) > sample(x, z) - 0.2 || far({ x, z }, who) < 45) continue;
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
        if ((b.t -= dt) < 0 || !b.goal) Object.assign(b, { goal: { x: b.home.x + R(-14, 14), z: b.home.z + R(-14, 14) }, t: R(8, 25) });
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
    const night = part > 0.72 || part < 0.02;
    for (const b of this.cats) {
      b.hidden = night;
      if (night) b.y = -999; // in by somebody's fire
      else {
        if (b.y < -900) b.y = c.up(b.x, b.z);
        this.#cat(b, dt, c, st, part);
      }
    }
    for (const b of this.strays) this.#stray(b, dt, c, st);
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
