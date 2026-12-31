// A great funeral: who walks where, when the dead is set down, who speaks, and what the people do who have come to see it. It knows no city and draws nothing: it says for any
// second where everybody is, so it can be looked at from the middle, run fast, or run backwards. What is carried is drawn in bier.js, what may come after it is backlash.js.
//   const f = new Funeral({ id, way, up, kind, halt, ... })
//     way    [[x, z], ...] from where they set out to where it ends; up(x, z) the ground; wide(s) metres of room to either side of it, if anybody knows
//     kind   'coffin' shut, on six shoulders | 'bier' open, under a cloth | 'pyre' open, and burnt where they halt, which is then the end of the way
//     halt   how many metres along it is set down and somebody speaks. pace: metres a second. says: seconds that the speech takes
//     dais   { x, z, yaw, high } where the speaker stands meanwhile
//     bearers six ids, best sorted by height, the tallest first, two and two; tall(id): how tall each of them is, 1 for 1.8 m: it lies on their shoulders; front, back: ids of those who go before and behind in ranks, soldiers (armed) or those of the same faith (sings); kin, court: ids; speaker: one id
//     lines  [{ id, x, z, yaw }] soldiers who stand along the way; honours: whether all soldiers honour the dead together, when they are set down and when it goes on (drill.js)
//     watch  [{ id, x, z, joins, fond }] who stands along the way and round the halt: joins: goes along behind once it is past; fond: 0..1 how much they mind
//   f.long               seconds from beginning to end;  f.T  when each part begins: { out, halt, lit, on, open, over }
//   f.at(id, t)          { x, y, z, yaw, go, act, ... } as people.js and crowd.js want it, or null: they are where they always are
//   f.body(t)            { x, y, z, yaw, on: 'shoulders' | 'stand' | 'pyre' | 'gone', fire: 0..1 }
//   f.part(t)            'gathers' | 'goes' | 'speech' | 'burns' | 'goes on' | 'goes in' | 'over'
import { Line } from './makeway.js';
import { hash, noise } from './random.js';
import { TOP, ASIDE, on as spots } from './touch.js';

const { atan2, floor, sin, cos, min, max, hypot, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  smooth = u => ((u = clamp(u)), u * u * (3 - 2 * u)),
  mix = (a, b, k) => a + (b - a) * k,
  turn = (a, b, k) => a + (b - a - 2 * PI * Math.round((b - a) / (2 * PI))) * k,
  ROW = 1.5,
  FILE = 0.95,
  LEAD = 2.3, // from the middle of the coffin to the first behind it, and to the last before it
  SET = 5, // seconds that it takes to set it down
  WAIT = 25, // until they set out
  AFTER = 30, // that they stand there when it is over
  GAIN = 3, // seconds in which they come up to pace
  SALUTE = 12,
  STEP = 3.5; // seconds in which somebody steps from where they stood into a rank
export const HIGH = { shoulders: 1.5, stand: 0.92, pyre: 1.5 },
  POLE = { x: 0.36, r: 0.032 }; // where the two poles of bier.js run, and how thick they are
const APART = 0.74; // from one pair of bearers to the next

// A place on a way and which way it goes there, the bends drawn rounder than they are; before its beginning and past its end it goes straight on.
export function round(line, s, by = 1.6) {
  const P = s => {
      const u = clamp(s, 0, line.long),
        [x, z, fx, fz] = line.at(u);
      return [x + fx * (s - u), z + fz * (s - u)];
    },
    a = P(s - by),
    b = P(s + by),
    c = P(s - by / 2),
    d = P(s + by / 2),
    dx = b[0] - a[0] + d[0] - c[0],
    dz = b[1] - a[1] + d[1] - c[1],
    l = hypot(dx, dz) || 1;
  return [(a[0] + b[0] + 2 * c[0] + 2 * d[0]) / 6, (a[1] + b[1] + 2 * c[1] + 2 * d[1]) / 6, dx / l, dz / l];
}
export class Funeral {
  constructor({
    id = 1,
    way,
    up,
    wide = () => 9,
    kind = 'coffin',
    halt,
    pace = 0.75,
    says = 70,
    dais = null,
    bearers = [],
    front = [],
    back = [],
    kin = [],
    court = [],
    speaker = null,
    watch = [],
    tall = () => 1,
    armed = true,
    burns = 240,
    lines = [],
    honours = false,
    abreast = 4,
  }) {
    Object.assign(this, { id, way, up, wide, kind, pace, says, dais, armed, watch, burns, honours });
    const L = (this.line = new Line(way)),
      pyre = kind === 'pyre';
    this.files = max(2, min(abreast, floor(1 + (2 * (this.#room() - 0.4)) / FILE)));
    this.who = new Map();
    const rank = (l, from, sign, role, files = this.files) => {
      l.forEach((id, i) => {
        const row = floor(i / files),
          of = min(files, l.length - row * files);
        this.who.set(id, {
          role,
          i,
          row,
          off: from + sign * row * ROW,
          v: ((i % files) - (of - 1) / 2) * FILE,
        });
      });
      return from + sign * Math.ceil(l.length / files) * ROW;
    };
    // six under it, or four at the corners, or two, one at either end and each on another side
    const under = { 2: [0, 5], 4: [0, 1, 4, 5] }[bearers.length] ?? [0, 1, 2, 3, 4, 5],
      high = [];
    bearers.slice(0, 6).forEach((id, n) => {
      const i = under[n];
      high[i] = tall(id);
      this.who.set(id, { role: 'bears', i, off: APART * (1 - (i >> 1)), v: (i & 1 ? 1 : -1) * (POLE.x + ASIDE * high[i]) }); // prettier-ignore
    });
    this.rest = this.#rests(high);
    this.ahead = rank(front, LEAD, 1, 'front');
    let b = rank(kin, -LEAD, -1, 'kin', min(3, this.files));
    b = rank(court, b - 0.4, -1, 'court', min(3, this.files));
    this.behind = -rank(back, b - 0.4, -1, 'back');
    if (speaker !== null && !this.who.has(speaker)) this.who.set(speaker, { role: 'court', i: 9, row: 1, off: -LEAD - ROW, v: FILE * 1.6 }); // prettier-ignore
    this.speaker = speaker;
    // the middle of it sets out a little way along, so that those behind have room to stand
    this.from = min(3, L.long * 0.1);
    this.to = pyre ? L.long : max(halt ?? 0, this.from);
    this.stop = pyre ? L.long : max(this.to, L.long - this.ahead); // there those in front halt, and open their ranks
    const walk = d => (d > 0.01 ? d / pace + GAIN : 0),
      T = (this.T = { out: WAIT });
    T.halt = T.out + walk(this.to - this.from);
    T.says = T.halt + SET + 4 + (honours ? SALUTE : 0);
    T.lit = T.says + (says ? says + 2 : 0);
    T.up = T.lit + (honours && !pyre ? SALUTE + 1 : 0); // then it is lifted again
    if (pyre) T.on = T.open = T.over = T.lit + burns;
    else {
      T.on = T.up + SET + 2;
      T.open = T.on + walk(this.stop - this.to);
      T.over = T.open + 5 + walk(L.long - this.stop);
    }
    this.long = T.over + AFTER;
    // those who go along behind: whoever stood nearest to the beginning comes first
    const l = watch.filter(w => w.joins).map(w => ({ w, at: L.of(w.x, w.z, 14) })).filter(o => o.at && o.at[0] < this.to - 4).sort((a, b) => a.at[0] - b.at[0]); // prettier-ignore
    for (const w of lines) this.who.set(w.id, { role: 'lines', w });
    for (const w of watch) if (!this.who.has(w.id)) this.who.set(w.id, { role: 'watch', w });
    l.forEach(({ w, at }, i) => {
      const q = this.who.get(w.id);
      if (q?.role !== 'watch') return;
      Object.assign(q, { s: at[0], off: -this.behind - 1 - floor(i / this.files) * 1.15, v: ((i % this.files) - (this.files - 1) / 2) * FILE * 1.05 }); // prettier-ignore
      q.t = this.#when(q.s - q.off); // the last man is past them
    });
  }
  // As wide as nearly all of it is: where a street is narrower than that they draw together.
  #room() {
    const l = [];
    for (let s = 0; s <= this.line.long; s += 2) l.push(this.wide(s));
    return max(1.2, l.sort((a, b) => a - b)[floor(l.length * 0.15)] ?? 9);
  }
  // How far along the middle of it is, and how fast it goes just then.
  #gone(t) {
    const { T, pace, from, to, stop, line } = this,
      leg = (t, t0, a, b) => {
        // up to pace and down again, each in GAIN seconds
        const u = t - t0,
          d = b - a,
          all = d / pace + GAIN;
        if (d <= 0.01 || u >= all) return [b, 0];
        if (u <= 0) return [a, 0];
        const g = GAIN,
          top = d < pace * g ? d / g : pace;
        if (d < pace * g) return [a + d * smooth(u / all), top];
        if (u < g) return [a + (top * u * u) / (2 * g), (top * u) / g];
        if (u > all - g) return [b - (top * (all - u) ** 2) / (2 * g), (top * (all - u)) / g];
        return [a + top * (u - g / 2), top];
      };
    if (t < T.halt || this.kind === 'pyre') return leg(t, T.out, from, to);
    if (t < T.open) return leg(t, T.on, to, stop);
    return leg(t, T.open + 5, stop, line.long);
  }
  #when(s) {
    let a = this.T.out,
      b = this.T.halt;
    if (this.#gone(b)[0] < s) return Infinity;
    for (let i = 0; i < 22; i++) {
      const m = (a + b) / 2;
      if (this.#gone(m)[0] < s) a = m;
      else b = m;
    }
    return b;
  }
  // How far along the way the coffin is.
  along(t) {
    return this.#gone(t)[0];
  }
  part(t) {
    const { T } = this;
    if (t < T.out) return 'gathers';
    if (t < T.halt) return 'goes';
    if (t < T.lit) return 'speech';
    if (this.kind === 'pyre') return t < T.over ? 'burns' : 'over';
    return t < T.open ? 'goes on' : t < T.over ? 'goes in' : 'over';
  }
  // How high it lies, and how it slopes: on the lower shoulder of each pair, and along them as evenly as goes. Whoever stands higher gives a little in the knees.
  #rests(tall) {
    const l = [0, 1, 2].map(j => [APART * (1 - j), min(tall[2 * j] ?? 9, tall[2 * j + 1] ?? 9) * TOP]).filter(q => q[1] < 9), // prettier-ignore
      [a, b] = [l[0], l.at(-1)],
      slope = l.length > 1 ? clamp((a[1] - b[1]) / (a[0] - b[0]), -0.06, 0.06) : 0;
    return { slope, high: (l.length ? min(...l.map(([off, h]) => h - slope * off)) : TOP) + POLE.r };
  }
  // How far it has been set down, 0 on the shoulders, 1 on whatever it stands on.
  #down(t) {
    const { T, kind } = this;
    return kind === 'pyre' ? smooth((t - T.halt - 1) / (SET - 1)) : min(smooth((t - T.halt - 1) / (SET - 1)), 1 - smooth((t - T.up) / SET)); // prettier-ignore
  }
  body(t) {
    // everybody who looks on asks for it, many of them in the same moment
    if (this.last?.t !== t) this.last = { t, b: this.#body(t) };
    return this.last.b;
  }
  // The soldiers do it together, or not at all: how far into it they are, or null.
  salutes(t) {
    if (!this.honours) return null;
    for (const from of [this.T.halt + SET + 1, this.T.lit])
      if (t >= from && t < from + SALUTE) return t - from;
    return null;
  }
  #body(t) {
    const { T, kind } = this,
      [c, v] = this.#gone(t),
      [x, z, fx, fz] = this.#on(c),
      d = this.#down(t),
      on = kind === 'pyre' ? 'pyre' : 'stand',
      last = kind !== 'pyre' && t > T.over;
    // six people never step at the same moment
    const bob = v > 0 ? 0.014 * sin(t * 5.1) + 0.008 * sin(t * 3.3 + 1) : 0;
    // up and down hill with those who carry it
    const [a, b] = [1, -1].map(e => this.up(x + e * fx * APART, z + e * fz * APART));
    return {
      x,
      z,
      y: mix((a + b) / 2 + this.rest.high + bob, this.up(x, z) + HIGH[on], d),
      pitch: Math.atan(this.rest.slope + (a - b) / (2 * APART)) * (1 - d),
      yaw: atan2(-fx, -fz),
      roll: 0,
      on: last ? 'gone' : d > 0.98 ? on : 'shoulders',
      fire: kind === 'pyre' ? smooth((t - T.lit - 6) / 35) * (1 - 0.85 * smooth((t - T.lit - this.burns * 0.7) / (this.burns * 0.5))) : 0, // prettier-ignore
      burnt: kind === 'pyre' ? clamp((t - T.lit - 30) / (this.burns * 0.8)) : 0,
    };
  }
  #on(s) {
    return round(this.line, s);
  }
  // Where somebody of a rank is, by how far along the middle has come.
  #place(q, c, t) {
    let s = c + q.off;
    // before they set out those behind stand close together, and they draw apart as they go
    if (s < 1.2) s = 1.2 + (s - 1.2) * 0.32;
    const { line, T } = this,
      [x, z, fx, fz] = this.#on(s),
      near = clamp((this.wide(clamp(s, 0, line.long)) - 0.35) / ((this.files * FILE) / 2), 0.55, 1),
      h = q.i * 7.7 + q.off,
      open = q.role === 'front' && this.kind !== 'pyre' ? smooth((t - T.open) / 5) : 0,
      loose = this.armed && q.role === 'front' ? 0.4 : 1,
      v0 =
        q.role === 'bears'
          ? q.v
          : q.v * near + loose * (0.12 * noise(s / 4, h, 2611) + 0.08 * sin(s / 5 + h)),
      v = v0 + open * (q.v < 0 || (q.v === 0 && q.i & 1) ? -1 : 1) * 1.5;
    return [x - fz * v, z + fx * v, fx, fz, open];
  }
  at(id, t) {
    const q = this.who.get(id);
    if (!q || t < 0 || t > this.long) return null;
    if (q.role === 'watch') return this.#watches(id, q, t);
    if (q.role === 'lines') {
      // the point goes down before it as it comes by, and up again behind it
      const { x, z, yaw } = q.w,
        B = this.body(t),
        s = this.salutes(t),
        near = B.on === 'shoulders' ? smooth((8.5 - hypot(B.x - x, B.z - z)) / 4.5) : 0;
      return { x, z, y: this.up(x, z), yaw, go: 0, exact: true, doing: 'funeral', march: true, act: s !== null || (this.honours && near > 0) ? 'honours' : 'atrest', time: s ?? (near > 0 ? 6.96 + 2.2 * near : undefined) }; // prettier-ignore
    }
    const [c, v] = this.#gone(t),
      { T, kind } = this;
    let [x, z, fx, fz, open] = this.#place(q, c, t),
      go = q.off + c < 1.2 ? v * 0.4 : v,
      yaw = atan2(-fx, -fz);
    const B = this.body(t),
      h = n => hash(id, n, 2612),
      o = { x, z, y: 0, yaw, go: 0, exact: true, doing: 'funeral' };
    // round the pyre, or where the coffin halts, they do not stay in their ranks
    const ring = kind === 'pyre' && t > T.halt ? smooth((t - T.halt - 1 - 2 * h(1)) / 7) : 0;
    if (ring > 0 && q.role !== 'bears') {
      const n = [...this.who.values()].filter(p => p.role === q.role).length,
        r = { kin: 3.6, court: 4.9, front: 6.2, back: 7.4 }[q.role] + 0.4 * h(2),
        spread = q.role === 'kin' ? 1.5 : 2.5,
        a = yaw + ((q.i + 0.5) / n - 0.5) * 2 * spread, // the side from which they came
        X = B.x + sin(a) * r,
        Z = B.z + cos(a) * r;
      go = ring < 1 ? 0.8 : 0;
      yaw = turn(ring < 0.8 ? atan2(x - X, z - Z) : yaw, atan2(X - B.x, Z - B.z), smooth((ring - 0.6) / 0.4));
      x = mix(x, X, ring);
      z = mix(z, Z, ring);
    }
    if (q.role === 'bears') {
      const d = this.#down(t),
        P = spots(B, [[q.v, 0, -q.off]])[0];
      [x, z, yaw] = [P.x, P.z, B.yaw];
      const back = kind === 'pyre' ? smooth((t - T.says) / 4) : 0;
      if (back > 0) {
        const s = q.v < 0 ? -1 : 1,
          r = 1.9 * back;
        x += -fz * s * r;
        z += fx * s * r;
        yaw = turn(yaw, atan2(x - B.x, z - B.z), back);
        Object.assign(o, { act: back < 1 ? undefined : 'bowed' });
      } else if (d > 0) {
        yaw = turn(yaw, yaw + (q.v < 0 ? -1 : 1) * 1.35, smooth(d * 1.6));
        Object.assign(o, { plays: { name: 'setsdown', t: d * 2, n: 1 } });
        if (d >= 1 && t > T.says) Object.assign(o, { plays: undefined, act: 'bowed' });
      } else o.act = 'bearing';
      // the pole itself: on the shoulder that is next to it, and between both hands on its way down
      const s = q.v < 0 ? -1 : 1,
        place = u => spots(B, [[s * POLE.x, 0, -q.off - u]], [0, 0, -1], { r: POLE.r })[0];
      if (d <= 0) o.touch = { load: place(0) };
      else if (d < 1 && !back)
        o.touch = { hands: s < 0 ? [place(-0.2), place(0.2)] : [place(0.2), place(-0.2)] };
      o.bier = true;
    } else if (id === this.speaker && this.dais && t > T.halt && (kind === 'pyre' || t < T.on + 8)) {
      // up on to it, and down again before the coffin goes on
      const D = this.dais,
        k = kind === 'pyre' ? smooth((t - T.halt) / 9) : min(smooth((t - T.halt) / 9), 1 - smooth((t - T.lit - 2) / 7)); // prettier-ignore
      const X = mix(x, D.x, k),
        Z = mix(z, D.z, k);
      if (k > 0 && k < 1) go = 0.9;
      yaw = k > 0 && k < 0.97 ? (t < T.says ? atan2(x - D.x, z - D.z) : atan2(D.x - x, D.z - z)) : k > 0 ? D.yaw : yaw; // prettier-ignore
      x = X;
      z = Z;
      if (k > 0.98 && t > T.says - 1 && t < T.lit) Object.assign(o, { act: 'speaks', speaks: true });
      else if (k >= 1) o.act = 'bowed';
      o.y = D.high * smooth((k - 0.8) / 0.2);
      go = k > 0 && k < 1 ? 0.9 : k >= 1 ? 0 : go;
    } else {
      const halts = v < 0.05,
        looks = halts && !open && kind !== 'pyre' && t > T.halt && t < T.on && q.role !== 'front';
      // whoever stands behind it looks at whoever speaks
      if (looks && this.dais) yaw = turn(yaw, atan2(x - this.dais.x, z - this.dais.z), smooth((t - T.halt - 2 * h(4)) / 3)); // prettier-ignore
      if (open) yaw = turn(yaw, yaw + (q.v < 0 || (q.v === 0 && q.i & 1) ? -PI / 2 : PI / 2), smooth(open * 2 - 1)); // prettier-ignore
      if (q.role === 'kin') {
        // one of them brings the fire
        if (kind === 'pyre' && q.i === 0 && t > T.lit - 6 && t < T.lit + 10) {
          const k = min(smooth((t - T.lit + 6) / 5), 1 - smooth((t - T.lit - 4) / 6)),
            r = mix(hypot(x - B.x, z - B.z), 1.55, k),
            a = atan2(x - B.x, z - B.z);
          go = k > 0 && k < 1 ? 0.8 : 0;
          x = B.x + sin(a) * r;
          z = B.z + cos(a) * r;
          o.torch = true;
          if (k > 0.95) o.act = 'lights';
          if (t > T.lit + 4 && k < 1) yaw += PI;
        } else o.act = halts ? (h(5) < 0.4 ? 'weeps' : h(5) < 0.65 && t > T.says ? 'kneel' : 'bowed') : 'bowed'; // prettier-ignore
      } else if (this.armed && (q.role === 'front' || q.role === 'back')) {
        const s = this.salutes(t);
        o.act = s !== null ? 'honours' : halts ? 'atrest' : 'march';
        if (s !== null) o.time = s;
      } else if (halts) o.act = kind === 'pyre' && h(6) < 0.35 ? 'pray' : 'bowed';
      else if (q.role !== 'court') o.act = h(6) < 0.3 ? undefined : 'bowed';
      if (this.armed && (q.role === 'front' || q.role === 'back')) o.march = true;
    }
    Object.assign(o, { x, z, yaw, go, y: this.up(x, z) + (o.y ?? 0) });
    if (o.act === undefined) delete o.act;
    return o;
  }
  #watches(id, q, t) {
    const { w } = q,
      { T, kind } = this,
      h = n => hash(id, n, 2613),
      B = this.body(t),
      fond = w.fond ?? 0.5,
      [c] = this.#gone(t);
    let { x, z } = w,
      go = 0;
    const dx = x - B.x,
      dz = z - B.z,
      d = hypot(dx, dz),
      D = this.dais && t > T.says && t < T.lit && d < 40 ? this.dais : B,
      looks = atan2(x - D.x, z - D.z),
      own = w.yaw ?? looks,
      near = smooth((26 - d) / 10);
    let yaw = turn(own, looks, max(near, D !== B ? 1 : 0)) + 0.25 * (h(1) - 0.5);
    if (q.t !== undefined && t > q.t) {
      // behind the last of them, in no order to speak of
      const k = smooth((t - q.t) / STEP),
        [X, Z, fx, fz] = this.#place({ ...q, i: id, role: 'follows' }, min(c, this.to), t);
      const v = this.#gone(t)[1];
      go = t < T.halt ? max(v, k < 1 ? 0.7 : 0) : 0;
      x = mix(x, X, k);
      z = mix(z, Z, k);
      yaw = turn(yaw, atan2(-fx, -fz), k);
      if (t > T.halt)
        yaw = turn(yaw, atan2(x - B.x, z - B.z) + 0.3 * (h(1) - 0.5), smooth((t - T.halt - 4 * h(7)) / 3));
      return { x, z, y: this.up(x, z), yaw, go, act: go ? undefined : this.#minds(id, t, fond, true), exact: true, doing: 'funeral' }; // prettier-ignore
    }
    const act = this.#minds(id, t, fond, d < 16, kind === 'pyre' && B.fire > 0.3);
    return { x, z, y: this.up(x, z), yaw, go, act, exact: false, doing: 'funeral' };
  }
  // What somebody does who has come to see it. It changes now and then, for each at another moment.
  #minds(id, t, fond, here, fire) {
    const n = floor(t / 38 + hash(id, 1, 2614)),
      h = hash(id, n, 2615),
      m = fond * (here ? 1 : 0.62) + 0.3 * (hash(id, 2, 2614) - 0.5);
    if (m < 0.2) return h < 0.3 ? 'idle-foldarms' : h < 0.55 ? 'idle-talking' : h < 0.6 ? 'laughs' : 'hushed';
    if (m < 0.42) return h < 0.8 ? 'hushed' : 'bowed';
    if (fire) return h < 0.36 ? 'mourns' : h < 0.5 ? 'wails' : h < 0.62 ? 'pray' : h < 0.7 ? 'singing' : h < 0.78 ? 'kneel' : 'bowed'; // prettier-ignore
    return h < 0.42 ? 'mourns' : h < 0.42 + 0.16 * m ? 'wails' : h < 0.63 ? 'kneel' : h < 0.7 ? 'pray' : h < 0.86 ? 'hushed' : 'bowed'; // prettier-ignore
  }
}
