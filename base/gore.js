// What blades do to a body, as one sees it: gashes and stabs where they were struck, a shoulder split down into the chest so that the arm hangs away with it, a
// skull that has come apart, a belly that no longer holds what is in it; and blood, which gathers on whoever is bleeding, on what struck them and on
// whoever stands near, runs down, drips, dries and goes brown, and comes off in rain or when they wash.
//   const g = gore.of(p)      what is on somebody: { on: how much on each part (ON), cuts, split, skull, guts, wet }
//   gore.met(...)             after a blow; brawl.js says so.      gore.update(dt, list, ...)    every frame, from people.js
// The numbers for the graphics card are in one row of a texture for a person (write); glsl-gore.js draws with them, and cleft() here is the body that can come apart.
import * as THREE from './vendor/three.module.min.js';
import { WEAR } from './crowd.js';
import { PART } from './moves.js';

const { min, max, exp, hypot, sin, cos, abs, sqrt } = Math,
  chance = () => Math.random(),
  between = (a, b) => a + (b - a) * Math.random(),
  clamp = (x, a, b) => max(a, min(b, x)),
  smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
// The parts blood is counted on.
export const ON = { head: 0, chest: 1, belly: 2, back: 3, armL: 4, armR: 5, foreL: 6, foreR: 7, thighL: 8, thighR: 9, shinL: 10, shinR: 11, weapon: 12, shield: 13 }; // prettier-ignore
const N = 14,
  CUTS = 5, // that many are drawn; after that the smallest makes room
  DRIES = 240, // seconds until what is on somebody no longer shines
  HOURS = 40, // hours until two thirds of it have worn off, if nobody washes
  KIND = { slash: 1, stab: 2, stump: 3, bound: 4 };
export const WIDE = 6 + CUTS * 3; // texels to a row
// Where the shoulder is cut: down beside the neck, a little inwards. How far out that is at a height, at rest.
export const seam = y => 0.075 + 0.07 * (y - 1.1);
const SKULL = 0.012,
  NECK = 1.545;

const zero = () => ({ on: new Float32Array(N), cuts: [], split: null, skull: null, guts: 0, wet: 0, any: false, seed: Math.random() }); // prettier-ignore
const ALL = new WeakMap(), // by who they are, wherever they are
  ME = {}; // whoever is playing
export class Gore {
  constructor() {
    this.all = ALL;
    this.drops = []; // in the air, or on their way down
    this.drip = 0;
  }
  // What is on somebody, or undefined for somebody who is clean.
  get(p) {
    return this.all.get(p);
  }
  of(p) {
    let g = this.all.get(p);
    if (!g) this.all.set(p, (g = zero()));
    return g;
  }
  // The same of whoever is playing.
  get mine() {
    return ALL.get(ME);
  }
  mineOn(part, much) {
    this.on(ME, part, much);
  }
  bled(much) {
    this.on(ME, 'chest', much);
    this.on(ME, 'foreR', much * 0.4);
  }
  // For the figure of whoever is playing: how much is on the clothes, how much on what is in the hand, how wet, a number.
  sum(g) {
    const { on } = g;
    return [min(1, 0.5 * on[ON.chest] + 0.25 * (on[ON.foreR] + on[ON.armR]) + 0.2 * on[ON.belly] + 0.15 * on[ON.head]), on[ON.weapon], g.wet, g.seed]; // prettier-ignore
  }
  // So much more on one part of somebody.
  on(p, part, much) {
    const g = this.of(p),
      i = ON[part];
    g.on[i] = min(1, g.on[i] + much * (1 - 0.6 * g.on[i]));
    g.wet = min(1, g.wet + 0.4 + much);
    g.any = true;
    return g;
  }
  // A wound, where it is on them at rest. at: [x, y, z]; way: which way the edge or the point went, as they are at rest; long, wide: metres.
  cut(p, { at, way, long, wide, kind = 'slash' }) {
    const g = this.of(p),
      I = inward(at),
      d = way[0] * I[0] + way[1] * I[1] + way[2] * I[2];
    // along the skin, as the edge went over it; straight in, it is as wide as the blade
    let a = way.map((v, i) => v - d * I[i]),
      l = hypot(...a);
    if (l < 0.15) ((a = abs(I[1]) > 0.8 ? [1, 0, 0] : [-I[2], 0.3, I[0]]), (l = hypot(...a)));
    a = a.map(v => v / l);
    const c = { at: at.slice(), long, wide, kind, I, N: cross(a, I), ran: 0, t: 0, flows: 0.3 + 6 * wide };
    if (g.cuts.length >= CUTS) {
      const least = g.cuts.reduce((s, o, i) => (o.kind !== 'stump' && o.long * o.wide < s[0] ? [o.long * o.wide, i] : s), [9, -1])[1]; // prettier-ignore
      if (least < 0) return c;
      g.cuts.splice(least, 1);
    }
    g.cuts.push(c);
    g.any = true;
    return c;
  }
  // The end of an arm or a leg that is gone. l: as wounds.js has it.
  stump(p, { what, side, low }) {
    const at = what === 'arm' ? [(low ? 0.222 : 0.19) * side, low ? 1.14 : 1.4, 0] : what === 'leg' ? [0.09 * side, low ? 0.48 : 0.9, 0] : what === 'head' ? [0, 1.5, 0] : null; // prettier-ignore
    if (!at) return null;
    const g = this.of(p);
    g.cuts = g.cuts.filter(c => !(c.kind === 'stump' && c.what === what && c.side === side));
    g.cuts.push({ kind: 'stump', what, side, at, long: 0.16, wide: what === 'leg' ? 0.075 : 0.06, I: [0, 1, 0], N: [what === 'head' ? -1 : 1, 0, 0], ran: 0, t: 0, flows: 1 }); // prettier-ignore
    if (g.cuts.length > CUTS) g.cuts.shift();
    g.any = true;
  }
  // The same end, on what came off.
  piece(p, l) {
    const was = this.get(p),
      o = {};
    this.stump(o, l);
    const g = this.of(o);
    if (was) g.on.set(was.on);
    for (const c of g.cuts) c.N[0] *= -1;
    g.wet = 1;
    return g;
  }
  // A blow has met somebody. at, way: the place and the way it went, as they are at rest (Crowd.fix), or null if nobody can see them; n: what harm it did;
  // blunt; off: what it took off; deep: 'shoulder', 'skull' or 'belly' if it opened that (opens below).
  struck(p, hit, { at, way, n, blunt, off, deep }) {
    const g = this.of(p),
      side = hit.side > 0 ? 'R' : 'L',
      k = clamp(n * 1.6, 0.03, 0.6);
    if (off) {
      this.stump(p, off);
      this.#runs(g, off.what === 'head' ? 'head' : off.what + (off.side > 0 ? 'R' : 'L'), 0.8);
    } else if (at && !blunt && n > 0.02) {
      const edge = hit.edge;
      if (deep !== 'shoulder' && deep !== 'skull')
        this.cut(p, { at, way, kind: edge ? 'slash' : 'stab', long: edge ? clamp(0.05 + n * 0.55, 0.05, 0.19) * (deep ? 1.25 : 1) * between(0.8, 1.2) : 0.05, wide: edge ? clamp(0.004 + n * 0.045, 0.004, 0.019) * (deep ? 1.5 : 1) : clamp(0.007 + 0.025 * n, 0.007, 0.018) }); // prettier-ignore
    }
    if (blunt && hit.part !== 'head') return g;
    if (deep === 'shoulder' && !g.split) g.split = { side: at[0] < 0 ? -1 : 1, to: between(0.36, 0.62), now: 0, v: 0, low: between(1.08, 1.22), t: 0 }; // prettier-ignore
    if (deep === 'skull' && !g.skull) g.skull = { to: between(0.13, 0.24), now: 0, t: 0 };
    if (deep === 'belly') g.guts = max(g.guts, 0.001);
    const part = { neck: 'chest', leg: 'thigh' + side, arm: 'arm' + side }[hit.part] ?? hit.part;
    this.#runs(g, part, k * (deep ? 2.2 : 1));
    if (deep === 'shoulder') this.#runs(g, 'arm' + side, 0.7);
    g.wet = 1;
    g.any = true;
    return g;
  }
  // On a part, and less of it on what is below.
  #runs(g, part, k) {
    const add = (name, m) => ON[name] !== undefined && (g.on[ON[name]] = min(1, g.on[ON[name]] + m * (1 - 0.5 * g.on[ON[name]]))), // prettier-ignore
      s = part.at(-1);
    add(part, k);
    if (part === 'head') add('chest', 0.5 * k);
    else if (part === 'chest') add('belly', 0.6 * k);
    else if (part === 'belly') (add('thighL', 0.4 * k), add('thighR', 0.4 * k));
    else if (part.startsWith('arm')) add('fore' + s, 0.7 * k);
    else if (part.startsWith('thigh') || part.startsWith('leg')) (add('thigh' + s, k), add('shin' + s, 0.7 * k)); // prettier-ignore
    g.wet = min(1, g.wet + 0.3);
    g.any = true;
  }
  // Blood flies: from [x, y, z], along way, so much of it; onto whoever stands there. list: [{ p, x, y, z, yaw, tall }]; by: who struck, who gets some whatever way
  // it goes, and has it on what they struck with.
  flies(list, from, way, much, { by, of, st }) {
    const l = hypot(way[0], way[2]) || 1,
      X = way[0] / l,
      Z = way[2] / l;
    const mine = st && { p: ME, x: st.x, y: from[1] - 1.2, z: st.z, yaw: st.yaw };
    if (!by && mine) by = mine;
    for (const q of mine ? [...list, mine] : list) {
      if (q.p === of || q.dead || q.piece) continue;
      const dx = q.x - from[0],
        dz = q.z - from[2],
        d = hypot(dx, dz);
      if (d > 2.4) continue;
      const ahead = d > 0.05 ? (dx * X + dz * Z) / d : 1,
        k =
          much *
          (q === by ? 0.4 : ahead > 0.3 ? 0.42 * ahead : 0.07) *
          max(0, 1 - d / 2.6) *
          between(0.5, 1.3);
      if (k < 0.012) continue;
      // which side of them it comes to
      const a = Math.atan2(-(from[0] - q.x), -(from[2] - q.z)) - (q.yaw ?? 0),
        front = cos(a),
        right = -sin(a),
        high = (from[1] - (q.y ?? 0)) / (q.tall ?? 1);
      this.on(q.p, front > -0.2 ? 'chest' : 'back', k);
      if (high > 1.25) this.on(q.p, 'head', k * 0.7);
      if (high < 1.3) this.on(q.p, 'belly', k * 0.7);
      if (high < 0.9) this.on(q.p, right > 0 ? 'thighR' : 'thighL', k * 0.8);
      this.on(q.p, right > 0 ? 'armR' : 'armL', k * 0.8);
      this.on(q.p, right > 0 ? 'foreR' : 'foreL', k);
      if ((q.wear ?? 0) & (WEAR.shield | WEAR.tall) && front > 0) this.on(q.p, 'shield', k * 1.2);
    }
    this.throws(from, way, much);
  }
  // Drops, with a push along way.
  throws(from, way, much, up = 1.2) {
    const n = min(26, Math.round(much * 34 * between(0.6, 1.2)));
    for (let i = 0; i < n; i++) {
      if (this.drops.length >= 240) this.drops.shift();
      const s = between(0.6, 3.4) * (0.5 + much);
      this.drops.push({
        x: from[0] + between(-0.04, 0.04),
        y: from[1] + between(-0.05, 0.05),
        z: from[2] + between(-0.04, 0.04),
        vx: way[0] * s + between(-0.7, 0.7),
        vy: way[1] * s * 0.6 + between(0, up * 1.6),
        vz: way[2] * s + between(-0.7, 0.7),
        r: between(0.003, 0.009) * (0.7 + 0.6 * much),
        t: 0,
      });
    }
  }
  // Every frame. list: who is about; days: how much of a day has gone by; rain: 0 to 1; up(x, z): the ground; at(id, part, [x, y, z]): where a place on
  // somebody is in the world, or null; stains: base/stains.js, if there is one.
  update(dt, list, { days = 0, rain = 0, up, at, stains }) {
    for (const o of list) {
      const g = this.all.get(o.p);
      if (!g?.any) continue;
      this.ages(g, dt, days, o.under ? 0 : rain, o);
      if (o.d < 24 && !o.piece) this.#drips(o, g, dt, at);
    }
    for (const d of this.drops) {
      d.t += dt;
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      const y = up(d.x, d.z);
      if (d.y < y) {
        d.y = y;
        d.gone = true;
        if (stains && chance() < 0.12) stains.add(d.x, d.z, 0.05 + 6 * d.r);
      }
    }
    if (this.drops.some(d => d.gone)) this.drops = this.drops.filter(d => !d.gone && d.t < 3);
  }
  ages(g, dt, days, rain, o = {}) {
    g.wet *= exp(-dt / DRIES);
    const off = days > 0 ? 1 - exp((-days * 24) / HOURS) : 0,
      washed = 1 - exp(-dt * rain * 0.004);
    let any = 0;
    for (let i = 0; i < N; i++) {
      g.on[i] *= (1 - off) * (1 - washed * (i > 11 ? 2 : 1));
      any = max(any, g.on[i]);
    }
    for (const c of g.cuts) {
      c.t += dt;
      c.ran = min(1, c.ran + dt * 0.35 * c.flows * (1 - c.ran));
      // it goes on for a while, and most of that ends up lower down
      if (c.t < 60 && !o.dead) {
        const k = dt * 0.012 * c.flows * exp(-c.t / 25),
          low = c.at[1] < 0.95 ? (c.at[0] < 0 ? 'shinL' : 'shinR') : abs(c.at[0]) > 0.19 ? (c.at[0] < 0 ? 'foreL' : 'foreR') : c.at[1] > 1.5 ? 'chest' : c.at[1] > 1.15 ? 'belly' : c.at[0] < 0 ? 'thighL' : 'thighR'; // prettier-ignore
        g.on[ON[low]] = min(1, g.on[ON[low]] + k);
        g.wet = max(g.wet, 0.8 * exp(-c.t / 40));
      }
    }
    const s = g.split;
    if (s) {
      // it opens under its own weight, goes a little too far and comes back
      s.t += dt;
      const h = min(0.03, dt);
      s.v += ((s.to - s.now) * 130 - s.v * 11) * h;
      s.now = max(0, s.now + s.v * h);
    }
    if (g.skull) g.skull.now += (g.skull.to - g.skull.now) * min(1, dt * 9);
    if (g.guts) g.guts = min(1, g.guts + dt * (o.down ? 0.25 : 0.12) * (1.02 - g.guts));
    g.any = any > 0.015 || g.cuts.length > 0 || !!s || !!g.skull;
  }
  // What falls off them: off the point of what they hold, and out of what is open.
  #drips(o, g, dt, at) {
    const drop = (part, p, r = 0.006) => {
      const w = at?.(o.id, part, p);
      if (w && this.drops.length < 240)
        this.drops.push({ x: w.x, y: w.y, z: w.z, vx: 0, vy: 0, vz: 0, r, t: 0 });
    };
    const wet = g.wet * g.on[ON.weapon];
    if (wet > 0.12 && o.gear > 0 && !o.dead && chance() < dt * 2.4 * wet)
      drop(
        PART.grip,
        o.gear === 1 ? [0.25, between(1.9, 2.2), -0.03] : [0.23, 0.82, -between(0.4, 0.9)],
        0.005,
      );
    for (const c of g.cuts)
      if (c.t < 45 && chance() < dt * 5 * c.flows * exp(-c.t / 18) * (o.dead ? 0.3 : 1))
        drop(carrier(c), [c.at[0], c.at[1] - 0.02, c.at[2]]);
    if (g.split && g.split.t < 40 && chance() < dt * 22 * exp(-g.split.t / 9))
      drop(PART.chest, [(seam(1.2) + 0.03) * g.split.side, between(1.1, 1.3), -0.09], between(0.005, 0.011));
  }
  // They wash: k of it goes. Without p, whoever is playing.
  washes(p = ME, k = 1) {
    const g = this.all.get(p);
    if (!g) return;
    for (let i = 0; i < N; i++) g.on[i] *= 1 - k;
    g.wet = 0;
  }
  // Bound up or healed over: no wound is to be seen any more.
  closes(p = ME) {
    const g = this.all.get(p);
    if (g) ((g.cuts = g.cuts.filter(c => c.kind === 'stump')), (g.guts = 0));
  }
  // What somebody has had for longer, as wounds.js keeps it (list): open where nobody has seen to it yet, and under a strip of linen, that lets some of it through,
  // where somebody has. Asked every frame, and only done when something is different.
  shows(p, list) {
    let sig = list.length;
    for (const w of list) sig += (w.care > 0.25 ? 7 : 1) * (w.key.charCodeAt(0) + w.key.charCodeAt(3) / 7) + Math.round(w.fest * 5) / 9; // prettier-ignore
    let g = this.all.get(p);
    if ((g?.sig ?? 0) === sig) return;
    g = this.of(p);
    const fresh = g.sig === undefined && !g.cuts.length;
    g.sig = sig;
    g.cuts = g.cuts.filter(c => c.kind !== 'bound' || c.what);
    for (const w of list) {
      if (w.deep < 0.12) continue;
      const side = w.key.endsWith('R') ? 1 : -1,
        limb = /^(arm|leg)/.test(w.key),
        mine = g.cuts.filter(c => region(c.at) === w.key);
      if (w.care > 0.25) {
        const end = mine.find(c => c.kind === 'stump' || c.what),
          y = end?.at[1] ?? mine[0]?.at[1] ?? { arm: 1.02 + 0.26 * g.seed, leg: 0.3 + 0.35 * g.seed, bel: 1.06, bac: 1.26, hea: 1.71 }[w.key.slice(0, 3)]; // prettier-ignore
        g.cuts = g.cuts.filter(c => !mine.includes(c));
        if (w.key === 'belly') g.guts = 0;
        if (limb || w.key === 'back') g.split = null;
        if (w.key === 'head') g.skull = null;
        g.cuts.push({ kind: 'bound', what: end && (end.what ?? w.key), side, at: [limb ? (w.key[0] === 'a' ? 0.224 : 0.09) * side : 0, w.key === 'head' ? 1.71 : y, 0], long: 0.2, wide: limb ? (end ? 0.1 : 0.062) : w.key === 'head' ? 0.026 : 0.085, I: mine[0]?.I && !end ? mine[0].I : [0, 0, 1], N: [0, 1, 0], ran: min(1, 0.25 + 0.5 * w.deep + 0.5 * w.fest), t: 999, flows: 0 }); // prettier-ignore
        while (g.cuts.length > CUTS) g.cuts.shift();
      } else if (fresh && !mine.length && w.how !== 'blunt') {
        const at = skin({ arm: [0.224 * side, 1 + 0.35 * g.seed, -0.05], leg: [0.09 * side, 0.5 + 0.3 * g.seed, -0.08], bel: [0.1 * (g.seed - 0.5), 1.05, -0.11], bac: [0.2 * (g.seed - 0.5), 1.28, -0.11], hea: [0.05 * (g.seed - 0.5), 1.68, -0.08] }[w.key.slice(0, 3)]); // prettier-ignore
        const c = this.cut(p, { at, way: [0.6, -0.6 + g.seed, 0.5], kind: w.how === 'stab' ? 'stab' : 'slash', long: 0.05 + 0.12 * w.worst, wide: 0.004 + 0.012 * w.deep }); // prettier-ignore
        ((c.t = 999), (c.ran = 0.7));
      }
    }
    g.any = true;
  }
  save(p) {
    const g = this.all.get(p);
    return g?.any ? { on: [...g.on].map(v => +v.toFixed(2)) } : undefined;
  }
}
// Whether a blow opens somebody up, and where. at: the place on them at rest; way: which way it went there; weight: what was behind it; as for severs in wounds.js.
export function opens(hit, at, way, weight, wear = 0) {
  if (!at || !hit.edge || weight * (0.4 + 0.7 * (hit.square ?? 1)) < 0.55) return null;
  const down = -way[1];
  if (hit.part === 'head' && at[1] > 1.62 && down > 0.7 && weight > 0.8 && !(wear & WEAR.helmet))
    return 'skull';
  if (wear & WEAR.plates) return null;
  if (down > 0.5 && at[1] > 1.32 && abs(at[0]) > 0.03 && abs(at[0]) < 0.26 && /neck|chest|arm/.test(hit.part))
    return 'shoulder';
  if ((hit.part === 'belly' || (hit.part === 'chest' && at[1] < 1.2)) && abs(down) < 0.85 && at[2] < 0.06)
    return 'belly';
  return null;
}
// Which of the parts of wounds.js a place is on.
const region = ([x, y]) => abs(x) > 0.185 && y > 0.75 && y < 1.5 ? (x < 0 ? 'armL' : 'armR') : y < 0.93 ? (x < 0 ? 'legL' : 'legR') : y > 1.5 ? 'head' : y > 1.15 ? 'back' : 'belly'; // prettier-ignore
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// Which way is in, from a place on the skin of somebody at rest.
function inward([x, y, z]) {
  const m = abs(x) > 0.19 && y > 0.75 ? 0.224 * Math.sign(x) : y < 0.93 ? 0.09 * Math.sign(x) : 0;
  let a = [m - x, 0, -z],
    l = hypot(...a);
  if (y > 1.72) ((a = [-x, 1.62 - y, -z]), (l = hypot(...a)));
  return l < 0.01 ? [0, 0, 1] : a.map(v => v / l);
}
// A place on or in somebody at rest, brought out to the skin on the side the blow came from.
export function skin([x, y, z], way = [0, 0, -1]) {
  const arm = abs(x) > 0.185 && y > 0.75,
    m = arm ? 0.224 * Math.sign(x) : y < 0.93 ? 0.09 * Math.sign(x || 1) : 0,
    [rx, rz] = arm ? [0.052, 0.054] : y < 0.93 ? [0.075, 0.08] : y > 1.52 ? [0.068, 0.088] : [0.162, 0.114];
  if (y > 1.72 || (y > 1.44 && y < 1.52)) return [x, y, z];
  let u = (x - m) / rx,
    v = z / rz;
  if (hypot(u, v) < 0.35) ((u = -way[0]), (v = -way[2] || 0.01));
  const l = hypot(u, v) || 1;
  return [m + (u / l) * rx, y, (v / l) * rz];
}
const carrier = ({ at: [x, y] }) => abs(x) > 0.19 && y > 0.75 ? (y > 1.13 ? PART.armL : PART.foreL) + (x > 0) : y < 0.93 ? (y > 0.47 ? PART.thighL : PART.shinL) + (x > 0) : y > 1.52 ? PART.head : y > 1.15 ? PART.chest : PART.hips; // prettier-ignore

// One row for the graphics card. o: where it begins; g: from gore.of, or undefined. Returns whether there is anything to see.
export function write(d, o, g) {
  if (!g?.any) {
    d[o + 15] = 0;
    return false;
  }
  d.set(g.on, o);
  d[o + 14] = g.wet;
  d[o + 15] = 1 + g.seed;
  const s = g.split;
  d[o + 16] = s ? s.side : 0;
  d[o + 17] = s ? s.now : 0;
  d[o + 18] = s ? s.low : 0;
  d[o + 19] = 0;
  d[o + 20] = g.skull?.now ?? 0;
  d[o + 21] = NECK;
  d[o + 22] = g.guts;
  d[o + 23] = g.cuts.length;
  const n = min(CUTS, g.cuts.length);
  for (let i = 0; i < n; i++) {
    const c = g.cuts[i],
      k = o + 24 + i * 12;
    for (let j = 0; j < 3; j++) ((d[k + j] = c.at[j]), (d[k + 4 + j] = c.N[j]), (d[k + 8 + j] = c.I[j]));
    d[k + 3] = c.long;
    d[k + 7] = c.wide;
    d[k + 11] = KIND[c.kind] + 0.98 * c.ran;
  }
  return true;
}
export const apart = g => !!(g?.any && (g.split || g.skull || g.guts > 0.01));

// ---- the body that comes apart
// g: the finest shape of crowd.js, cut along the seams beforehand, so that nothing has to be stretched or left out when somebody is. aFlap says of every point
// what it goes with: 1, 2 the right and the left shoulder, 3, 4 the two halves of the head, 5 what hangs out of a belly; what is inside is there too, as stuff FLESH.
export const FLESH = 19;
export function cleft(src) {
  const names = ['position', 'normal', 'aSkin', 'aTwo'],
    size = { position: 3, normal: 3, aSkin: 4, aTwo: 3 },
    A = names.map(k => src.getAttribute(k).array),
    V = [], // [flap, ...values]
    out = { idx: [] },
    index = src.index.array,
    rims = [new Map(), new Map(), new Map()], // for each cut: how far forward and back the skin goes, by height
    known = new Map();
  const of = i => {
    let v = known.get(i);
    if (!v)
      known.set(i, (v = names.map((k, j) => Array.from(A[j].subarray(i * size[k], (i + 1) * size[k])))));
    return v;
  };
  const mix = (a, b, t) => a.map((l, j) => (j < 2 || j === 2 ? l.map((v, i) => (j === 2 && i < 2 ? v : v + (b[j][i] - v) * t)) : two(l, b[j], t))); // prettier-ignore
  const put = (v, flap) => {
    V.push([flap, v]);
    return V.length - 1;
  };
  const trunk = b => b < 0.5 || b === 9 || b === 21 || b === 22 || b === 31 || b === 32 || (b > 49.5 && b < 60) || (b > 66 && b < 80), // prettier-ignore
    skull = b => b === 9 || (b >= 40 && b < 45) || b >= 80 || (b >= 54 && b <= 57);
  const f = [
    v => v[0][0] - seam(v[0][1]),
    v => -v[0][0] - seam(v[0][1]),
    v => v[0][0] - SKULL - 0.006 * sin(v[0][1] * 90),
  ];
  const marks = [src.userData.poor, src.userData.plain];
  const ends = [];
  // a polygon on one side of a cut
  const clip = (poly, F, sign) => {
    const o = [],
      n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i],
        b = poly[(i + 1) % n],
        x = F(a) * sign,
        y = F(b) * sign;
      if (x >= 0) o.push(a);
      if (x >= 0 !== y >= 0) o.push(mix(a, b, x / (x - y)));
    }
    return o;
  };
  for (let t = 0; t < index.length; t += 3) {
    if (marks.includes(t)) ends[marks.indexOf(t)] = out.idx.length;
    const tri = [of(index[t]), of(index[t + 1]), of(index[t + 2])],
      b = tri[0][2][0],
      ys = tri.map(v => v[0][1]),
      top = max(...ys);
    let parts = [[tri, 0]];
    const arm = (b > 4.5 && b < 8.5) || (b > 44.5 && b < 48.5);
    if (arm) parts = [[tri, tri[0][0][0] > 0 ? 1 : 2]];
    else if (skull(b) && min(...ys) > 1.52)
      parts = [[clip(tri, f[2], 1), 3], [clip(tri, f[2], -1), 4]]; // prettier-ignore
    else if (trunk(b) && top > 1.03 && !(b === 9 && top > 1.52)) {
      const mid = clip(clip(tri, f[0], -1), f[1], -1);
      parts = [[clip(tri, f[0], 1), 1], [clip(tri, f[1], 1), 2], [mid, 0]]; // prettier-ignore
    }
    for (const [poly, flap] of parts) {
      if (poly.length < 3) continue;
      const at = poly.map(v => put(v, flap));
      for (let i = 1; i < at.length - 1; i++) out.idx.push(at[0], at[i], at[i + 1]);
      // the rim of the skin itself, for what is inside
      if (flap && !arm && (b === 0 || (b === 9 && flap > 2)))
        for (const v of poly) {
          const k = flap > 2 ? 2 : flap - 1;
          if (abs(f[k](v)) > 1e-5) continue;
          const y = Math.round(v[0][1] / (k === 2 ? 0.02 : 0.05)),
            r = rims[k].get(y) ?? [9, -9];
          rims[k].set(y, [min(r[0], v[0][2]), max(r[1], v[0][2])]);
        }
    }
  }
  const inside = [];
  const face = (k, flap, step, y0, X, two) => {
    const rows = [...rims[k]].filter(([y]) => y * step >= y0 - 1e-6).sort((a, b) => a[0] - b[0]),
      n = 8,
      side = flap === 1 || flap === 3 ? -1 : 1, // which way it looks: out of the wound
      s = k === 1 ? -1 : 1;
    const first = V.length;
    for (const [q, [a, b]] of rows)
      for (let i = 0; i <= n; i++) {
        const y = q * step,
          z = a + ((b - a) * i) / n,
          x = X(y),
          bulge = 0.006 * sin(i * 2.1 + q * 1.7) * sin((i / n) * 3.14);
        put([[x + bulge * side, y, z * 0.97], [side, 0, 0].map((v, j) => (j ? 0 : v * (flap < 3 ? (flap === 2 ? -1 : 1) : 1))), [0, FLESH, (i / n) * 2 - 1, y], two(y)], flap ? flap : 0); // prettier-ignore
      }
    void s;
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = first + j * (n + 1) + i,
          c = a + n + 1;
        inside.push(a, a + 1, c, a + 1, c + 1, c);
      }
  };
  const chest = y =>
    y > 1.36 ? [PART.chest, PART.chest, 0] : [PART.hips, PART.chest, smooth(0.98, 1.32, y)];
  // a face on each side of each cut. Those that stay with the body have flap 0, and are only there when it is open: aSkin.x says for which
  for (const k of [0, 1]) {
    const X = y => (k ? -1 : 1) * seam(y);
    face(k, k + 1, 0.05, 1.05, X, chest);
    const m = V.length;
    face(k, 0, 0.05, 1.05, X, chest);
    for (let i = m; i < V.length; i++) V[i][1][2][0] = -1 - k;
  }
  face(
    2,
    3,
    0.02,
    1.53,
    () => SKULL,
    () => [PART.head, 0, 0],
  );
  face(
    2,
    4,
    0.02,
    1.53,
    () => SKULL,
    () => [PART.head, 0, 0],
  );
  // What a belly holds: one long gut in loops, from the wound down over the lap.
  {
    const line = [],
      n = 74;
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = u * 6.283 * 4.5,
        wide = 0.035 + 0.065 * sin(u * 3.14);
      line.push([0.02 + sin(a) * wide * (1 + 0.35 * sin(u * 23)) + 0.03 * sin(u * 9), 1.08 - 0.25 * u ** 1.2 + 0.034 * cos(a * 1.37 + 1) + 0.012 * sin(u * 41), -0.125 - 0.05 * sin(min(1, u * 1.6) * 1.57) - 0.022 * cos(a * 0.5) - 0.05 * u]); // prettier-ignore
    }
    const m = 7,
      first = V.length;
    line.forEach((p, i) => {
      const q = line[min(n, i + 1)],
        o = line[max(0, i - 1)],
        T = q.map((v, j) => v - o[j]),
        l = hypot(...T),
        t = T.map(v => v / l);
      let u = cross(t, [0, 0, 1]);
      const ul = hypot(...u) || 1;
      u = u.map(v => v / ul);
      const w = cross(t, u),
        r = (i === 0 || i === n ? 0.004 : 0.0165) * (1 + 0.14 * sin(i * 1.9));
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * 6.283,
          e = u.map((v, c) => v * cos(a) + w[c] * sin(a));
        put([p.map((v, c) => v + e[c] * r), e, [-3, FLESH, j / m, i / n], [PART.hips, PART.chest, smooth(0.98, 1.32, p[1]) * 0.6]], 5); // prettier-ignore
      }
    });
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = first + i * (m + 1) + j,
          c = a + m + 1;
        inside.push(a, a + 1, c, a + 1, c + 1, c);
      }
  }
  // what is inside goes first, so that it is there however much of the rest is left out
  const g = new THREE.InstancedBufferGeometry(),
    n = V.length;
  names.forEach((k, j) => {
    const a = new Float32Array(n * size[k]);
    V.forEach(([, v], i) => a.set(v[j], i * size[k]));
    g.setAttribute(k, new THREE.BufferAttribute(a, size[k]));
  });
  g.setAttribute('aFlap', new THREE.BufferAttribute(new Float32Array(V.map(v => v[0])), 1));
  g.setIndex([...inside, ...out.idx]);
  g.userData.poor = (ends[0] ?? out.idx.length) + inside.length;
  g.userData.plain = (ends[1] ?? out.idx.length) + inside.length;
  return g;
}
// The two parts that carry a point between two others: they are the same two nearly always.
const two = (a, b, t) => {
  if (a[0] === b[0] && (a[1] === b[1] || !a[2] || !b[2])) return [a[0], a[2] ? a[1] : b[1], a[2] + (b[2] - a[2]) * t]; // prettier-ignore
  return t < 0.5 ? a : b;
};

// ---- the arm that hangs with a split shoulder. Call it after Moves.write(). d, o: the pose; s: { side, now, low }.
export function hangs(d, o, s) {
  if (!s || s.now < 1e-3) return;
  const R = s.side > 0,
    H = [seam(s.low) * s.side, s.low, 0],
    a = -s.now * s.side, // outwards
    f = [0, 0, sin(a / 2), cos(a / 2)],
    c = o + PART.chest * 8,
    qc = [d[c], d[c + 1], d[c + 2], d[c + 3]],
    tc = [d[c + 4], d[c + 5], d[c + 6]],
    q0 = mul(qc, f),
    // where the shoulder comes to be, and what hangs from it as at rest
    S = [0.19 * s.side, 1.4, 0],
    e = turn(f, S.map((v, i) => v - H[i])).map((v, i) => v + H[i]), // prettier-ignore
    W = turn(qc, e).map((v, i) => v + tc[i]),
    way = turn(q0, [0, -1, 0]),
    upright = smooth(0.2, 0.7, turn(qc, [0, 1, 0])[1]);
  // down is down: it swings to where its weight takes it, as long as they are upright
  let q = q0;
  if (upright > 0) {
    const to = way.map((v, i) => v + (([0, -1, 0][i] - v) * 0.85) * upright), // prettier-ignore
      l = hypot(...to) || 1,
      m = to.map(v => v / l),
      x = cross(way, m),
      w = 1 + way[0] * m[0] + way[1] * m[1] + way[2] * m[2],
      n = sqrt(x[0] ** 2 + x[1] ** 2 + x[2] ** 2 + w * w) || 1;
    q = mul([x[0] / n, x[1] / n, x[2] / n, w / n], q0);
  }
  const p = turn(q, S),
    t = W.map((v, i) => v - p[i]);
  for (const i of R ? [PART.armR, PART.foreR, PART.handR, PART.grip] : [PART.armL, PART.foreL, PART.handL])
    d.set([...q, ...t], o + i * 8);
}
const mul = (a, b) => [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ],
  turn = ([x, y, z, w], v) => {
    const a = 2 * (y * v[2] - z * v[1]),
      b = 2 * (z * v[0] - x * v[2]),
      c = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
  };
