// Squirrels, for wild.js. They look for food on the ground, in short bounds with a stop between them. One that hears somebody sits up; when he comes nearer it
// runs for a tree and up it, round to the far side, and then looks out from above with its head down and scolds. From tree to tree they go along the boughs and
// leap the gap. In autumn they bury one nut here and one there, in winter they dig for them. From midwinter into spring two chase each other round the trunks,
// and by a drey, the ball of twigs they sleep in, the young ones play the same game in summer.
//   Dreys some 30 cm across, six metres up and more, against the trunk; two or three young, one or two litters a year; three quarters of the day in the trees:
//   mammal.org.uk/british-mammals/red-squirrel. Chases round the trunks from December to March, young out of the nest at seven weeks, nuts hidden one at a
//   time: discoverwildlife.com/animal-facts/mammals/facts-about-red-squirrels. How near one may come, how fast and how far they leap is Claude's own choice.
import { wrap } from './kin.js';

const { sin, cos, atan2, hypot, min, max, exp, floor, abs, sign, random, PI } = Math,
  R = (a, b) => a + (b - a) * random(),
  to = (v, w, k) => v + (w - v) * (1 - exp(-k)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  way = (a, b) => atan2(a.x - b.x, a.z - b.z),
  LEAP = 3.3, // metres from one bough to the next
  LAG = 0.42, // seconds that the one behind is behind
  TRAIL = [
    'x',
    'y',
    'z',
    'yaw',
    'tip',
    'swing',
    'climb',
    'hop',
    'tail',
    'v',
    'step',
    'tree',
    'a',
    'up',
    'low',
    'sit',
  ];

export class Squirrels {
  // land: as wild.js has it, and dreys(x, z, r): [{ id, tree, up: how high, a: on which side, x, y, z, young, size }]; stores(): 1 while they bury nuts,
  //   -1 while they dig for them, or 0; courts(): 0..1, how likely one is chased by another
  constructor(land, { beast, say = () => {}, share = 1 }) {
    Object.assign(this, { land, beast, say, share, list: [], wait: 0, look: 0, dreys: [], t: 0 });
  }
  put(b) {
    this.list.push(Object.assign(b, { mood: 'forage', home: null, tail: 1 }));
    return b;
  }
  update(dt, who, speed, dark, out) {
    const { land } = this,
      { trees } = land,
      day = dark < 0.35,
      much = trees && day ? (land.squirrels?.() ?? 0) : 0,
      want = Math.round(much * 3 * max(0.67, this.share));
    this.t += dt;
    if ((this.look -= dt) < 0) {
      this.look = 2;
      this.dreys = much ? (land.dreys?.(who.x, who.z, 46) ?? []) : [];
      for (const o of this.dreys) if (o.young && !this.list.some(b => b.kit === o.id) && far(o, who) > 9) this.#litter(o); // prettier-ignore
    }
    if (this.list.filter(b => !b.put && !b.kit && !b.after).length < want && (this.wait -= dt) < 0) {
      this.wait = R(2, 9);
      const l = trees.about(who.x, who.z, 46).filter(t => far(t, who) > 17),
        o = this.dreys.filter(o => far(o, who) > 12)[0];
      if (l.length) this.#comes(o && random() < 0.6 ? o.tree : l[floor(random() * l.length)], who, o);
    }
    for (const b of this.list) {
      const d = far(b, who),
        shy = speed > 3 ? 14 : speed > 0.4 ? 10 : 4;
      b.flick = max(0, (b.flick ?? 0) - dt);
      if (b.after) this.#follows(b);
      else {
        b.chased = max(0, (b.chased ?? 0) - dt);
        if (b.path) this.#along(b, dt);
        else if (b.tree) this.#onTrunk(b, dt, who, d, shy, day);
        else this.#onGround(b, dt, who, d, shy);
        if (b.behind) (b.trail ??= []).push(TRAIL.reduce((o, k) => ((o[k] = b[k]), o), { t: this.t }));
      }
      b.wag = 0;
      if (d < 70) out.push(b);
    }
    this.list = this.list.filter(b => b.put || !(b.lost || far(b, who) > 75));
  }
  #comes(t, who, o) {
    const b = this.beast('squirrel', t.x, t.y, t.z, 0, { coat: +(random() < 0.3), tail: 0.3 }),
      // out of its bed, or already some way down on the side one does not see
      bed = o?.tree === t;
    this.#climb(b, t, bed ? o.a : atan2(t.x - who.x, t.z - who.z), 0);
    b.up = bed ? o.up : R(1, 4);
    if (random() < 0.35) b.goal = R(1.5, 5);
    this.list.push(b);
    if (random() < (this.land.courts?.() ?? 0)) this.#pair(b, 'chase', R(12, 30));
  }
  // Another one comes after it, on the same way.
  #pair(b, why, secs, o = {}) {
    const c = this.beast('squirrel', b.x, b.y - 0.4, b.z, b.yaw, { coat: +(random() < 0.3), tail: 0.2, ...o }); // prettier-ignore
    Object.assign(c, { after: b, tree: b.tree, a: b.a, up: b.up, goal: b.up, climb: b.climb });
    Object.assign(b, { behind: c, chased: secs, why });
    this.list.push(c);
    return c;
  }
  #litter(o) {
    const size = 0.5 + 0.35 * (o.size ?? 0.5),
      b = this.beast('squirrel', o.x, o.y, o.z, 0, { kit: o.id, tail: 0.3, size, bed: o });
    this.#climb(b, o.tree, o.a, o.up);
    b.up = o.up;
    this.list.push(b);
    this.#pair(b, 'play', R(5, 10), { kit: o.id, size: size * 0.96, coat: b.coat, bed: o });
  }
  #follows(b) {
    const l = b.after.trail ?? [];
    while (l.length > 1 && l[1].t < this.t - LAG) l.shift();
    if (l[0] && l[0].t <= this.t - LAG) for (const k of TRAIL) b[k] = l[0][k];
    if (b.after.lost && l.length <= 1) b.lost = true;
    const on = this.list.includes(b.after);
    if (on && (b.after.chased || b.kit)) return;
    if (on && !(b.tree && !b.after.path)) return; // not in the middle of a leap
    // enough of that: each goes its own way
    b.after.trail = b.after.behind = null;
    b.after = null;
    if (b.tree) this.#climb(b, b.tree, b.a, R(2, 6));
    else Object.assign(b, { mood: 'forage', home: null, spot: null });
  }
  #climb(b, tree, a, up) {
    Object.assign(b, { tree, a, up: b.tree ? b.up : 0.05, goal: up, climb: true, hop: 0, sit: 0, low: 0, look: 0, wait: R(1, 5) }); // prettier-ignore
  }
  // From this tree to one beside it: up to a bough, out along it, over the gap, and in along the other.
  #over(b) {
    const { trees } = this.land,
      t = b.tree,
      near = trees.about(t.x, t.z, 11).filter(o => o !== t && far(o, t) > 1);
    if (b.up < 2.5 || !near.length) return false;
    for (let i = 0; i < 8; i++) {
      const o = near[floor(random() * near.length)],
        p = trees.bough(t, max(2.5, b.up - 1.5), b.up + 2),
        q = trees.bough(o, max(2.5, b.up - 3), b.up + 2);
      if (!p || !q || hypot(p.x - q.x, p.y - q.y, p.z - q.z) > LEAP || q.y > p.y + 0.6) continue;
      const u = max(0.5, q.y - o.y - 0.25),
        c = trees.trunk(o, u),
        a = atan2(q.x - c.x, q.z - c.z),
        end = { x: c.x + sin(a) * c.r, y: o.y + u, z: c.z + cos(a) * c.r };
      b.path = [{ x: b.x, y: b.y, z: b.z }, p, q, end];
      Object.assign(b, { seg: 0, s: 0, next: { tree: o, a, up: u }, hop: 0, sit: 0 });
      return true;
    }
    return false;
  }
  #along(b, dt) {
    const p = b.path[b.seg],
      q = b.path[b.seg + 1],
      l = max(0.05, hypot(q.x - p.x, q.y - p.y, q.z - p.z)),
      leaps = b.seg === 1;
    // it gathers itself before it lets go
    if (leaps && b.s === 0 && (b.crouch = (b.crouch ?? R(0.15, b.chased ? 0.2 : 0.9)) - dt) > 0) {
      b.v = 0;
      b.low = 0.6;
      b.yaw += wrap(way(p, q) - b.yaw) * (1 - exp(-dt * 12));
      return;
    }
    b.low = 0;
    b.v = leaps ? 5 : 2.6;
    b.s = min(1, b.s + (b.v * dt) / l);
    const s = b.s,
      rise = leaps ? 0.16 * l : 0,
      up = (q.y - p.y + rise * 4 * (1 - 2 * s)) / l;
    Object.assign(b, { x: p.x + (q.x - p.x) * s, y: p.y + (q.y - p.y) * s + rise * 4 * s * (1 - s), z: p.z + (q.z - p.z) * s, climb: true, swing: 0 }); // prettier-ignore
    if (hypot(q.x - p.x, q.z - p.z) > 0.05) b.yaw += wrap(way(p, q) - b.yaw) * (1 - exp(-dt * 14));
    b.tip = to(b.tip, atan2(up, 1), dt * 12);
    b.step += dt * (leaps ? 2 : 34);
    b.tail = to(b.tail, 0.1, dt * 12);
    if (s < 1) return;
    b.s = 0;
    b.crouch = undefined;
    if (++b.seg < 3) return;
    const { tree, a, up: u } = b.next;
    b.path = b.next = null;
    b.tree = tree;
    this.#climb(b, tree, a, u + R(-1, 1.5));
    b.up = u;
  }
  #onTrunk(b, dt, who, d, shy, day) {
    const { trees, h } = this.land,
      t = b.tree,
      // the far side of the trunk, seen by whoever is there: only an ear and an eye come round it
      away = atan2(t.x - who.x, t.z - who.z),
      { bed } = b,
      runs = b.chased > 0 || b.bold > 0,
      hides = !runs && !b.scolds && d < shy * 2.2,
      off = hides ? wrap(away + 0.9 * (b.seed < 0.5 ? 1 : -1) - b.a) : 0;
    b.bold = max(0, (b.bold ?? 0) - dt);
    b.wait -= dt;
    if (bed) {
      // the young ones: a race and a rest, never far from their bed, and into it when somebody comes
      const comes = d < shy || !day;
      if (comes) Object.assign(b, { goal: bed.up, chased: 0 });
      else if (!b.chased && b.wait < 0)
        Object.assign(b, { chased: R(4, 10), turns: b.turns === 1 ? -1 : 1, wait: 0 }); // prettier-ignore
      else if (b.chased && b.wait < 0 && b.goal === b.up) {
        b.goal = min(11, max(0.8, bed.up + R(-3.5, 2)));
        if (random() < 0.3) b.turns = -(b.turns ?? 1);
      }
      if (b.chased < dt && !comes && b.wait < 0) b.wait = R(2, 8);
      if (comes && abs(b.up - bed.up) < 0.1) b.lost = true;
    } else if (b.chased) {
      if (abs(b.goal - b.up) < 0.1) {
        if (random() < 0.5 && this.#over(b)) return;
        b.goal = R(1.5, 8);
        if (random() < 0.4) b.turns = -(b.turns ?? 1);
      }
      if (d < shy) b.goal = max(b.goal, 5);
    } else {
      if (d < shy && b.goal < 3.5) {
        b.goal = R(3.5, 7);
        b.scolds = 0;
        if (random() < 0.5) this.say('chuck', b);
      }
      // from up there it turns round and says what it thinks
      if (b.scolds > 0) {
        b.scolds -= dt;
        if (d < 3 || d > 26) b.scolds = 0;
        if (b.scolds <= 0) b.scolds = 0;
      }
      if (b.wait < 0) {
        b.wait = R(1.5, 6);
        b.flick = 0.5;
        const high = b.up > 3 && b.goal === b.up;
        if (!day) b.goal = 14;
        else if (d < 20 && high && !b.scolds && random() < 0.55) b.scolds = R(5, 14);
        else if (high && random() < (d < shy * 2 ? 0.5 : 0.3) && this.#over(b)) return;
        else if (d > shy * 1.6 && random() < 0.7) b.goal = random() < 0.7 ? 0 : R(1, 6);
      }
      if (b.scolds && (b.tut = (b.tut ?? 0) - dt) < 0) {
        b.tut = R(1.2, 3.5);
        b.flick = 0.6;
        this.say('chuck', b);
      }
    }
    const dy = b.goal - b.up,
      run = b.chased ? 3.1 : 2.6,
      vy = abs(dy) > 0.04 ? sign(dy) * run : 0,
      face = b.scolds ? wrap(atan2(who.x - t.x, who.z - t.z) + (b.seed - 0.5) - b.a) : 0,
      // round and up at once, while it is run after or has just been frightened
      va = runs && vy ? 1.7 * (b.turns ?? (b.turns = random() < 0.5 ? 1 : -1)) : abs(off) > 0.25 ? sign(off) * 1.6 : abs(face) > 0.3 ? sign(face) * 1.1 : 0; // prettier-ignore
    b.up += abs(vy * dt) >= abs(dy) || !vy ? dy : vy * dt;
    const c = trees.trunk(t, b.up);
    b.a += (va * dt) / max(0.15, c.r);
    b.v = hypot(vy, va);
    b.step += dt * b.v * 14;
    const turn = b.v ? atan2(-va, vy) : b.scolds ? 2.75 : null;
    if (turn !== null) b.swing = (b.swing ?? 0) + wrap(turn - (b.swing ?? 0)) * (1 - exp(-dt * 12)) || 0;
    Object.assign(b, { x: c.x + sin(b.a) * (c.r + 0.01), y: t.y + b.up, z: c.z + cos(b.a) * (c.r + 0.01), yaw: b.a, tip: 1.5708, climb: true }); // prettier-ignore
    b.low = to(b.low ?? 0, b.scolds ? -0.4 : 0, dt * 6);
    b.tail = to(b.tail, (b.scolds ? 0.45 : 0.12) + (b.flick ? 0.5 * abs(sin(b.flick * 26)) : 0), dt * 20);
    if (b.up > 12) b.lost = !b.put;
    if (b.up <= 0.02 && b.goal === 0) {
      Object.assign(b, { tree: null, home: t, climb: false, tip: 0, swing: 0, yaw: b.a + PI, mood: 'forage', wait: 0.3, spot: null, scolds: 0 }); // prettier-ignore
      b.y = h(b.x, b.z);
    }
  }
  #onGround(b, dt, who, d, shy) {
    const { land } = this,
      { trees } = land,
      flees = !b.calm && trees && (d < shy || b.chased || land.dark() > 0.4);
    if (b.mood !== 'dash' && flees) {
      const t = trees.about(b.x, b.z, 14).sort((p, q) => far(p, b) - 0.6 * far(p, who) - far(q, b) + 0.6 * far(q, who))[0]; // prettier-ignore
      if (t) {
        b.mood = 'dash';
        b.home = t;
        b.digs = 0;
      }
    }
    let v = 0,
      to_ = b.yaw,
      sit = 0;
    // it has heard something: up on its hind legs, tail going, until it knows
    const hears = b.mood !== 'dash' && !b.calm && d < shy * 1.8 && d >= shy && shy > 5;
    if (b.mood === 'dash') {
      const c = trees.trunk(b.home, 0);
      v = 4.6;
      to_ = way(b, b.home);
      if (far(b, b.home) < c.r + 0.16) {
        b.swing = 0;
        this.#climb(b, b.home, way(b, b.home), R(4, 7.5));
        b.bold = 5;
        b.turns = random() < 0.5 ? 1 : -1;
        return;
      }
    } else if (hears) {
      b.spot = null;
      b.digs = 0;
      sit = 1;
      to_ = way(b, who);
      if (!b.flick) b.flick = random() < dt * 1.5 ? 0.6 : 0;
      b.eats = false;
      b.wait = R(1, 3);
    } else if (b.digs > 0) {
      // a hole for one nut, or down to one from the autumn
      b.digs -= dt;
      if (b.digs <= 0) {
        b.eats = (land.stores?.() ?? 0) < 0; // that one it found
        b.wait = R(2, 6);
      }
    } else if (b.spot) {
      v = 1.9;
      to_ = way(b, b.spot);
      if (far(b, b.spot) < 0.25 || (b.wait -= dt) < 0) {
        b.spot = null;
        b.wait = R(0.7, 5);
        const s = land.stores?.() ?? 0;
        if (s && random() < 0.55) b.digs = R(2.5, 5);
        b.eats = !b.digs && random() < 0.6;
      }
    } else if ((b.wait -= dt) < 0) {
      b.flick = 0.4;
      const c = b.home ?? b;
      if (b.home && random() < 0.12) this.#home(b);
      else b.spot = { x: c.x + R(-5, 5), z: c.z + R(-5, 5) };
      if (b.spot && land.wet?.(b.spot.x, b.spot.z)) b.spot = null;
      b.wait = 5;
    } else sit = b.eats ? 1 : 0;
    // it goes in short bounds, and stands dead still between them
    const bound = v && b.mood !== 'dash' ? +(sin(b.step * 0.21 + b.seed * 6) > -0.35) : 1,
      digs = b.digs > 0;
    b.v = to(b.v, v * bound, dt * 14);
    b.yaw += wrap(to_ - b.yaw) * (1 - exp(-dt * 9));
    b.x -= sin(b.yaw) * b.v * dt;
    b.z -= cos(b.yaw) * b.v * dt;
    b.y = land.h(b.x, b.z);
    b.step += dt * (v ? 13 : digs ? 24 : 3);
    b.hop = b.v > 0.4 ? 0.055 * abs(sin(b.step)) : 0;
    b.sit = to(b.sit ?? 0, sit, dt * 9);
    b.tip = 0.95 * b.sit + (b.hop ? 0.25 * cos(b.step) : 0) - (digs ? 0.22 + 0.07 * sin(b.step) : 0);
    b.low = digs ? 0.9 : sit ? (hears ? 0 : 0.25 + 0.1 * sin(performance.now() / 45)) : v ? 0 : 0.8;
    b.tail = to(b.tail, b.v > 0.4 ? 0.25 : 1 - (b.flick ? 0.4 * abs(sin(b.flick * 24)) : 0), dt * 12);
  }
  // Up the tree again without any hurry.
  #home(b) {
    b.spot = b.home;
    b.mood = 'dash';
  }
}
