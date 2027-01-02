// The house that keeps fighters as one meets it: who is where in it at every hour, the practice on the sand, whoever has the whip, whoever looks on from the balcony, and
// the afternoons on which the gate is open. Who they are and what comes of it is base/school.js, the building base/schoolhouse.js, where it stands schoolplots.js.
// Everything that matters is decided there, whether anybody is looking or not; here it is played. At practice nobody is meant to be hurt: staves and clubs, a few blows and
// a step back (base/brawl.js, without harm). With the gate open it is iron, and whoever is to win that afternoon stands longer, which is the only thing that is known.
import { Mason } from 'base/blocks.js';
import { People } from 'base/people.js';
import { Crowd, GEAR, WEAR } from 'base/crowd.js';
import { Packed, Ways } from 'base/packed.js';
import { PART } from 'base/moves.js';
import { headOf } from 'base/plight.js';
import { KIT } from 'base/clothes.js';
import { Lash } from 'base/lash.js';
import { hash } from 'base/random.js';
import { GATE, OUT, LONG } from 'base/school.js';
import { shell, fit, spots, SX, SZ, X1, Z0, UP, BAL, SIZE } from 'base/schoolhouse.js';
import { yards, world as placed } from './schoolplots.js';
import { Part } from './part.js';
import { schoolwords } from './game/schoolwords.js';

const { hypot, atan2, sin, cos, PI, min, max, floor, abs, exp } = Math,
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7),
  TAG = 941,
  SEEN = 620, // from how far the house is drawn
  FOLK = 190, // and those in it
  FULL = 330,
  LITE = 0.55, // so much of that on a telephone
  PACE = 1.45,
  STAFF = 8, // gear of base/shed.js: what one practises with
  CLUB = 12,
  LORD = 90001,
  GUEST = 90003,
  GUARD = 90010,
  // what each of a side carries on an open day, in turn
  ARMS = [
    [GEAR.sword, WEAR.shield],
    [GEAR.spear, WEAR.shield],
    [GEAR.sword, WEAR.shield + WEAR.helmet],
    [GEAR.mace, WEAR.shield],
  ],
  DOOR = [-9.5, SZ - 0.3], // the small one, under the house
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  // where the pairs stand, and the fours; the middle of each, in the yard's own frame
  PAIRS = [[-7.4, -5], [0, -6.4], [7.4, -5], [-7.4, 3.2], [7.4, 3.2], [0, 1.2], [0, -2.6]], // prettier-ignore
  FOURS = [[-6.6, -2.6], [6.6, -2.6], [0, 4.2]]; // prettier-ignore

class Yard {
  constructor(side, at) {
    Object.assign(this, {
      side,
      at,
      g: side.g,
      S: spots(),
      actors: new Map(),
      groups: [],
      drawn: null,
      t: 0,
    });
    this.seats = this.S.seats;
  }
  get rules() {
    return this.g.roads?.trade?.works[this.at.id]?.school ?? null;
  }
  get city() {
    return this.g.cities.find(c => c.name === this.at.id);
  }
  to(x, z) {
    return placed(this.at, x, z);
  }
  back(X, Z) {
    const { at } = this,
      c = cos(at.yaw),
      s = sin(at.yaw),
      x = X - at.x,
      z = Z - at.z;
    return [x * c - z * s, x * s + z * c];
  }
  get u() {
    return ((this.g.date() % 1) + 1) % 1;
  }
  get far() {
    const { eye } = this.g;
    return hypot(this.at.x - eye.x, this.at.z - eye.z);
  }

  // ---------------------------------------------------------------- what stands there
  draw() {
    const { edge } = this.g,
      P = this.rules,
      kept = !!P?.house,
      show = !!P?.house?.day?.show && this.u > GATE - 0.02 && this.u < OUT + 0.03,
      gate = show || this.let > 0,
      sig = `${kept} ${show} ${gate}`,
      { at } = this,
      o = { k: at.k, sand: at.sand, dye: at.sand ? 3 : 4, kept, show, gate },
      d = { x: at.x, y: at.y, z: at.z, yaw: at.yaw },
      reach = hypot(SIZE.x, SIZE.z1) + 2;
    if (!this.drawn) {
      edge.homes.thing(`yard ${at.id}`, d, shell(new Mason(at.k), o), { reach });
      this.drawn = 'walls';
      return;
    }
    if (this.drawn === sig) return;
    this.drawn = sig;
    edge.homes.thing(`yard ${at.id} things`, d, fit(new Mason(at.k + 0.1), o), { reach });
  }
  clear() {
    if (this.drawn) for (const n of ['', ' things']) this.g.edge.homes.drop(`yard ${this.at.id}${n}`);
    this.drawn = null;
    this.leaves();
  }
  leaves() {
    for (const a of this.actors.values()) this.side.people.fray.delete(a.key);
    this.actors.clear();
    this.groups = [];
    this.key = null;
    this.bout = null;
    this.scene = null;
    this.packed = null;
    this.side.crowd?.show([], 0);
  }

  // ---------------------------------------------------------------- who is there
  #who(id, make) {
    let a = this.actors.get(id);
    if (!a) {
      const { world, people } = this.side,
        p = { id: num(id) % 89999, folk: 'yard', home: null, health: 1, bold: 0.6, born: -30, grudge: {}, parents: [], yard: this, of: id, ...make() }; // prettier-ignore
      a = { id, p, key: people.id(world, p), x: 0, z: 0, y: 0, yaw: 0, way: [], new: true };
      this.actors.set(id, a);
    }
    return a;
  }
  #fighter(m) {
    const P = this.rules,
      q = P.person(m.id),
      d = P.dials(m.id);
    return this.#who(m.id, () => ({ name: q?.name ?? 'somebody', job: 'fighter', trade: 'porter', born: -(q?.years ?? 28), hues: q?.hues, bold: d.bold, skill: 0.25 + 0.6 * d.skill })); // prettier-ignore
  }
  // What a day's work on the sand is done in: a loincloth of a kind, rags round the shins, a broad belt. o: { red } which of two sides.
  #strips(a, red) {
    const base = (a.fit ??= this.side.people.fit(this.side.world, a.p, { x: this.at.x, z: this.at.z }));
    return ((a.worn ??= {})[red] ??= (() => {
      const f = [...base];
      f[0] = KIT.strips | KIT.rope | KIT.stripped;
      f[1] = [0x8a3325, 0x3f5a78, 0x8c744a][red];
      f[2] = [0x5a2018, 0x2b3c50, 0x5b4a30][red];
      f[5] = 0;
      return f;
    })());
  }
  // Where everybody ought to be now: sets `want` of each.
  #sends(P, h) {
    const { S, u } = this,
      phase = P.phase(u),
      day = floor(this.g.date()),
      D = h.day,
      open = D?.show && phase === 'show',
      key = open ? `${day} show` : `${day} ${phase} ${h.men.length} ${h.whip} ${D?.show}`;
    for (const [i, m] of h.men.entries()) {
      const a = this.#fighter(m);
      a.m = m;
      a.n = i;
      a.hurt = m.hurt > day;
    }
    for (const [id, a] of this.actors)
      if (a.m && !h.men.some(m => m.id === id) && !a.lies && !a.scene) this.#drops(a);
    if (this.key !== key) {
      this.key = key;
      for (const g of this.groups) this.#stops(g);
      this.groups = ['pairs', 'two', 'mass'].includes(phase) ? this.#pairs(P, phase, day) : [];
      for (const a of this.actors.values()) if (a.m) ((a.group = null), (a.out = false));
      for (const g of this.groups) for (const id of [...g.a, ...g.b]) { const a = this.actors.get(id); if (a) a.group = g; } // prettier-ignore
      if (this.bout) this.#clears();
    }
    const whip = this.actors.get(h.whip);
    for (const a of this.actors.values()) {
      if (!a.m || a === whip) continue;
      a.whip = false;
      const i = a.n,
        cell = S.cells[floor(i / 2) % S.cells.length],
        seat = S.tables[floor(i / 8) % 2].seats[i % 8];
      if (a.fights || a.scene) continue; // what they have in their hands just now is theirs
      a.gear = GEAR.none;
      a.wear = 0;
      if (phase === 'sleep') a.want = { ...cell.beds[i % 2], act: 'sleeping', at: cell };
      else if (phase === 'eat')
        a.want = i < 16 ? { ...seat, act: 'sitting-idle' } : { ...S.water, act: 'idle-a' };
      else if (phase === 'line') a.want = a.hurt ? this.#aside(i) : { ...S.lines[i % 14], act: 'idle-a' };
      else if (phase === 'posts') {
        const p = S.posts[i % 4],
          q = p.from[floor(i / 4) % 3];
        if (a.hurt) a.want = this.#aside(i);
        else if (i < 12)
          Object.assign(a, { want: { ...q, act: 'hitspost' }, gear: i % 3 === 1 ? CLUB : STAFF }); // prettier-ignore
        else a.want = { x: -10.8, z: 5.9, y: 0, yaw: PI / 2, act: 'liftsstone' };
      } else if (phase === 'free') {
        const q = hash(num(a.id), floor(u * 24), 3501);
        a.want = q < 0.4 && i < 16 ? { ...seat, act: 'sitting-idle' } : q < 0.5 ? { ...S.water, act: 'idle-a' } : q < 0.75 ? this.#aside(i) : { ...cell.beds[i % 2], x: -X1 + 1.5, y: 0, yaw: -PI / 2, act: 'sit-ground-idle', at: cell }; // prettier-ignore
      } else if (a.group) {
        const g = a.group,
          k = g.a.includes(a.id) ? 0 : 1,
          l = k ? g.b : g.a,
          n = l.indexOf(a.id),
          s = k ? 1 : -1,
          w = l.length > 2 ? 1.7 : 1.9,
          v = g.wide ? s * 5 : s * 1.5;
        a.want = { x: g.x + (n - (l.length - 1) / 2) * w, z: g.z + v, y: 0, yaw: k ? 0 : PI, act: g.wide ? 'idle-a' : 'idle-subtle' }; // prettier-ignore
        a.gear = n % 3 === 1 && g.wide ? CLUB : STAFF;
        a.wear = g.wide ? WEAR.shield : 0;
        if (a.out) a.want = { ...this.#aside(n + 7 * k), act: 'sit-ground-idle' };
      } else if (open)
        a.want = { x: -SX - 1.6 - 0.7 * (i % 2), z: -7.6 + 1.15 * i, y: 0, yaw: -PI / 2, act: 'idle-foldarms' }; // prettier-ignore
      else a.want = this.#aside(i);
    }
    if (whip) this.#commands(whip, P, h, phase);
    this.#above(P, h, phase);
  }
  // Along the walk, out of the way of everybody, looking on.
  #aside(i) {
    const e = i % 2 ? 1 : -1;
    return { x: e * (SX - 0.9), z: -8.6 + ((i * 4.4) % 15), y: 0, yaw: (e * PI) / 2, act: i % 3 ? 'idle-listening' : 'sit-ground-idle' }; // prettier-ignore
  }
  #pairs(P, phase, day) {
    const l = P.groups(phase, day),
      at = phase === 'pairs' ? PAIRS : phase === 'two' ? FOURS : [[0, -2.2]];
    return l.slice(0, at.length).map((g, i) => ({ ...g, k: i, x: at[i][0], z: at[i][1], wide: phase === 'mass', r: phase === 'mass' ? 9 : phase === 'two' ? 5 : 3.3, state: 'set', t: 0, n: 0 })); // prettier-ignore
  }
  // Whoever has the whip: in front of them when they are counted, and then round and round between them.
  #commands(a, P, h, phase) {
    const { S } = this;
    a.gear = GEAR.none;
    a.wear = 0;
    a.whip = phase !== 'sleep' && phase !== 'eat';
    if (this.scene) return;
    if (phase === 'sleep') a.want = { ...S.whip.bed, act: 'sleeping', at: 'house' };
    else if (phase === 'eat')
      a.want = { ...S.whip.below, x: 9.6, z: 1.6, yaw: -PI / 2, act: 'idle-foldarms' };
    else if (phase === 'line') a.want = { x: 2.6 * sin(this.t * 0.09), z: 4.3, y: 0, yaw: 0, act: 'idle-a' };
    else if (phase === 'show')
      a.want = { ...S.whip.post, x: this.bout ? 3.4 : 0, z: 6.4, act: 'idle-foldarms' };
    else {
      const n = floor(this.t / 11),
        q = k => hash(n, k, 3502),
        g = this.groups[floor(q(1) * this.groups.length)],
        b = q(2) * 2 * PI,
        r = (g?.r ?? 2) + 1.1,
        x = g ? g.x + cos(b) * r : S.posts[n % 4].at[0] * 0.72,
        z = g ? g.z + sin(b) * r * 0.8 : S.posts[n % 4].at[1] * 0.72,
        X = max(-SX + 1.4, min(SX - 1.4, x)),
        Z = max(-SZ + 1.4, min(7, z));
      a.want = { x: X, z: Z, y: 0, yaw: g ? atan2(X - g.x, Z - g.z) : atan2(X - S.posts[n % 4].at[0], Z - S.posts[n % 4].at[1]), act: ['idle-foldarms', 'speaks', 'shakesfist', 'idle-a'][floor(q(3) * 4)] }; // prettier-ignore
    }
  }
  // The balcony: whoever owns them, whom they have brought up, and two with spears who have seen it all before.
  #above(P, h, phase) {
    const { S, u } = this,
      D = h.day,
      day = floor(this.g.date()),
      hours = phase === 'show' || (D?.guests && abs(u - D.guests.at - 0.03) < 0.045),
      looks =
        hours || (['pairs', 'two', 'mass', 'line'].includes(phase) && hash(day, floor(u * 20), 3503) < 0.6),
      need = new Map();
    if (looks) {
      const lord = P.lord;
      need.set('lord', [{ id: LORD, name: h.lord.name, rank: 1, trade: 'landlord', job: 'lord', hues: lord?.hues, born: -45 }, S.balcony[hours ? 0 : 2]]); // prettier-ignore
    }
    if (hours) {
      const names = D?.guests ? [D.guests.name, 'somebody of theirs'] : ['a guest', 'a guest', 'a guest'];
      names.forEach((name, i) => need.set(`guest ${i}`, [{ id: GUEST + i, name, rank: 1, trade: i % 2 ? 'reckoner' : 'landlord', job: 'guest', born: -30 - 9 * i }, S.balcony[[1, 4, 5][i]]])); // prettier-ignore
    }
    S.guards.forEach((q, i) => (i < 2 || looks) && need.set(`guard ${i}`, [{ id: GUARD + i, name: 'a guard', job: 'guard', born: -33, kit: { gear: GEAR.spear, wear: WEAR.helmet } }, q])); // prettier-ignore
    for (const [id, [p, q]] of need) {
      const a = this.#who(id, () => p);
      a.above = true;
      a.want = { ...q, act: q.seat ? 'sitting-idle' : id === 'lord' ? 'leans' : 'idle-a', at: q.y ? 'balcony' : undefined }; // prettier-ignore
      if (id === 'lord' && phase === 'show' && this.verdict > 0) a.want = { ...S.balcony[2], act: 'speaks', at: 'balcony' }; // prettier-ignore
      if (a.new && q.y && this.u !== undefined) Object.assign(a, this.near ? { x: 0.2, z: 11.6, y: UP } : {});
    }
    for (const [id, a] of this.actors) {
      if (!a.above || need.has(id)) continue;
      if (a.y > 1 && this.near && !a.gone)
        Object.assign(a, { gone: true, want: { x: 0.2, z: 12.4, y: UP, yaw: PI, act: 'idle-a', at: 'balcony' } }); // prettier-ignore
      else if (!this.near || a.z > 12 || a.y < 1) this.#drops(a);
    }
  }
  #drops(a) {
    this.side.people.fray.delete(a.key);
    this.actors.delete(a.id);
  }

  // ---------------------------------------------------------------- getting there
  // Out of a cell by its door, off the walk between two posts, across the sand; whoever is above stays above.
  #way(a, w) {
    const l = [],
      cellOf = z => this.S.cells.reduce((p, c) => (abs(c.z - z) < abs(p.z - z) ? c : p)),
      inCell = (x, z) => x < -X1 + 2.45 && abs(z) < SZ,
      right = (x, z) => x > SX + 0.3 && abs(z) < SZ,
      out = (x, z, into) => {
        if (inCell(x, z)) {
          const c = cellOf(z),
            b = [c.into, c.way, [-SX + 0.8, c.way[1]]];
          l.push(...(into ? b.reverse() : b));
        } else if (right(x, z)) {
          // round the ends of the tables
          const b = x > SX + 1.6 ? [[x, -4.2], [SX - 0.8, -4.4]] : z > -5 && z < 6 ? [[SX - 0.8, z]] : [[SX - 0.8, -4.4]]; // prettier-ignore
          l.push(...(into ? b.reverse() : b));
        } else if (z > SZ) {
          const b = [[-4.4, 13.2], [-0.4, 14.8], [0, 12.6], [0, 10], [3.4, 7]]; // prettier-ignore
          l.push(...(into ? b.reverse() : b));
        }
      };
    if (w.at === 'balcony') return [[w.x, w.z]];
    const same = (inCell(a.x, a.z) && inCell(w.x, w.z) && cellOf(a.z) === cellOf(w.z)) || (right(a.x, a.z) && right(w.x, w.z) && a.x > SX + 1.6 === w.x > SX + 1.6); // prettier-ignore
    if (!same) (out(a.x, a.z, false), out(w.x, w.z, true));
    l.push([w.x, w.z]);
    return l;
  }
  #moves(a, dt) {
    const w = a.want;
    if (!w || a.fights || a.held) return;
    if (a.new || !this.near) {
      // nobody has seen them on the way
      const sits = a.new && a.above && a.y > 1 && this.near;
      if (!sits) Object.assign(a, { x: w.x, z: w.z, y: w.y, yaw: w.yaw });
      a.new = false;
      a.to = `${w.x.toFixed(1)} ${w.z.toFixed(1)}`;
      a.way = sits ? [[w.x, w.z]] : [];
      a.there = !sits;
      return;
    }
    const to = `${w.x.toFixed(1)} ${w.z.toFixed(1)}`;
    if (a.to !== to) {
      a.to = to;
      a.way = this.#way(a, w);
      a.there = false;
    }
    const q = a.way[0];
    if (!q) {
      a.there = true;
      a.y = w.y;
      a.yaw += wrap(w.yaw - a.yaw) * (1 - exp(-6 * dt));
      return;
    }
    const dx = q[0] - a.x,
      dz = q[1] - a.z,
      d = hypot(dx, dz),
      v = (a.hurries ? 2.6 : PACE) * (a.hurt && a.m ? 0.75 : 1) * dt;
    if (a.y > w.y + 0.01 && a.y < 1) a.y = max(0, a.y - dt); // off the straw
    if (d <= v) {
      [a.x, a.z] = q;
      a.way.shift();
      return;
    }
    a.x += (dx / d) * v;
    a.z += (dz / d) * v;
    a.yaw += wrap(atan2(-dx, -dz) - a.yaw) * (1 - exp(-9 * dt));
  }

  // ---------------------------------------------------------------- on the sand
  // f: what an entry of People.fray has besides.
  #into(a, foes, o = {}) {
    const { people, world } = this.side,
      [x, z] = this.to(a.x, a.z),
      q = (a.fights = { world, p: a.p, x, z, yaw: a.yaw + this.at.yaw, mode: 'fight', foe: null, t: 0, next: 0.3 + 0.9 * hash(a.p.id, floor(this.t), 3504), end: 1e9, yardman: a, pick: f => this.#pick(f, foes), keep: f => this.#keeps(f, a), ...o }); // prettier-ignore
    a.p.kit = { gear: a.gear, wear: a.wear };
    people.fray.set(a.key, q);
  }
  #pick(f, foes) {
    let best = null,
      least = 1e9;
    for (const id of foes) {
      if (id === 'you') {
        const { st } = this.g,
          d = hypot(st.x - f.x, st.z - f.z);
        if (!st.out && d < least) ((least = d), (best = 'you'));
        continue;
      }
      const a = this.actors.get(id),
        q = a?.fights;
      if (!q || q.mode !== 'fight') continue;
      const d = hypot(q.x - f.x, q.z - f.z) - (a.key === f.foe ? 1 : 0);
      if (d < least) ((least = d), (best = a.key));
    }
    return best;
  }
  // Nobody leaves the sand, and two who practise stay where they were put.
  #keeps(f, a) {
    let [x, z] = this.back(f.x, f.z);
    const g = a.group,
      d = g && !this.bout ? hypot(x - g.x, z - g.z) : 0;
    if (g && d > g.r) ((x = g.x + ((x - g.x) * g.r) / d), (z = g.z + ((z - g.z) * g.r) / d));
    x = max(-SX + 0.7, min(SX - 0.7, x));
    z = max(-SZ + 0.7, min(BAL.z - 0.8, z));
    for (const p of this.S.posts) {
      const X = x - p.at[0],
        Z = z - p.at[1],
        r = hypot(X, Z);
      if (r < 0.8 && r > 0.01) ((x = p.at[0] + (X / r) * 0.8), (z = p.at[1] + (Z / r) * 0.8));
    }
    [f.x, f.z] = this.to(x, z);
    Object.assign(a, { x, z, yaw: f.yaw - this.at.yaw });
  }
  // They let go of each other.
  #parts(a) {
    if (!a?.fights) return;
    this.side.people.fray.delete(a.key);
    a.fights = null;
    a.to = null;
    a.there = false;
  }
  #stops(g) {
    for (const id of [...g.a, ...g.b]) this.#parts(this.actors.get(id));
    g.state = 'set';
    g.t = 0;
  }
  // A bout of practice: to their marks, a few blows, apart again, breathe, once more. Where one half meets the other, whoever has been hit three times goes and sits down.
  #practises(g, dt) {
    const all = l => l.map(id => this.actors.get(id)).filter(a => a && !a.scene),
      [A, B] = [all(g.a), all(g.b)],
      both = [...A, ...B],
      busy = this.scene && (this.scene.g === g || g.wide);
    g.t += dt;
    if (!A.length || !B.length) return;
    if (busy) {
      if (g.state === 'fight') this.#stops(g);
      return;
    }
    if (g.state === 'set') {
      if ((both.every(a => a.there) || g.t > 14) && g.t > 1 + 0.4 * g.k) {
        g.state = 'fight';
        g.t = 0;
        g.n++;
        g.long = g.wide ? 70 : 8 + 9 * hash(g.k, g.n, 3505);
        for (const [l, foes] of [[A, g.b], [B, g.a]]) for (const a of l) this.#into(a, foes, g.wide ? { mild: true, takes: 3, onDown: () => (a.out = this.t) } : { mild: true }); // prettier-ignore
      }
      return;
    }
    for (const a of both)
      if (a.fights && a.out && this.t - a.out > 2.6) {
        this.#parts(a); // up again, and out of it
        a.rises = 1.9;
      }
    const left = l => l.filter(a => a.fights && !a.out).length;
    if (g.t > g.long || (g.wide && (!left(A) || !left(B)))) {
      this.#stops(g);
      g.t = -(g.wide ? 12 : 3 + 4 * hash(g.k, g.n, 3506));
      for (const a of both) a.out = false;
    }
  }

  // ---------------------------------------------------------------- too far
  // The rules have said that it has happened (trouble): here it is seen. Somebody goes on hitting one who is down, and somebody with a whip comes across the sand.
  #watches(h, dt) {
    const D = h.day;
    if (!D || D.day !== floor(this.g.date())) return;
    for (const t of D.trouble) {
      const late = this.u - t.at;
      if (late < 0 || this.told?.has(t)) continue;
      (this.told ??= new WeakSet()).add(t);
      if (late > 0.012 || this.scene) continue;
      const [a, b] = [this.actors.get(t.who), this.actors.get(t.of)],
        w = this.actors.get(h.whip);
      if (!a || !w || (t.of && !b)) continue;
      const g = a.group;
      this.scene = { ...t, a, b, w, g, t: 0, by: 0, cracks: 0 };
      if (g) this.#stops(g);
      for (const q of [a, b]) if (q) ((q.scene = true), (q.held = true));
      if (b) {
        const X = a.x,
          Z = a.z,
          d = hypot(b.x - X, b.z - Z) || 1;
        b.x = X + ((b.x - X) / d) * 1.1;
        b.z = Z + ((b.z - Z) / d) * 1.1;
        a.yaw = atan2(a.x - b.x, a.z - b.z);
        b.yaw = a.yaw + PI;
        b.act = 'cowers';
        a.act = 'kicks';
      } else a.act = 'idle-tired';
      if (this.near && this.far < 60)
        this.g.hint(t.of ? `${a.p.name} does not stop.` : `${a.p.name} leans on the post.`, 4);
    }
    const s = this.scene;
    if (!s) return;
    s.t += dt;
    const { a, b, w } = s,
      x = a.x - sin(a.yaw + 1.2) * -2.3,
      z = a.z - cos(a.yaw + 1.2) * -2.3;
    w.hurries = true;
    const there = hypot(w.x - a.x, w.z - a.z) < 3.1 || s.t > 9;
    if (!s.by) {
      w.want = { x, z, y: 0, yaw: atan2(x - a.x, z - a.z), act: 'shakesfist' };
      if (!there) return;
      s.by = s.t;
      w.held = true;
    }
    const e = s.t - s.by;
    w.yaw += wrap(atan2(w.x - a.x, w.z - a.z) - w.yaw) * (1 - exp(-8 * dt));
    if (s.does === 'whip') {
      // three times, and the sound of it is over before one has seen it
      const k = floor(e / 1.5);
      w.act = 'hurls';
      w.plays = e < 4.5 ? { name: 'whips', t: e % 1.5 } : null;
      if (k < 3 && e % 1.5 > 0.62 && s.cracks <= k) {
        s.cracks = k + 1;
        this.side.lash?.cracks(this.to(a.x, a.z), this.at.y + 1.25);
        this.g.sound.crack?.(min(1, 12 / max(4, this.far)));
        a.act = 'cowers';
      }
    } else {
      w.plays = null;
      w.act = s.does === 'lets' ? 'idle-foldarms' : 'speaks';
      if (e > 0.5) a.act = s.does === 'lets' ? 'kicks' : 'stepsback';
      if (e > 2) a.act = 'idle-tired';
    }
    if (e > 6) {
      for (const q of [a, b, w]) if (q) Object.assign(q, { scene: false, held: false, act: null, plays: null, to: null, hurries: false }); // prettier-ignore
      if (b) b.rises = 1.9;
      if (s.does === 'whip') a.sore = true;
      this.scene = null;
      if (this.near && this.far < 60) this.g.hint(AFTER[s.does]?.(w.p.name, a.p.name, b?.p.name) ?? '', 5);
    }
  }

  // ---------------------------------------------------------------- with the gate open
  #shows(P, h, dt) {
    const D = h.day,
      { u } = this;
    this.verdict = max(0, (this.verdict ?? 0) - dt);
    if (!D?.show || u < GATE || u > OUT) {
      if (this.bout) this.#clears();
      return;
    }
    let B = this.bout;
    if (!B) {
      const b = D.bouts.find(b => u >= b.at - 0.006 && u < b.at + LONG && b.won === undefined);
      if (!b || (this.done ??= new WeakSet()).has(b)) return;
      B = this.bout = { b, t: 0, from: (u - b.at) * this.side.day, state: 'comes' };
      for (const [k, l] of [b.a, b.b].entries())
        l.forEach((id, i) => {
          if (id === 'you') return;
          const a = this.actors.get(id);
          if (!a) return;
          [a.gear, a.wear] = ARMS[(i + k + b.k) % ARMS.length];
          Object.assign(a, { scene: true, held: false, red: k, out: 0, hurries: false });
          a.want = { x: (i - (l.length - 1) / 2) * 2.1, z: k ? 2.6 : -4.6, y: 0, yaw: k ? 0 : PI, act: 'armraised' }; // prettier-ignore
          a.to = null;
        });
      const yours = [b.a, b.b].some(l => l.includes('you'));
      if (yours) this.g.hint('They call your name. Go down on to the sand.', 7);
      if (B.from > 12) for (const id of [...b.a, ...b.b]) { const a = this.actors.get(id); if (a) ((a.x = a.want.x), (a.z = a.want.z), (a.to = null)); } // prettier-ignore
    }
    B.t += dt;
    const { b } = B,
      sides = [b.a, b.b].map(l => l.map(id => this.actors.get(id)).filter(Boolean)),
      you = [b.a, b.b].findIndex(l => l.includes('you')),
      { st } = this.g;
    if (B.state === 'comes') {
      const [x, z] = this.back(st.x, st.z),
        on = you < 0 || (abs(x) < SX && abs(z) < SZ && st.y < this.at.y + 1.5);
      if (u > b.at + LONG * 0.55 && !on) return void this.#over(P, B, 1 - you); // nobody came
      if (!on || !(sides.flat().every(a => a.there) || B.t > 16) || B.t < 3) return;
      B.state = 'fight';
      B.t = 0;
      this.heat = 1;
      const left = max(20, (b.at + LONG - u) * this.side.day - 14),
        won = you < 0 ? b.will : null;
      B.left = left;
      sides.forEach((l, k) => {
        for (const a of l) this.#into(a, k ? b.a : b.b, { takes: won === null ? 5 : k === won ? 60 : max(2, Math.round(left / (l.length > 1 ? 15 : 9))), onDown: () => (a.out = this.t) }); // prettier-ignore
      });
      if (you >= 0) B.hp = st.hp;
      return;
    }
    const down = k => sides[k].length > 0 && sides[k].every(a => a.out || !a.fights),
      lost = you >= 0 && (st.out || st.hp < 0.12);
    if (B.state === 'fight') {
      let won = down(0) ? 1 : down(1) ? 0 : null;
      if (you >= 0) won = lost ? 1 - you : down(1 - you) ? you : null;
      // it is getting late, and some of them can hardly stand
      else if (won === null && B.t > B.left) {
        const a = sides[1 - b.will].find(a => a.fights && !a.out);
        if (a && !(B.pushes > this.t)) {
          B.pushes = this.t + 1.5;
          a.fights.takes = min(a.fights.takes, 1);
          if (B.t > B.left + 7) {
            this.side.people.brawls?.drop(a.fights, null);
            a.out = this.t;
          }
        }
      }
      if (b.won !== undefined && won === null) won = b.won;
      if (won !== null) this.#over(P, B, won);
      return;
    }
    // somebody stands there, and somebody looks up
    for (const a of sides[B.won]) if (a.fights && B.t > 1) { this.#parts(a); a.held = true; a.act = b.kind === 'main' || b.kind === 'row' ? (B.t < 7 ? 'gawks' : 'armraised') : 'armraised'; } // prettier-ignore
    for (const a of sides[B.won]) if (a.held) a.act = B.t < 6 ? 'idle-tired' : 'armraised';
    if (B.t > 7)
      for (const a of sides[1 - B.won])
        if (b.dead !== a.id && a.fights) {
          this.#parts(a);
          a.rises = 1.9;
        } else if (b.dead === a.id && a.fights && !a.lies) {
          this.heat = 1;
          const { mixes, yaw, fell } = a.fights;
          a.head = headOf({ lies: mixes?.kind ?? 'back', falls: fell });
          this.#parts(a);
          Object.assign(a, { lies: { kind: 'back', moves: 0, asks: 0, round: 0, weak: 1, ...mixes, limp: 1 }, gear: GEAR.none, wear: 0, held: true, yaw: yaw - this.at.yaw }); // prettier-ignore
        }
    if (B.t > 14) this.#clears();
  }
  #over(P, B, won) {
    const came = B.state === 'fight';
    Object.assign(B, { state: 'over', t: 0, won });
    this.heat = 1;
    this.verdict = 8;
    const yours = [...B.b.a, ...B.b.b].includes('you');
    if (B.b.won === undefined) P.settles(B.b, yours ? won : B.b.will, came);
    if (yours && !came)
      this.g.hint('They have called your name three times. Somebody laughs, up there. Then they call the next.', 7); // prettier-ignore
    else if (yours) {
      const mine = B.b[won ? 'b' : 'a'].includes('you'),
        { st } = this.g,
        n = P.due();
      st.bag.coin += n;
      st.hp = max(st.hp, 0.3);
      this.g.hint(mine ? `They are on their feet. They are shouting, and it is for you. ${n} coin.` : `The sand is warm. Somebody takes you under the arms. ${n} coin, for having stood there.`, 7); // prettier-ignore
    } else if (this.far < 70) {
      const names = l => l.map(id => this.actors.get(id)?.p.name).filter(Boolean);
      const W = names(B.b[won ? 'b' : 'a']);
      if (W.length)
        this.g.hint(W.length > 2 ? `${W[0]} and theirs are the last who stand.` : `${W.join(' and ')}.`, 4);
    }
  }
  #clears() {
    const { b } = this.bout;
    (this.done ??= new WeakSet()).add(b);
    for (const id of [...b.a, ...b.b]) {
      const a = this.actors.get(id);
      if (!a) continue;
      this.#parts(a);
      if (a.lies) this.#fetches(a);
      else Object.assign(a, { scene: false, held: false, act: null, red: undefined, to: null });
    }
    this.bout = null;
  }

  // One of them will not get up again. Somebody they have shared a wall with takes them under the arms, and out by the small door.
  #fetches(a) {
    const by = [...this.actors.values()]
      .filter(o => o.m && !o.whip && !o.scene && !o.fights)
      .sort(
        (p, q) => hypot(p.x - a.x, p.z - a.z) + 30 * p.hurt - hypot(q.x - a.x, q.z - a.z) - 30 * q.hurt,
      )[0];
    if (!by || !this.near) return this.#drops(a);
    Object.assign(by, { scene: true, to: null, gear: GEAR.none, wear: 0 });
    (this.last ??= []).push({ a, by, t: 0 });
  }
  #carries(dt) {
    this.last = this.last?.filter(o => {
      const { a, by } = o,
        e = a.head ?? 1, // which end of them the head is
        head = [a.x + sin(a.yaw) * 1.05 * e, a.z + cos(a.yaw) * 1.05 * e];
      o.t += dt;
      if (!this.actors.has(by.id) || !this.actors.has(a.id)) return (this.#drops(a), Object.assign(by, { scene: false, held: false, drags: null, to: null }), false); // prettier-ignore
      if (!o.holds) {
        by.want = { x: head[0], z: head[1], y: 0, yaw: a.yaw + (e < 0 ? PI : 0), act: 'bowed' };
        if (by.there && hypot(by.x - head[0], by.z - head[1]) < 0.1) {
          // on to their back first, with the head where it was
          o.holds = o.t;
          if (a.head < 0) a.yaw += PI;
          a.head = 1;
          Object.assign(a.lies, { kind: 'back', behind: false });
        }
        return true;
      }
      if (o.t - o.holds < 1.6) return true;
      // backwards, with their eyes on whoever they have
      Object.assign(by, { held: true, drags: {} });
      const [X, Z] = o.in ? [DOOR[0], DOOR[1] + 3] : DOOR,
        want = atan2(X - by.x, Z - by.z),
        v = 0.66 * dt;
      a.yaw += max(-1.1 * dt, min(1.1 * dt, wrap(want + (e < 0 ? PI : 0) - a.yaw)));
      a.x += sin(a.yaw) * v * e;
      a.z += cos(a.yaw) * v * e;
      Object.assign(by, {
        x: a.x + sin(a.yaw) * 1.05 * e,
        z: a.z + cos(a.yaw) * 1.05 * e,
        yaw: a.yaw + (e < 0 ? PI : 0),
      });
      if (hypot(by.x - X, by.z - Z) > 0.5 && o.t < 90) return true;
      if (!o.in) return (o.in = true);
      this.#drops(a);
      Object.assign(by, { scene: false, held: false, drags: null, to: null, x: DOOR[0], z: DOOR[1] - 1 });
      return false;
    });
  }

  // ---------------------------------------------------------------- whoever plays, with something of wood in the hand
  spars(id) {
    const a = this.actors.get(id),
      { st } = this.g;
    if (!a || this.spar) return;
    if (a.group) this.#stops(a.group);
    a.scene = true;
    a.held = false;
    a.gear = STAFF;
    a.wear = 0;
    this.spar = { a, hp: st.hp, hits: 0, t: 0 };
    a.p.hit = 0;
    this.#into(a, ['you'], { mild: true });
    this.g.hint(`${a.p.name} nods, and steps back. Nobody is to be hurt. Walk away when you have had enough.`, 6); // prettier-ignore
  }
  #sparring(P, dt) {
    const s = this.spar;
    if (!s) return;
    s.t += dt;
    const { st } = this.g,
      { a } = s,
      hits = a.p.hit ?? 0,
      far = a.fights ? hypot(st.x - a.fights.x, st.z - a.fights.z) : 99,
      end = st.hp < s.hp - 0.3 || st.out ? 'lost' : hits >= 4 ? 'won' : far > 9 || s.t > 90 ? 'left' : null;
    if (!end) return;
    if (st.out) this.g.fight.wake();
    this.#parts(a);
    Object.assign(a, { scene: false, act: null, to: null });
    st.hp = max(st.hp, s.hp - 0.08); // bruises, no more
    P.spars(a.id, a.p.rough > 2.2);
    a.p.rough = 0;
    this.spar = null;
    this.g.hint({ lost: `“Again tomorrow,” says ${a.p.name}, and gives you a hand up.`, won: `${a.p.name} lets the staff sink, and laughs. “Enough. Enough.”`, left: `${a.p.name} shrugs, and goes back to the others.` }[end], 6); // prettier-ignore
  }

  // ---------------------------------------------------------------- those who have come to see it
  #packs(P, h) {
    const { side } = this,
      D = h.day,
      { u } = this;
    if (!D?.show || u < GATE - 0.002 || u > OUT + 0.03) return void (this.packed = null);
    const few = side.lite ? LITE : 1;
    if (!this.packed) {
      const ways = (this.g.stage.packed ??= new Ways(this.g.stage.moves)),
        n = floor(min(this.seats.length, FULL) * few);
      this.packed = this.seats
        .filter((_, i) => few === 1 || hash(i, 2, 3510) < few + 0.1)
        .slice(0, n)
        .map((q, i) => ({ q, i, by: new Packed(ways, i * 31 + 5, { calm: q.row ? 'sways' : 'overrail', loud: q.row ? (i % 5 === 0 ? 'jeers' : 'cheers') : 'railroars', holds: hash(i, 3, 3510) < 0.25 ? { thing: 'mug', side: 1 } : null }), late: hash(i, D.day, 3511), on: false })); // prettier-ignore
      this.fresh = true;
    }
    const { eye, heading } = this.g,
      fill = (u - GATE) / 0.03,
      empty = (u - OUT + 0.012) / 0.03;
    for (const e of this.packed) {
      const want = e.late < fill && e.late > empty;
      if (e.on === want) continue;
      // nobody comes out of the air before one's eyes, as long as there is time to wait
      const [X, Z] = (e.at ??= this.to(e.q.x, e.q.z)),
        before = -(X - eye.x) * sin(heading ?? 0) - (Z - eye.z) * cos(heading ?? 0) > 0;
      if (!this.fresh && before && hypot(X - eye.x, Z - eye.z) < 70 && (want ? e.late > fill - 0.9 : e.late > empty - 0.9)) continue; // prettier-ignore
      e.on = want;
    }
    this.fresh = false;
  }
  crowd(dt) {
    const { side } = this,
      l = [];
    if (this.packed) {
      const t = this.t,
        { eye } = this.g;
      this.heat = max(this.bout ? 0.3 : 0.1, (this.heat ?? 0.2) - 0.05 * dt);
      for (const e of this.packed) {
        if (!e.on) continue;
        if (!e.look) {
          const h = k => hash(e.i, k, 3512),
            p = { id: 50000 + e.i, name: '', folk: 'yard', job: h(1) < 0.12 && !e.q.row ? 'trader' : 'townsman', trade: ['weaver', 'porter', 'baker', 'carpenter', 'farmer', 'smith'][floor(h(2) * 6)], home: null, health: 1, born: -17 - 45 * h(3), bold: h(4), grudge: {}, parents: [] }, // prettier-ignore
            [x, z] = e.at;
          e.look = { ...side.people.look(side.world, p, { x, z, plain: true }), x, z, x0: x, z0: z, y: this.at.y + e.q.y, yaw: e.q.yaw + this.at.yaw, packed: e.by }; // prettier-ignore
        }
        const n = floor(t / (1.6 + 2.2 * e.late) + 9 * e.late);
        e.by.up = hash(e.i, n, 3513) < this.heat * 0.95 ? 1 : 0;
        e.look.d = hypot(e.look.x - eye.x, e.look.z - eye.z);
        l.push(e.look);
      }
    }
    side.seat(l, dt);
    return l.length;
  }

  // ---------------------------------------------------------------- every frame
  update(dt, st, playing) {
    const P = this.rules,
      h = P?.house;
    this.t += dt;
    this.near = this.far < 150;
    if (this.let > 0) this.let -= dt; // somebody has been let in, and the gate is not shut at once
    if (!h) {
      if (this.actors.size || this.packed) this.leaves();
      return;
    }
    this.#sends(P, h);
    for (const g of this.groups) this.#practises(g, dt);
    this.#watches(h, dt);
    this.#shows(P, h, dt);
    this.#packs(P, h);
    this.#carries(dt);
    this.#sparring(P, dt);
    for (const a of this.actors.values()) this.#moves(a, dt);
    if (playing) this.#door(P, st);
  }
  show(add) {
    const { at } = this;
    for (const a of this.actors.values()) {
      const [x, z] = this.to(a.x, a.z),
        w = a.want ?? {},
        on = a.there && !a.held && !a.fights,
        o = { x, z, yaw: a.yaw + at.yaw, y: at.y + a.y, gear: a.gear ?? GEAR.none, exact: true, yard: a };
      if (a.m) {
        a.p.kit = { gear: o.gear, wear: a.wear ?? 0 };
        o.fit = this.#strips(a, a.id === this.rules.house?.whip ? 2 : (a.red ?? 1));
        o.hood = 0;
      } else if (a.above && a.p.job !== 'guard') o.hood = 0;
      if (a.rises > 0) {
        a.rises -= this.dt;
        o.plays = { name: 'getsup', t: 1.9 - a.rises };
      } else if (a.lies) o.mixes = a.lies;
      else if (a.drags) o.drags = a.drags;
      else if (a.held) {
        o.act = a.act ?? 'idle-a';
        if (a.plays) o.plays = a.plays;
      } else if (on) {
        o.act = w.act ?? undefined;
        if (w.seat) o.seat = w.seat;
      }
      add(this.side.world, a.p, o);
    }
  }
  // The whip hangs from the hand of whoever has it, and does what such a thing does.
  whip(dt) {
    const h = this.rules?.house,
      a = h && this.actors.get(h.whip);
    if (!a?.whip || this.far > 90) return this.side.lash?.hide();
    const s = this.side.people.crowd.stuck(a.key, {
      part: PART.handR,
      at: [0.235, 0.83, -0.02],
      way: [0, -0.3, -1],
    });
    if (!s) return this.side.lash?.hide();
    (this.side.lash ??= new Lash(this.g.stage.scene)).update(dt, s, this.at.y + 0.03, this.g.eye);
  }

  // ---------------------------------------------------------------- the gate
  // Two with spears stand in it, and whoever has no business there is set back before it. The back door is not guarded: it is only not theirs.
  #door(P, st) {
    if (this.g.flight?.on || P.way() || P.open || st.y > this.at.y + 2.2) return;
    const [x, z] = this.back(st.x, st.z);
    if (abs(x) > 1.9 || z < Z0 - 0.5 || z > Z0 + 1.6) return;
    const [X, Z] = this.to(x, Z0 - 0.6);
    st.x = X;
    st.z = Z;
    if (!(this.told2 > this.t - 5)) {
      this.told2 = this.t;
      this.g.hint('Two spears come down across the gate. “Not today. On the open day, or with coin.”', 5);
    }
  }
  // How loud they are.
  spots() {
    const on = this.packed?.filter(e => e.on).length ?? 0;
    if (!on) return [];
    return [{ kind: 'crowd', x: this.at.x, y: this.at.y + 4, z: this.at.z, loud: min(1, on / 160) * (0.35 + 0.8 * (this.heat ?? 0.3)), near: 16 }]; // prettier-ignore
  }
  lit() {
    const P = this.rules;
    if (!P?.house || (this.u > 0.02 && this.u < 0.58)) return [];
    return [[-SX - 1, 2.6, -9], [SX + 1, 2.6, 3], [0, UP + 1.6, 14.6]].map(([x, y, z]) => { const [X, Z] = this.to(x, z); return { x: X, y: this.at.y + y, z: Z }; }); // prettier-ignore
  }
}
const AFTER = {
  whip: (w, a) => `${w} rolls up the whip. ${a} says nothing at all.`,
  parts: w => `“It is practice,” says ${w}, quite quietly.`,
  again: (w, a, b) => `“You two. Together. Until it is dark.” ${b} spits out some sand.`,
  row: (w, a, b) => `“Keep it for the open gate,” says ${w}. ${a} and ${b} look at each other.`,
  lets: w => `${w} has looked at the sky the whole time.`,
};

export class Schoolyards extends Part {
  constructor(g, homes, day) {
    super();
    Object.assign(this, { g, homes, day, name: 'schoolyards' });
    this.words = schoolwords(g);
    this.stage = g.stage.part();
    this.stage.show(false);
    this.lite = !!globalThis.matchMedia?.('(pointer:coarse)').matches;
    const def = { name: 'the people of the yard', wants: {}, arms: 1, dye: 9, sign: 3 },
      you = { yard: 0 };
    this.world = {
      tag: TAG,
      s: { people: {}, folks: { yard: { leader: null, regard: {} } }, parties: [], log: [], marks: [], places: {}, roads: {}, you, hour: 0 }, // prettier-ignore
      set: { folks: { yard: def } },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: p => -p.born,
      def: () => def,
      leader: () => null,
      fighters: () => [],
      own: () => 0,
      you: () => 0,
      wrong() {},
      friend: p => p.yard?.spar?.a.p !== p && !p.yard?.bout,
      // blows of whoever plays: they are counted, and hardly more than that
      strike: (p, n) => {
        p.hit = (p.hit ?? 0) + 1;
        p.rough = (p.rough ?? 0) + n;
        const f = p.yard?.actors.get(p.of)?.fights;
        if (f?.takes > 0 && --f.takes === 0) {
          this.people.brawls?.drop(f, null);
          f.onDown?.(f);
        }
        return false;
      },
      talk: o => this.words.says(o.p),
    };
    this.people = new People(
      this.stage,
      homes,
      { up: (x, z) => this.up(x, z), clear: () => true },
      { day, max: 64 },
    );
    this.people.more = add => {
      for (const y of this.all) if (y.far < FOLK) y.show(add);
    };
  }
  up(x, z) {
    const y = this.all.find(y => abs(y.at.x - x) < 60 && abs(y.at.z - z) < 60);
    if (y) {
      const [u, v] = y.back(x, z);
      if (abs(u) < X1 && v > Z0 && v < SIZE.z1) return y.at.y;
    }
    return this.stage.clip.h(x, z);
  }
  get all() {
    return (this.list ??= yards.map(o => new Yard(this, o)));
  }
  // Is anybody near one of them?
  get close() {
    return this.all.some(y => y.far < SEEN + 60);
  }
  seat(l, dt) {
    if (!this.crowd) {
      if (!l.length) return;
      const { U } = this.homes;
      this.crowd = new Crowd(this.stage, { max: FULL + 10, uFolk: U.uFolk, uFire: U.uFire, uBounce: U.uBounce, mat: this.homes.mat, packed: true }); // prettier-ignore
    }
    this.crowd.show(l, dt);
  }
  update(dt, { day, playing }) {
    this.world.s.hour = day * 24;
    let any = null;
    for (const y of this.all) {
      const { far } = y;
      y.dt = dt;
      if (far > SEEN + 60) {
        if (y.drawn) y.clear();
        continue;
      }
      if ((y.look = (y.look ?? 0) - dt) < 0 && far < SEEN) {
        y.look = 0.15;
        y.draw();
      }
      if (far < FOLK) {
        y.update(dt, this.g.st, playing);
        any = y;
      } else if (y.actors.size) y.leaves();
    }
    this.people.update(dt, day, this.g.st, playing);
    any?.whip(dt);
    any?.crowd(dt);
    if (!any) this.lash?.hide();
  }
  hide() {
    for (const y of this.all) y.clear();
  }
  clear() {
    for (const y of this.all) y.clear();
  }
  hands(st) {
    return this.all.flatMap(y => (y.far < 60 ? this.words.hands(y, st) : []));
  }
  spots() {
    return this.all.flatMap(y => (y.far < 260 ? y.spots() : []));
  }
  lit() {
    return this.all.flatMap(y => (y.far < 300 ? y.lit() : []));
  }
  // Where one can be taken to have a look (visit.js).
  stops(city) {
    const { g } = this,
      y = this.all.find(y => y.at.id === city.name);
    if (!y) return [];
    const P = () => y.rules,
      see = (x, z, X, Z) => {
        const [a, b] = y.to(x, z),
          [c, d] = y.to(X, Z);
        return { x: a, z: b, yaw: atan2(a - c, b - d), pitch: 0.05 };
      },
      goes = h => {
        g.st.T = floor(g.st.T) + (g.st.T % 1 > h ? 1 : 0) + h;
        g.living.advance(g.date());
        if (!P().house) P().begins(); // for a look at it, somebody begins one
        g.living.advance(g.date());
      },
      name = `${city.title}, the house that keeps fighters`;
    return [
      [`${name}: before the gate`, () => see(-3, Z0 - 11, 0, 0)],
      [name + ': practice', () => (goes(0.17), P().pays(0), see(-5, 7, 2, -4))],
      [name + ': all of them at once', () => (goes(0.4), P().pays(0), see(6, 7, -1, -3))],
      [name + ': the gate is open', () => (goes(0.32), P().shows(), see(1, -10, 0, 0))],
    ];
  }
  // Somebody of a city who belongs to one of these, or has gone to look on an open day: not to be met in its streets. u: the part of the day.
  holds(city, i, u) {
    const s = this.g.roads?.trade?.works[city.name]?.school?.s,
      h = s?.house;
    if (!h) return false;
    if (h.day?.show && u > GATE - 0.01 && u < OUT + 0.02 && hash(i, h.day.day, 3511) < 0.14) return true;
    const key = h.men.map(m => m.id).join(),
      kept = ((this.kept ??= {})[city.name] ??= {});
    if (kept.key !== key) Object.assign(kept, { key, of: new Set(h.men.map(m => city.thousand.at(m.id))) }); // prettier-ignore
    return kept.of.has(i);
  }
}
