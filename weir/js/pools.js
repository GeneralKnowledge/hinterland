// Where water is quiet, and who lives there because of it. Nobody marks a pool: it is found in the running water itself, whoever made it: a bend
// that was dug out, an old bed the brook has left, a mill's bank, a beaver's dam. When the water goes, so do they. No drawing in here.
import { SIZE } from './land.js';

const CALM = 0.24, // metres a second a duck does not have to paddle against
  DEEP = 0.26;
// Every quiet stretch: { cells, edge: dry squares beside it, area, most: deepest, x, z }, the largest first.
export function pools(f, least = 12) {
  const { nx, nz, h, lo, hi } = f,
    seen = new Uint8Array(nx * nz),
    calm = c => {
      if (h[c] < DEEP) return false;
      const [a, b] = f.speed(c);
      return a * a + b * b < CALM * CALM;
    },
    out = [];
  for (let j = 2; j < nz - 2; j++)
    for (let i = Math.max(2, lo[j]), e = Math.min(nx - 3, hi[j]); i <= e; i++) {
      const s = j * nx + i;
      if (seen[s] || !calm(s)) continue;
      const cells = [s],
        edge = new Set();
      let x = 0,
        z = 0,
        most = 0,
        deep = 0;
      seen[s] = 1;
      for (let k = 0; k < cells.length; k++) {
        const c = cells[k],
          [a, b] = f.at(c);
        x += a;
        z += b;
        deep += h[c];
        most = Math.max(most, h[c]);
        for (const o of [c - 1, c + 1, c - nx, c + nx]) {
          if (o < nx || o >= nx * (nz - 1) || seen[o]) continue;
          if (calm(o)) (seen[o] = 1), cells.push(o);
          else if (h[o] < 0.1) edge.add(o);
        }
      }
      const area = cells.length * SIZE * SIZE;
      if (area < least) continue;
      // its middle: a square of it, as a crooked one has its true middle on land
      let at = 0,
        d = 1e9;
      for (const c of cells) {
        const [a, b] = f.at(c),
          q = Math.hypot(a - x / cells.length, b - z / cells.length);
        if (q < d) ((d = q), (at = c));
      }
      const [mx, mz] = f.at(at);
      out.push({ cells, inside: new Set(cells), edge: [...edge], area, most, deep: deep / cells.length, x: mx, z: mz, y: f.bed[at] + h[at] });
    }
  return out.sort((a, b) => b.area - a.area);
}
// How many of each a pool feeds and hides. Swans need a long run of open water to rise from; a heron needs a shallow edge and fish.
export const holds = p => ({
  duck: Math.min(12, Math.floor(p.area / 34)),
  swan: p.area > 230 && p.most > 0.6 ? (p.area > 1200 ? 4 : 2) : 0,
  heron: p.area > 26 && p.edge.length > 5 ? (p.area > 900 ? 2 : 1) : 0,
  fish: Math.min(46, Math.round(p.area * Math.min(1.2, p.deep) * 0.3)),
});
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  turnTo = (o, want, most) => {
    const t = Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw));
    o.yaw += Math.max(-most, Math.min(most, t));
    return Math.abs(t);
  };
const MOST = { duck: 22, swan: 6, heron: 3, fish: 80 };

export class Life {
  // shade: [{ x, z, r }] where a tree hangs over the water: fish stand there. on(what, x, z, k): something that can be heard or seen on the water.
  constructor({ flow, ground, shade = [], blocked = () => false, wood = () => false, rand = Math.random, on = () => {} }) {
    Object.assign(this, { flow, ground, shade, blocked, wood, rand, on, pools: [], birds: [], fish: [], deer: [], clock: 0, next: 0, come: 25, leap: 6 });
  }
  // One quiet square of a pool, or one that suits better out of a few.
  #spot(p, good = null, tries = 6) {
    let best = null,
      most = -1e9;
    for (let i = 0; i < (good ? tries : 1); i++) {
      const c = p.cells[Math.floor(this.rand() * p.cells.length)],
        [x, z] = this.flow.at(c),
        o = { x: x + (this.rand() - 0.5) * 0.6, z: z + (this.rand() - 0.5) * 0.6, c },
        s = good ? good(o) : 0;
      if (s > most) ((most = s), (best = o));
    }
    return best;
  }
  #edge(p) {
    // where a bank goes down gently
    let best = null,
      least = 1e9;
    for (let i = 0; i < 14; i++) {
      const c = p.edge[Math.floor(this.rand() * p.edge.length)];
      if (c === undefined) return null;
      const [x, z] = this.flow.at(c),
        up = this.flow.ground[c] - p.y,
        s = Math.abs(up - 0.1) + (this.blocked(x, z) ? 9 : 0) + this.rand() * 0.2;
      if (s < least) ((least = s), (best = { x, z }));
    }
    return best;
  }
  pool(o) {
    const c = this.flow.cell(o.x, o.z);
    return this.pools.find(p => p.inside.has(c)) ?? this.pools.reduce((a, p) => (!a || far(p, o) < far(a, o) ? p : a), null);
  }
  // Looks over the water again: some come, some go. now: at once, because time has passed that nobody saw.
  survey(now = false) {
    this.pools = pools(this.flow);
    const left = { ...MOST },
      is = new Map(this.pools.map(p => [p, { duck: [], swan: [], heron: [], fish: [] }]));
    if (now) {
      this.birds = [];
      this.fish = [];
      this.deer = [];
    }
    for (const o of this.birds) if (!o.child && o.mood !== 'gone') is.get(this.pool(o.to ?? o))?.[o.kind].push(o);
    for (const o of this.fish) is.get(this.pool(o))?.fish.push(o);
    for (const p of this.pools) {
      const want = holds(p),
        here = is.get(p);
      p.want = want;
      for (const kind of ['duck', 'swan', 'heron']) {
        const n = Math.min(want[kind], left[kind]);
        left[kind] -= n;
        const l = here[kind];
        if (l.length > n + (kind === 'duck' ? 1 : 0)) this.#leave(l[l.length - 1]);
        else for (let i = l.length; i < n && (now || i === l.length); i++) this.#arrive(kind, p, now, i);
      }
      const n = Math.min(want.fish, left.fish);
      left.fish -= n;
      for (let i = here.fish.length; i < n && (now || i < here.fish.length + 3); i++) this.fish.push({ ...this.#spot(p), yaw: this.rand() * 6.28, v: 0.2, size: 0.6 + 0.8 * this.rand(), seed: this.rand(), shoal: Math.floor(i / 7), goal: null, wait: 0 }); // prettier-ignore
      for (const o of here.fish.slice(n + 4)) o.gone = true;
    }
    // what lies on the dry is a heron's
    this.fish = this.fish.filter(o => !o.gone && this.flow.h[this.flow.cell(o.x, o.z)] > 0.1);
    if (!this.pools.length) for (const o of this.birds) if (o.mood !== 'gone') this.#leave(o);
    if (now) this.#visit(true);
  }
  #arrive(kind, p, now, i) {
    const to = kind === 'heron' ? this.#edge(p) : this.#spot(p);
    if (!to) return;
    const o = { kind, id: this.rand(), x: to.x, z: to.z, y: 0, yaw: this.rand() * 6.28, v: 0, step: 0, coat: kind === 'duck' ? i % 2 : 0, size: 0.94 + 0.12 * this.rand(), mood: 'be', wait: this.rand() * 6, low: 0, tip: 0, fold: 1, goal: null }; // prettier-ignore
    if (!now) {
      const a = this.rand() * 6.28;
      Object.assign(o, { x: to.x + Math.cos(a) * 70, z: to.z + Math.sin(a) * 70, y: 24 });
      this.#fly(o, to);
    }
    this.birds.push(o);
    // every so often a duck has young, who swim behind her in a row; swans have grey ones
    if (this.birds.filter(b => b.child).length > 14) return;
    if ((kind === 'duck' && o.coat && p.area > 60 && this.rand() < 0.5) || (kind === 'swan' && i % 2 === 0 && this.rand() < 0.6))
      for (let k = 0, ahead = o, n = kind === 'swan' ? 3 : 4 + Math.floor(this.rand() * 4); k < n; k++) {
        const c = { kind, child: o, ahead, id: this.rand(), x: o.x + 0.3 * (k + 1), z: o.z, y: o.y, yaw: o.yaw, v: 0, step: 0, coat: kind === 'swan' ? 1 : 2, size: kind === 'swan' ? 0.42 : 0.4, mood: now ? 'be' : 'wait', low: 0, tip: 0, fold: 1 }; // prettier-ignore
        this.birds.push(c);
        ahead = c;
      }
  }
  #fly(o, to) {
    const d = Math.max(6, far(o, to));
    Object.assign(o, { mood: 'fly', to, from: { x: o.x, y: o.y, z: o.z }, t: 0, long: d / (o.kind === 'heron' ? 7 : 11), high: Math.min(9, d * 0.18), low: 0, tip: 0 });
  }
  #leave(o) {
    const a = this.rand() * 6.28;
    this.#fly(o, { x: o.x + Math.cos(a) * 160, z: o.z + Math.sin(a) * 160, y: 34 });
    o.mood = 'gone';
  }
  #level(x, z) {
    const y = this.flow.level(x, z);
    return Number.isFinite(y) ? y : this.ground(x, z);
  }
  update(dt, person) {
    this.clock += dt;
    if ((this.next -= dt) < 0) {
      this.next = 5;
      this.survey();
    }
    for (const o of this.birds) o.kind === 'heron' ? this.#heron(o, dt, person) : this.#bird(o, dt, person);
    this.birds = this.birds.filter(o => !o.over && !(o.child && !this.birds.includes(o.child)));
    this.#swim(dt, person);
    this.#deer(dt, person);
    if ((this.come -= dt) < 0) {
      this.come = 100 + 80 * this.rand();
      this.#visit(false);
    }
  }
  #air(o, dt) {
    o.t += dt / o.long;
    const t = Math.min(1, o.t),
      { from, to } = o,
      end = to.y ?? this.#level(to.x, to.z);
    turnTo(o, Math.atan2(-(to.x - from.x), -(to.z - from.z)), dt * 5);
    o.x = from.x + (to.x - from.x) * t;
    o.z = from.z + (to.z - from.z) * t;
    o.y = from.y + (end - from.y) * t + o.high * 4 * t * (1 - t);
    o.fold = Math.max(0, 1 - Math.min(t, 1 - t) * o.long * 2.5);
    o.v = 2;
    if (t < 1) return;
    if (o.mood === 'gone') return void (o.over = true);
    Object.assign(o, { mood: 'be', to: null, fold: 1, v: 0.6, wait: 3 });
    if (o.kind !== 'heron') this.on('land', o.x, o.z, o.kind === 'swan' ? 1.6 : 0.8);
    for (const c of this.birds) if (c.child === o) Object.assign(c, { mood: 'be', x: o.x + this.rand() - 0.5, z: o.z + this.rand() - 0.5 });
  }
  #bird(o, dt, person) {
    if (o.mood === 'fly' || o.mood === 'gone') return this.#air(o, dt);
    if (o.mood === 'wait') return;
    const near = person ? far(person, o) : 99,
      shy = o.kind === 'swan' ? 2.5 : 5.5;
    if (o.child) {
      // behind whoever is in front; never beside their mother when somebody is near, but behind her
      const d = far(o, o.ahead),
        want = o.ahead === o.child ? 0.42 : 0.26;
      turnTo(o, Math.atan2(-(o.ahead.x - o.x), -(o.ahead.z - o.z)), dt * 6);
      o.v += (Math.max(0, Math.min(2, (d - want * (o.kind === 'swan' ? 2.4 : 1)) * 2.2)) - o.v) * (1 - Math.exp(-dt * 6));
    } else {
      const p = this.pool(o);
      if (!p) return this.#leave(o);
      if (near < (o.kind === 'swan' ? 1.2 : 2.4) && person && !person.still) {
        // up and away, to where nobody is
        const q = this.pools.filter(k => far(k, person) > 18)[0] ?? p;
        this.on('up', o.x, o.z, 1);
        return this.#fly(o, this.#spot(q, s => far(s, person), 12));
      }
      if (near < shy) {
        if (!o.scared) ((o.scared = true), (o.goal = this.#spot(p, s => far(s, person) - 0.3 * far(s, o), 14)));
        o.tip = 0;
      } else if (near > shy + 3) o.scared = false;
      o.wait -= dt;
      if (o.goal) {
        const d = far(o, o.goal),
          off = turnTo(o, Math.atan2(-(o.goal.x - o.x), -(o.goal.z - o.z)), dt * (o.scared ? 3 : 1.3)),
          pace = (o.kind === 'swan' ? 0.42 : 0.3) * (o.scared ? 3.4 : 1);
        o.v += (pace * (1 - 0.6 * Math.min(1, off)) * Math.min(1, d) - o.v) * (1 - Math.exp(-dt * 2));
        if (d < 0.5) ((o.goal = null), (o.wait = 2 + 9 * this.rand()));
      } else {
        o.v *= Math.exp(-dt * 0.8);
        if (o.wait < 0) {
          const pair = this.birds.find(b => b !== o && b.kind === o.kind && !b.child && b.goal && far(b, o) < 14),
            r = this.rand();
          if (r < 0.4) Object.assign(o, { feed: 2.5 + 3 * this.rand(), wait: 6 });
          // they keep together, more or less
          else o.goal = this.#spot(p, s => (pair ? -far(s, pair.goal) : -0.5 * far(s, o)) + (this.blocked(s.x, s.z) ? -50 : 0), 7);
        }
      }
      o.feed = Math.max(0, (o.feed ?? 0) - dt);
      const deep = this.flow.h[this.flow.cell(o.x, o.z)] ?? 0,
        eat = o.feed > 0 && !o.scared;
      // a duck stands on its head, a swan only reaches down
      o.tip += ((eat && o.kind === 'duck' && deep > 0.3 ? 1 : 0) - o.tip) * (1 - Math.exp(-dt * 4));
      o.low += ((eat && o.kind === 'swan' ? 1 : 0) - o.low) * (1 - Math.exp(-dt * 2));
    }
    // the stream takes them along a little
    const c = this.flow.cell(o.x, o.z),
      [a, b] = c > 0 ? this.flow.speed(c) : [0, 0],
      nx = o.x + (-Math.sin(o.yaw) * o.v + a * 0.25) * dt,
      nz = o.z + (-Math.cos(o.yaw) * o.v + b * 0.25) * dt;
    if (this.flow.h[this.flow.cell(nx, nz)] > 0.12 && !this.blocked(nx, nz)) ((o.x = nx), (o.z = nz));
    else if (!o.child) o.goal = null;
    o.y = this.#level(o.x, o.z);
  }
  // Stands for minutes on end, takes a slow step, and then is very quick once.
  #heron(o, dt, person) {
    if (o.mood === 'fly' || o.mood === 'gone') return this.#air(o, dt);
    const p = this.pool(o);
    if (!p) return this.#leave(o);
    if (person && far(person, o) < 11) {
      const q = this.pools.filter(k => far(k, person) > 26 && k.edge.length > 5)[0],
        to = q && this.#edge(q);
      return to ? this.#fly(o, to) : this.#leave(o);
    }
    if ((o.wait -= dt) < 0) {
      o.wait = 5 + 12 * this.rand();
      if (this.rand() < 0.45) o.strike = 0.9;
      else o.goal = this.#edge(p);
      if (o.goal && far(o.goal, o) > 9) o.goal = { x: o.x + (o.goal.x - o.x) * 0.2, z: o.z + (o.goal.z - o.z) * 0.2 };
    }
    if (o.goal && !o.strike) {
      const d = far(o, o.goal);
      turnTo(o, Math.atan2(-(o.goal.x - o.x), -(o.goal.z - o.z)), dt * 1.2);
      o.v = d < 0.3 ? 0 : 0.22;
      if (d < 0.3) o.goal = null;
      const nx = o.x - Math.sin(o.yaw) * o.v * dt,
        nz = o.z - Math.cos(o.yaw) * o.v * dt,
        h = this.flow.h[this.flow.cell(nx, nz)];
      if (h < 0.34) ((o.x = nx), (o.z = nz));
      else o.goal = null;
      o.step += o.v * dt * 5;
    } else {
      o.v = 0;
      if (!(o.wet > this.clock)) ((o.wet = this.clock + 4), (o.face = this.#nearest(p, o)));
      turnTo(o, Math.atan2(-(o.face[0] - o.x), -(o.face[1] - o.z)), dt * 0.7);
    }
    if (o.strike > 0) {
      if (o.strike > 0.5 && o.strike - dt <= 0.5) this.on('strike', o.x - Math.sin(o.yaw) * 0.6, o.z - Math.cos(o.yaw) * 0.6, 0.5);
      o.strike = Math.max(0, o.strike - dt);
    }
    o.low = o.strike > 0 ? Math.min(1, (0.9 - o.strike) * 5) * Math.min(1, o.strike * 3) : 0.12;
    o.y = this.ground(o.x, o.z);
  }
  #swim(dt, person) {
    const f = this.flow,
      heron = this.birds.filter(b => b.kind === 'heron' && b.mood === 'be');
    for (const o of this.fish) {
      const from = person && far(person, o) < 3.2 ? person : heron.find(b => far(b, o) < 1.1);
      if (from) {
        o.goal = null;
        turnTo(o, Math.atan2(o.x - from.x, o.z - from.z) + Math.PI, dt * 9);
        o.v = 1.9;
        o.wait = 0.6;
      } else if ((o.wait -= dt) < 0 || !o.goal) {
        const p = this.pool(o);
        if (!p) break;
        // to the shade where there is some, and to the others of the shoal
        const mate = this.fish.find(b => b !== o && b.shoal === o.shoal && b.goal && far(b, o) < 9);
        o.goal = this.#spot(p, s => (mate ? -far(s, mate.goal) : 0) - 0.35 * far(s, o) + this.#shaded(s) * 5 + Math.min(1, f.h[s.c]) * 2, 8);
        o.wait = 3 + 9 * this.rand();
      }
      if (o.goal && !from) {
        const d = far(o, o.goal);
        turnTo(o, Math.atan2(-(o.goal.x - o.x), -(o.goal.z - o.z)) + 0.25 * Math.sin(this.clock * 0.9 + o.seed * 40), dt * 2.2);
        o.v += ((d < 0.6 ? 0.03 : 0.32) - o.v) * (1 - Math.exp(-dt * 2));
      }
      const nx = o.x - Math.sin(o.yaw) * o.v * dt,
        nz = o.z - Math.cos(o.yaw) * o.v * dt;
      if (f.h[f.cell(nx, nz)] > 0.2 && !this.blocked(nx, nz)) ((o.x = nx), (o.z = nz));
      else {
        o.yaw += 2.4 * dt * (o.seed > 0.5 ? 4 : -4);
        o.goal = null;
      }
    }
    if ((this.leap -= dt) < 0 && this.fish.length) {
      this.leap = 4 + 60 / this.fish.length + 6 * this.rand();
      const o = this.fish[Math.floor(this.rand() * this.fish.length)];
      this.on(this.rand() < 0.3 ? 'leap' : 'rise', o.x, o.z, o.size, o.yaw);
    }
  }
  #shaded(s) {
    let k = 0;
    for (const t of this.shade) k = Math.max(k, 1 - Math.hypot(t.x - s.x, t.z - s.z) / t.r);
    return Math.max(0, k);
  }
  #nearest(p, o) {
    let at = null,
      d = 1e9;
    for (const c of p.cells) {
      const q = this.flow.at(c),
        e = Math.hypot(q[0] - o.x, q[1] - o.z);
      if (e < d) ((d = e), (at = q));
    }
    return at;
  }
  // Deer come out of the wood to drink, and go back.
  #visit(now) {
    if (this.deer.length) return;
    const p = this.pools.find(q => q.area > 24 && q.edge.length > 6);
    if (!p) return;
    const at = this.#edge(p);
    if (!at) return;
    const away = Math.atan2(at.x - p.x, at.z - p.z),
      n = 2 + Math.floor(this.rand() * 3);
    for (let i = 0; i < n; i++) {
      const c = p.edge.reduce((a, e) => {
          const [x, z] = this.flow.at(e),
            s = Math.abs(Math.hypot(x - at.x, z - at.z) - 1.7 * i) + this.deer.filter(d => Math.hypot(d.drink.x - x, d.drink.z - z) < 1.3).length * 9;
          return s < a.s ? { s, x, z } : a;
        }, { s: 1e9 }), // prettier-ignore
        // a step back from the water: a deer reaches down to it
        inn = (([x, z]) => Math.atan2(x - c.x, z - c.z))(this.#nearest(p, c)),
        drink = { x: c.x - Math.sin(inn) * 0.55, z: c.z - Math.cos(inn) * 0.55, face: inn + Math.PI },
        home = { x: at.x + Math.sin(away) * (42 + 3 * i) + 2 * i, z: at.z + Math.cos(away) * (42 + 3 * i) };
      this.deer.push({ kind: 'deer', id: i + this.rand(), ...(now ? { x: drink.x, z: drink.z } : { x: home.x, z: home.z }), y: 0, yaw: now ? drink.face : away, v: 0, step: 0, low: 0, head: i === 0 && this.rand() < 0.5 ? 1 : 0, size: i === n - 1 && n > 2 ? 0.66 : 0.95, drink, home, mood: now ? 'drink' : 'come', wait: 30 + 40 * this.rand() + (now ? 60 : 0) }); // prettier-ignore
    }
  }
  #deer(dt, person) {
    for (const o of this.deer) {
      if (person && far(person, o) < (person.still ? 9 : 17) && o.mood !== 'run') for (const d of this.deer) d.mood = 'run';
      if (o.mood === 'drink') {
        o.v *= Math.exp(-dt * 5);
        turnTo(o, o.drink.face, dt * 2);
        // now and then the head comes up, and one of them always looks round
        const up = Math.sin(this.clock * 0.35 + o.id * 9) > 0.55;
        o.low += ((up ? 0 : 1) - o.low) * (1 - Math.exp(-dt * 2.5));
        if ((o.wait -= dt) < 0) o.mood = 'go';
      } else {
        const to = o.mood === 'come' ? o.drink : o.home,
          d = far(o, to);
        o.low += (0 - o.low) * (1 - Math.exp(-dt * 5));
        turnTo(o, Math.atan2(-(to.x - o.x), -(to.z - o.z)), dt * (o.mood === 'run' ? 5 : 2));
        o.v += ((o.mood === 'run' ? 8.5 : Math.min(1, 0.3 + d)) - o.v) * (1 - Math.exp(-dt * 3));
        const s = Math.min(o.v * dt, d);
        o.x -= Math.sin(o.yaw) * s;
        o.z -= Math.cos(o.yaw) * s;
        o.step += s * 3.2;
        if (d < 0.4) o.mood === 'come' ? (o.mood = 'drink') : (o.over = true);
      }
      o.y = this.ground(o.x, o.z);
    }
    this.deer = this.deer.filter(o => !o.over);
  }
}
