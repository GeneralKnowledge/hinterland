// Many people fighting: a shield wall that keeps its order, a crowd that runs at it, loses heart and breaks; and what is left lying there afterwards.
// Everybody in it follows the same rules. Those near whoever looks on are entries of People.fray, whose blows really meet a shield or a neck (brawl.js and
// solid.js); for the others `guess` says what a blow met, from who faces where and who has what up. No drawing is done here (battlefield.js does that), so
// that a whole battle can be fought in a test.
//
// What wins is not written anywhere. A wall holds because only so many can get at it, because whoever stands beside one covers one, and because a fresh
// man steps up when the one in front is tired. Get behind it, thin it out or tire it, and it goes.
//
// How it ends for somebody is one of: 'hurt', lying there alive, who may bleed to death, be finished off, or be carried away; 'dead'; or 'gone', who ran.
import { GEAR, WEAR } from './crowd.js';
import { armed, biting, through } from './brawl.js';
import { tread } from './tread.js';
import { Line, Volleys, clash } from './charge.js';

import { Relief } from './respite.js';
import { Plight, headOf, howOf, near, turns } from './plight.js';
const wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  // so that the same battle can be fought twice
  luck = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  },
  // where a blow that nobody stopped goes: [part, how often, how high]
  PLACES = [
    ['chest', 0.36, 1.25],
    ['arm', 0.18, 1.2],
    ['belly', 0.14, 1.0],
    ['leg', 0.16, 0.5],
    ['head', 0.11, 1.62],
    ['neck', 0.05, 1.5],
  ],
  APART = 0.78, // metres from one to the next in a wall
  DEEP = 0.95, // and from one rank to the next
  SHIELDS = 1.15, // between the front of one wall and the front of another, shield against shield
  CELL = 1.6,
  SHARP = 3.1, // how much worse iron is here than where people only beat each other down
  BOARDS = WEAR.shield | WEAR.tall,
  FAR = 95; // whoever has run so far has got away

export class Wall {
  // Soldiers who have learnt to stand together. yaw: which way they face; loose: 0 to 1, how badly they keep their places.
  constructor(battle, men, { x, z, yaw, ranks = 0, loose = 0, goes = true, pace = 1.15, stagger = 0 }) {
    Object.assign(this, {
      battle,
      men,
      x,
      z,
      yaw,
      ranks,
      loose,
      goes,
      speed: pace, // metres a second, while there is nobody before them
      stagger, // every other rank so far to the side, so that long spears go between those in front
      ring: false,
      calm: 0,
      look: 0,
      pace: 0,
      // (known before the first look round, since the first step may take no time at all)
      to: null,
      least: 1e9,
      close: 0,
    });
    for (const m of men) m.wall = this;
    this.places();
  }
  get up() {
    return this.men.filter(m => m.mode === 'fight');
  }
  // Where each of n stands: [to the right, back, turned], the front first.
  #shape(n) {
    const l = [];
    if (this.ring) {
      const outer = n < 14 ? n : Math.ceil(n * 0.62),
        rows = [outer, n - outer];
      rows.forEach((k, j) => {
        const r = Math.max(0.6, (outer * APART) / 6.283 - j * DEEP);
        for (let i = 0; i < k; i++) {
          const a = ((i + j * 0.5) / k) * 6.283;
          l.push([-Math.sin(a) * r, -Math.cos(a) * r, a, j]);
        }
      });
      return l;
    }
    const ranks = this.ranks || (n < 7 ? 1 : n < 28 ? 2 : 3),
      files = Math.ceil(n / ranks);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / files),
        k = row === ranks - 1 || (row + 1) * files > n ? n - row * files : files,
        // the last rank stands in the middle if it is short; the ends of the first turn a little outwards
        at = (i % files) - (k - 1) / 2,
        end = row === 0 && k > 3 ? Math.max(0, Math.abs(at) - (k - 1) / 2 + 1) : 0;
      l.push([
        at * APART + this.stagger * (row % 2),
        row * DEEP + 0.22 * end,
        -Math.sign(at) * 0.45 * end,
        row,
      ]);
    }
    return l;
  }
  // Everybody to the nearest place that is free, the front filled first and by whoever has breath.
  places() {
    const left = this.up,
      c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    this.count = left.length;
    this.slots = this.#shape(left.length).map(([x, z, turn, row]) => {
      let best = 0,
        least = 1e9;
      const X = this.x + c * x + s * z,
        Z = this.z - s * x + c * z;
      left.forEach((m, i) => {
        const d = Math.hypot(m.x - X, m.z - Z) + (row ? 0 : 2 * (1 - m.breath));
        if (d < least) {
          least = d;
          best = i;
        }
      });
      const m = left.splice(best, 1)[0];
      return (m.post = { x: X, z: Z, yaw: 0, off: [x, z, turn], row, m });
    });
    this.#set();
  }
  #set() {
    const c = Math.cos(this.yaw),
      s = Math.sin(this.yaw);
    for (const p of this.slots) {
      const [x, z, turn] = p.off;
      p.x = this.x + c * x + s * z;
      p.z = this.z - s * x + c * z;
      p.yaw = this.yaw + turn;
    }
  }
  // Whether two of them stand side by side, so that a shield covers more than its owner.
  beside(m) {
    const p = m.post;
    if (!p) return [];
    return this.slots
      .filter(q => q !== p && q.row === p.row && q.m.mode === 'fight' && D(q.m, m) < 1.15)
      .map(q => q.m);
  }
  update(dt) {
    const { battle } = this,
      men = this.up;
    // nobody closes up in the first moments after something has gone through them (engines.js)
    if (men.length !== this.count && !(battle.t < this.stunned)) this.places();
    if (men.length < 2) {
      // nobody left to stand beside
      for (const m of men) m.wall = m.post = null;
      this.slots = [];
      return;
    }
    if ((this.look -= dt) < 0) {
      this.look = 0.35;
      const foes = battle.men.filter(m => m.side !== men[0].side && m.mode === 'fight');
      let behind = 0,
        close = 0,
        n = 0,
        ax = 0,
        az = 0,
        least = 1e9;
      const R = 3.5 + men.length * 0.09;
      for (const f of foes) {
        const d = D(f, this),
          a = Math.abs(wrap(Math.atan2(this.x - f.x, this.z - f.z) - this.yaw)),
          w = 1 / (4 + d * d);
        ax += (f.x - this.x) * w;
        az += (f.z - this.z) * w;
        n += w;
        least = Math.min(least, d);
        if (d < R + 2.5) {
          close++;
          if (a > 1.75) behind++;
        }
      }
      this.least = least;
      this.close = close;
      this.to = n ? Math.atan2(-ax, -az) : null;
      // closing up all round, and opening out again when nobody has been behind them for a while
      this.calm = behind ? 0 : this.calm + 0.35;
      // (two walls that have run into each other have some of each behind the other, and are not surrounded)
      const round = this.ring
        ? this.calm < 5
        : behind >= Math.max(2, men.length * 0.12) && close > men.length * 1.2;
      if (round !== this.ring && this.loose < 0.6) {
        this.ring = round;
        this.places();
      }
      // whoever is tired lets the one behind step up
      if (!this.ring)
        for (const p of this.slots) {
          if (p.row || p.m.breath > 0.35) continue;
          const q = this.slots.find(q => q.row === 1 && q.m.breath > p.m.breath + 0.3 && D(q, p) < 1.5);
          if (!q) continue;
          [p.m, q.m] = [q.m, p.m];
          p.m.post = p;
          q.m.post = q;
        }
    }
    // They turn together, slowly, and go forward only as fast as the slowest of them keeps up.
    if (this.to !== null && !this.ring) {
      const a = wrap(this.to - this.yaw),
        w = 0.5 / (1 + men.length * 0.03);
      this.yaw += clamp(a, -w * dt, w * dt);
    }
    const lag = Math.max(...this.slots.map(p => D(p, p.m))),
      reach = 2 + (this.ring ? 9 : 0);
    // for somebody who has a tree before them they wait a while, and then go on: whoever it is comes round it and after them
    this.waited = lag > 1.3 ? Math.min(9, (this.waited ?? 0) + dt) : 0;
    const v =
        !this.goes ||
        this.ring ||
        (lag > 1.3 && !(this.waited > 4 && this.least > reach + 6)) ||
        this.to === null
          ? 0
          : this.close > 1
            ? 0.22
            : this.least > reach
              ? this.speed
              : 0,
      // two walls that have had enough of each other for the moment: respite.js
      w = this.draws ?? this.#against(v);
    this.pace += (w - this.pace) * (1 - Math.exp(-dt * 2));
    this.x -= Math.sin(this.yaw) * this.pace * dt;
    this.z -= Math.cos(this.yaw) * this.pace * dt;
    this.#set();
  }
  // Shield against shield there is no going on. Whoever has more breath and more of them behind it pushes the others back, a little at a time.
  #against(v) {
    if (this.ring) return v;
    const X = -Math.sin(this.yaw),
      Z = -Math.cos(this.yaw),
      force = w => w.slots.reduce((s, p) => s + (p.row ? 0.5 : 1) * (0.4 + 0.6 * p.m.breath), 0);
    for (const o of this.battle.walls) {
      if (o === this || o.ring || !o.slots.length || o.slots[0].m.side === this.slots[0].m.side) continue;
      if (Math.cos(o.yaw - this.yaw) > -0.5) continue;
      const x = o.x - this.x,
        z = o.z - this.z,
        ahead = x * X + z * Z;
      if (ahead < -1.5 || ahead > SHIELDS + 0.5 || Math.abs(x * Z - z * X) > (0.45 * APART * (this.count + o.count)) / 2.4) continue; // prettier-ignore
      const a = force(this),
        b = force(o);
      v = 0.35 * clamp((a - b) / (a + b), -0.6, 0.6) + clamp((ahead - SHIELDS) * 0.9, -0.8, 0.3);
    }
    return v;
  }
}

export class Battle {
  // seed: for its luck. you: () => where whoever is playing stands and on which side { x, z, side }, or null.
  constructor({ seed = 1, you = () => null, wet = 0, up = () => 0, air = null } = {}) {
    this.up = up; // (x, z): how high the ground is
    this.air = air; // the wind, for whatever is shot (flight.js); without it the air stands still
    this.lines = [];
    this.volleys = new Volleys(this);
    this.relief = new Relief(this);
    this.met = new Map(); // who has just run into whom
    this.things = []; // weapons and shields that lie about: { x, z, gear or wear, thing, broken }. battlefield.js puts in those that can be seen
    this.wet = wet; // how deep the ground is, 0 to 1
    Object.assign(this, {
      men: [],
      walls: [],
      at: new Map(),
      you,
      t: 0,
      r: luck(seed),
      over: null,
      after: 0,
    });
    this.fallen = [0, 0];
    this.began = [0, 0];
    this.crowd = new Map();
  }
  between(a, b) {
    return a + (b - a) * this.r();
  }
  // One more. id: as People gives it; side: 0 or 1; heart: 0 to 1, how much it takes to make them run; skill; home: [x, z], which way they run.
  add({
    id,
    p,
    world,
    side,
    x,
    z,
    yaw,
    gear,
    wear = 0,
    darts = 0, // throwing spears, to begin with; then `gear` is what they fight with afterwards
    heart = 0.5,
    skill = 0.3,
    health = 1,
    home,
    chief = false,
    aid = false, // one of those who only fetch the wounded: respite.js
  }) {
    const m = {
      battle: this,
      id,
      p,
      world,
      side,
      x,
      z,
      yaw,
      gear: darts ? GEAR.spear : gear,
      own: gear,
      darts,
      wear,
      skill,
      chief,
      aid,
      heart,
      brave: heart,
      home,
      health,
      breath: 1,
      hand: this.r(), // a number of their own
      mode: 'fight',
      foe: null,
      t: 0,
      next: 0.3 + 0.9 * this.r(),
      end: 1e9,
      vx: 0,
      vz: 0,
      look: this.r() * 0.6,
      think: this.r() * 0.5,
      arm: 0,
      leg: 0,
      way: this.r() < 0.5 ? -1 : 1,
      lands: 0,
      stun: 0,
      near: false,
    };
    this.men.push(m);
    this.at.set(id, m);
    if (!aid) this.began[side]++;
    return m;
  }
  // Whoever has lost an eye or an arm and stands here again has learned from it, keeps their heart, and is not the first that anybody picks (wounds.js, tells).
  seasoned(m, was) {
    m.grim = was.grim;
    m.skill = Math.min(0.95, m.skill + 0.25 * was.knows);
    m.brave = Math.min(1.1, m.brave + 0.2 * was.knows);
    m.heart = Math.min(1.1, m.heart + 0.2 * was.knows);
  }
  wall(men, o) {
    const w = new Wall(this, men, o);
    this.walls.push(w);
    return w;
  }
  // People who go forward together (charge.js), instead of a wall.
  line(men, o) {
    const l = new Line(this, men, o);
    this.lines.push(l);
    return l;
  }
  // How steep the ground goes up that way: 0.2 is one metre in five.
  steep(x, z, X, Z) {
    return (this.up(x + X * 1.5, z + Z * 1.5) - this.up(x - X * 1.5, z - Z * 1.5)) / 3;
  }
  count(side, mode = 'fight') {
    let n = 0;
    for (const m of this.men) if (m.side === side && m.mode === mode && !m.aid && (!m.serves || m.serves.fights)) n++; // prettier-ignore
    return n;
  }
  foe(m) {
    if (m.foe === 'you') return this.you();
    const f = this.at.get(m.foe);
    return f && (f.mode === 'fight' || f.mode === 'flee' || f.mode === 'hurt') && (!this.fort || this.fort.meets(m, f)) ? f : null; // prettier-ignore
  }
  boarded(m) {
    return !!(m.wear & (WEAR.shield | WEAR.tall));
  }

  // ---- one step. Whoever is `near` is moved by brawl.js, which asks wants() here; everybody else by #plain.
  update(dt) {
    this.t += dt;
    this.#sort();
    for (const w of this.walls) w.update(dt);
    for (const l of this.lines) if (!l.done) l.update(dt);
    const busy = (this.busy = new Map());
    for (const m of this.men)
      if (m.mode === 'fight' && m.foe !== null) busy.set(m.foe, (busy.get(m.foe) ?? 0) + 1);
    // whoever comes first in the list must gain nothing by it: every other time it goes backwards
    const all = this.men;
    this.turn = !this.turn;
    for (let i = 0; i < all.length; i++) {
      const m = all[this.turn ? i : all.length - 1 - i];
      if (m.iron && m.mode !== 'gone') {
        m.iron.update(dt); // plated.js; also while he falls
        continue;
      }
      if (m.mode === 'gone' || m.mode === 'dead') continue;
      if (m.mode === 'hurt') {
        this.#lies(m, dt);
        if (m.mode === 'hurt' && !m.led) this.#trodden(m, dt);
        continue;
      }
      if (m.led || m.hangs) continue; // somebody is taking them away, or they hang on to somebody
      this.#minds(m, dt);
      if (!m.near) this.#plain(m, dt);
      if (m.flat > 0) this.#trodden(m, dt);
    }
    if (this.lines.length) this.#clashes();
    this.volleys.update(dt);
    this.relief.update(dt);
    this.engines?.update(dt); // what throws stones, and who has been thrown by them: engines.js
    this.fort?.update(dt); // walls that are fought for: storm.js
    this.tale?.update();
    this.#ends(dt);
    for (const m of this.men) if (m.takes) this.#carries(m, dt);
  }
  // Whoever runs into somebody of the other side.
  #clashes() {
    for (const m of this.men) {
      if (m.mode !== 'fight' || m.flat > 0 || Math.hypot(m.vx, m.vz) < 1.6) continue;
      for (const q of this.about(m.x, m.z, 0.8)) {
        if (q.side === m.side || q.mode !== 'fight' || q.flat > 0) continue;
        const x = q.x - m.x,
          z = q.z - m.z,
          d = Math.hypot(x, z);
        if (d > 0.72 || d < 0.01) continue;
        const dx = x / d,
          dz = z / d,
          c = (m.vx - q.vx) * dx + (m.vz - q.vz) * dz;
        if (c < 1.5) continue;
        const k = m.id < q.id ? m.id + '|' + q.id : q.id + '|' + m.id;
        if (this.t - (this.met.get(k) ?? -9) < 1) continue;
        this.met.set(k, this.t);
        this.tale?.met();
        const [a, b] = clash(this, m, q, dx, dz, c);
        this.#thrown(m, -dx, -dz, a, q);
        this.#thrown(q, dx, dz, b, m);
      }
    }
    if (this.met.size > 4000) this.met.clear();
  }
  // Somebody has been run into, and is thrown back that way at v metres a second.
  #thrown(m, dx, dz, v, by) {
    m.vx += dx * v;
    m.vz += dz * v;
    m.breath = Math.max(0.05, m.breath - 0.02 * v);
    // the edge of a shield, a shoulder, a forehead
    const n = 0.006 * v * v * (this.boarded(by) ? 1.4 : 1) * (m.wear & WEAR.plates ? 0.5 : 1);
    m.health = Math.max(0.05, m.health - n);
    this.onThrown?.(m, v, by);
    if (v * (0.6 + 0.7 * this.r()) > 3.3) return this.falls(m, dx, dz);
    if (v > 1.1) {
      m.stun = Math.max(m.stun, 0.16 * v);
      m.lands = 0;
      m.blow = null;
      m.line = null;
    }
  }
  // Somebody goes that way, at v metres a second to begin with. Who is `near` is moved by brawl.js.
  flings(m, dx, dz, v) {
    if (m.mode !== 'fight') return;
    if (m.near) Object.assign(m, { back: 0.42, push: v * 1.15, bx: dx, bz: dz });
    else ((m.vx += dx * v), (m.vz += dz * v));
  }
  // An arrow has come down on somebody. o: of charge.js.
  shotAt(q, hit, o) {
    if (this.onShot?.(q, hit, o)) return;
    this.struck(q, hit, { weight: o.kind === 'dart' ? 1.5 : 0.9, arrow: true, kind: o.kind, by: o.by });
  }
  // Whoever is about, by where they stand.
  about(x, z, r) {
    const l = [],
      n = Math.ceil(r / CELL),
      i = Math.floor(x / CELL),
      j = Math.floor(z / CELL);
    for (let a = i - n; a <= i + n; a++)
      for (let b = j - n; b <= j + n; b++) l.push(...(this.crowd.get(a * 65537 + b) ?? []));
    return l;
  }
  // Down among the feet of the others.
  #trodden(q, dt) {
    const hurt = q.mode === 'hurt',
      ahead = hurt ? this.head(q) : 1,
      feet = this.about(q.x + ahead * Math.sin(q.yaw) * 0.85, q.z + ahead * Math.cos(q.yaw) * 0.85, 1).filter(m => !(m.flat > 0)); // prettier-ignore
    if (!feet.length && !(q.press > 0) && !(q.air < 1)) return;
    const end = tread(q, feet, dt, {
      ahead,
      prone: hurt ? ahead < 0 : q.hand > 0.5,
      wet: this.wet,
      r: this.r,
      what: (n, part, by) => {
        // people do not step on somebody who moves and cries out if they can help it: most of those who lie there are only bruised by it
        q.health -= hurt ? n * 0.15 : n;
        this.onTrod?.(q, n, part, by);
        if (q.health > 0.02) return;
        q.trampled = true; // that, and not iron, was the end of them
        if (q.mode === 'hurt') this.#dies(q);
        else if (q.mode === 'fight') this.fell(q, { part, dx: 0, dz: 1 }, this.r() < 0.5 ? 0 : 0.12, by);
      },
      trips: m => !m.post && this.falls(m, m.vx, m.vz),
    });
    // it is no use trying to get up under that
    if (q.flat > 0 && q.press > 0) q.flat = Math.max(q.flat, 1.1);
    if (end && q.mode !== 'dead') {
      q.smothered = true;
      if (q.mode !== 'hurt') this.fell(q, { part: 'chest', dx: 0, dz: 1 }, 0, null);
      else this.#dies(q);
    }
  }
  // Off their feet, that way, with nothing broken.
  falls(m, x, z) {
    if (m.mode !== 'fight' || m.flat > 0 || m.iron || m.hangs) return;
    this.tale?.thrown(m);
    if (m.near) return void this.onFalls?.(m, x, z);
    const l = Math.hypot(x, z) || 1;
    m.flat = this.between(1.6, 2.9);
    m.lands = 0;
    m.blow = m.ward = null;
    m.yaw = Math.atan2(x / l, z / l);
    m.line = null;
  }
  #sort() {
    const { crowd } = this;
    crowd.clear();
    for (const m of this.men) {
      if (m.mode !== 'fight' && m.mode !== 'flee') continue;
      const k = Math.floor(m.x / CELL) * 65537 + Math.floor(m.z / CELL),
        l = crowd.get(k);
      if (l) l.push(m);
      else crowd.set(k, [m]);
    }
  }
  // What keeps people from standing in each other. A wall gives way to nobody; those who run at it do.
  apart(m, v) {
    const i = Math.floor(m.x / CELL),
      j = Math.floor(m.z / CELL),
      R = m.post ? 0.62 : 0.95;
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const q of this.crowd.get(a * 65537 + b) ?? []) {
          if (q === m) continue;
          const x = m.x - q.x,
            z = m.z - q.z,
            e = Math.hypot(x, z);
          if (e > R || e < 0.01) continue;
          const k = (q.iron ? 6 : m.post ? 0.9 : q.post && q.side !== m.side ? 5 : 2.4) * (R - e + 0.1);
          v[0] += (x / e) * k;
          v[1] += (z / e) * k;
        }
  }
  // ---- what goes on in somebody's head
  #minds(m, dt) {
    // brawl.js counts for those it moves
    if (!m.near) m.t += dt;
    for (const k of m.near ? [] : ['shy', 'stung', 'open']) if (m[k] > 0) m[k] -= dt;
    // whoever fetches the wounded, or hands them back through the rows, strikes at nobody
    if (m.aid || m.pulls) {
      m.foe = null;
      return;
    }
    m.breath = clamp(
      m.breath + dt * (m.wall?.rests ? 0.05 : m.lands > 0 ? 0 : m.mode === 'flee' ? 0 : 0.028),
      0,
      1,
    );
    // what hangs in a shield has to be held up
    if (m.load > 0) m.breath = Math.max(0, m.breath - dt * 0.035 * m.load);
    if (m.ditch > 0 && (m.ditch -= dt) <= 0) this.loses(m, true, true);
    if (m.darts > 0 || m.hurl) this.volleys.hurls(m, dt);
    if ((m.think -= dt) < 0) {
      m.think = 0.5;
      this.#heart(m);
    }
    if (m.mode === 'flee') {
      if (Math.hypot(m.x - m.from[0], m.z - m.from[1]) > FAR) m.mode = 'gone';
      return;
    }
    if ((m.look -= dt) < 0 || !this.foe(m) || this.foe(m)?.mode === 'flee') {
      m.look = this.between(0.7, 1.5);
      m.foe = this.#pick(m);
    }
  }
  // Heart comes back slowly; it goes when friends fall or run (see #shock), and when there is nobody left beside one.
  #heart(m) {
    const { side } = m,
      you = this.you();
    let us = you && you.side === side && D(you, m) < 8 ? 2 : 0,
      them = 0;
    const i = Math.floor(m.x / CELL),
      j = Math.floor(m.z / CELL);
    for (let a = i - 3; a <= i + 3; a++)
      for (let b = j - 3; b <= j + 3; b++)
        for (const q of this.crowd.get(a * 65537 + b) ?? [])
          if (q.mode === 'fight') q.side === side ? (us += q.chief ? 3 : 1) : them++;
    const top = m.brave,
      lost = this.fallen[side] / Math.max(1, this.began[side]);
    m.heart += m.heart < top ? 0.012 : 0;
    if (m.post && us > 2)
      m.heart += m.heart < top + 0.15 ? 0.012 : 0; // whoever has somebody at each shoulder stands longer
    else if (them > us * 2) m.heart -= 0.015;
    // Drill holds against a mob, not against losing: once a third of them are down, those who are getting the worst of it begin to think of home.
    if (m.post && lost > 0.25) {
      const theirs = this.fallen[1 - side] / Math.max(1, this.began[1 - side]);
      m.heart -= 0.22 * (lost - 0.25) * (lost > theirs ? 1 : 0.35);
    }
    // nothing to strike with, and a way out
    if (m.empty && m.gear === GEAR.none && m.mode === 'fight' && !this.packed(m))
      m.heart -= this.boarded(m) ? 0.03 : 0.08;
    const f = m.foe && this.at.get(m.foe);
    if (f?.grim && D(f, m) < 4) m.heart -= 0.012 * f.grim * (1 - 0.5 * m.skill);
    if (this.over !== null) return;
    if (m.mode === 'flee') {
      // some of them turn round, when nobody is after them and the others still stand
      if (m.t > 7 && !them && m.heart > 0.25 + lost && m.leg < 0.3 && !m.lost && this.r() < 0.2) {
        m.mode = 'fight';
        m.t = 0;
        m.lost = true;
        m.foe = null;
      }
      return;
    }
    if (m.heart < 0.1 + lost * (m.post ? 0.25 : 0.75) || m.lost === 'arms') this.flees(m);
  }
  flees(m) {
    if (m.mode !== 'fight') return;
    m.mode = 'flee';
    m.t = 0;
    m.from = [m.x, m.z];
    m.foe = m.post = m.ward = m.blow = m.line = m.bow = null;
    m.lands = 0;
    // a large shield is the first thing to go
    this.loses(m, true);
    this.shock(m, 6, 0.016);
  }
  // Something has stuck in somebody's shield and hangs there. Arrows are only a nuisance. A throwing spear drags it down, it cannot be got out in a hurry, and most
  // let go of such a shield before the others are upon them; with two in it everybody does.
  laden(q, kind) {
    q.load = Math.min(1.3, (q.load ?? 0) + (kind === 'dart' ? 0.5 : 0.05));
    if (kind === 'dart' && !(q.ditch > 0) && (q.load >= 1 || this.r() < 0.75))
      q.ditch = this.between(0.4, 2.4);
  }
  // It is out of their hands, and lies there. board: the shield.
  loses(m, board = false, broken = false, hit = null) {
    const wear = m.wear & BOARDS;
    if (board ? !wear : m.gear === GEAR.none) return;
    const it = { x: m.x + this.between(-0.5, 0.5), z: m.z + this.between(-0.5, 0.5), thing: true, broken, still: 1, ...(board ? { wear, gear: GEAR.none } : { gear: m.gear, wear: 0 }) }; // prettier-ignore
    if (board) ((m.wear &= ~BOARDS), (m.bare = true), (m.load = m.ditch = 0));
    else ((m.gear = GEAR.none), (m.empty = true));
    if (this.onDrop) this.onDrop(m, it, hit);
    else {
      this.things.push(it);
      if (this.things.length > 300) this.things.shift();
    }
  }
  // Something of use lies at their feet, and nobody is upon them: they take it. Nobody goes looking.
  #finds(m, dt) {
    if (m.picks) {
      if ((m.picks.t -= dt) > 0) return true;
      const i = this.things.indexOf(m.picks.it),
        { wear, gear } = m.picks.it;
      m.picks = null;
      if (i < 0) return false;
      this.things.splice(i, 1);
      if (wear) ((m.wear |= wear), (m.bare = false), (m.board = 1));
      else ((m.gear = gear), (m.empty = false));
      return false;
    }
    const board = !m.empty && m.bare && !armed(m.gear).both;
    if (!(m.empty || board) || (m.scan = (m.scan ?? 0) - dt) > 0) return false;
    m.scan = 0.4;
    const foe = this.foe(m);
    if (foe && D(foe, m) < 1.9 && this.r() < 0.75) return false;
    let least = 1.35,
      it = null;
    for (const p of this.things) {
      if (p.broken || (board ? !p.wear : p.gear === GEAR.none)) continue;
      const d = D(p, m);
      if (d < least) ((least = d), (it = p));
    }
    if (it) m.picks = { it, t: 0.75 };
    return !!it;
  }
  // How many stand so close that there is no getting out between them.
  packed(m) {
    let n = 0;
    for (const q of this.about(m.x, m.z, 1.4)) if (q !== m && D(q, m) < 1.5) n++;
    return n > 4;
  }
  // Something happened to somebody that takes the heart out of those of their own who see it.
  shock(m, r, n) {
    const l = this.men.filter(q => q !== m && q.side === m.side && q.mode === 'fight' && D(q, m) < r),
      seen = Math.min(1, 14 / l.length); // in a throng only some of them can see it
    for (const q of l)
      q.heart -= n * seen * (1 - (0.55 * D(q, m)) / r) * (q.wall ? 0.35 : 1) * (1.25 - 0.6 * q.brave);
  }
  // Whom they go for: whoever is near and not yet beset. From in front of a wall, some would rather go round it.
  #pick(m) {
    let best = null,
      least = m.post ? 5 : 1e9;
    const you = this.you();
    if (you && you.side !== m.side && !you.out) {
      least = D(you, m) + 0.9 * (this.busy.get('you') ?? 0);
      best = 'you';
      if (m.post && least > 5) best = null;
    }
    for (const q of this.men) {
      if (q.side === m.side || q.mode === 'dead' || q.mode === 'gone' || q.led) continue;
      if (q.aid && (m.post || D(q, m) > 6)) continue; // they do nobody any harm
      if (this.fort && !this.fort.meets(m, q)) continue; // up on a wall, or behind it
      if (q.iron && !m.post) return q.id; // there is only the one
      let d = D(q, m);
      if (d > least + 1) continue;
      if (q.grim) d += (m.post ? 0.5 : 2) * q.grim * (1 - m.brave);
      if (q.mode === 'flee') d += m.post ? 99 : 14;
      if (q.mode === 'hurt') {
        if (d > 2 || q.spared || q.hand < 0.6) continue;
        d += 2;
      }
      if (q.id !== m.foe) d += (m.post ? 0.3 : 1.1) * (this.busy.get(q.id) ?? 0);
      if (m.post) {
        const a = Math.abs(wrap(Math.atan2(m.x - q.x, m.z - q.z) - m.post.yaw));
        if (a > 1.2) d += 3;
      } else if (q.post && m.hand < 0.55) {
        // is its shield towards me?
        const a = Math.abs(wrap(Math.atan2(q.x - m.x, q.z - m.z) - q.yaw));
        d += a < 1.2 ? 2.6 : 0;
      }
      if (d < least) {
        least = d;
        best = q.id;
      }
    }
    return best;
  }
  // Which way somebody wants to go, and to face: [vx, vz, yaw, how fast they turn]. near: how close they mean to come.
  wants(m, dt) {
    const out = (this.out ??= [0, 0, 0, 0]),
      foe = this.foe(m),
      p = m.post;
    out[0] = out[1] = 0;
    out[2] = m.yaw;
    out[3] = 6;
    if (m.pulls) {
      // he stays where he is, and leans
      out[2] = m.pulls.yaw;
      return out;
    }
    if (m.serves) {
      // at their place by the engine, until somebody comes for them
      if (foe && D(foe, m) < 6 && !m.stands.busy) ((m.serves = null), (m.foe = foe.id));
      const x = m.stands.x - m.x,
        z = m.stands.z - m.z,
        d = Math.hypot(x, z),
        v = Math.min(m.stands.v ?? 1.5, d * 2);
      if (d > 0.1) ((out[0] = (x / d) * v), (out[1] = (z / d) * v));
      out[2] = d > 0.5 ? Math.atan2(-x, -z) : m.stands.yaw;
      return out;
    }
    if (m.storms && m.mode === 'fight' && this.fort.wants(m, out, foe)) {
      if (m.stun > 0) out[3] = 1.5;
      if (!m.ladder) this.apart(m, out);
      return out;
    }
    if (m.aid && !m.takes) {
      const [x, z, yaw] = this.relief.wants(m);
      out[0] = x;
      out[1] = z;
      out[2] = yaw;
    } else if (m.mode === 'flee' && m.top) this.fort.away(m, out);
    else if (m.mode === 'flee') {
      const h = m.home ?? [m.x + Math.sin(m.yaw), m.z + Math.cos(m.yaw)],
        a =
          Math.atan2(h[0] - m.x, h[1] - m.z) + 0.7 * (m.hand - 0.5) + 0.2 * Math.sin(m.t * 1.3 + m.hand * 9),
        v = (m.leg > 0.2 ? 1.2 : 4.3 + 0.8 * m.hand) * (m.takes ? 0.25 : 1);
      out[0] = Math.sin(a) * v;
      out[1] = Math.cos(a) * v;
      out[2] = a + Math.PI;
      out[3] = 8;
    } else if (m.gear === GEAR.bow) {
      // those with bows stay where they are, and draw what else they have when it comes to that
      const d = foe ? D(foe, m) : 99,
        yaw = this.volleys.aims(m, dt);
      if (yaw !== null) out[2] = yaw;
      if (d < 5) {
        m.gear = GEAR.sword;
        m.bow = null;
      }
    } else if (m.line) {
      const [x, z, yaw] = m.line.wants(m, foe, dt);
      out[0] = x;
      out[1] = z;
      out[2] = yaw;
    } else if (p) {
      // changing places with the one behind or before: step by step
      const to = m.steps ?? p,
        x = to.x - m.x,
        z = to.z - m.z,
        d = Math.hypot(x, z),
        v = Math.min(d > 3 ? 3.2 : 1.7, d * (m.steps ? 9 : 3.2));
      if (d > 0.06) {
        out[0] = (x / d) * v;
        out[1] = (z / d) * v;
      }
      out[2] = to.yaw;
      if (m.steps) return out;
      if (d > 3) out[2] = Math.atan2(-x, -z);
      else if (foe && D(foe, m) < 3.4) {
        // towards whoever they strike at, but never so far that the shield leaves the line
        const a = Math.atan2(m.x - foe.x, m.z - foe.z);
        out[2] = p.yaw + clamp(wrap(a - p.yaw), -0.6, 0.6);
      }
    } else if (foe) {
      const x = foe.x - m.x,
        z = foe.z - m.z,
        d = Math.hypot(x, z) || 1,
        A = armed(m.gear),
        room = foe.iron
          ? foe.iron.room(m)
          : // (behind a gate, whoever has waited for a good while goes in all the same: six round each one of a ring would wait for each other)
            (this.busy.get(m.foe) ?? 1) <= (foe.post ? 2 : 3) ||
            d < A.near + 0.6 ||
            (this.fort && m.next < -4 - 5 * m.hand),
        // a turn of running in, then drawing back again out of reach
        near = foe.mode === 'hurt' ? 0.9 : room && m.next < 0.5 ? A.near : A.near + 1.5 + 0.8 * m.hand,
        go =
          m.shy > 0 ? -2.2 : d > near + 5 ? 3.1 + m.hand : d > near + 0.15 ? 2.7 : d < near - 0.4 ? -1.5 : 0,
        slow = (m.leg > 0.2 ? 0.35 : 1) * (0.55 + 0.45 * m.breath);
      let side = 0;
      if (d < near + 5 && !room)
        side = m.way * 1.3; // no room here: along the front, and perhaps round the end of it
      else if (d < near + 1) side = m.way * 0.45;
      if (this.r() < dt * 0.25) m.way = -m.way;
      out[0] = ((x / d) * go - (z / d) * side) * slow;
      out[1] = ((z / d) * go + (x / d) * side) * slow;
      out[2] = Math.atan2(-x, -z);
    }
    if (m.stun > 0) out[3] = 1.5;
    this.apart(m, out);
    return out;
  }
  // How long until the next blow. Whoever is out of breath takes longer.
  rests(m) {
    const [a, b] = armed(m.gear).rest;
    return this.between(a, b) * (1.5 - 0.6 * m.skill) * (1.7 - 0.7 * m.breath) * (m.post ? 0.85 : 1);
  }
  // Whether they can strike now.
  ready(m, foe, d) {
    const A = armed(m.gear),
      // whoever comes at speed has to begin sooner
      far =
        (m.post ? 0.75 : 0.35) + (foe.vx === undefined ? 0 : clamp(this.closing(m, foe) - 1.2, 0, 7) * 0.5);
    if (m.gear === GEAR.bow || (this.fort && !this.fort.meets(m, foe))) return false;
    if (m.post?.row > 0 && !(m.gear === GEAR.spear ? m.post.row < 2 : m.gear === GEAR.pike && m.post.row < 4)) return false; // prettier-ignore
    return (
      d < A.near + far + (m.post?.row && m.gear !== GEAR.pike ? DEEP : 0) &&
      Math.abs(wrap(Math.atan2(m.x - foe.x, m.z - foe.z) - m.yaw)) < 0.6
    );
  }
  // How fast two come at each other, metres a second.
  closing(m, foe) {
    const d = D(m, foe) || 1;
    return (
      (((m.vx ?? 0) - (foe.vx ?? 0)) * (foe.x - m.x) + ((m.vz ?? 0) - (foe.vz ?? 0)) * (foe.z - m.z)) / d
    );
  }
  // How much more there is in a blow: as much as they bring with them, and a little from above.
  brings(m, foe) {
    if (foe.vx === undefined) return 1;
    return (1 + 0.13 * clamp(this.closing(m, foe), 0, 8)) * clamp(1 + 0.25 * (this.up(m.x, m.z) - this.up(foe.x, foe.z)), 0.85, 1.2); // prettier-ignore
  }
  #plain(m, dt) {
    const [vx, vz, to, turn] = this.wants(m, dt);
    if (m.stun > 0) m.stun -= dt;
    if (m.flat > 0) m.flat -= dt;
    const held = m.stun > 0 || m.flat > 0,
      k = 1 - Math.exp(-dt * (held ? 5 : m.line ? 3.2 : 8));
    m.yaw += clamp(wrap(to - m.yaw), -turn * dt, turn * dt);
    m.vx += ((held ? 0 : vx) - m.vx) * k;
    m.vz += ((held ? 0 : vz) - m.vz) * k;
    if (m.back > 0) {
      m.back -= dt;
      m.x += m.bx * 1.8 * dt;
      m.z += m.bz * 1.8 * dt;
    }
    m.x += m.vx * dt;
    m.z += m.vz * dt;
    if (this.blocks && !m.ladder && !m.top && !m.sails && !m.serves) this.blocks.keep(m, this.up(m.x, m.z), dt, { goes: !held && !(m.back > 0) }); // prettier-ignore
    if (m.mode !== 'fight' || held) return;
    const foe = this.foe(m);
    if (m.lands > 0) {
      if ((m.lands -= dt) > 0) return;
      m.blow = null;
      m.next = this.rests(m);
      if (foe && this.ready(m, foe, D(m, foe) - 0.4)) this.#strikes(m, foe);
      return;
    }
    if (this.#finds(m, dt)) return;
    m.next -= dt;
    if (m.next > 0 || !foe) return;
    if (!this.ready(m, foe, D(m, foe))) return;
    m.lands = 0.55;
    m.blow = { lands: 0.55 };
    m.breath = Math.max(0, m.breath - 0.03);
  }
  // A blow that nobody is near enough to see: what it met.
  #strikes(m, foe) {
    if (m.foe === 'you') return;
    const hit = this.guess(m, foe);
    if (!hit) return;
    const A = armed(m.gear);
    this.struck(foe, hit, { weight: A.weight * this.brings(m, foe), blunt: !!A.blunt, by: m });
  }
  // The same rules as solid.js, without a body to try them on: { part, side, square, dx, dz }, or null for nothing.
  guess(m, q, high) {
    const { r } = this,
      dx = q.x - m.x,
      dz = q.z - m.z,
      d = Math.hypot(dx, dz) || 1,
      hit = { side: r() < 0.5 ? -1 : 1, square: r(), dx: dx / d, dz: dz / d, fx: dx / d, fz: dz / d };
    if (q.mode === 'hurt' || q.mode === 'flee' || q.flat > 0)
      return Object.assign(hit, { part: r() < 0.25 ? 'neck' : 'chest', square: 1 });
    if (r() > 0.8 + 0.15 * m.skill) return null;
    let k = r(),
      i = 0;
    while (i < PLACES.length - 1 && (k -= PLACES[i][1]) > 0) i++;
    let [part] = PLACES[i];
    const face = Math.abs(wrap(Math.atan2(q.x - m.x, q.z - m.z) - q.yaw)),
      up = high ?? PLACES[i][2],
      busy = q.stun > 0 || q.open > 0;
    if (q.post && !busy) {
      // a wall: one's own shield, and those on either side
      const sides = q.wall.beside(q).length,
        arc = 0.75 + 0.35 * sides;
      if (face < arc && r() < (up > 1.45 ? 0.62 : 0.97)) return { ...hit, part: 'shield' };
    } else if (this.boarded(q) && !busy) {
      const tall = q.wear & WEAR.tall;
      if (
        face < 1 &&
        r() < (tall ? (up > 1.45 ? 0.55 : 0.85) : (up < 0.7 ? 0.3 : 0.62) * (0.7 + 0.4 * q.skill))
      )
        return { ...hit, part: 'shield' };
    } else if (!busy && face < 0.8 && q.gear !== GEAR.none && r() < 0.32 * q.skill + 0.06)
      return { ...hit, part: 'blade' };
    if (part === 'neck' && q.wear & WEAR.plates && r() < 0.5) part = 'head';
    return { ...hit, part };
  }

  // ---- being struck
  // Something has met somebody; hit as from solid.js or guess(). off: what it has taken off, from severs() in wounds.js. Returns { stopped, out }.
  struck(
    q,
    hit,
    { weight = 1, blunt = false, by = null, arrow = false, kind = 'shaft', k = 1, off = null } = {},
  ) {
    if (q.iron) return q.iron.struck(hit, { weight, blunt, by, arrow });
    const stopped = hit.part === 'shield' || hit.part === 'blade';
    if (by && !arrow) this.tale?.met();
    if (q.mode === 'dead' || q.mode === 'gone') return { stopped: false, out: true };
    if (stopped) {
      if (arrow && hit.part === 'shield') this.laden(q, kind);
      q.breath = Math.max(0, q.breath - (arrow ? 0.01 : 0.055 * weight * (hit.part === 'shield' ? 1 : 1.5)));
      if (!q.near && q.breath < 0.15 && this.r() < 0.35) q.open = 0.9;
      if (by && !by.post) by.shy = this.between(0.3, 0.9);
      // brawl.js sees to those it moves
      if (!q.near && !arrow) {
        const A = by ? armed(by.gear) : {};
        if (hit.part === 'shield') {
          q.board =
            (q.board ?? 1) -
            0.035 * weight * (A.heavy ? 2.4 : A.pierces ? 0.6 : 1) * (q.wear & WEAR.tall ? 0.6 : 1);
          if (q.board <= 0) this.loses(q, true, true);
        } else if (this.r() < 0.035 * weight * (1.35 - q.skill) * (q.breath < 0.3 ? 2 : 1))
          this.loses(q, false, false, hit);
        // a spear is pulled out of the hands of whoever thrust it
        if (
          by &&
          by.gear === GEAR.spear &&
          q.empty &&
          q.gear === GEAR.none &&
          !by.near &&
          this.r() < 0.1 + 0.4 * q.skill
        ) {
          q.gear = GEAR.spear;
          q.empty = false;
          by.gear = GEAR.none;
          by.empty = true;
        }
      }
      return { stopped, out: false };
    }
    if (q.mode === 'hurt') {
      this.#dies(q);
      return { stopped, out: true };
    }
    const square = hit.square ?? 1,
      bite = arrow ? 1 : biting(square),
      n =
        0.17 *
        weight *
        (blunt ? 1.6 : SHARP) *
        through(hit.part, q.wear, blunt) *
        bite *
        this.between(0.75, 1.25) *
        k;
    q.health -= n;
    q.stung = 0.3;
    q.heart -= 0.16 * bite * (1.2 - q.brave);
    if (!q.near && bite > 0.3) {
      q.stun = 0.3 + 0.4 * weight;
      q.lands = 0;
      q.blow = null;
      q.back = 0.15;
      q.bx = hit.dx;
      q.bz = hit.dz;
    }
    // a mace or an axe can knock somebody down who has nothing broken; those at one's shoulders hold one up
    if (!q.near && !arrow && weight * bite > 1.05 && this.r() < (q.post ? 0.06 : 0.25) * weight)
      this.falls(q, hit.dx, hit.dz);
    if (hit.part === 'leg') q.leg = Math.min(1.2, q.leg + n * 0.9 + (arrow ? 0.45 : 0.1 * bite));
    if (hit.part === 'arm') q.arm += n;
    // half through a leg nobody stands on it, half through an arm nobody holds anything with it
    if (hit.deep === 'leg' || hit.crush?.what === 'leg') q.leg = 1.2;
    if (hit.deep === 'arm' || hit.crush?.what === 'arm') q.arm += 0.4;
    hit.edge = !blunt && !arrow && bite > 0.6;
    Object.assign(hit, { weight, arrow });
    if (off) {
      hit.off = off;
      this.fell(
        q,
        hit,
        off.what === 'head' || off.what === 'waist' ? 0 : Math.max(0.12, Math.min(0.4, q.health)),
        by,
      );
      return { stopped, out: true };
    }
    // an edge across the throat, or iron on a bare head: that is the end of it, however well they were before
    if (hit.deep === 'neck') this.fell(q, hit, this.r() < 0.9 ? 0 : 0.06, by);
    else if (hit.part === 'neck' && !blunt && bite > 0.5) this.fell(q, hit, this.r() < 0.6 ? 0 : 0.1, by);
    else if (q.health <= 0) this.fell(q, hit, this.r() < 0.4 ? 0 : 0.15, by);
    // a leg like that, and most go down for good; what the others do is theirs to say (pains.js)
    else if (q.leg > 0.75 && (!q.near || hit.deep || q.leg >= 1.2 || this.r() < 0.45))
      this.fell(q, hit, Math.max(0.3, q.health), by); // prettier-ignore
    else if (q.health < 0.28 && this.r() < 0.6) this.fell(q, hit, q.health, by);
    else if (q.arm > 0.45 && this.r() < 0.5) q.lost = 'arms'; // they can hold nothing any more
    return { stopped, out: q.mode !== 'fight' && q.mode !== 'flee' };
  }
  // Down for good. left: how much life there is in them; with none, they are dead.
  fell(q, hit, left, by) {
    const a = Math.atan2(hit?.fx ?? hit?.dx ?? 0, hit?.fz ?? hit?.dz ?? 1);
    q.falls = Math.abs(wrap(a - q.yaw)) < 1.9 ? 'front' : 'behind';
    q.yaw = q.falls === 'front' ? a : a + Math.PI;
    q.foe = q.post = q.ward = q.blow = q.line = q.bow = q.pain = null;
    q.lands = q.stun = q.flat = 0;
    q.wound = hit?.part ?? 'chest';
    // where exactly, and whether an edge has taken the arm off: what is seen of them afterwards follows from it
    q.sore = { part: q.wound, side: hit?.side || (q.hand < 0.5 ? -1 : 1), cut: hit?.off?.what === 'arm', how: howOf(hit) }; // prettier-ignore
    q.t = 0;
    q.mode = 'hurt';
    q.health = left;
    // how fast it runs out of them: a leg takes long, and may stop by itself
    q.bleeds =
      q.wound === 'leg' || q.wound === 'arm'
        ? this.r() < 0.5
          ? 0
          : 0.0003
        : q.wound === 'neck'
          ? 0.006
          : left > 0.15 && this.r() < 0.55
            ? 0 // bad enough to lie there, not bad enough to die of
            : 0.0005 + 0.001 * this.r();
    // an arm or a leg gone: few live to tell of it, if nobody binds it
    if (hit?.off) q.bleeds = this.r() < 0.12 ? 0.0002 : 0.003 + 0.006 * this.r();
    else if (/arm|leg/.test(hit?.deep)) q.bleeds = this.r() < 0.3 ? 0.0002 : 0.002 + 0.004 * this.r();
    q.moves = left > 0.1 ? 1 : 0;
    // How they lie there: face down, dragging themselves along by the elbows (one struck in the back may have no use of the legs at all), sitting up over a
    // leg that no longer carries, bent round a belly wound, or on the back.
    q.legs = q.wound === 'leg' || (q.falls === 'behind' && this.r() < 0.4) ? 0 : 1;
    q.lies =
      q.falls === 'behind' ? 'belly' : q.wound === 'leg' ? 'sits' : q.wound === 'belly' ? 'curled' : 'back';
    if (q.wound === 'belly' ? q.hand < 0.6 : q.lies === 'back' && q.hand < 0.35) q.lies = 'curled';
    q.plight = null;
    this.loses(q);
    this.loses(q, true);
    if (!q.aid && !q.serves) this.fallen[q.side]++;
    this.shock(q, q.chief ? 20 : 6, q.chief ? 0.2 : 0.034);
    this.onDown?.(q, hit, by); // how they go down, if anybody sees it: ends.js
    if (left <= 0) this.#dies(q);
    this.onFell?.(q, by);
  }
  // They were down already, for a while, and now it is clear that they will not get up again.
  settles(q, hit, lies) {
    const { x, z, yaw } = q;
    this.fell(q, hit, Math.max(0.2, q.health), null);
    Object.assign(q, {
      x,
      z,
      yaw,
      lies,
      ends: null,
      lay: true,
      t: 5,
      falls: lies === 'belly' ? 'behind' : 'front',
    });
  }
  // Nobody has to do it: they have burnt, or fallen too far.
  ends(q) {
    if (q.mode === 'hurt') this.#dies(q);
  }
  #dies(q) {
    q.mode = 'dead';
    q.health = 0;
    q.t = 0;
    q.led = null;
    this.onDies?.(q);
  }
  // Alive, on the ground: a while of lying still, a while of dragging themselves off, and less and less of it.
  #lies(q, dt) {
    q.t += dt;
    q.health -= q.bleeds * dt;
    if (q.health <= 0) return this.#dies(q);
    if (q.ends) return void (q.crawl = 0); // they are still falling
    // whoever comes by on their feet: one of their own, or somebody who may finish it
    if ((q.look -= dt) < 0) {
      q.look = 0.8;
      const by = this.men.filter(m => m.mode === 'fight' && m !== q.led && Math.abs(m.x - q.x) < 4.5 && Math.abs(m.z - q.z) < 4.5); // prettier-ignore
      q.looms = near(q, by.filter(m => m.side !== q.side), 3.4); // prettier-ignore
      q.sees = by.length > 0;
    }
    q.plight ??= new Plight(q, Math.floor(q.hand * 1e6));
    q.plight.step(dt, { strength: q.moves ? 0.12 + q.health * 1.4 : q.health, foe: q.looms, help: q.sees, home: q.home, led: !!q.led }); // prettier-ignore
  }

  // Which way somebody's head lies: 1 behind them, on their back, -1 in front, face down.
  head(q) {
    return headOf(q);
  }
  turns(q, to) {
    turns(q, to);
  }

  // ---- afterwards
  #ends(dt) {
    if (this.over !== null) {
      this.after += dt;
      this.#tends(dt);
      return;
    }
    const you = this.you(),
      a = this.count(0) + (you?.side === 0 && !you.out ? 1 : 0),
      b = this.count(1) + (you?.side === 1 && !you.out ? 1 : 0);
    if (a && b) return;
    this.over = a ? 0 : 1;
    for (const w of this.walls) w.goes = false;
    this.onOver?.(this.over);
  }
  // Those who are left see to their own first. What they do about the others lying there is up to each of them.
  #tends(dt) {
    if ((this.tend = (this.tend ?? 2) - dt) > 0) return;
    this.tend = 0.6;
    const free = this.men.filter(
        m => m.side === this.over && m.mode === 'fight' && !m.takes && m.health > 0.25 && m.leg < 0.4,
      ),
      lie = this.men.filter(m => m.mode === 'hurt' && !m.led);
    if (!free.length) return;
    let best = null,
      least = 1e9;
    for (const q of lie) {
      if (q.side !== this.over && q.spared) continue;
      for (const m of free) {
        const d = D(m, q) + (q.side === this.over ? 0 : 30);
        if (d < least) {
          least = d;
          best = [m, q];
        }
      }
    }
    if (!best) return;
    const [m, q] = best;
    if (q.side !== this.over) {
      if (this.r() < 0.75)
        q.spared = true; // let be
      else if (D(m, q) < 16) this.takes(m, q, 'ends');
      return;
    }
    this.takes(m, q);
  }
  // m goes to q and takes them away; what: 'ends', to make an end of them instead.
  takes(m, q, what = q.wound === 'leg' || q.wound === 'arm' ? 'leads' : 'drags') {
    if (m.wall) {
      m.wall.men = m.wall.men.filter(o => o !== m);
      m.wall = m.post = null;
    }
    m.takes = { q, what, there: false, t: 0 };
    q.led = m;
    m.foe = m.ward = null;
    m.near = false;
  }
  #carries(m, dt) {
    const T = m.takes,
      { q } = T;
    if (m.mode !== 'fight' || q.mode === 'dead') {
      q.led = null;
      m.takes = null;
      return;
    }
    T.t += dt;
    const go = (x, z, v) => {
      const d = Math.hypot(x - m.x, z - m.z),
        k = Math.min(1, (v * dt) / (d || 1));
      m.x += (x - m.x) * k;
      m.z += (z - m.z) * k;
      return d;
    };
    if (!T.there) {
      const d = D(m, q),
        to = T.to ? this.relief.round(m.side, m.x, m.z, q) : q;
      m.yaw += clamp(wrap(Math.atan2(m.x - to.x, m.z - to.z) - m.yaw), -5 * dt, 5 * dt);
      if (d > 0.95) go(to.x, to.z, T.runs ?? 1.9);
      else {
        T.there = true;
        T.t = 0;
      }
      return;
    }
    if (T.what === 'ends') {
      if (T.t > 0.9) {
        this.#dies(q);
        m.takes = null;
      }
      return;
    }
    const ends = () => {
      if (T.to) this.relief.saved[q.side]++;
      q.safe = true;
      q.bleeds = 0;
      q.up = false;
      m.takes = null;
    };
    // those who can be seen do it with their hands: rescues.js moves them, and says when it is done
    if (T.shown) return T.done ? ends() : undefined;
    if (T.t < 1.6 || q.rolls) return; // bending down to them
    if (q.lies !== 'back') return this.turns(q, 'back');
    const h = (T.to && [T.to.x, T.to.z]) ?? q.home ?? [q.x, q.z + 20],
      by = T.to ? this.relief.round(m.side, q.x, q.z, T.to) : { x: h[0], z: h[1] },
      a = Math.atan2(by.x - q.x, by.z - q.z),
      // where they stand to it: at the head, or at their side. They walk round to it, and nobody is pulled before somebody has hold of them.
      stand = (turn, far) => {
        const e = D(m, q) || 0.01,
          at = Math.atan2(m.x - q.x, m.z - q.z),
          off = wrap(q.yaw + turn - at),
          b = at + clamp(off, -2.6 * dt, 2.6 * dt),
          l = e + clamp(far - e, -1.6 * dt, 1.6 * dt);
        m.x = q.x + Math.sin(b) * l;
        m.z = q.z + Math.cos(b) * l;
        const yaw = turn && Math.abs(off) < 0.6 ? q.yaw : b;
        m.yaw += clamp(wrap(yaw - m.yaw), -6 * dt, 6 * dt);
        return Math.abs(off) < 0.25 && Math.abs(far - e) < 0.2;
      };
    if (!T.holds) {
      if (stand(T.what === 'drags' ? 0 : Math.PI / 2, T.what === 'drags' ? 1.05 : 0.46))
        ((T.holds = true), (T.t = 1.6));
      return;
    }
    if (T.what === 'drags') {
      // by the shoulders, going backwards; q looks back the way they came
      q.yaw += clamp(wrap(a - q.yaw), -1.1 * dt, 1.1 * dt);
      const v = T.runs ? 0.5 + 0.14 * T.runs : 0.62; // with the enemy so near they make haste
      q.crawl = v;
      q.x += Math.sin(q.yaw) * v * dt;
      q.z += Math.cos(q.yaw) * v * dt;
      stand(0, 1.05);
    } else {
      // on their feet, with an arm round the other's neck
      q.up = true;
      q.yaw += clamp(wrap(a + Math.PI - q.yaw), -1.4 * dt, 1.4 * dt);
      const v = T.t < 3 ? 0 : 0.8;
      q.crawl = v;
      q.x -= Math.sin(q.yaw) * v * dt;
      q.z -= Math.cos(q.yaw) * v * dt;
      stand(Math.PI / 2, 0.46);
    }
    if (Math.hypot(h[0] - q.x, h[1] - q.z) < (T.to ? 1.5 + 2 * m.hand : 3) || T.t > 60) ends();
  }
  // How it stands: of each side, how many there were, stand, ran, lie hurt and are dead.
  tally() {
    return [0, 1].map(s => ({
      of: this.began[s],
      stand: this.count(s),
      ran: this.count(s, 'flee') + this.count(s, 'gone'),
      hurt: this.count(s, 'hurt'),
      dead: this.count(s, 'dead'),
    }));
  }
}
// A side of soldiers as a wall, and a side of people with whatever was in the shed, some way apart around x, z. who(side, i): gives { id, p, world }.
export const SOLDIER = {
  gear: GEAR.sword,
  wear: () => WEAR.tall + WEAR.helmet + WEAR.plates,
  heart: 1,
  skill: 0.75,
  health: 1.25,
};
export function uprising(
  battle,
  { x, z, soldiers = 10, peasants = 50, spears = false, apart = 22, drill = true, who, home = 60 },
) {
  const { r } = battle,
    men = [];
  for (let i = 0; i < soldiers; i++)
    men.push(
      battle.add({
        ...SOLDIER,
        gear: spears ? GEAR.spear : GEAR.sword,
        wear: SOLDIER.wear(),
        ...who(0, i),
        side: 0,
        x: x + ((i % 10) - 4.5) * 0.9,
        z: z + apart / 2 + Math.floor(i / 10) * 1.1,
        yaw: 0,
        chief: i === 0,
        home: [x, z + home],
      }),
    );
  if (drill) battle.wall(men, { x, z: z + apart / 2, yaw: 0 });
  const wide = Math.ceil(Math.sqrt(peasants) * 1.7);
  for (let i = 0; i < peasants; i++)
    battle.add({
      gear: [GEAR.tool, GEAR.tool, GEAR.tool, GEAR.mace, GEAR.spear, GEAR.none][Math.floor(r() * 6)],
      wear: r() < 0.08 ? WEAR.shield : 0,
      heart: 0.35 + 0.5 * r(),
      skill: 0.12 + 0.25 * r(),
      health: 0.8 + 0.3 * r(),
      ...who(1, i),
      side: 1,
      x: x + ((i % wide) - wide / 2) * 1.25 + 0.7 * r(),
      z: z - apart / 2 - Math.floor(i / wide) * 1.4 - 0.7 * r(),
      yaw: Math.PI,
      chief: i === Math.floor(wide / 2),
      home: [x, z - home],
    });
}
