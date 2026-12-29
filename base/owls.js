// Owls, for wild.js. One comes to a bough at dusk, turns its head, and lets go without a sound. Where there is a hollow tree a pair lives in it all the year:
// by day one dozes in the hole and the other on a bough beside a trunk near by; in the dark they hunt, and while there are young, what they catch goes to these.
// The owlets first show their faces in the hole. Weeks before they can fly they climb out, sit about on the boughs, hop and flutter from one to the next, and
// one that falls walks to a trunk and climbs up it again. They wheeze to be fed until autumn. Whoever goes near them in the dark has the hen come close over
// their head, which hurts nobody.
//   Two or three eggs from late March, thirty days on them, thirty-five to thirty-nine until they fly: bto.org/learn/about-birds/birdfacts/tawny-owl
//   Holes and broken trunks, branching, back up the trunk with their claws: hawkandowltrust.org/learn-and-discover/about-birds-of-prey/tawny-owl
//   Fed for months after, always calling: sussexwildlifetrust.org.uk/news/tawny-owlets-branching-out
// How often they come with something, how far they go, and that the hen touches nobody is Claude's own choice.
import { wrap } from './kin.js';

const { sin, cos, atan2, hypot, min, max, exp, floor, random, PI } = Math,
  cap = (v, a, b) => min(b, max(a, v)),
  R = (a, b) => a + (b - a) * random(),
  to = (v, w, k) => v + (w - v) * (1 - exp(-k)),
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  // the heading from a to b; forward is -z, as everywhere
  way = (a, b) => atan2(a.x - b.x, a.z - b.z);
export const PERCHED = 1.12; // how upright an owl sits
const SEEN = 95, // from how far off the pair of a tree is there
  SHY = 4.5,
  CARES = 13; // nearer to her young than this, and she comes over

export class Owls {
  // land: as wild.js has it, and holes(x, z, r): [{ id, x, y, z: the middle of the hole, yaw: which way it looks, eggs, chicks, size: 0..1 of the young,
  //   out: whether they have left the hole, flies: whether they can fly }]. beast(kind, x, y, z, yaw, o) makes one. say(what, bird)
  constructor(land, { beast, say = () => {} }) {
    Object.assign(this, { land, beast, say, list: [], pairs: new Map(), wait: 6, look: 0, t: 0 });
  }
  sit(b) {
    return Object.assign(b, { mood: 'sit', tip: PERCHED, fold: 1, beat: 0, flap: 0, bank: 0, v: 0, lie: 0, turn: 0, blink: R(1, 5), hold: R(1, 3), stay: R(50, 130) }); // prettier-ignore
  }
  // A bough to sit on, from r0 to r1 away, with no trunk in the way. Trees that stand near water or a clearing are as good as any.
  #bough(at, r0, r1, from = at, lo = 3.4, hi = 10) {
    const { trees } = this.land,
      l = trees?.about(at.x, at.z, r1).filter(t => far(t, at) > r0) ?? [];
    for (let i = 0; i < 6 && l.length; i++) {
      const p = trees.bough(l[floor(random() * l.length)], lo, hi);
      if (p && !this.#blocked(from, p)) return p;
    }
    return null;
  }
  #blocked(a, b) {
    if (this.#past(a, b)) return true;
    const d = far(a, b);
    for (let s = 3; s < d - 3; s += 4) {
      const x = a.x + ((b.x - a.x) * s) / d,
        z = a.z + ((b.z - a.z) * s) / d;
      if (this.land.trunks(x, z, 1).length) return true;
    }
    return false;
  }
  // Whether the way from a to b leads right past whoever is there, low down: no owl goes there.
  #past(a, b) {
    const { who } = this;
    return this.#near(a, b) && min(a.y, b.y) < (who.y ?? this.land.h(who.x, who.z)) + 2.2;
  }
  #near(a, b) {
    const { who } = this,
      [x, z] = [b.x - a.x, b.z - a.z],
      k = who ? cap(((who.x - a.x) * x + (who.z - a.z) * z) / (x * x + z * z || 1), 0, 1) : 0;
    return !!who && hypot(a.x + x * k - who.x, a.z + z * k - who.z) < 3.5;
  }
  // over: a point it goes through half way, if it matters.
  fly(b, spot, sits, over) {
    const d = max(1, hypot(spot.x - b.x, spot.y - b.y, spot.z - b.z)),
      out = min(9, d * 0.4), // it leaves the way it faces, and drops before it glides
      low = min(b.y, spot.y),
      ground = this.land.h((b.x + spot.x) / 2, (b.z + spot.z) / 2) + 1.4,
      mid = k => 2 * over[k] - (b[k] + spot[k]) / 2;
    Object.assign(b, {
      mood: 'fly',
      from: { x: b.x, y: b.y, z: b.z },
      by: over ? { x: mid('x'), y: mid('y'), z: mid('z') } : { x: b.x - sin(b.yaw) * out + (spot.x - b.x) * 0.25, y: max(ground, low - (this.#near(b, spot) ? 0 : min(3, d * 0.12))), z: b.z - cos(b.yaw) * out + (spot.z - b.z) * 0.25 }, // prettier-ignore
      spot,
      sits,
      s: 0,
      long: over ? far(b, over) + far(over, spot) : d * 1.08,
      stroke: 1.2,
      dives: !!over,
      fold: b.fold ?? 0,
    });
  }
  #gone(b, who, d) {
    this.fly(b, { x: b.x + (b.x - who.x || 1) * (90 / (d || 1)), y: b.y + 14, z: b.z + (b.z - who.z) * (90 / (d || 1)) }, false); // prettier-ignore
  }
  update(dt, who, speed, dark, out) {
    const { land } = this,
      much = land.owls?.() ?? 0;
    this.t += dt;
    this.who = who;
    this.#homes(dt, who);
    // one from elsewhere, unless this wood belongs to a pair
    if (
      !this.pairs.size &&
      !this.list.some(b => !b.put) &&
      much > 0 &&
      dark > 0.45 &&
      (this.wait -= dt * much) < 0
    ) {
      const spot = this.#bough(who, 9, 30);
      this.wait = spot ? R(50, 160) : 4;
      if (spot) {
        const a = R(0, 6.28),
          b = this.beast('owl', spot.x + sin(a) * 55, spot.y + 5, spot.z + cos(a) * 55, a, { coat: +(random() < 0.4) }); // prettier-ignore
        this.fly(b, spot, true);
        this.list.push(b);
      }
    }
    for (const b of this.list) {
      const d = far(b, who);
      if (b.mood === 'sit') {
        const dozes = b.of && dark < 0.35;
        if ((b.hold -= dt) < 0) {
          b.hold = dozes ? R(5, 25) : R(1.6, 6);
          b.turn = dozes ? R(-0.5, 0.5) : d < 26 && random() < 0.45 ? cap(wrap(way(b, who) - b.yaw), -2.6, 2.6) : R(-2.2, 2.2); // prettier-ignore
        }
        b.look = to(b.look, b.turn, dt * (dozes ? 0.8 : 2.1));
        b.fold = to(b.fold, 1, dt * 4);
        if ((b.blink -= dt) < (dozes ? -14 : -0.22)) b.blink = R(2.5, 8);
        // by day the eyes are shut, and open when somebody comes
        b.head = +(b.blink < 0 && !(dozes && d < 11));
        if (dozes && d < 11) b.turn = cap(wrap(way(b, who) - b.yaw), -2.6, 2.6);
        b.tip = to(b.tip, PERCHED + 0.03 * sin(this.t * 1.1 + b.seed * 9), dt * 4);
        if (b.of) this.#keeps(b, dt, who, speed, d, dark);
        else if (!b.put) {
          b.stay -= dt * (dark < 0.4 ? 20 : 1);
          if (d < 6.5 && speed > 0.4) b.stay = 0;
          if (b.stay < 0) {
            const prey = d > 9 && random() < 0.5 && this.#prey(b),
              spot = !prey && dark > 0.4 && this.#bough(b, 18, 45);
            if (prey) {
              b.prey = prey;
              this.fly(b, prey, true);
            } else if (spot && random() < 0.7) this.fly(b, spot, true);
            else this.#gone(b, who, d);
          }
        }
      } else this.#wing(b, dt);
      if (b.prey) {
        const m = b.prey;
        if (b.caught)
          Object.assign(m, { x: b.x - sin(b.yaw) * 0.02, y: b.y - 0.02, z: b.z - cos(b.yaw) * 0.02 }); // prettier-ignore
        else {
          m.step += dt * 20;
          m.x -= sin(m.yaw) * m.v * dt;
          m.z -= cos(m.yaw) * m.v * dt;
          m.y = land.h(m.x, m.z);
        }
        if (b.caught && b.mood === 'sit' && (b.meal -= dt) < 0 && !b.brings) b.prey = b.caught = null;
        else if (d < 40) out.push(m);
      }
      if (d < 160 && !(b.hole && !b.hen)) out.push(b); // the hole is hers, and he is behind her
    }
    this.list = this.list.filter(b => b.put || b.of || !(b.lost || far(b, who) > 150));
    for (const e of this.pairs.values()) for (const c of e.young) this.#owlet(e, c, dt, who, dark, out);
  }

  // ---- the pair of a hollow tree
  // Where one sits in the hole. deep: 0..1, how far in; aside: there may be two or three of them
  mouth(n, deep = 0, aside = 0) {
    const r = 0.08 - 0.3 * deep;
    return { x: n.x - sin(n.yaw) * r + cos(n.yaw) * aside, y: n.y - 0.19, z: n.z - cos(n.yaw) * r - sin(n.yaw) * aside, way: n.yaw }; // prettier-ignore
  }
  #homes(dt, who) {
    if (!this.land.holes || (this.look -= dt) > 0) return;
    this.look = 1;
    const l = this.land.holes(who.x, who.z, SEEN),
      ids = new Set(l.map(n => n.id));
    for (const n of l) {
      const e = this.pairs.get(n.id);
      if (!e) this.pairs.set(n.id, this.#moves(n));
      else {
        // days may have gone by
        const was = e.n;
        e.n = n;
        if (was.chicks !== n.chicks || was.out !== n.out) e.young = this.#brood(n);
        for (const c of e.young) this.#grown(n, c);
      }
    }
    for (const id of [...this.pairs.keys()])
      if (!ids.has(id)) {
        this.list = this.list.filter(b => b.of?.id !== id);
        this.pairs.delete(id);
      }
  }
  #moves(n) {
    const e = { id: n.id, n, wary: 0, comes: R(8, 20) };
    e.hen = this.beast('owl', n.x, n.y, n.z, n.yaw, { coat: 0, of: e, hen: true, size: 1.08 });
    e.cock = this.beast('owl', n.x, n.y, n.z, n.yaw, { coat: 1, of: e, size: 0.95 });
    const p = this.mouth(n);
    Object.assign(this.sit(e.hen), {
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.way,
      spot: p,
      hole: true,
      stay: R(4, 30),
    });
    const q = this.#roost(e) ?? p;
    Object.assign(this.sit(e.cock), { x: q.x, y: q.y, z: q.z, yaw: q.way, spot: q, hole: q === p, stay: R(4, 30) }); // prettier-ignore
    this.list.push(e.hen, e.cock);
    e.young = this.#brood(n);
    return e;
  }
  // Close to the trunk of a tree near by, where nobody looks.
  #roost(e) {
    return this.#bough(e.n, 3, 24, e.n, 4, 11);
  }
  #grown(n, c) {
    const kind = n.flies ? 'owl' : 'owlet';
    Object.assign(c, { kind, coat: n.flies ? 2 : 0, size: (n.flies ? 0.9 : 0.5 + 0.5 * n.size) * (0.96 + 0.08 * c.seed) }); // prettier-ignore
  }
  #brood(n) {
    const l = [];
    for (let i = 0; i < n.chicks; i++) {
      // two side by side, and a third looking out over them
      const aside = i > 1 ? 0.01 : (i - 0.5) * 0.115,
        p = this.mouth(n, 0.3, aside),
        c = this.sit(this.beast('owlet', p.x, p.y, p.z, p.way, { hungry: R(0, 1), aside, i }));
      this.#grown(n, c);
      if (n.out) {
        const q = this.#limb(c, n, n.flies ? 26 : 9, l);
        if (q) Object.assign(c, { x: q.x, y: q.y, z: q.z, yaw: q.way });
        c.free = true;
      }
      c.stay = R(2, 14);
      l.push(c);
    }
    return l;
  }
  // A bough for an owlet to go to; the tree with the hole has none left.
  #limb(c, at, r, others) {
    for (let i = 0; i < 5; i++) {
      const p = this.#bough(at, 0.8, r, at, 2.2, 9);
      if (p && !others.some(o => o !== c && hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 0.3)) return p;
    }
    return null;
  }
  // What one of the two does next, when it sits.
  #keeps(b, dt, who, speed, d, dark) {
    const { of: e } = b,
      { n } = e,
      day = dark < 0.35,
      sits = b.hen && (n.eggs || (n.chicks && !n.out && n.size < 0.4)); // she does not leave them
    b.stay -= dt;
    if (b.hole) {
      // it draws back into the tree from whoever comes too near
      const back = (day || sits) && d < SHY && speed > 0.2;
      if (back) b.shy = 9;
      b.shy = max(0, (b.shy ?? 0) - dt);
      // the young have grown, and there is no room for it beside them
      const full = n.chicks && !n.out && n.size > 0.4;
      b.deep = to(b.deep ?? 0, b.shy || (n.chicks && !n.out) ? 1 : sits ? 0.45 : 0, dt * 3);
      const p = this.mouth(n, b.deep);
      Object.assign(b, { x: p.x, z: p.z });
      if (full && day && b.stay < 0) {
        const q = this.#roost(e);
        if (q) return this.#off(b, q);
      }
    }
    if (day) {
      if (b.prey) b.brings = b.prey = b.caught = null;
      if (!b.hole && d < SHY && speed > 0.4) {
        const q = this.#roost(e);
        if (q && far(q, who) > 8) this.#off(b, q);
      } else if (b.hen && !b.hole && b.stay < 0 && !(n.chicks && n.size > 0.4))
        this.#off(b, this.mouth(n), true);
      return;
    }
    // somebody near the young in the dark
    if (b.hen && n.chicks && n.size > 0.4 && !b.prey) {
      const c = e.young.find(c => far(c, who) < CARES);
      if (c && (e.comes -= dt) < 0 && d > 5) {
        e.comes = R(25, 50);
        const y = (who.y ?? this.land.h(who.x, who.z)) + 2.5,
          k = 14 / max(1, d),
          s = { x: who.x + (who.x - b.x) * k, z: who.z + (who.z - b.z) * k },
          q = this.#bough(s, 0, 12) ?? { ...s, y: y + 4, way: b.yaw };
        this.say('kewick', b);
        return this.#off(b, q, false, { x: who.x, y, z: who.z });
      }
    }
    if (b.stay > 0) return;
    b.stay = R(6, 22);
    if (b.caught) {
      // to whoever is hungriest: an owlet, or the hen on her eggs
      const c = e.young.reduce((a, c) => (!a || c.hungry > a.hungry ? c : a), null);
      if (c && c.mood !== 'sit') return void (b.stay = 1.5);
      const p = c?.free ? { x: c.x - cos(c.yaw) * 0.26, y: c.y, z: c.z + sin(c.yaw) * 0.26, way: c.yaw - PI / 2 } : n.chicks || n.eggs ? { ...this.mouth(n, -0.35), way: n.yaw + PI } : null; // prettier-ignore
      if (!p) return void (b.brings = false);
      if (b.gives) {
        // it is there: gone in one gulp
        if (c) Object.assign(c, { hungry: 0, gulp: 1.4 });
        Object.assign(b, { prey: null, caught: null, brings: false, gives: false });
        const q = this.#bough(b, 4, 25);
        if (q) this.#off(b, q);
        return;
      }
      this.#off(b, p);
      b.gives = true;
      return;
    }
    if (sits) return;
    const prey = d > 7 && !b.hole && random() < 0.75 && this.#prey(b);
    if (prey) {
      b.prey = prey;
      b.brings = n.eggs + n.chicks > 0;
      return this.#off(b, prey);
    }
    // not further than the young can hear them
    const q = this.#bough(far(b, n) > 45 ? n : b, 8, 32);
    if (q) this.#off(b, q);
  }
  #off(b, spot, hole = false, over) {
    b.hole = hole;
    b.gives = false;
    b.deep = 0;
    this.fly(b, spot, true, over);
  }

  // ---- an owlet: 'sit', 'fly' (a hop and a flutter, or a real flight later), 'fall', 'walk' to a trunk, 'climb'
  #owlet(e, c, dt, who, dark, out) {
    const { n } = e,
      { land } = this,
      night = dark > 0.35,
      d = far(c, who),
      by = [e.hen, e.cock].find(b => b.caught && b.brings && far(b, c) < 9);
    c.hungry = min(1.2, c.hungry + dt / 90);
    c.gulp = max(0, (c.gulp ?? 0) - dt);
    if (c.mood === 'sit') {
      c.fold = to(c.fold, 1, dt * 6);
      c.flap = to(c.flap ?? 0, by && c.hungry > 0.2 ? 0.25 : 0, dt * 6);
      c.beat += dt * 30;
      c.bank = to(c.bank, 0, dt * 6);
      if ((c.hold -= dt) < 0) {
        c.hold = night ? R(0.8, 3.5) : R(4, 18);
        c.turn = d < 16 && random() < 0.6 ? cap(wrap(way(c, who) - c.yaw), -2.4, 2.4) : R(-1.4, 1.4);
        c.bobs = night && random() < 0.35 ? 1.6 : 0;
      }
      if (by) c.turn = cap(wrap(way(c, by) - c.yaw), -2.4, 2.4);
      // it moves its head round in a ring to see how far off a thing is
      c.bobs = max(0, (c.bobs ?? 0) - dt);
      const k = c.bobs ? sin((c.bobs / 1.6) * PI) : 0;
      c.look = to(c.look, c.turn + 0.35 * k * sin(this.t * 8), dt * 5);
      c.low = (c.gulp ? -0.25 : 0) + 0.3 * k * cos(this.t * 8);
      c.tip = to(c.tip, PERCHED + 0.05 * sin(this.t * 1.3 + c.seed * 9), dt * 5);
      if ((c.blink -= dt) < (night ? -0.2 : -9)) c.blink = R(1.5, 7);
      c.head = +(c.blink < 0 && !(d < 9 && !night));
      if (night && (c.cheep = (c.cheep ?? R(1, 9)) - dt) < 0) {
        c.cheep = by ? R(1, 2) : R(5, 14) / max(0.4, c.hungry);
        this.say('owlet', c);
      }
      if (!c.free) {
        const p = this.mouth(
            n,
            d < SHY && !night ? 0.9 : n.size > 0.35 ? 0.3 + 0.12 * +(c.i > 1) : 0.9,
            c.aside,
          ),
          q = 1 - exp(-dt * 3);
        c.x += (p.x - c.x) * q;
        c.z += (p.z - c.z) * q;
        c.y = p.y + (c.i > 1 ? 0.13 : 0);
        c.shown = n.size > 0.35;
      } else {
        c.shown = true;
        if (night && !by && (c.stay -= dt) < 0) {
          c.stay = R(8, 30);
          const p = this.#limb(c, n.flies && far(c, n) < 60 ? c : n, n.flies ? 24 : 9, e.young);
          if (p && !n.flies && random() < 0.12) Object.assign(c, { mood: 'fall', vy: 0 });
          else if (p) this.fly(c, p, true);
        }
      }
    } else if (c.mood === 'fly') {
      this.#wing(c, dt, n.flies ? 1 : 0.5);
      if (c.mood === 'sit') c.stay = R(8, 30);
    } else if (c.mood === 'fall') {
      // it spreads what wings it has, and is none the worse for it
      c.vy = max(-2.6, c.vy - 9 * dt);
      c.y += c.vy * dt;
      Object.assign(c, { fold: to(c.fold, 0, dt * 9), flap: 0.7, tip: to(c.tip, 0.5, dt * 6) });
      c.beat += dt * 30;
      const y = land.h(c.x, c.z);
      if (c.y < y) {
        const t = land.trees.about(c.x, c.z, 12).sort((p, q) => far(p, c) - far(q, c))[0];
        Object.assign(c, { y, mood: t ? 'walk' : 'sit', tree: t, flap: 0, wait: R(2, 6) });
      }
    } else if (c.mood === 'walk') {
      c.fold = to(c.fold, 1, dt * 6);
      c.tip = to(c.tip, 0.8, dt * 5);
      if ((c.wait -= dt) > 0) c.look = to(c.look, sin(this.t * 1.7), dt * 4);
      else {
        const r = land.trees.trunk(c.tree, 0.1).r + 0.12;
        c.yaw += wrap(way(c, c.tree) - c.yaw) * (1 - exp(-dt * 6));
        c.v = 0.35;
        c.step += dt * 9;
        c.bank = 0.12 * sin(c.step);
        c.x -= sin(c.yaw) * c.v * dt;
        c.z -= cos(c.yaw) * c.v * dt;
        c.y = land.h(c.x, c.z);
        if (far(c, c.tree) < r) Object.assign(c, { mood: 'climb', up: 0, a: way(c, c.tree), to: this.#top(c.tree), v: 0 }); // prettier-ignore
      }
    } else {
      // claws and beak, a pull and a rest
      const pull = sin(this.t * 5 + c.seed * 9) > 0 ? 1 : 0;
      c.up += dt * 0.3 * pull;
      const t = land.trees.trunk(c.tree, c.up);
      Object.assign(c, { x: t.x + sin(c.a) * (t.r + 0.03), y: c.tree.y + c.up, z: t.z + cos(c.a) * (t.r + 0.03), yaw: c.a, climb: true, bank: 0, tip: 1.45, flap: pull * 0.3, fold: 0.7 }); // prettier-ignore
      c.beat += dt * 26;
      if (c.up >= c.to.up) {
        c.climb = false;
        this.fly(c, c.to, true);
      }
    }
    if (c.shown !== false && d < 90) out.push(c);
  }
  #top(tree) {
    const p = this.land.trees.bough(tree, 2.2, 9) ?? { x: tree.x + 0.6, y: tree.y + 3, z: tree.z, way: 0 };
    return { ...p, up: max(0.5, p.y - tree.y - 0.3) };
  }

  #prey(b) {
    for (let i = 0; i < 6; i++) {
      const a = b.yaw + R(-1, 1),
        r = R(7, 14),
        x = b.x - sin(a) * r,
        z = b.z - cos(a) * r,
        p = { x, y: this.land.h(x, z), z };
      if (!this.land.wet?.(x, z) && !this.#blocked(b, p)) return this.beast('mouse', x, p.y, z, R(0, 6.28), { v: 0.5 }); // prettier-ignore
    }
    return null;
  }
  // Along a bend from where it sat to where it goes: a few strokes, then a long glide, and wings thrown forward to stop.
  // able: how well it can fly
  #wing(b, dt, able = 1) {
    const d = b.long,
      left = (1 - b.s) * d,
      pace = (b.sits ? cap(left * 1.7, 2.2, 7.5) : 7.5) * (0.4 + 0.6 * able);
    b.v = to(b.v, pace, dt * 1.8);
    b.s = min(1, b.s + (max(1.2, b.v) * dt) / d);
    const s = b.s,
      q = 1 - s,
      p = k => q * q * b.from[k] + 2 * q * s * b.by[k] + s * s * b.spot[k],
      x = p('x'),
      y = p('y'),
      z = p('z'),
      turn = hypot(x - b.x, z - b.z) > 1e-4 ? wrap(atan2(b.x - x, b.z - z) - b.yaw) : 0,
      climb = atan2(y - b.y, hypot(x - b.x, z - b.z) || 1e-3);
    b.yaw += turn * (1 - exp(-dt * 7));
    b.bank = to(b.bank, cap(turn * 2.2, -0.7, 0.7), dt * 3);
    Object.assign(b, { x, y, z });
    const stop = b.sits ? 1 - cap((left - 0.4) / 3.2, 0, 1) : 0;
    b.tip = to(b.tip ?? 0, cap(climb, -0.5, 0.5) * 0.7 + stop * PERCHED * 0.9, dt * 5);
    b.fold = to(b.fold, 0, dt * 6);
    b.look = to(b.look, 0, dt * 4);
    b.head = 0;
    b.low = 0;
    b.lie = 1; // the feet drawn up
    if (stop > 0.4) b.lie = 0;
    b.stroke -= dt;
    if (b.stroke < -R(1.6, 3) || climb > 0.12) b.stroke = max(b.stroke, R(0.5, 1));
    b.flap = to(b.flap ?? 0, stop > 0.1 || able < 1 ? 0.8 : b.stroke > 0 ? 0.55 : 0.03, dt * 5);
    b.beat = (b.beat ?? 0) + dt * (stop > 0.1 ? 24 : 17);
    b.rise = 0.12;
    if (s < 1) return;
    if (!b.sits) {
      b.lost = true;
      return;
    }
    if (b.prey && !b.caught) {
      b.caught = true;
      b.meal = 9;
      b.prey.v = 0;
      const spot = this.#bough(b, 5, 32);
      if (spot) this.fly(b, spot, true);
      else if (b.of) this.fly(b, this.mouth(b.of.n, -0.35), true);
      else this.fly(b, { x: b.x - sin(b.yaw) * 80, y: b.y + 16, z: b.z - cos(b.yaw) * 80 }, false);
      return;
    }
    if (b.spot.way !== undefined) b.yaw = b.spot.way;
    const { tip, put, stay } = b;
    this.sit(b);
    Object.assign(b, { tip, put, fold: 0.6 });
    if (b.of) b.stay = b.gives ? 2.2 : max(4, stay);
  }
}
