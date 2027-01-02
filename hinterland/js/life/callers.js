// Neighbours who come to whoever one is, because they have something to say (business.js): one at a time, on their own feet from wherever they just were.
// They call out, and then it is talked about as everything else is (village.js); whoever is left standing gives up after a while. Nobody is sent: who has
// a reason is read from the record each time, and a day on which nobody has one stays quiet.
// On the way they are not where their day would have them (base/people.js, led): js/following.js asks here as well.
import { business, tonight } from './business.js';
import { arm } from '../wares.js';
import { D, wind } from '../asking.js';

const SOON = 9, // seconds after one has come out of the door
  GAP = [75, 130], // and between two of them, while a feast is coming; so many seconds from when the last one went
  SLOW = [420, 900], // on any other day
  MANY = [7, 3], // a day
  FAR = 170, // from further off nobody sets out
  REACH = 1.9,
  WAITS = 24, // seconds they stand there and are not spoken to
  cap = (v, a, b) => Math.min(b, Math.max(a, v));

export class Callers {
  constructor(g, life) {
    Object.assign(this, { g, life, now: null, going: [], look: 0, fish: null });
  }
  // What is kept of it with the life: { day, n: so many today, next: seconds until somebody may come, had: [kinds] }.
  get s() {
    const { s } = this.life,
      day = this.life.L.b.day;
    if (s.calls?.day !== day) s.calls = { day, n: 0, next: s.calls ? 60 : SOON, had: [] };
    return s.calls;
  }
  get x() {
    const { g, life } = this,
      { st } = g;
    return { said: g.village.said, t: g.date() % 1, bag: st.bag, kit: st.kit, s: life.s, has: k => st.arms.includes(k), arm: k => (arm(st, k), (st.sword = k)), fish: this.#fish() }; // prettier-ignore
  }
  // Where the nearest water is that has fish in it, as somebody would say it who lives here.
  #fish() {
    const o = this.life.home,
      key = `${Math.round(o.x)} ${Math.round(o.z)}`;
    if (this.fish?.key === key) return this.fish.text;
    const p = this.g.angling?.nearest(o.x, o.z);
    this.fish = { key, text: p && `in the water ${Math.max(20, Math.round(D(o, p) / 10) * 10)} steps ${wind(o, p)} of here` }; // prettier-ignore
    return this.fish.text;
  }
  has(world, p) {
    return world === this.g.village.world && [this.now, ...this.going].some(o => o?.n === p.id);
  }
  show(add) {
    const { world } = this.g.village;
    if (world) for (const o of [this.now, ...this.going]) if (o) add(world, o.b, { x: o.x, z: o.z, yaw: o.yaw, exact: true, doing: 'calling', act: o.v < 0.2 && o.tells ? 'idle-talking' : undefined }); // prettier-ignore
  }
  // What the one who has come says, for the page on which one talks to them: { says, ways }, or null if p has not come for anything.
  of(p) {
    const o = this.now;
    return o?.p === p && !o.told ? o : null;
  }
  // They have had their answer.
  done(after = 2) {
    const o = this.now;
    if (!o || o.told) return;
    o.told = true;
    o.wait = after;
    this.life.L.rest.asked[`${this.life.me} called ${o.key}`] = this.life.L.b.day;
  }
  // Somebody else may come now and not only in a while: for whoever makes it short.
  hurry(s = 0) {
    this.s.next = Math.min(this.s.next, s);
  }
  #busy() {
    const { g } = this,
      { st } = g;
    return !!(g.inside() || g.angling.line || g.crowd.hunted || st.out || g.horses.on || g.flight.on || g.watch.was || g.friends || this.life.sits); // prettier-ignore
  }
  update(dt, playing) {
    const { g } = this,
      { village } = g;
    if (!village.ready || !village.world) return void (this.going.length && this.clear());
    this.going = this.going.filter(o => this.#leaves(o, dt));
    if (this.now) this.#comes(this.now, dt);
    else if (playing && !this.#busy()) {
      const { s } = this;
      if ((s.next -= dt) > 0 || (this.look -= dt) > 0) return;
      this.look = 2;
      if (s.n >= MANY[+!tonight(this.life.L, this.life.me, g.date() % 1)]) return;
      this.#sends();
    }
  }
  clear() {
    this.now = null;
    this.going = [];
  }
  // Whoever has most of a reason, and is about.
  #sends() {
    const { g, life, s } = this,
      { village, st, woods } = g,
      t = g.date() % 1;
    if (t < 0.03 || t > 0.66 || (t > 0.385 && village.L.feasts.coming(village.b.place(life.me))?.in === 0))
      return;
    if (village.within(st.x, st.z, 260) !== village.b.place(life.me)) return;
    const own = life.home,
      l = business(life.L, life.me, this.x).filter(o => !s.had.includes(o.kind) && !s.had.includes(o.p));
    for (const o of l) {
      const n = village.number(o.p),
        b = woods.people.list.find(q => q.world === village.world && q.p.id === n && !q.dead && !q.party);
      if (b?.fray || b?.down || g.following.at.has(n)) continue;
      // somebody of one's own house comes out after one; others from where they are, or out of their own door
      const from = ['table', 'begs'].includes(o.kind) && D(own, st) < 30 ? { ...village.door(life.h) } : b ? { x: b.x, z: b.z } : village.door(village.L.home(o.p)); // prettier-ignore
      if (from.rough || D(from, st) > FAR) continue;
      const body = b?.p ?? village.world.s.people[n];
      if (!body) continue;
      if (!b && D(from, st) < 14 && !['table', 'begs'].includes(o.kind)) continue; // not out of thin air
      s.had.push(o.kind, o.p);
      s.n++;
      s.next = this.#gap();
      this.now = {
        ...o,
        n,
        b: body,
        x: from.x,
        z: from.z,
        yaw: b?.yaw ?? from.yaw ?? 0,
        v: 0,
        t: 0,
        wait: WAITS,
      };
      return;
    }
    s.next = 15;
  }
  #gap() {
    const [a, b] = tonight(this.life.L, this.life.me, this.g.date() % 1) ? GAP : SLOW;
    return a + (b - a) * Math.random();
  }
  #comes(o, dt) {
    const { g } = this,
      { st } = g,
      d = D(o, st),
      N = o.b.name;
    o.t += dt;
    if (g.woods.people.fray.has(g.woods.people.id(g.village.world, o.b))) return void (this.now = null); // something else has happened to them
    if (o.told) {
      if ((o.wait -= dt) < 0 && !g.shell.paused) this.#lets(o);
      return this.#turns(o, st, dt);
    }
    if (!o.here) {
      // they step in front of one, so that one sees who it is
      const front = { x: st.x - Math.sin(st.yaw) * REACH, z: st.z - Math.cos(st.yaw) * REACH };
      if (d < 4) o.close = (o.close ?? 0) + dt;
      if (D(o, front) < 0.6 || (d < REACH + 0.6 && o.close > 5)) {
        o.here = true;
        o.tells = true;
        g.hint(`“${o.hail}” It is ${N}.`, 6);
        this.life.s.first?.log.push([Math.round(st.played), `${N} came: ${o.kind}`, N]);
      } else if (o.t > 110 || d > FAR * 1.3) return this.#lets(o);
      else return this.#walks(o, d < 9 ? past(o, st, front) : st, d > 30 ? 2.7 : d > 7 ? 1.9 : 1.5, dt, d < 9 ? 0.2 : REACH); // prettier-ignore
    }
    if (!this.#busy() || d < 3) o.wait -= dt;
    if (o.wait < 0) {
      if (d < 20) g.hint(`“${o.off}”`, 5);
      this.life.L.rest.asked[`${this.life.me} called ${o.key}`] = this.life.L.b.day - 9; // in three days they may try again
      return this.#lets(o);
    }
    if (d > REACH + 1) this.#walks(o, st, d > 6 ? 2.6 : 1.7, dt);
    else this.#turns(o, st, dt);
  }
  #lets(o) {
    this.now = null;
    o.t = 0;
    o.tells = false;
    this.going.push(o);
  }
  // Back to whatever their day has for them: until they are where they would have been, or nobody is near to see it.
  #leaves(o, dt) {
    const { g } = this,
      { people } = g.woods,
      to = people.due(g.village.world, o.b, g.date()) ?? g.village.door(g.village.L.home(o.p));
    o.t += dt;
    if (!g.village.b.is(o.p) || D(o, to) < 0.8 || o.t > 90 || D(o, g.st) > 120 || people.fray.has(people.id(g.village.world, o.b))) return false; // prettier-ignore
    this.#walks(o, to, 1.45, dt, 0.3);
    return true;
  }
  #turns(o, to, dt) {
    o.v *= Math.exp(-dt * 6);
    this.#turnsTo(o, Math.atan2(-(to.x - o.x), -(to.z - o.z)), dt);
  }
  // Towards somebody, round the houses and whatever else stands there.
  #walks(o, to, v, dt, near = REACH) {
    const h = this.g.woods.villages.find(h => Math.hypot(h.x - o.x, h.z - o.z) < 160),
      box = (p, w, d = w) => ({ x: h.x + p.x, z: h.z + p.z, yaw: p.yaw ?? 0, w, d }),
      things = h ? [...h.plots.slice(0, h.drawn).map(p => box(p, p.w + 1.3, p.d + 1.5)), ...(h.shut ?? []).map(p => box(p, 1.8 * p.r)), box({ x: 0, z: 0 }, 3.6)] : []; // prettier-ignore
    o.plan = (o.plan ?? 0) - dt;
    if (!o.next || o.plan < 0 || D(o, o.next) < 0.3) {
      o.next = { ...round(o, to, things) };
      o.plan = 0.5;
    }
    const at = o.next,
      dx = at.x - o.x,
      dz = at.z - o.z,
      d = Math.hypot(dx, dz) || 1,
      left = D(o, to) - near;
    o.v += (cap(left, 0, v) - o.v) * (1 - Math.exp(-dt * 4));
    const go = Math.min(d, o.v * dt);
    o.x += (dx / d) * go;
    o.z += (dz / d) * go;
    if (this.g.water(o.x, o.z) - this.g.sample(o.x, o.z) > 0.5) o.t += dt * 5; // out into the lake nobody comes
    this.#turnsTo(o, Math.atan2(-dx, -dz), dt);
  }
  #turnsTo(o, yaw, dt) {
    const turn = ((yaw - o.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    o.yaw += turn * (1 - Math.exp(-dt * 7));
  }
}
// On the way to a spot in front of somebody, from behind them, past their shoulder and not through them.
function past(a, man, front) {
  const [u, w] = [front.x - a.x, front.z - a.z],
    long = Math.hypot(u, w) || 1,
    [x, z] = [man.x - a.x, man.z - a.z],
    along = (x * u + z * w) / long,
    side = (x * w - z * u) / long;
  if (along < 0 || along > long || Math.abs(side) > 0.9) return front;
  const k = side > 0 ? -1.3 : 1.3;
  return { x: man.x + (w / long) * k, z: man.z - (u / long) * k };
}
// Where to walk next from a to z, with things in the way, [{ x, z, yaw, w, d }] (so wide and so deep): straight there, or from corner to corner by the
// shortest way there is. Whoever stands inside of one is let out first, and one that z lies in is not in the way.
export function round(a, z, things) {
  const l = things
    .map(o => {
      const c = Math.cos(o.yaw),
        s = Math.sin(o.yaw);
      return {
        half: [o.w / 2, o.d / 2],
        into: p => [(p.x - o.x) * c - (p.z - o.z) * s, (p.x - o.x) * s + (p.z - o.z) * c],
        out: ([u, v]) => ({ x: o.x + u * c + v * s, z: o.z - u * s + v * c }),
      };
    })
    .filter(o => !within(o, z));
  for (const o of l)
    if (within(o, a)) {
      const A = o.into(a),
        i = o.half[0] - Math.abs(A[0]) < o.half[1] - Math.abs(A[1]) ? 0 : 1;
      A[i] = Math.sign(A[i] || 1) * (o.half[i] + 0.3);
      return o.out(A);
    }
  const free = (p, q) => l.every(o => cuts(o.into(p), o.into(q), o.half) === null),
    far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  if (free(a, z)) return z;
  // from z backwards, until somewhere is reached that can be seen from a
  const spots = l
      .flatMap(o =>
        [
          [1, 1],
          [1, -1],
          [-1, -1],
          [-1, 1],
        ].map(([i, j]) => o.out([i * (o.half[0] + 0.25), j * (o.half[1] + 0.25)])),
      ) // prettier-ignore
      .filter(p => !l.some(o => within(o, p)))
      .map(p => ({ p, v: Infinity, done: false })),
    from = { p: z, v: 0 };
  for (let now = from; now;) {
    now.done = true;
    if (now !== from && free(a, now.p)) return now.p;
    for (const s of spots) {
      const v = now.v + far(now.p, s.p);
      if (!s.done && v < s.v && free(now.p, s.p)) s.v = v;
    }
    now = spots
      .filter(s => !s.done && s.v < Infinity)
      .sort((p, q) => p.v + far(a, p.p) - q.v - far(a, q.p))[0];
  }
  return z;
}
const within = (o, p) => o.into(p).every((v, i) => Math.abs(v) < o.half[i]);
// How far along from A to Z a box round the middle is met, 0 to 1, or null.
function cuts(A, Z, half) {
  let [from, to] = [0, 1];
  for (const i of [0, 1]) {
    const d = Z[i] - A[i];
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(A[i]) >= half[i]) return null;
      continue;
    }
    const [p, q] = [(-half[i] - A[i]) / d, (half[i] - A[i]) / d];
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  return from < to - 1e-9 ? from : null;
}
