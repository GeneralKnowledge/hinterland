// Animals of the woods that nobody owns, a few at a time and only near the walker: an owl on a bough that turns its head and lets go without a sound;
// bats after sunset; squirrels that keep the trunk between themselves and whoever is there; and, seldom, a bear, which wants to be left alone.
// How they look is in bodies.js. Deer and wolves are in beasts.js. Off until a game makes one.
import { Bodies } from './bodies.js';
import { hash, smooth } from './random.js';
import { habit, begin, busy, drop, post } from './atease.js';

const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  R = (a, b) => a + (b - a) * Math.random(),
  to = (v, w, k) => v + (w - v) * (1 - Math.exp(-k)),
  far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  // the heading from a to b; forward is -z, as everywhere
  way = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
// Four colours each: back, belly or second colour, eye or muzzle, and the darkest; a bear also has teeth and a mouth.
export const COATS = {
  owl: [[0x43352a, 0x8f7a5e, 0xc8720f, 0x0e0b08], [0x544b40, 0x968a76, 0xd08a18, 0x0e0b08]], // prettier-ignore
  bat: [[0x2b211a, 0x3b2d24, 0, 0x0b0908]],
  squirrel: [[0x6e4128, 0xb9a88c, 0, 0x0b0908], [0x4a3224, 0xb0a084, 0, 0x0b0908]], // prettier-ignore
  bear: [[0x35291f, 0x41332a, 0x6b5844, 0x0c0a09, 0xc9bd9c, 0x5e2320], [0x231c17, 0x2f261f, 0x5c4b3b, 0x0c0a09, 0xc9bd9c, 0x5e2320], [0x4f3f2f, 0x5b4a38, 0x7d6852, 0x0c0a09, 0xc9bd9c, 0x5e2320]], // prettier-ignore
  mouse: [[0x54483c]],
  fish: [[0x3a4648, 0x9aa09a, 0x2c3436, 0x0a0a0a], [0x5a3a34, 0x9a8a80, 0x3a2a28, 0x0a0a0a]], // prettier-ignore
};
const MANY = { owl: 3, bat: 14, squirrel: 5, bear: 5, mouse: 2, fish: 2 },
  RANGE = 900, // a square of land that has one bear at most
  PERCHED = 1.12; // how upright an owl sits

export class Wild {
  // land: { h(x, z), dark(): 0..1, trees: a Grove or null, wet(x, z), trunks(x, z, r): [{ x, z }],
  //   bats(), squirrels(), owls(): how much there is of each just now, 0..1; den(i, j): whether a bear lives in that square of 900 m:
  //   { id, x, z, cubs, small: how big the cubs are, asleep: for the winter, and then x, y, z, yaw is the bed } or null };
  //   shore(x, z, r, n): where one can walk into water, as shore.js gives it: without it bears don't fish; runs(x, z, r): falls that salmon leap up just
  //   now, { x, y, z, yaw: the way they go }, leap(run): { t: seconds until the next one is over the edge, x, y, z }; catch(at, leap): what it has caught there,
  //   { size } or { held: a fish that somebody else draws where it is put }, or nothing; eaten(catch); without catch() one try in three is lucky;
  //   splash(x, y, z, size);
  //   roost(x, z): the cave or hollow the bats come out of, { x, y, z, yaw }, or nothing. Any of the last nine may be left out.
  // say(what, beast): something is heard. hunt, for a game where bears hurt: { fire(x, z): how far the nearest fire is, off(): not now,
  //   bite(b, n) }. onBear(what, bear): 'seen', 'warns', 'comes' or 'sleeps', each once for each time somebody bothers it.
  hunt = null;
  onBear = null;
  dead = [];
  shown = [];
  constructor(stage, uniforms, land, { coats = COATS, share = 1, say = () => {}, bodies } = {}) {
    Object.assign(this, { stage, land, say, share });
    this.bodies = bodies ?? new Bodies(stage, uniforms, coats, { many: MANY, h: land.h });
    this.owls = [];
    this.bats = [];
    this.squirrels = [];
    this.bears = new Map(); // key of the square: the bear of it, or null
    this.wait = { owl: 6, squirrel: 0, bat: 0 };
  }
  #beast(kind, x, y, z, yaw = R(0, 6.28), o = {}) {
    return { kind, x, y, z, yaw, v: 0, step: R(0, 9), low: 0, look: 0, size: R(0.92, 1.08), seed: Math.random(), coat: 0, bank: 0, wait: 0, ...o }; // prettier-ignore
  }

  // ---- for a film, or a story: one that stays until it is told otherwise. kind: 'owl', 'squirrel', 'bear', or 'bats' for a handful round a place
  put(kind, x, y, z, yaw = 0, o = {}) {
    if (kind === 'bats') {
      const l = Array.from({ length: o.many ?? 6 }, () => this.#bat({ x, y, z, r: o.r ?? 9 }));
      this.bats.push(...l);
      return l;
    }
    const b = this.#beast(kind, x, y ?? this.land.h(x, z), z, yaw, { put: true, size: 1, ...o });
    if (kind === 'owl') this.owls.push(this.#sit(b));
    else if (kind === 'squirrel')
      this.squirrels.push(Object.assign(b, { mood: 'forage', home: null, tail: 1 }));
    else this.bears.set('put' + (this.puts = (this.puts ?? 0) + 1), this.#bear(b, x, z, o.cubs ?? 0));
    return b;
  }
  // A bear does as it is told, the same each time for the same moment, so that a shot can be taken again. act: 'stand', 'walk', 'charge', 'rear',
  // 'roar', 'swipe', 'flinch' or 'fall' (from where it stands down on its side, dead); at: 0..1, how far through it. side: 1 or -1, the paw that strikes,
  // the side it turns to, or falls on; high: how far over the ground a swipe goes across, in metres, as far as it can reach. x, z, yaw: where; for 'walk' and 'charge', { from, to } instead: at runs from one
  // to the other. up 0..1: on its hind legs meanwhile. It goes back to its own ways with pose(b, null).
  pose(b, how) {
    b.posed = !!how;
    if (!how) return;
    const { act = 'stand', at = 0, from, to: end, up = 0 } = how;
    let { x = b.x, z = b.z, yaw = b.yaw } = how;
    Object.assign(b, {
      v: 0,
      bank: 0,
      wag: 0,
      low: 0.15,
      jaw: 0,
      look: 0,
      reach: null,
      up,
      step: 0,
      fall: 0,
      lie: 0,
    });
    if (from && end) {
      const d = far(from, end) * at;
      x = from.x + (end.x - from.x) * at;
      z = from.z + (end.z - from.z) * at;
      yaw = way(from, end);
      b.v = act === 'charge' ? 7.6 : 0.95;
      b.step = act === 'charge' ? d * 1.42 : d * 3.1;
      b.low = act === 'charge' ? 0.35 : 0.45;
    }
    Object.assign(b, { x, z, yaw, y: this.land.h(x, z) });
    if (act === 'rear') {
      b.up = Math.max(up, smooth(0, 0.18, at) * (1 - smooth(0.84, 1, at)));
      b.bank = 0.045 * b.up * Math.sin(at * 15);
      b.look = 0.25 * Math.sin(at * 9);
    }
    this.#act(b, act, at, how);
    b.tip = 1.2 * b.up + (b.lean ?? 0);
  }
  // The part of it that a film and the wild have in common.
  #act(b, act, at, { side = 1, high } = {}) {
    const hump = (a, c, d, e) => smooth(a, c, at) * (1 - smooth(d, e, at));
    b.lean = 0;
    if (act === 'roar') {
      const k = hump(0, 0.22, 0.72, 1);
      b.jaw = k * (0.88 + 0.12 * Math.sin(at * 60));
      b.low = 0.12 + k * 0.28; // the head goes forward
      b.look = k * 0.13 * Math.sin(at * 21);
      b.lean = -0.1 * k * (b.up ?? 0);
    } else if (act === 'swipe') {
      const lift = smooth(0, 0.32, at),
        cut = smooth(0.36, 0.56, at),
        k = lift * (1 - smooth(0.7, 1, at));
      let end = 0.8;
      if (high !== undefined) {
        // from the shoulder, which is higher the further it stands up, to a paw at that height
        const up = 1.2 * (b.up ?? 0),
          shoulder = 0.62 + 0.92 * Math.sin(up) - 0.02 * Math.cos(up);
        end = Math.acos(Math.max(-1, Math.min(1, (shoulder - high / b.size) / 0.53))) - up;
      }
      b.reach = [end + 1.3 * (1 - cut), side * (0.75 - 1.75 * cut), k, side];
      b.wag = side * (-0.22 * lift * (1 - cut) + 0.4 * cut * (1 - smooth(0.62, 1, at)));
      b.jaw = 0.55 * k;
    } else if (act === 'flinch') {
      const k = hump(0, 0.14, 0.3, 1);
      b.bank = side * 0.16 * k;
      b.wag = side * 0.2 * k;
      b.look = side * -0.7 * k;
      b.low = 0.15 + 0.35 * k;
      b.jaw = 0.4 * k;
    } else if (act === 'fall') {
      // the hind legs give way, it comes down on its forelegs, those give way too, and it rolls over
      b.up = (b.up ?? 0) * (1 - smooth(0.05, 0.45, at) ** 1.5);
      b.lie = 0.75 * smooth(0.25, 0.5, at) * (1 - smooth(0.5, 0.8, at));
      b.fall = side * (smooth(0.42, 0.8, at) ** 1.6 - 0.05 * hump(0.78, 0.84, 0.84, 0.95));
      b.low = 0.15 + 0.6 * smooth(0.1, 0.6, at);
      b.look = side * 0.35 * hump(0, 0.15, 0.3, 0.6);
      b.jaw = 0.5 * hump(0, 0.12, 0.4, 0.75) + 0.16 * smooth(0.7, 1, at);
      b.wag = side * 0.25 * smooth(0.1, 0.7, at);
    }
  }
  // An owl lets go and flies to a place. sits: whether it settles there; otherwise it flies on and is gone.
  send(owl, spot, sits = true) {
    this.#fly(owl, spot, sits);
  }
  take(b) {
    for (const k of ['owls', 'bats', 'squirrels']) this[k] = this[k].filter(q => q !== b && !(Array.isArray(b) && b.includes(q))); // prettier-ignore
    for (const [k, q] of this.bears) if (q?.b === b) this.bears.delete(k);
  }
  hide() {
    this.bodies.draw((this.shown = []));
  }

  // who: the walker { x, z }, and how fast it goes. lights: [{ x, y, z }], where bats would hunt.
  update(dt, who, speed, lights = []) {
    dt = Math.min(dt, 0.1);
    const out = [],
      dark = this.land.dark();
    this.#owls(dt, who, speed, dark, out);
    this.#bats(dt, who, dark, lights, out);
    this.#squirrels(dt, who, speed, dark, out);
    this.#bears(dt, who, speed, dark, out);
    for (const b of this.dead) {
      b.gone += dt;
      b.fall = Math.min(1, b.fall + dt * 2.2);
      if (far(b, who) < 200) out.push(b);
    }
    if (this.dead.length && (this.dead[0].gone > 900 || this.dead.length > 6)) this.dead.shift();
    this.bodies.draw(out);
    this.shown = out;
  }

  // ---- owls
  #sit(b) {
    return Object.assign(b, { mood: 'sit', tip: PERCHED, fold: 1, beat: 0, flap: 0, bank: 0, v: 0, lie: 0, turn: 0, blink: R(1, 5), hold: R(1, 3), stay: R(50, 130) }); // prettier-ignore
  }
  // A bough to sit on, from r0 to r1 away, with no trunk in the way. Trees that stand near water or a clearing are as good as any.
  #bough(at, r0, r1, from = at) {
    const { trees } = this.land,
      l = trees?.about(at.x, at.z, r1).filter(t => far(t, at) > r0) ?? [];
    for (let i = 0; i < 6 && l.length; i++) {
      const p = trees.bough(l[Math.floor(Math.random() * l.length)], 3.4, 10);
      if (p && !this.#blocked(from, p)) return p;
    }
    return null;
  }
  #blocked(a, b) {
    const d = far(a, b);
    for (let s = 3; s < d - 3; s += 4) {
      const x = a.x + ((b.x - a.x) * s) / d,
        z = a.z + ((b.z - a.z) * s) / d;
      if (this.land.trunks(x, z, 1).length) return true;
    }
    return false;
  }
  #fly(b, spot, sits) {
    const d = Math.max(1, Math.hypot(spot.x - b.x, spot.y - b.y, spot.z - b.z)),
      out = Math.min(9, d * 0.4), // it leaves the way it faces, and drops before it glides
      low = Math.min(b.y, spot.y),
      ground = this.land.h((b.x + spot.x) / 2, (b.z + spot.z) / 2) + 1.4;
    Object.assign(b, {
      mood: 'fly',
      from: { x: b.x, y: b.y, z: b.z },
      by: { x: b.x - Math.sin(b.yaw) * out + (spot.x - b.x) * 0.25, y: Math.max(ground, low - Math.min(3, d * 0.12)), z: b.z - Math.cos(b.yaw) * out + (spot.z - b.z) * 0.25 }, // prettier-ignore
      spot,
      sits,
      s: 0,
      long: d * 1.08,
      stroke: 1.2,
      fold: b.fold ?? 0,
    });
  }
  #owls(dt, who, speed, dark, out) {
    const { land, wait } = this,
      much = land.owls?.() ?? 0;
    if (!this.owls.some(b => !b.put) && much > 0 && dark > 0.45 && (wait.owl -= dt * much) < 0) {
      const spot = this.#bough(who, 9, 30);
      wait.owl = spot ? R(50, 160) : 4;
      if (spot) {
        const a = R(0, 6.28),
          b = this.#beast('owl', spot.x + Math.sin(a) * 55, spot.y + 5, spot.z + Math.cos(a) * 55, a, { coat: +(Math.random() < 0.4) }); // prettier-ignore
        this.#fly(b, spot, true);
        this.owls.push(b);
      }
    }
    for (const b of this.owls) {
      const d = far(b, who);
      if (b.mood === 'sit') {
        if ((b.hold -= dt) < 0) {
          b.hold = R(1.6, 6);
          b.turn = d < 26 && Math.random() < 0.45 ? cap(wrap(way(b, who) - b.yaw), -2.6, 2.6) : R(-2.2, 2.2);
        }
        b.look = to(b.look, b.turn, dt * 2.1);
        b.fold = to(b.fold, 1, dt * 4);
        if ((b.blink -= dt) < -0.22) b.blink = R(2.5, 8);
        b.head = +(b.blink < 0);
        b.tip = to(b.tip, PERCHED + 0.03 * Math.sin(performance.now() / 900), dt * 4);
        if (!b.put) {
          b.stay -= dt * (dark < 0.4 ? 20 : 1);
          if (d < 6.5 && speed > 0.4) b.stay = 0;
          if (b.stay < 0) {
            const prey = d > 9 && Math.random() < 0.5 && this.#prey(b),
              spot = !prey && dark > 0.4 && this.#bough(b, 18, 45);
            if (prey) {
              b.prey = prey;
              this.#fly(b, prey, true);
            } else if (spot && Math.random() < 0.7) this.#fly(b, spot, true);
            else this.#fly(b, { x: b.x + (b.x - who.x || 1) * (90 / (d || 1)), y: b.y + 14, z: b.z + (b.z - who.z) * (90 / (d || 1)) }, false); // prettier-ignore
          }
        }
      } else this.#wing(b, dt);
      if (b.prey) {
        const m = b.prey;
        if (b.caught)
          Object.assign(m, { x: b.x - Math.sin(b.yaw) * 0.02, y: b.y - 0.02, z: b.z - Math.cos(b.yaw) * 0.02 }); // prettier-ignore
        else {
          m.step += dt * 20;
          m.x -= Math.sin(m.yaw) * m.v * dt;
          m.z -= Math.cos(m.yaw) * m.v * dt;
          m.y = land.h(m.x, m.z);
        }
        if (b.caught && b.mood === 'sit' && (b.meal -= dt) < 0) b.prey = b.caught = null;
        else if (d < 40) out.push(m);
      }
      if (d < 160) out.push(b);
    }
    this.owls = this.owls.filter(b => b.put || !(b.lost || far(b, who) > 150));
  }
  #prey(b) {
    for (let i = 0; i < 6; i++) {
      const a = b.yaw + R(-1, 1),
        r = R(7, 14),
        x = b.x - Math.sin(a) * r,
        z = b.z - Math.cos(a) * r,
        p = { x, y: this.land.h(x, z), z };
      if (!this.land.wet?.(x, z) && !this.#blocked(b, p)) return this.#beast('mouse', x, p.y, z, R(0, 6.28), { v: 0.5 }); // prettier-ignore
    }
    return null;
  }
  // Along a bend from where it sat to where it goes: a few strokes, then a long glide, and wings thrown forward to stop.
  #wing(b, dt) {
    const d = b.long,
      left = (1 - b.s) * d,
      pace = b.sits ? cap(left * 1.7, 2.2, 7.5) : 7.5;
    b.v = to(b.v, pace, dt * 1.8);
    b.s = Math.min(1, b.s + (Math.max(1.2, b.v) * dt) / d);
    const s = b.s,
      q = 1 - s,
      p = k => q * q * b.from[k] + 2 * q * s * b.by[k] + s * s * b.spot[k],
      x = p('x'),
      y = p('y'),
      z = p('z'),
      turn = Math.hypot(x - b.x, z - b.z) > 1e-4 ? wrap(Math.atan2(b.x - x, b.z - z) - b.yaw) : 0,
      climb = Math.atan2(y - b.y, Math.hypot(x - b.x, z - b.z) || 1e-3);
    b.yaw += turn * (1 - Math.exp(-dt * 7));
    b.bank = to(b.bank, cap(turn * 2.2, -0.7, 0.7), dt * 3);
    Object.assign(b, { x, y, z });
    const stop = b.sits ? 1 - cap((left - 0.4) / 3.2, 0, 1) : 0;
    b.tip = to(b.tip ?? 0, cap(climb, -0.5, 0.5) * 0.7 + stop * PERCHED * 0.9, dt * 5);
    b.fold = to(b.fold, 0, dt * 6);
    b.look = to(b.look, 0, dt * 4);
    b.head = 0;
    b.lie = 1; // the feet drawn up
    if (stop > 0.4) b.lie = 0;
    b.stroke -= dt;
    if (b.stroke < -R(1.6, 3) || climb > 0.12) b.stroke = Math.max(b.stroke, R(0.5, 1));
    b.flap = to(b.flap ?? 0, stop > 0.1 ? 0.8 : b.stroke > 0 ? 0.55 : 0.03, dt * 5);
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
      if (spot) this.#fly(b, spot, true);
      else this.#fly(b, { x: b.x - Math.sin(b.yaw) * 80, y: b.y + 16, z: b.z - Math.cos(b.yaw) * 80 }, false);
      return;
    }
    if (b.spot.way !== undefined) b.yaw = b.spot.way;
    const { tip, put } = b;
    this.#sit(b);
    Object.assign(b, { tip, put, fold: 0.6 });
  }

  // ---- bats: never two seconds in one line
  #bat(home) {
    const a = R(0, 6.28);
    return this.#beast('bat', home.x + Math.sin(a) * R(2, 14), (home.y ?? this.land.h(home.x, home.z)) + R(2, 7), home.z + Math.cos(a) * R(2, 14), R(0, 6.28), { home: home.r ? home : null, vx: 0, vy: 0, vz: 0, beat: R(0, 6), v: 0, fold: 0, put: !!home.r }); // prettier-ignore
  }
  #bats(dt, who, dark, lights, out) {
    const { land } = this,
      dusk = cap((dark - 0.12) / 0.2, 0, 1) * (1 - 0.55 * cap((dark - 0.85) / 0.15, 0, 1)),
      want = Math.round((land.bats?.() ?? 0) * dusk * 8 * this.share),
      wild = this.bats.filter(b => !b.put);
    if ((this.wait.bat -= dt) < 0) {
      this.wait.bat = R(0.5, 2.5);
      if (wild.length < want) {
        const a = R(0, 6.28);
        const door = land.roost?.(who.x, who.z);
        if (door)
          this.bats.push(
            Object.assign(this.#bat(door), { x: door.x, y: door.y + 1, z: door.z, yaw: door.yaw }),
          );
        else this.bats.push(this.#bat({ x: who.x + Math.sin(a) * 38, z: who.z + Math.cos(a) * 38 }));
      } else if (wild.length > want) wild[0].off = true;
    }
    let l = null;
    for (const q of lights) if (far(q, who) < 45 && (!l || far(q, who) < far(l, who))) l = q;
    for (const b of this.bats) {
      const c = b.home ?? (l && b.seed < 0.7 ? l : who),
        r = b.home?.r ?? (l ? 9 : 15);
      if ((b.wait -= dt) < 0 || !b.goal) {
        b.wait = R(0.18, 0.85);
        const a = R(0, 6.28),
          s = r * Math.sqrt(Math.random()) + (b.off ? 200 : 0),
          x = c.x + Math.sin(a) * s,
          z = c.z + Math.cos(a) * s;
        b.goal = { x, y: land.h(x, z) + R(2.6, 7.5) + (b.off ? 12 : 0), z };
        if (Math.random() < 0.03 && far(b, who) < 14) this.say('squeak', b);
      }
      const g = b.goal,
        dx = g.x - b.x,
        dy = g.y - b.y,
        dz = g.z - b.z,
        d = Math.hypot(dx, dy, dz) || 1,
        k = 1 - Math.exp(-dt * 4.5);
      b.vx += ((dx / d) * 6.5 - b.vx) * k;
      b.vy += ((dy / d) * 4 + 1.1 * Math.sin(b.beat * 0.31) - b.vy) * k;
      b.vz += ((dz / d) * 6.5 - b.vz) * k;
      b.x += b.vx * dt;
      b.y = Math.max(land.h(b.x, b.z) + 1.9, b.y + b.vy * dt);
      b.z += b.vz * dt;
      const turn = wrap(Math.atan2(-b.vx, -b.vz) - b.yaw);
      b.yaw += turn * (1 - Math.exp(-dt * 12));
      b.bank = to(b.bank, cap(turn * 1.4, -1, 1), dt * 8);
      b.tip = cap(b.vy * 0.12, -0.6, 0.6);
      b.beat += dt * (62 + 10 * b.seed);
      b.flap = 0.85;
      b.rise = 0.15;
      if (far(b, who) < 60) out.push(b);
    }
    this.bats = this.bats.filter(b => b.put || far(b, who) < 90);
  }

  // ---- squirrels
  #squirrels(dt, who, speed, dark, out) {
    const { land } = this,
      { trees } = land,
      day = dark < 0.35,
      want = trees && day ? Math.round((land.squirrels?.() ?? 0) * 3 * Math.max(0.67, this.share)) : 0;
    if (this.squirrels.filter(b => !b.put).length < want && (this.wait.squirrel -= dt) < 0) {
      this.wait.squirrel = R(2, 9);
      const l = trees.about(who.x, who.z, 46).filter(t => far(t, who) > 17);
      if (l.length) {
        const t = l[Math.floor(Math.random() * l.length)],
          b = this.#beast('squirrel', t.x, t.y, t.z, 0, { coat: +(Math.random() < 0.3), tail: 0.3 });
        this.#climb(b, t, Math.atan2(t.x - who.x, t.z - who.z), R(3, 6));
        b.up = R(1.5, 5);
        this.squirrels.push(b);
      }
    }
    for (const b of this.squirrels) {
      const d = far(b, who),
        shy = speed > 3 ? 13 : speed > 0.4 ? 8.5 : 4;
      b.flick = Math.max(0, (b.flick ?? 0) - dt);
      if (b.tree) this.#onTrunk(b, dt, who, d, shy, day);
      else this.#onGround(b, dt, who, d, shy);
      b.wag = 0;
      if (d < 70) out.push(b);
    }
    this.squirrels = this.squirrels.filter(b => b.put || !(b.lost || far(b, who) > 75));
  }
  #climb(b, tree, a, up) {
    Object.assign(b, { tree, a, up: b.tree ? b.up : 0.05, goal: up, climb: true, hop: 0, sit: 0, low: 0, look: 0, wait: R(1, 5) }); // prettier-ignore
  }
  #onTrunk(b, dt, who, d, shy, day) {
    const { trees, h } = this.land,
      t = b.tree,
      // the far side of the trunk, seen by whoever is there: only an ear and an eye come round it
      away = Math.atan2(t.x - who.x, t.z - who.z),
      hides = d < shy * 2.2,
      off = hides ? wrap(away + 0.9 * (b.seed < 0.5 ? 1 : -1) - b.a) : 0;
    if (d < shy && b.goal < 3.5) {
      b.goal = R(3.5, 7);
      if (Math.random() < 0.5) this.say('chuck', b);
    }
    if ((b.wait -= dt) < 0) {
      b.wait = R(1.5, 6);
      b.flick = 0.5;
      if (d < 20 && Math.random() < 0.25) this.say('chuck', b);
      if (!day) b.goal = 14;
      else if (d > shy * 1.6 && Math.random() < 0.6) b.goal = Math.random() < 0.6 ? 0 : R(1, 6);
    }
    const run = 2.6,
      dy = b.goal - b.up,
      vy = Math.abs(dy) > 0.04 ? Math.sign(dy) * run : 0,
      va = Math.abs(off) > 0.25 ? Math.sign(off) * 1.6 : 0,
      c = trees.trunk(t, b.up);
    b.up += Math.abs(vy * dt) > Math.abs(dy) ? dy : vy * dt;
    b.a += (va * dt) / Math.max(0.15, c.r);
    b.v = Math.hypot(vy, va);
    b.step += dt * b.v * 14;
    if (b.v) b.swing = b.swing + wrap(Math.atan2(-va, vy) - b.swing) * (1 - Math.exp(-dt * 12)) || 0;
    Object.assign(b, { x: c.x + Math.sin(b.a) * (c.r + 0.01), y: t.y + b.up, z: c.z + Math.cos(b.a) * (c.r + 0.01), yaw: b.a, tip: 1.5708 }); // prettier-ignore
    b.tail = to(b.tail, 0.12 + (b.flick ? 0.5 * Math.abs(Math.sin(b.flick * 26)) : 0), dt * 20);
    if (b.up > 12) b.lost = !b.put;
    if (b.up <= 0.02 && b.goal === 0) {
      Object.assign(b, { tree: null, home: t, climb: false, tip: 0, swing: 0, yaw: b.a + Math.PI, mood: 'forage', wait: 0.3, spot: null }); // prettier-ignore
      b.y = h(b.x, b.z);
    }
  }
  #onGround(b, dt, who, d, shy) {
    const { land } = this,
      { trees } = land;
    if (b.mood !== 'dash' && !b.calm && (d < shy || land.dark() > 0.4) && trees) {
      const t = trees.about(b.x, b.z, 14).sort((p, q) => far(p, b) - 0.6 * far(p, who) - far(q, b) + 0.6 * far(q, who))[0]; // prettier-ignore
      if (t) {
        b.mood = 'dash';
        b.home = t;
      }
    }
    let v = 0,
      to_ = b.yaw,
      sit = 0;
    if (b.mood === 'dash') {
      const c = trees.trunk(b.home, 0);
      v = 4.6;
      to_ = way(b, b.home);
      if (far(b, b.home) < c.r + 0.16) {
        b.swing = 0;
        this.#climb(b, b.home, way(b, b.home), R(3.5, 7));
        return;
      }
    } else if (b.spot) {
      v = 1.9;
      to_ = way(b, b.spot);
      if (far(b, b.spot) < 0.25 || (b.wait -= dt) < 0) {
        b.spot = null;
        b.wait = R(0.7, 5);
        b.eats = Math.random() < 0.6;
      }
    } else if ((b.wait -= dt) < 0) {
      b.flick = 0.4;
      const c = b.home ?? b;
      if (b.home && Math.random() < 0.12) b.spot = b.home;
      else b.spot = { x: c.x + R(-5, 5), z: c.z + R(-5, 5) };
      if (land.wet?.(b.spot.x, b.spot.z)) b.spot = null;
      b.wait = 5;
    } else sit = b.eats ? 1 : 0;
    // it goes in short bounds, and stands dead still between them
    const bound = v && b.mood !== 'dash' ? +(Math.sin(b.step * 0.21 + b.seed * 6) > -0.35) : 1;
    b.v = to(b.v, v * bound, dt * 14);
    b.yaw += wrap(to_ - b.yaw) * (1 - Math.exp(-dt * 9));
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    b.y = land.h(b.x, b.z);
    b.step += dt * (v ? 13 : 3);
    b.hop = b.v > 0.4 ? 0.055 * Math.abs(Math.sin(b.step)) : 0;
    b.sit = to(b.sit ?? 0, sit, dt * 9);
    b.tip = 0.95 * b.sit + (b.hop ? 0.25 * Math.cos(b.step) : 0);
    b.low = sit ? 0.25 + 0.1 * Math.sin(performance.now() / 45) : v ? 0 : 0.8;
    b.tail = to(
      b.tail,
      b.v > 0.4 ? 0.25 : 1 - (b.flick ? 0.4 * Math.abs(Math.sin(b.flick * 24)) : 0),
      dt * 12,
    );
  }

  // ---- bears
  // As they are: alone but for a mother with her young, abroad at dusk and dawn and lying up in cover by day, asleep from the start of winter to
  // its end. They go away from people if they can. Nearly every charge is a bluff that ends a few steps off; one that has been hurt, or has young
  // behind it, may mean it, and then it is over when whoever it was is down or gone.
  // https://www.euronatur.org/fileadmin/docs/arten/Baer/LEAFLET-How-to-behave-in-bear-areas-ENGLISH.pdf
  #bear(b, x, z, cubs, small = 0.4) {
    Object.assign(b, { mood: 'roam', t: 0, hp: 2.8, up: 0, home: { x, z }, yaw: b.yaw });
    const kids = Array.from({ length: cubs }, (_, i) => this.#beast('bear', x + 2 + i, this.land.h(x + 2 + i, z + 1), z + 1, 0, { size: small + 0.05 * i, coat: b.coat, cub: true, hp: 0.5, mum: b })); // prettier-ignore
    return { b, kids };
  }
  #bears(dt, who, speed, dark, out) {
    const { land } = this,
      ci = Math.floor(who.x / RANGE),
      cj = Math.floor(who.z / RANGE);
    if (land.den && (this.ci !== ci || this.cj !== cj)) {
      this.ci = ci;
      this.cj = cj;
      for (let i = ci - 1; i <= ci + 1; i++)
        for (let j = cj - 1; j <= cj + 1; j++) {
          const k = i + ',' + j;
          if (this.bears.has(k)) continue;
          const d = land.den(i, j);
          this.bears.set(k, d && this.#bear(this.#beast('bear', d.x, land.h(d.x, d.z), d.z, 6.28 * hash(i, j, 971), { id: d.id, size: 0.92 + 0.2 * hash(i, j, 972), coat: Math.floor(3 * hash(i, j, 973)) }), d.x, d.z, d.cubs ?? 0, d.small)); // prettier-ignore
          if (d?.asleep) this.#bed(this.bears.get(k), d);
        }
      for (const k of this.bears.keys()) {
        const [i, j] = k.split(',').map(Number);
        if (Math.abs(i - ci) > 2 || Math.abs(j - cj) > 2) this.bears.delete(k);
      }
    }
    this.near = 1e9;
    this.time = (this.time ?? 0) + dt;
    for (const e of this.bears.values()) {
      if (!e) continue;
      const { b, kids } = e,
        d = far(b, who);
      if (d > 300 && !b.put) continue;
      if (!b.fall || b.posed) {
        this.near = Math.min(this.near, d);
        b.since ??= this.time;
        if (!b.posed) this.#mind(e, dt, who, d, speed);
        if (d < 260) out.push(b);
        if (b.catch && d < 120) {
          const f = this.#held(b);
          if (b.catch.held)
            Object.assign(b.catch.held, {
              x: f.x,
              y: f.y,
              z: f.z,
              yaw: f.yaw,
              roll: b.fish?.stage === 'eat' ? 1.4 : 0.3,
            });
          else out.push(f);
        }
      }
      for (const [i, c] of kids.entries()) {
        // cubs keep near her, play a little, and run when she is cross
        if (c.asleep) {
          if (d < 200) out.push(c);
          continue;
        }
        c.lie ??= 0;
        const m = b.fall ? null : b,
          g = far(c, b);
        let v = 0,
          to_ = c.yaw,
          how = null;
        if (!m || b.mood === 'charge' || b.mood === 'warn') {
          to_ = way(c, who) + Math.PI + 0.4 * (i ? 1 : -1);
          v = far(c, who) < 40 ? 5 : 0;
        } else if (m.fish && m.fish.stage !== 'go' && m.fish.stage !== 'eat' && far(c, m.fish.bank) < 6) {
          // she is in the water: they wait on the bank, and cannot keep still
          how = habit(c, dt, {
            way: 'bear',
            mood: 'young',
            mates: kids,
            home: { ...m.fish.bank, r: 2.5 },
            walk: 0.9,
          });
        } else if (g > 5) {
          drop(c);
          to_ = way(c, b) + 0.25 * Math.sin(this.time * 1.4 + i * 2);
          v = Math.min(6, 0.8 + (g - 3) * 0.7);
        } else
          how = habit(c, dt, {
            way: 'bear',
            mood: b.rest ? 'rest' : 'young',
            mates: [b, ...kids],
            home: { x: b.x, z: b.z, r: 3.2 },
            walk: 0.9,
          });
        if (how) {
          ({ v, yaw: to_ } = how);
          c.rears = c.doing === 'look' && c.seed > 0.4; // up on its hind legs, to see
          c.lie = to(c.lie, how.lie, dt * 2);
          if (c.lie > 0.3) v = 0;
        }
        c.look = to(c.look ?? 0, how?.look ?? 0, dt * 5);
        c.up = to(c.up ?? 0, !v && c.rears ? 1 : how?.tip ? 0.45 : 0, dt * 4);
        this.#go(c, dt, v, to_, how?.low ?? 0.2);
        c.hop = how?.hop ?? 0;
        if (how?.bank) c.bank = how.bank;
        if (d < 200) out.push(c);
      }
    }
  }
  #bed({ b, kids }, d) {
    Object.assign(b, { asleep: true, y: d.y ?? b.y, yaw: d.yaw ?? b.yaw, lie: 1 });
    kids.forEach((c, i) =>
      Object.assign(c, { asleep: true, x: b.x + 0.5 + 0.3 * i, y: b.y, z: b.z + 0.5, lie: 1 }),
    );
  }
  // Whether a bear is asleep in that place just now.
  sleeper(p) {
    return [...this.bears.values()].some(e => e?.b.asleep && far(e.b, p) < (p.r ?? 2) + 2);
  }
  // true as long as it goes on sleeping. It hears somebody come in, and it is slow to get up.
  #sleeps({ b, kids }, d, speed) {
    if (d < (speed > 0.4 ? 9 : 5) && !b.stirs) {
      b.stirs = true;
      this.say('huff', b);
      this.onBear?.('sleeps', b);
    }
    if (d > 20) b.stirs = false;
    if (d > 2.4 && !(b.hurt > 0)) return true;
    for (const c of [b, ...kids]) c.asleep = false;
    return false;
  }
  #mind(e, dt, who, d, speed) {
    const { b, kids } = e,
      young = kids.some(c => !c.fall),
      { hunt } = this,
      cub = Math.min(1e9, ...kids.map(c => far(c, who))),
      safe = !hunt || hunt.off?.() || hunt.fire(who.x, who.z) < 9,
      close = Math.min(d, cub * 0.55), // to come near a cub is to come nearer than you are
      angry = b.hurt > 0;
    if (b.asleep && this.#sleeps(e, d, speed)) return;
    b.t -= dt;
    b.hurt = Math.max(0, (b.hurt ?? 0) - dt);
    let v = 0,
      to_ = b.yaw,
      low = 0.2,
      up = 0,
      how = null,
      wades = false;
    const mood = (m, t) => {
      b.mood = m;
      b.t = t;
    };
    if (b.calm) b.mood = 'roam';
    else if (b.mood === 'roam' && close < (speed > 3 ? 46 : speed > 0.4 ? 32 : 18) * (b.rest ? 0.65 : 1)) {
      b.rest = false;
      mood('look', young ? R(5, 8) : R(2.5, 4.5)); // she waits for them to be off first
      this.say('huff', b);
      this.onBear?.('seen', b);
    }
    if (angry && b.mood !== 'charge' && b.mood !== 'leave' && !safe) mood('charge', 7);
    if (b.fish && b.mood !== 'roam') {
      b.fish = null; // that can wait
      this.#eaten(b);
      b.fished = this.time + 200;
    }
    if (b.mood === 'roam' && this.#hungry(b)) [v, to_, low, up, wades] = this.#fishes(b, dt);
    else if (b.mood === 'roam') {
      if ((b.wait -= dt) < 0 && (b.rest = !b.rest && this.land.dark() < 0.05 && Math.random() < 0.6)) {
        b.wait = R(60, 180);
        b.goal = null;
      } else if (b.wait < 0) {
        b.goal = b.goal ? null : { x: b.home.x + R(-60, 60), z: b.home.z + R(-60, 60) };
        if (b.goal && !this.#dry(b, b.goal)) b.goal = null;
        b.wait = b.goal ? 40 : R(6, 20);
      }
      if (b.goal) {
        v = 0.95;
        to_ = way(b, b.goal);
        low = 0.45;
        if (far(b, b.goal) < 2 || !this.#dry(b, b.goal, 3)) b.goal = null;
      } else if (!b.fish) {
        how = habit(b, dt, {
          way: 'bear',
          mood: b.rest ? 'rest' : 'graze',
          mates: kids,
          trunk: post(b, dt, this.land.trunks),
          walk: 0.7,
        });
        ({ low, v, yaw: to_ } = how);
        if (v && !this.#dry(b, { x: b.x - Math.sin(to_) * 4, z: b.z - Math.cos(to_) * 4 }))
          [v, b.bent] = [0, b.yaw + 2];
        if (b.rest) v = 0;
        if (how.tip) up = 0.35;
      }
    } else if (b.mood === 'look') {
      // up on its hind legs, to see and smell who that is
      up = 1;
      to_ = way(b, who);
      if (close < (young ? 16 : 11)) {
        mood('warn', 2.2);
        this.say('roar', b);
        this.onBear?.('warns', b);
      } else if (b.t < 0) mood('leave', 14);
    } else if (b.mood === 'warn') {
      to_ = way(b, who);
      low = 0.55;
      v = b.t > 1.4 ? 3.5 : 0; // two steps that are meant to be seen
      if (b.t < 0) {
        if (close < (young ? 13 : 9) && !safe) {
          mood('charge', 7);
          b.bluff = Math.random() < (young ? 0.4 : 0.8);
          b.blows = 0;
          this.onBear?.('comes', b);
        } else mood('leave', 12);
      }
    } else if (b.mood === 'charge') {
      to_ = way(b, who);
      v = b.off > 0 ? 0 : 7.6;
      b.off = Math.max(0, (b.off ?? 0) - dt);
      up = b.off > 0.9 ? 0.7 : 0;
      low = 0.35;
      if (d < 1.9 && !b.off) {
        b.off = 1.7;
        this.say('roar', b);
        if (!safe) hunt.bite(b, R(0.24, 0.36));
        if ((b.blows = (b.blows ?? 0) + 1) > (young ? 1 : 0) && !angry) b.t = Math.min(b.t, 1.2);
      } else if (b.bluff && !angry && d < 5) {
        this.say('roar', b);
        mood('leave', 14);
      }
      if (safe || b.t < 0 || d > 34) mood('leave', 14);
    } else {
      to_ = way(b, who) + Math.PI + 0.35 * Math.sin(b.seed * 9);
      v = angry || d < (young ? 14 : 25) ? 5.5 : young ? 1.2 : 1.7;
      if (close < 7 && b.t < 10 && !safe) mood('warn', 1.6);
      if (b.t < 0) {
        mood('roam', 0);
        b.home = { x: b.x, z: b.z };
        b.goal = null;
      }
    }
    b.up = to(b.up, up, dt * 3.2);
    if (b.mood !== 'roam') drop(b);
    b.lie = to(b.lie ?? 0, b.fish?.stage === 'eat' ? 0.8 : +(b.mood === 'roam' && !!b.rest), dt * 1.2);
    this.#go(b, dt, v, to_, low, wades);
    b.hop = b.fish?.hop ?? 0;
    if (how?.bank) b.bank = how.bank;
    b.jaw = to(b.jaw ?? 0, 0, dt * 6);
    Object.assign(b, { reach: null, wag: 0, look: to(b.look, how?.look ?? b.fish?.look ?? 0, dt * 4) });
    if (b.start > 0) this.#act(b, 'flinch', 1 - (b.start = Math.max(0, b.start - dt / 0.6)));
    else if (b.mood === 'warn') this.#act(b, 'roar', cap(1 - b.t / 2.2, 0, 1));
    else if (b.off > 0.7) this.#act(b, 'swipe', 1.7 - b.off);
    else b.lean = 0;
    b.tip = 1.2 * b.up + b.lean;
  }
  // ---- fishing. Early and late, and all day while the salmon come up, it goes down to the water, walks in to its knees, stands, and looks. Then the forepaws come
  // down with all of it behind them, and mostly there is nothing under them. What it gets it carries to the bank, and eats lying down with the fish between its paws.
  #hungry(b) {
    const { land } = this;
    if (b.fish) return true;
    if (!land.shore || b.put || this.time < (b.fished ?? 0)) return false;
    const dark = land.dark();
    const run = land.runs?.(b.x, b.z, 240)[0];
    if (b.rest && !run) return false; // nobody sleeps while the salmon run
    if (!(run || (dark > 0.02 && dark < 0.85) || b.fishes)) return false;
    b.fished = this.time + 120;
    const early = this.time - (b.since ?? -99) < 4; // new here: it has been at it for a while
    const at = (run && this.#brink(run)) || land.shore(b.x, b.z, 240, 3)?.find(p => this.#ford(p));
    if (!at) return false;
    const bank = at.bank ?? { x: at.x + Math.sin(at.yaw) * 2.5, z: at.z + Math.cos(at.yaw) * 2.5 };
    b.fish = { stage: 'go', t: 0, bank, at, run: at.run, got: 0, tries: 0 };
    b.goal = null;
    if (early) {
      Object.assign(b, { x: at.in.x, z: at.in.z, yaw: at.yaw });
      b.y = this.land.h(b.x, b.z);
      b.fish.stage = 'in';
      for (const e of this.bears.values())
        if (e?.b === b)
          e.kids.forEach((c, i) => {
            Object.assign(c, { x: bank.x + i, z: bank.z + 0.5 * i });
            c.y = this.land.h(c.x, c.z);
          });
    }
    return true;
  }
  // How deep it is there for it, and the first place out from the bank where it comes up to its knees.
  #deep(x, z) {
    return this.land.deep?.(x, z) ?? 0;
  }
  // Which way it stands best: all four feet in the water, none of them deep, and rather not as before.
  #along(b) {
    let best = b.yaw,
      most = -1e9;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * 6.2832 + b.seed,
        [q, w] = [1.3, -0.9].map(d => this.#deep(b.x - Math.sin(a) * d, b.z - Math.cos(a) * d)),
        k = -Math.abs(Math.max(q, -0.5) - 0.45) - 1.3 * Math.abs(Math.max(w, -0.5) - 0.36) + R(0, 0.25);
      if (k > most) [most, best] = [k, a];
    }
    return best;
  }
  // Over a fall, looking down it: there they come to it.
  #brink(run) {
    const s = Math.sin(run.yaw),
      c = Math.cos(run.yaw),
      at = { x: run.x - s * 1.5, z: run.z - c * 1.5, yaw: run.yaw, run };
    for (const e of [1, -1])
      for (let d = 1.5; d < 9; d += 0.5) {
        const x = at.x + c * d * e,
          z = at.z - s * d * e;
        if (this.#deep(x, z) < -0.1)
          return Object.assign(at, { in: at, bank: { x: x + c * e * 1.6, z: z - s * e * 1.6 } });
      }
    return null;
  }
  #ford(p) {
    for (let d = 0.5; d < 9; d += 0.4) {
      const x = p.x - Math.sin(p.yaw) * d,
        z = p.z - Math.cos(p.yaw) * d,
        w = this.#deep(x, z);
      if (w > 0.95) return null; // it falls off too steeply
      if (w > 0.4) return (p.in = { x, z });
    }
    return null;
  }
  // [how fast, which way, head down, up on its hind legs, may go into water]
  #fishes(b, dt) {
    const F = b.fish,
      { land } = this,
      next = s => Object.assign(F, { stage: s, t: 0, hop: 0 });
    F.t += dt;
    F.look = 0;
    if (F.stage === 'go') {
      busy(b, 'walk', dt);
      if (far(b, F.at) < 1.2) next('in');
      if (F.t > 260) {
        b.fish = null;
        b.fished = this.time + 300;
      }
      const wet = far(b, F.at) < 9;
      return [1.15, way(b, F.at), 0.4, 0, wet];
    }
    if (F.stage === 'in') {
      busy(b, 'wade', dt);
      if (far(b, F.at.in) < 0.5 || F.t > 25) {
        next('look');
        F.wait = R(3.5, 13);
        F.face = way(b, F.at.in) || b.yaw;
        F.turn = this.#along(b);
      }
      return [0.6, way(b, F.at.in), 0.45, 0, true];
    }
    if (F.stage === 'look') {
      busy(b, 'fish', dt, F.wait);
      const leap = F.run && land.leap(F.run);
      F.look = 0.45 * Math.sin(F.t * 0.9 + b.seed * 9) + 0.12 * Math.sin(F.t * 2.7);
      if (leap) {
        // where they leap by, it only has to be there in time
        F.turn = way(b, leap);
        F.leap = leap;
        if (leap.t < 0.3) return (next('snap'), [0, F.turn, -0.1, 0.25, true]);
        return [0, F.turn, 0.1, 0, true];
      }
      if (F.run) {
        F.turn = F.run.yaw + Math.PI;
        if (F.t < 40) return [0, F.turn, 0.35, 0, true];
        F.run = null; // no more of them come
      }
      // a step or two to a better place, never deeper than its belly
      let v = Math.sin(F.t * 0.7 + b.seed * 12) > 0.72 ? 0.35 : 0;
      const x = b.x - Math.sin(b.yaw) * 1.1,
        z = b.z - Math.cos(b.yaw) * 1.1,
        w = this.#deep(x, z);
      if (v && (w > 0.7 || w < 0.2)) {
        v = 0;
        F.turn = this.#along(b);
      }
      if (F.t > F.wait) {
        next('pounce');
        land.splash?.(b.x - Math.sin(b.yaw) * 1.2, land.h(x, z) + w, b.z - Math.cos(b.yaw) * 1.2, 0.4);
      }
      return [v, F.turn, 0.78, 0, true];
    }
    if (F.stage === 'pounce' || F.stage === 'snap') {
      busy(b, 'pounce', dt, 1);
      const up = F.t < 0.32,
        T = F.stage === 'snap' ? 0.9 : 1.7;
      if (!up && !F.hit) {
        F.hit = true;
        F.tries++;
        const x = b.x - Math.sin(b.yaw) * 1.3 * b.size,
          z = b.z - Math.cos(b.yaw) * 1.3 * b.size;
        if (F.stage === 'pounce') {
          land.splash?.(x, land.h(x, z) + this.#deep(x, z), z, 1);
          this.say('splash', b);
        }
        b.catch = land.catch
          ? land.catch({ x, z }, F.stage === 'snap' ? F.leap : null)
          : Math.random() < 0.34
            ? { size: R(4.4, 6.5) }
            : null;
      }
      if (F.t > T) {
        F.hit = false;
        if (b.catch) next('out');
        else {
          next(F.tries > 9 || (F.tries > 5 && Math.random() < 0.3) ? 'done' : 'look');
          F.wait = R(3, 12);
          F.turn = this.#along(b);
          begin(b, 'shake');
        }
      }
      F.hop = up ? 0.22 * Math.sin((F.t / 0.32) * 3.14) : 0;
      return [up ? 1.6 : 0, b.yaw, up ? 0.1 : F.t < 1 ? 1 : 0.6, up ? 0.38 : 0, true];
    }
    if (F.stage === 'out') {
      busy(b, 'wade', dt);
      if (far(b, F.bank) < 0.9 || F.t > 30) next('eat');
      return [0.8, way(b, F.bank), 0.15, 0, true];
    }
    if (F.stage === 'eat') {
      busy(b, 'eat', dt, 20);
      F.look = 0.15 * Math.sin(F.t * 2.1);
      if (F.t > 14 + 9 * b.seed) {
        this.#eaten(b);
        F.got++;
        next(F.got > 1 + 2 * b.seed ? 'done' : 'in');
      }
      return [0, b.yaw, F.t < 1.5 ? 0.5 : 0.92 + 0.08 * Math.sin(F.t * 5), 0, true];
    }
    // enough: it shakes the water off and goes back up into the wood
    b.fish = null;
    b.fished = this.time + (F.got ? 900 : 300);
    b.goal = { ...b.home };
    b.wait = 90;
    begin(b, 'shake');
    return [0, b.yaw, 0.2, 0, true];
  }
  #eaten(b) {
    if (b.catch) this.land.eaten?.(b.catch);
    b.catch = null;
  }
  // What it has in its mouth, or between its paws.
  #held(b) {
    const eats = b.fish?.stage === 'eat',
      l = 1.22 * b.size,
      c = b.catch;
    return Object.assign((c.item ??= { kind: 'fish', v: 0, step: 0, low: 0, seed: 0.3, coat: Math.random() < 0.4 ? 1 : 0, bank: 0 }), { size: c.size ?? 5, x: b.x - Math.sin(b.yaw) * l, z: b.z - Math.cos(b.yaw) * l, y: b.y + (eats ? 0.12 : 0.62 * b.size), yaw: b.yaw + 1.57, step: (c.item.step ?? 0) + (eats ? 0 : 0.35) }); // prettier-ignore
  }
  // Whether it can walk from a towards b, for as far as `most` metres, without coming where land.wet says it would rather not go. Once it stands in such
  // a place itself, any way out will do.
  #dry(a, b, most = 1e9) {
    const { wet } = this.land,
      d = far(a, b);
    if (!wet || wet(a.x, a.z)) return !wet?.(b.x, b.z);
    for (let s = 1.5; s < Math.min(d, most) + 1.5; s += 1.5) {
      const k = Math.min(1, s / d);
      if (wet(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)) return false;
    }
    return true;
  }
  #go(b, dt, v, to_, low, wades = false) {
    const { land } = this;
    if (v && (b.see = (b.see ?? 0) - dt) < 0) {
      b.see = 0.15;
      let turn = 0;
      for (const t of land.trunks(
        b.x - Math.sin(b.yaw) * 2.6,
        b.z - Math.cos(b.yaw) * 2.6,
        v > 3 ? 3.4 : 1.9,
      )) {
        const a = wrap(way(b, t) - b.yaw);
        if (Math.abs(a) < 1.3) turn -= Math.sign(a || 1) * (1.3 - Math.abs(a)) * 0.9;
      }
      if (!wades && land.wet?.(b.x - Math.sin(b.yaw) * 4, b.z - Math.cos(b.yaw) * 4)) turn += 1.4;
      b.turn = cap(turn, -1.4, 1.4);
    }
    const off = wrap(to_ + (v ? (b.turn ?? 0) : 0) - b.yaw);
    b.yaw += off * (1 - Math.exp(-dt * (v > 3 ? 4 : v ? 1.8 : 2.4)));
    b.bank = to(b.bank, v > 3 ? -off * 0.15 : 0, dt * 4);
    b.v = to(b.v, v * (1 - 0.9 * (b.up ?? 0)), dt * 2.4);
    b.x -= Math.sin(b.yaw) * b.v * dt;
    b.z -= Math.cos(b.yaw) * b.v * dt;
    b.y = to(b.y, land.h(b.x, b.z), dt * 14);
    b.low = to(b.low, low, dt * 2.5);
    b.tip = 1.2 * (b.up ?? 0);
    b.step += dt * (b.v < 3 ? b.v * (b.cub ? 6.5 : 3.1) : (b.cub ? 14 : 8.5) + b.v * 0.3);
  }

  // ---- being hit. As in beasts.js; only bears and squirrels can be.
  marks(st, r) {
    if (!this.hunt) return [];
    return this.shown
      .filter(b => !b.fall && (b.kind === 'bear' || b.kind === 'squirrel') && far(b, st) < r)
      .map(b => ({ of: this, id: b, x: b.x, y: b.y, z: b.z, high: b.kind === 'bear' ? 0.85 * b.size : 0.08, foe: b.mood === 'charge' || b.mood === 'warn', prey: true })); // prettier-ignore
  }
  struck(st, yaw, reach, hurt, mark) {
    if (!this.hunt) return null;
    let who = null,
      best = reach + 0.7;
    for (const b of this.shown) {
      if (b.fall || (b.kind !== 'bear' && b.kind !== 'squirrel') || (mark && mark.id !== b)) continue;
      const d = far(b, st),
        a = Math.abs(wrap(way(st, b) - yaw));
      if (d < best && (mark || a < 0.95 || d < 1)) {
        best = d;
        who = b;
      }
    }
    if (!who) return null;
    who.hp = (who.hp ?? 0.1) - hurt;
    const bear = who.mum ?? who;
    if (bear.kind === 'bear') {
      bear.hurt = 9;
      bear.start = 1;
      this.say('roar', bear);
      if (bear.hp < 0.8 && bear.mood !== 'leave') Object.assign(bear, { mood: 'leave', t: 20 });
    }
    if (who.hp <= 0) this.kill(who);
    return who;
  }
  kill(b) {
    Object.assign(b, { fall: 0.01, gone: 0, v: 0, up: 0, tip: 0, hop: 0, climb: false, meat: b.kind === 'squirrel' ? 1 : b.cub ? 4 : 14 }); // prettier-ignore
    b.y = this.land.h(b.x, b.z);
    b.tree = null;
    this.squirrels = this.squirrels.filter(q => q !== b);
    for (const e of this.bears.values()) if (e) e.kids = e.kids.filter(c => c !== b);
    this.dead.push(b);
    if (b.kind === 'bear' && !b.cub) this.onBear?.('dead', b);
  }
}
