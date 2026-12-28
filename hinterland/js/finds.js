// What there is to come across in the woods, each with a reason for being there. Deer go the same ways every day, from the glade where they feed to the
// thicket where they lie up and to the brook, and wear a trail. Some nights the wolves get one of them, and by day crows sit on it; what is left after
// that are bones, for a week. A hunter always halts at the same place on the round, and leaves the ashes of a fire there.
// Which night and where follows from the square the deer live in and the date alone, so nothing is saved but that the traveller took the meat (st.book.eaten).
// haunts(h, home)      { glade, cover, water }: [x, z] each, the last two or null, for a herd of base/beasts.js at home at [x, z]
// kill(h, home, date)  { x, z, yaw } of the deer killed there in the night before that day, or null
import { Mesh } from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { hash } from 'base/random.js';
import { put, stick, rock, skull } from 'base/goods.js';
import { BURNT, WOOD, DAUB } from 'base/homes.js';
import { brook } from 'weald/js/shire.js';
import { sample, out, water, treads } from './map.js';
import { way } from './offland.js';

const LOOKS = 1.3, // seconds between two looks round
  NEAR = 230,
  OFTEN = 0.14, // of all nights
  DAUBS = 7, // days until nothing is left
  { sin, cos, floor, hypot, max } = Math,
  known = new Map();

export function haunts({ i, j }, home) {
  const key = i + ',' + j;
  if (known.has(key)) return known.get(key);
  if (known.size > 200) known.clear();
  const glade = home,
    r = q => hash(i * 31 + j, q, 1995),
    look = (from, n, good) => {
      for (let k = 0; k < n; k++) {
        const a = r(1) * 6.283 + k * 2.399,
          d = from + 3.2 * k,
          p = [glade[0] + sin(a) * d, glade[1] + cos(a) * d],
          y = sample(...p);
        if (good(p, y) && way(glade, p, i + j)) return p;
      }
      return null;
    },
    cover = look(45, 26, (p, y) => out.hue > 0.55 && water(...p) < y - 0.3 && brook(...p).d > 18),
    bank = stream(glade, i + j);
  const o = { glade, cover, water: bank };
  known.set(key, o);
  return o;
}
// The nearest place where they can drink, feeling the way outwards in sixteen directions.
function stream(from, k) {
  let best = null,
    most = 260;
  for (let i = 0; i < 16; i++) {
    const a = i * 0.3927;
    for (let d = 20; d < most;) {
      const p = [from[0] + sin(a) * d, from[1] + cos(a) * d],
        far = brook(...p).d;
      if (far < 7 && water(...p) < sample(...p) - 0.05) {
        if (way(from, p, k)) [best, most] = [p, d];
        break;
      }
      d += max(2.5, far - 5);
    }
  }
  return best;
}
export function kill(h, home, date) {
  const r = q => hash(h.i * 57 + h.j, q + 10 * (date % 9973), 1996);
  if (r(1) > OFTEN) return null;
  const { glade, cover, water: bank } = haunts(h, home),
    l = way(glade, (r(2) < 0.5 ? cover : bank) ?? cover ?? bank ?? glade, h.i + h.j);
  if (!l || l.length < 3) return null;
  // beside the trail, where they were waiting for it
  const [x, z] = l[1 + floor(r(3) * (l.length - 2))],
    a = r(4) * 6.283,
    p = [x + 3 * sin(a), z + 3 * cos(a)];
  return water(...p) < sample(...p) - 0.1 ? { x: p[0], z: p[1], yaw: r(5) * 6.283, date } : null;
}

export class Finds {
  constructor(g) {
    this.g = g;
    this.t = 0;
    this.laid = new Set();
    this.things = new Map(); // what is drawn: id: { e, x, z, say }
    this.body = null;
    // the crows: nowhere, until there is something to sit on
    this.crows = { x: 0, z: 1e6, r: 16 };
    this.flock = g.woods.birds.flock({ n: 6, look: 'dark', size: 0.85, home: this.crows, high: 13, shy: 13, speed: 8, spread: 0.6 }); // prettier-ignore
    this.flock.spots = n => this.#round(n);
  }
  // Two or three on the deer, the others hop about it and wait.
  #round(n) {
    const { x, z } = this.crows;
    return Array.from({ length: n }, (_, i) => {
      const a = i * 2.4 + z,
        d = i < 2 ? 0.25 : 1.1 + 0.35 * i,
        X = x + sin(a) * d,
        Z = z + cos(a) * d;
      return { x: X, y: sample(X, Z) + (i < 2 ? 0.42 : 0.02), z: Z };
    });
  }
  update(dt) {
    if ((this.t -= dt) > 0) return;
    this.t = LOOKS;
    const { g } = this,
      { st, woods } = g,
      day = g.date(),
      date = floor(day + 0.12), // a night's kill is there before it is light
      here = g.here(woods) && !g.inside(),
      now = new Map(); // what there should be
    let fresh = null;
    if (here)
      for (const [key, h] of woods.beasts.herds) {
        h.home ??= [h.x, h.z];
        if (hypot(h.home[0] - st.x, h.home[1] - st.z) > NEAR + 60) continue;
        this.#trails(key, h, day);
        for (let k = 0; k < DAUBS; k++) {
          const q = kill(h, h.home, date - k);
          if (!q) continue;
          if (!k) {
            if (!fresh || hypot(q.x - st.x, q.z - st.z) < hypot(fresh.x - st.x, fresh.z - st.z)) fresh = q;
          } else now.set(`bones ${key} ${q.date}`, { ...q, draw: bones, k: k / DAUBS });
        }
      }
    for (const key of this.laid)
      if (!woods.beasts.herds.has(key)) {
        for (const k of ['cover', 'water']) treads.lay(`deer ${key} ${k}`, null, 0, day);
        this.laid.delete(key);
      }
    this.#kill(fresh, day - floor(day));
    if (here)
      for (const [id, e] of g.edge.lone) {
        const p = e.o.kind === 'hunt' && this.#halt(e, date);
        if (p) now.set(`fire ${id} ${p.n}`, p);
      }
    for (const [id, o] of this.things)
      if (!now.has(id)) {
        woods.stage.take(o.e);
        o.e.object.geometry.dispose();
        this.things.delete(id);
      }
    for (const [id, o] of now) {
      if (this.things.has(id) || hypot(o.x - st.x, o.z - st.z) > NEAR) continue;
      const b = new Mason(hash(floor(o.x), floor(o.z), 1997));
      o.draw(b, o, (x, z) => sample(o.x + x, o.z + z) - sample(o.x, o.z));
      const m = new Mesh(b.geometry(), woods.homes.mat);
      this.things.set(id, { ...o, e: woods.stage.put(m, { x: o.x, y: sample(o.x, o.z), z: o.z }) });
      return; // one at a time
    }
  }
  #trails(key, h, day) {
    if (this.laid.has(key)) return;
    this.laid.add(key);
    const q = haunts(h, h.home);
    for (const k of ['cover', 'water']) {
      const l = q[k] && way(q.glade, q[k], h.i + h.j);
      if (l) treads.lay(`deer ${key} ${k}`, l, 0.46, day);
    }
  }
  // The deer itself is one of those that lie there after a hunt (beasts.js), so that it can be cut up like any other.
  #kill(q, part) {
    const { beasts } = this.g.woods,
      id = q && `${q.date} ${floor(q.x)}`;
    if (this.body?.id !== id) {
      if (this.body) beasts.dead = beasts.dead.filter(b => b !== this.body.b);
      this.body = null;
      Object.assign(this.crows, { x: 0, z: 1e6 });
      if (q) {
        const b = { kind: 'deer', x: q.x, z: q.z, y: sample(q.x, q.z), yaw: q.yaw, v: 0, step: 0, low: 0.5, size: 0.95, head: 0, seed: hash(q.date, 1, 1998), bank: 0, fall: 1, gone: 0, meat: 2, lie: 0 }; // prettier-ignore
        this.body = { id, b, x: q.x, z: q.z };
        if (this.g.st.book.eaten === id) b.meat = 0;
        Object.assign(this.crows, { x: q.x, z: q.z });
        this.flock.mood = 'fly';
        this.flock.left = 0;
        for (const c of this.flock.birds)
          Object.assign(c, { x: q.x + 9 * (Math.random() - 0.5), y: b.y + 14, z: q.z + 9 * (Math.random() - 0.5), spot: null, down: false }); // prettier-ignore
      }
    }
    if (!this.body) return;
    // last of those that lie about, and never old: it is there all day
    const { b } = this.body;
    beasts.dead = [...beasts.dead.filter(o => o !== b), b];
    b.gone = 0;
    if (!b.meat) this.g.st.book.eaten = id;
    // they sleep in the trees like everybody else, and what is only bones by evening is nothing to them
    this.crows.z = part < 0.68 && b.meat ? this.body.z : 1e6;
  }
  // Where a hunter sits down at midday, the same place for a dozen days: { x, z, n }.
  #halt(e, date) {
    const { loners } = this.g.edge,
      n = floor((date + e.o.k) / 12);
    if (e.halt?.n === n) return e.halt.p;
    const q = e.stack,
      l = loners.who(e, 0, date) && loners.round(e, n * 12, e.to(q.door[0], q.door[1] - 4.5)),
      p = l && l[6];
    e.halt = { n, p: p ? { x: p[0] + 1.6, z: p[1], n, draw: fire, k: hash(e.o.k, n, 1999) } : null };
    return e.halt.p;
  }
  hands(st) {
    const l = [],
      at = o => hypot(o.x - st.x, o.z - st.z),
      say = (o, label, line) =>
        at(o) < 2.6 && l.push({ d: at(o) + 0.6, label, act: () => this.g.hint(line, 6) });
    if (this.body)
      say(
        this.body,
        'Look at the deer',
        'Taken by the throat, in the night. More than one of them. The crows were here before you.',
      );
    for (const o of this.things.values())
      if (o.draw === fire) say(o, 'Feel the ashes', 'Cold. Somebody sits here often, with their back to the wind, and eats hare.');
      else say(o, 'Look at the bones', o.k < 0.5 ? 'A deer. The wolves had most of it, and the foxes the rest.' : 'A deer, some days ago. Mice have been at the ribs.'); // prettier-ignore
    return l;
  }
}
const no = { solid: false };
function bones(b, { k, yaw, x }, y) {
  const o = put(b, 0, 0.03, 0, yaw),
    w = { mat: DAUB, ...no },
    n = Math.round(9 - 4 * k);
  for (let i = 0; i < 6; i++)
    stick(o, [0, 0.06, -0.5 + i * 0.18], [0.03 * (i % 2), 0.06, -0.34 + i * 0.18], 0.022, w);
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1,
      z = -0.32 + (i >> 1) * 0.13;
    stick(o, [0, 0.07, z], [s * 0.17, 0.2, z + 0.02], 0.011, w);
    stick(o, [s * 0.17, 0.2, z + 0.02], [s * 0.26, 0.05, z + 0.05], 0.009, w);
  }
  // what was dragged off lies a little way away
  for (let i = 0; i < 4; i++) {
    const a = hash(floor(x), i, 2001) * 6.283,
      d = 0.7 + 1.5 * hash(floor(x), i + 9, 2001);
    const X = sin(a) * d,
      Z = cos(a) * d;
    stick(b, [X, y(X, Z) + 0.03, Z], [X + 0.3 * cos(a * 3), y(X, Z) + 0.035, Z + 0.3 * sin(a * 3)], 0.014, w);
  }
  const s = put(o, 0.05, 0.02, -0.75, 0.5);
  skull(s);
}
function fire(b, { k }, y) {
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.3 * hash(i, floor(k * 99), 2002),
      X = sin(a) * 0.46,
      Z = cos(a) * 0.46;
    rock(put(b, X, y(X, Z) - 0.03, Z, a), 0.1 + 0.05 * hash(i, 3, 2002), i, false);
  }
  for (let i = 0; i < 4; i++)
    b.block(0, y(0, 0) - 0.02, 0, 0.62, 0.045 + 0.004 * i, 0.3, { mat: BURNT, yaw: i * 0.785, ...no });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3 + k * 6;
    stick(b, [sin(a) * 0.1, 0.05, cos(a) * 0.1], [sin(a) * 0.4, 0.05, cos(a) * 0.4], 0.022, {
      mat: BURNT,
      ...no,
    });
  }
  // something to sit on, and the spit
  const a = k * 6.283,
    X = sin(a) * 1.15,
    Z = cos(a) * 1.15;
  stick(b, [X - cos(a) * 0.7, y(X, Z) + 0.16, Z + sin(a) * 0.7], [X + cos(a) * 0.7, y(X, Z) + 0.18, Z - sin(a) * 0.7], 0.19, { mat: WOOD }); // prettier-ignore
  for (const s of [-1, 1]) stick(b, [0.5 * s, -0.1, 0.02], [0.47 * s, 0.52, 0], 0.017, { mat: WOOD, ...no });
  stick(b, [-0.62, 0.53, 0], [0.6, 0.5, 0.01], 0.012, { mat: WOOD, ...no });
  for (let i = 0; i < 5; i++) {
    const c = k * 40 + i * 1.7,
      d = 0.7 + 0.12 * i;
    stick(b, [sin(c) * d, y(sin(c) * d, cos(c) * d) + 0.015, cos(c) * d], [sin(c) * d + 0.07, y(sin(c) * d, cos(c) * d) + 0.018, cos(c) * d + 0.05], 0.006, { mat: DAUB, ...no }); // prettier-ignore
  }
}
