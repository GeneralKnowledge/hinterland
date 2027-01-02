// What blades do to a body, as one sees it: gashes and stabs where they were struck, limbs, necks, shoulders and skulls cut part of the way through (partway.js),
// a belly that no longer holds what is in it; and blood, which gathers on whoever is bleeding, on what struck them and on
// whoever stands near, runs down, drips, dries and goes brown, and comes off in rain or when they wash.
//   const g = gore.of(p)      what is on somebody: { on: how much on each part (ON), cuts, open, guts, wet }
//   gore.met(...)             after a blow; brawl.js says so.      gore.update(dt, list, ...)    every frame, from people.js
// The numbers for the graphics card are in one row of a texture for a person (write); glsl-gore.js draws with them, and body() here is the one that can come apart.
import * as THREE from './vendor/three.module.min.js';
import { WEAR } from './crowd.js';
import { PART } from './moves.js';
import * as crushed from './crushed.js';
import { LIMB, MOST, TEXELS, PARTLY, adds, cross, opening, through, writes } from './partway.js';
export { hangs } from './partway.js';
export { bends } from './crushed.js';

const { min, max, exp, hypot, sin, cos, abs } = Math,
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
  KIND = { slash: 1, stab: 2, stump: 3, bound: 4, scar: 5, eye: 6, burn: 7, burnt: 8 };
const BROKEN = 6 + CUTS * 3 + MOST * TEXELS;
export const WIDE = BROKEN + crushed.MOST * crushed.TEXELS; // texels to a row

const zero = () => ({ on: new Float32Array(N), cuts: [], open: [], broken: [], guts: 0, wet: 0, any: false, seed: Math.random() }); // prettier-ignore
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
  // blunt; off: what it took off; deep: what of them that opened, if it did (opens in partway.js); lie: which way the edge lay, at rest.
  struck(p, hit, { at, way, n, blunt, off, deep, lie }) {
    const g = this.of(p),
      side = hit.side > 0 ? 'R' : 'L',
      k = clamp(n * 1.6, 0.03, 0.6);
    if (off) {
      this.stump(p, off);
      // what was half through there before is gone now
      g.open = g.open.filter(c => !(off.what === 'head' ? /neck|skull/ : off.what === 'arm' ? /arm|hand/ : /leg/).test(c.group) || (c.side && c.side !== (off.side || 1))); // prettier-ignore
      this.#runs(g, off.what === 'head' ? 'head' : off.what + (off.side > 0 ? 'R' : 'L'), 0.8);
    } else if (at && !blunt && n > 0.02) {
      const edge = hit.edge;
      if (!deep || deep === 'belly')
        this.cut(p, { at, way, kind: edge ? 'slash' : 'stab', long: edge ? clamp(0.05 + n * 0.55, 0.05, 0.19) * (deep ? 1.25 : 1) * between(0.8, 1.2) : 0.05, wide: edge ? clamp(0.004 + n * 0.045, 0.004, 0.019) * (deep ? 1.5 : 1) : clamp(0.007 + 0.025 * n, 0.007, 0.018) }); // prettier-ignore
    }
    if (blunt && hit.part !== 'head') return g;
    if (deep === 'belly') g.guts = max(g.guts, 0.001);
    else if (deep && at) this.parts(p, deep, { at, way, lie, side: hit.side, far: hit.far });
    const part =
      { neck: 'chest', leg: 'thigh' + side, arm: (deep === 'hand' ? 'fore' : 'arm') + side }[hit.part] ??
      hit.part;
    this.#runs(g, part, k * (deep ? 1.5 : 1));
    if (deep === 'shoulder') this.#runs(g, 'arm' + side, 0.7);
    g.wet = 1;
    g.any = true;
    return g;
  }
  // Somebody is cut part of the way through. group: of partway.js; far: 0 to 1 of what would have gone right through.
  parts(p, group, { at, way, lie, side, far }) {
    const g = this.of(p),
      c = adds(g.open, through(group, { at, way, lie, side, far: far === undefined ? undefined : clamp(0.25 + ((far - PARTLY) / (1 - PARTLY)) * 0.65, 0.25, 0.9) })); // prettier-ignore
    if (!c) return null;
    // from further off, and for whoever cannot be drawn open, there is a gash
    this.cut(p, { at, way: lie ?? way, long: { hand: 0.04, arm: 0.07, neck: 0.08 }[group] ?? 0.12, wide: 0.012 }).of = c; // prettier-ignore
    g.any = true;
    return c;
  }
  // A bone is broken under the skin (crushed.js), or through it. c: from mangles() there, and where and which way it was hit, at rest.
  mangled(p, { what, side, low, much, bone }, { at, way } = {}) {
    const g = this.of(p),
      c = crushed.adds(g.broken, crushed.breaks(what, side, low, { at, way, much, bone }));
    if (c?.bone) this.#runs(g, (what === 'arm' ? (low ? 'fore' : 'arm') : low ? 'shin' : 'thigh') + (side > 0 ? 'R' : 'L'), 0.35); // prettier-ignore
    g.any = true;
    return c;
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
    // it opens under its own weight, goes a little too far and comes back
    if (g.open.length) opening(g.open, dt);
    if (g.broken.length) crushed.goes(g.broken, dt);
    if (g.guts) g.guts = min(1, g.guts + dt * (o.down ? 0.25 : 0.12) * (1.02 - g.guts));
    g.any = any > 0.015 || g.cuts.length > 0 || g.open.length > 0 || g.broken.length > 0;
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
    for (const c of g.open)
      if (
        c.t < 40 &&
        chance() < dt * 20 * (c.group === 'hand' ? 0.3 : 1) * exp(-c.t / 9) * (o.dead ? 0.4 : 1)
      )
        drop(
          carrier({ at: c.h }),
          c.h.map((v, i) => v - c.I[i] * between(0, 0.05)),
          between(0.005, 0.011),
        );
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
    if (g)
      ((g.broken = []),
        (g.cuts = g.cuts.filter(c => /stump|scar|eye|burnt/.test(c.kind))),
        (g.open = []),
        (g.guts = 0));
  }
  // What somebody has had for longer, as wounds.js keeps it (list): open where nobody has seen to it yet, and under a strip of linen, that lets some of it through,
  // where somebody has. Asked every frame, and only done when something is different.
  // lost: what they carry for good, as wounds.js has it: scars, an eye.
  // day: so that blood from days ago is dry and mostly gone.
  shows(p, list, lost = null, day = 0) {
    let sig =
      list.length +
      (lost ? 31 * lost.filter(l => l.what === 'scar' || l.what === 'eye' || l.what === 'burn').length : 0);
    for (const w of list) sig += (w.care > 0.25 ? 7 : 1) * (w.key.charCodeAt(0) + w.key.charCodeAt(3) / 7) + Math.round(w.fest * 5) / 9; // prettier-ignore
    let g = this.all.get(p);
    if ((g?.sig ?? 0) === sig) return;
    g = this.of(p);
    const fresh = g.sig === undefined && !g.cuts.length;
    g.sig = sig;
    g.cuts = g.cuts.filter(c => (c.kind !== 'bound' || c.what) && c.kind !== 'burn');
    // whoever comes round the corner with it has it on their clothes too
    if (fresh)
      for (const w of list) {
        if (w.how === 'blunt' || w.how === 'burn' || w.deep < 0.12) continue;
        const was = exp((-24 * max(0, day - (w.day ?? day))) / HOURS),
          k = w.deep * (w.care > 0.25 ? 0.7 * was : max(was, 0.35));
        if (k > 0.03) this.#runs(g, { bel: 'belly', bac: 'chest', hea: 'head' }[w.key.slice(0, 3)] ?? w.key, k); // prettier-ignore
        g.wet = was > 0.8 ? 0.6 : 0;
      }
    for (const w of list) {
      const was = w.how === 'crush' && /^(arm|leg)/.exec(w.key)?.[0];
      if (was && !g.broken.some(c => c.what === was && c.side === (w.key.endsWith('R') ? 1 : -1))) {
        const c = this.mangled(p, {
          what: was,
          side: w.key.endsWith('R') ? 1 : -1,
          low: g.seed < 0.6,
          much: w.worst,
        });
        if (c) ((c.t = 999), (c.set = w.care > 0.25 || w.deep < 0.6));
      }
      if (w.deep < 0.12) continue;
      if (w.how === 'burn') this.#scorched(g, w.key, w.worst, lost);
      const side = w.key.endsWith('R') ? 1 : -1,
        limb = /^(arm|leg)/.test(w.key),
        mine = g.cuts.filter(c => region(c.at) === w.key && !/scar|eye|burn/.test(c.kind));
      if (w.care > 0.25) {
        const end = mine.find(c => c.kind === 'stump' || c.what),
          y = end?.at[1] ?? mine[0]?.at[1] ?? { arm: 1.02 + 0.26 * g.seed, leg: 0.3 + 0.35 * g.seed, bel: 1.06, bac: 1.26, hea: 1.71 }[w.key.slice(0, 3)]; // prettier-ignore
        g.cuts = g.cuts.filter(c => !mine.includes(c));
        if (w.key === 'belly') g.guts = 0;
        // sewn, or bound tight: it is where it was
        g.open = g.open.filter(c => (c.group === 'shoulder' ? !(limb && w.key[0] === 'a' && c.side === side) && w.key !== 'back' : region(c.h) !== w.key)); // prettier-ignore
        g.cuts.push({ kind: 'bound', what: end && (end.what ?? w.key), side, at: [limb ? (w.key[0] === 'a' ? 0.224 : 0.09) * side : 0, w.key === 'head' ? 1.71 : y, 0], long: 0.2, wide: limb ? (end ? 0.1 : w.how === 'burn' ? 0.115 : 0.062) : w.key === 'head' ? 0.026 : 0.085, I: mine[0]?.I && !end ? mine[0].I : [0, 0, 1], N: [0, 1, 0], ran: min(1, 0.25 + 0.5 * w.deep + 0.5 * w.fest), t: 999, flows: 0 }); // prettier-ignore
        while (g.cuts.length > CUTS) g.cuts.shift();
        for (const c of g.broken) if (limb && c.what[0] === w.key[0] && c.side === side) c.set = true; // to a stick
      } else if (fresh && !mine.length && !/blunt|crush|burn/.test(w.how)) {
        const at = skin({ arm: [0.224 * side, 1 + 0.35 * g.seed, -0.05], leg: [0.09 * side, 0.5 + 0.3 * g.seed, -0.08], bel: [0.1 * (g.seed - 0.5), 1.05, -0.11], bac: [0.2 * (g.seed - 0.5), 1.28, -0.11], hea: [0.05 * (g.seed - 0.5), 1.68, -0.08] }[w.key.slice(0, 3)]); // prettier-ignore
        const c = this.cut(p, { at, way: [0.6, -0.6 + g.seed, 0.5], kind: w.how === 'stab' ? 'stab' : 'slash', long: 0.05 + 0.12 * w.worst, wide: 0.004 + 0.012 * w.deep }); // prettier-ignore
        ((c.t = 999), (c.ran = 0.7));
      }
    }
    if (lost) this.#marks(g, lost, list);
    g.any = true;
  }
  // What has healed and will always be there: a pale line where an edge went, an eye that has closed over nothing.
  #marks(g, lost, list) {
    g.cuts = g.cuts.filter(c => !/scar|eye|burnt/.test(c.kind));
    const put = c => g.cuts.length < CUTS && g.cuts.push({ ran: 0.5, t: 999, flows: 0, ...c });
    for (const l of lost)
      if (l.what === 'burn' && !list.some(w => w.key === l.part && w.how === 'burn')) this.#scorched(g, l.part, 0.8, lost, 'burnt'); // prettier-ignore
    lost.forEach((l, i) => {
      const r = k => (((g.seed * 977 + l.day * 7.31 + i * 3.17) * (k + 1.7)) % 1 + 1) % 1; // prettier-ignore
      if (l.what === 'eye') put({ kind: 'eye', at: [0.031 * l.side, 1.667, -0.086], long: 0.03, wide: 0.014, I: [0, 0, 1], N: [0.2 * (r(1) - 0.5), 1, 0] }); // prettier-ignore
      if (l.what !== 'scar' || (l.part && l.part !== 'head')) return;
      const a = 0.4 + 2.2 * r(2),
        at = [0.04 * l.side * (0.4 + r(3)), 1.62 + 0.09 * r(4), -0.085];
      put({ kind: 'scar', at, long: 0.03 + 0.045 * r(5), wide: 0.002 + 0.0022 * r(6), I: [0, 0, 1], N: [Math.cos(a), Math.sin(a), 0] }); // prettier-ignore
    });
  }
  // Where fire has had them: a patch with no clear edge, one side of a face, an arm all the way round.
  #scorched(g, key, much, lost, kind = 'burn') {
    const side = key.endsWith('R') ? 1 : key.endsWith('L') ? -1 : (lost?.find(l => l.what === 'burn' && l.part === key)?.side ?? 1), // prettier-ignore
      r = (g.seed * 7.3) % 1,
      [at, long, wide] = {
        arm: [[0.224 * side, 1.06 + 0.1 * r, 0], 0.27, 0.16],
        leg: [[0.09 * side, 0.42 + 0.14 * r, 0], 0.34, 0.2],
        bel: [[0.09 * side, 1.02, -0.06], 0.16, 0.2],
        bac: [[0.1 * side, 1.3, -0.05 + 0.1 * Math.round(r)], 0.2, 0.2],
        hea: [[0.062 * side, 1.655, -0.03], 0.13, 0.105],
      }[key.slice(0, 3)];
    if (g.cuts.length >= CUTS) return;
    g.cuts.push({ kind, at, long: long * (0.6 + 0.5 * much), wide: wide * (0.6 + 0.5 * much), I: [0, 0, 1], N: [0, 1, 0], ran: 0.3 + 0.65 * much, t: 999, flows: 0 }); // prettier-ignore
  }
  save(p) {
    const g = this.all.get(p);
    return g?.any ? { on: [...g.on].map(v => +v.toFixed(2)) } : undefined;
  }
}
// Whether a blow opens somebody up, and where: 'shoulder', 'skull', 'belly', 'arm', 'leg', 'neck', 'hand' or null. at: the place on them at rest; way: which way it
// went there; weight: what was behind it. hit.far: how much of what it takes to go right through that limb it had (severs in wounds.js).
export function opens(hit, at, way, weight, wear = 0) {
  if (!at || !hit.edge) return null;
  const down = -way[1],
    iron = wear & WEAR.plates;
  // between two fingers: only somebody who parries with their hand gets that
  if (hit.part === 'arm' && at[1] < 0.93 && !iron && weight > 0.5 && chance() < 0.4) return 'hand';
  if ((hit.far ?? 0) > PARTLY && LIMB[hit.part]) return hit.part;
  if (weight * (0.4 + 0.7 * (hit.square ?? 1)) < 0.55) return null;
  if (
    hit.part === 'head' &&
    at[1] > 1.6 &&
    weight > 1 &&
    !(wear & WEAR.helmet) &&
    (down > 0.55 || at[1] > 1.68)
  )
    return 'skull';
  if (iron) return null;
  if (
    down > 0.45 &&
    at[1] > 1.32 &&
    abs(at[0]) > 0.03 &&
    abs(at[0]) < 0.26 &&
    /neck|chest|arm/.test(hit.part)
  )
    return 'shoulder';
  if ((hit.part === 'belly' || (hit.part === 'chest' && at[1] < 1.2)) && abs(down) < 0.85 && at[2] < 0.06)
    return 'belly';
  return null;
}
// Which of the parts of wounds.js a place is on.
const region = ([x, y]) => abs(x) > 0.185 && y > 0.75 && y < 1.5 ? (x < 0 ? 'armL' : 'armR') : y < 0.93 ? (x < 0 ? 'legL' : 'legR') : y > 1.5 ? 'head' : y > 1.15 ? 'back' : 'belly'; // prettier-ignore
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

// What fists have done, for whoever has fought in a ring: wounds as boxing.js has them [{ place, side, much, t }], now: the time there. Always the same for the same,
// so that one can go to and fro in a fight. was: what this gave before, to be used again.
const PLACES = { brow: [0.034, 1.693, -0.083], cheek: [0.047, 1.632, -0.069], eye: [0.031, 1.667, -0.086], nose: [0.004, 1.63, -0.1], mouth: [0.008, 1.603, -0.088], rib: [0.115, 1.16, -0.085], cut: [0.13, 1.2, -0.07] }, // prettier-ignore
  WORST = ['cut', 'eye', 'cheek', 'brow', 'nose', 'mouth', 'rib'];
export function beaten(wounds, now, seed, was) {
  if (!wounds.length) return undefined;
  const at = Math.floor(now * 4);
  if (was?.of === wounds && was.at === at) return was;
  const g = { ...zero(), of: wounds, at, seed, any: true },
    adds = (part, k) => (g.on[ON[part]] = min(1, g.on[ON[part]] + k)),
    l = wounds.filter(w => PLACES[w.place] && w.t <= now).sort((a, b) => WORST.indexOf(a.place) - WORST.indexOf(b.place)); // prettier-ignore
  for (const { place, side, much, t, at: own, stays } of l) {
    const s = side || 1,
      p = PLACES[place],
      age = 1 - exp((t - now) / 25);
    g.wet = max(g.wet, 0.4 + 0.5 * exp((t - now) / 60));
    if (place === 'cut') (adds('chest', 0.25 * much * age), adds('belly', 0.6 * much * age), adds(side < 0 ? 'thighL' : 'thighR', 0.55 * much * age)); // prettier-ignore
    else if (place !== 'eye' && place !== 'rib') (adds('head', 0.045 * much * age), adds('chest', 0.09 * much * age), adds('belly', 0.06 * much * age)); // prettier-ignore
    if (g.cuts.length >= CUTS) continue;
    const c = { at: [p[0] * s, p[1], p[2]], t: now - t, flows: 1, ran: age * (place === 'nose' ? 0.16 : 0.05 + 0.13 * much), I: [0, 0, 1] }; // prettier-ignore
    if (place === 'eye')
      Object.assign(c, { kind: 'eye', long: 0.03, wide: 0.012 + 0.006 * much, N: [0.15 * s, 1, 0], ran: 0.5 }); // prettier-ignore
    else if (place === 'cut') {
      // a knife: across them, or straight in
      const n = Math.hypot(own[0], own[2]) || 1,
        I = [-own[0] / n, 0, -own[2] / n];
      Object.assign(c, { at: own, kind: stays ? 'stab' : 'slash', long: stays ? 0.05 : 0.17, wide: stays ? 0.01 : 0.014, I, N: [0.25 * I[2], 0.95, -0.25 * I[0]], ran: 0.5 * age + 0.3 }); // prettier-ignore
    } else if (place === 'cheek')
      Object.assign(c, { kind: 'slash', long: 0.018 + 0.016 * much, wide: 0.003 + 0.005 * much, N: [-0.45 * s, 0.9, 0], I: [-0.5 * s, 0, 0.86] }); // prettier-ignore
    else if (place === 'brow')
      Object.assign(c, { kind: 'slash', long: 0.016 + 0.018 * much, wide: 0.002 + 0.004 * much, N: [0.3 * s, 0.95, 0] }); // prettier-ignore
    else if (place === 'rib')
      Object.assign(c, { kind: 'slash', long: 0.04, wide: 0.003 * much, N: [0.4 * s, 0.9, 0], I: [-0.4 * s, 0, 0.9] }); // prettier-ignore
    else
      Object.assign(c, {
        kind: 'stab',
        long: 0.012 + 0.008 * much,
        wide: 0.002 + 0.003 * much,
        N: [0, 1, 0],
      });
    g.cuts.push(c);
  }
  return g;
}
// One row for the graphics card. o: where it begins; g: from gore.of, or undefined; pose, at: how they stand. Returns whether there is anything to see.
export function write(d, o, g, pose, at) {
  if (!g?.any) {
    d[o + 15] = 0;
    return false;
  }
  d.set(g.on, o);
  d[o + 14] = g.wet;
  d[o + 15] = 1 + g.seed;
  d[o + 16] = pose ? g.open.length : 0;
  d[o + 17] = pose ? g.broken.length : 0;
  d[o + 22] = g.guts;
  d[o + 23] = g.cuts.length;
  const n = min(CUTS, g.cuts.length);
  for (let i = 0; i < n; i++) {
    const c = g.cuts[i],
      k = o + 24 + i * 12;
    for (let j = 0; j < 3; j++) ((d[k + j] = c.at[j]), (d[k + 4 + j] = c.N[j]), (d[k + 8 + j] = c.I[j]));
    d[k + 3] = c.long;
    d[k + 7] = c.of && g.open.includes(c.of) ? -c.wide : c.wide;
    d[k + 11] = KIND[c.kind] + 0.98 * c.ran;
  }
  if (pose && g.open.length) writes(d, o + (6 + CUTS * 3) * 4, g.open, pose, at);
  if (pose && g.broken.length) crushed.writes(d, o + BROKEN * 4, g.broken);
  return true;
}
// How many pieces they are in: 0 for whoever is whole.
export const apart = g => (g?.any && (g.open.length || g.guts > 0.01) ? 1 + g.open.length : 0);

// ---- the body that comes apart
// g: the finest shape of crowd.js, with every triangle facing out of them, so that the card can tell when one looks into somebody; and what hangs out of a
// belly, as stuff FLESH.
export const FLESH = 19;
export function body(src) {
  const names = ['position', 'normal', 'aSkin', 'aTwo'],
    size = { position: 3, normal: 3, aSkin: 4, aTwo: 3 },
    A = names.map(k => src.getAttribute(k).array),
    index = Array.from(src.index.array),
    m0 = A[0].length / 3,
    V = [],
    inside = [],
    [P, M] = A;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3],
      f = cross([P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]], [P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]]); // prettier-ignore
    let d = 0;
    for (let j = 0; j < 3; j++) d += f[j] * (M[a + j] + M[b + j] + M[c + j]);
    if (d < 0) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
  }
  const put = v => m0 + V.push(v) - 1;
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
      first = m0 + V.length;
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
        put([p.map((v, c) => v + e[c] * r), e, [-3, FLESH, j / m, i / n], [PART.hips, PART.chest, smooth(0.98, 1.32, p[1]) * 0.6]]); // prettier-ignore
      }
    });
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const a = first + i * (m + 1) + j,
          c = a + m + 1;
        inside.push(a, a + 1, c, a + 1, c + 1, c);
      }
  }
  // that goes first, so that it is there however much of the rest is left out
  const g = new THREE.InstancedBufferGeometry();
  names.forEach((k, j) => {
    const a = new Float32Array((m0 + V.length) * size[k]);
    a.set(A[j]);
    V.forEach((v, i) => a.set(v[j], (m0 + i) * size[k]));
    g.setAttribute(k, new THREE.BufferAttribute(a, size[k]));
  });
  g.setIndex([...inside, ...index]);
  g.userData.poor = src.userData.poor + inside.length;
  g.userData.plain = src.userData.plain + inside.length;
  return g;
}
