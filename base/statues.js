// Statues of somebody: a ruler, one who ruled before, one whom a belief speaks to, one a village will not forget. Who it is comes from the game; what
// they look like in stone comes from who they were, and what has become of the statue from what happened since. The record of one is plain data:
//   { of: 'ruler'|'god'|'hero', k, name, from, to, what, by, day, sign, tool, clan }  whose, and who paid for it and when
//   { head: false | { k, name }, arm: false, down: true, chipped: true, flowers: n }   what was done to it since
// It stands on its foot at y = 0 and looks towards -z, as the doors in great.js do.
import { hash } from './random.js';
import { all, skin, capsule as cap, egg } from './forms.js';
import { OLD, IRON, STRAW, BURNT, GLOW, DAUB } from './stuff.js';
import { put, stick } from './goods.js';
import { flowers } from './cabins.js';
import { sign } from './graves.js';

const { sin, cos, min, max, floor, PI, atan2, hypot } = Math,
  no = { solid: false },
  // what a carver has to hand: grey, warm, pale; a new head is seldom of the old stone
  STONES = [-5, -1, -4];

// The skin, turned by yaw (and laid over by roll about its foot) and set down in b.
function set(b, g, [x, y, z], yaw = 0, tip = 0) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    c = cos(yaw),
    s = sin(yaw),
    e = cos(tip),
    f = sin(tip);
  for (const [A, at] of [
    [P, 1],
    [N, 0],
  ])
    // prettier-ignore
    for (let i = 0; i < A.count; i++) {
      const u = A.getX(i),
        v0 = A.getY(i),
        w0 = A.getZ(i),
        v = v0 * e - w0 * f,
        w = v0 * f + w0 * e;
      A.setXYZ(i, u * c + w * s + at * x, v + at * y, -u * s + w * c + at * z);
    }
  b.skin(g);
}
// The figure itself, in metres, as tall as a tall person. cell: how fine it is cut.
function figure(q, { cell, age }) {
  const h = i => hash(floor((q.k ?? 0) * 7919), i, 2001),
    god = q.of === 'god',
    hero = q.of === 'hero',
    stout = 0.9 + 0.25 * h(1),
    arm = (e, elbow, hand) => [cap([e * 0.2 * stout, 1.42, 0], elbow, 0.085, 0.07), cap(elbow, hand, 0.068, 0.045), egg(hand, [0.05, 0.055, 0.05])], // prettier-ignore
    parts = [],
    folds = 9 + floor(h(2) * 6),
    hem = hero ? 0.62 : 0.06; // who works wears it short
  // the robe, and the body in it; one knee a little forward, or it would stand like a post
  parts.push(cap([0, hem + 0.24, 0], [0, 1.0, 0], hero ? 0.25 : 0.29, 0.19 * stout));
  parts.push(cap([0.09, 0.55, -0.1], [0.08, 0.95, -0.03], 0.13, 0.12));
  parts.push(
    cap([0, 1.0, 0], [0, 1.36, 0.0], 0.175 * stout, 0.2 * stout),
    cap([-0.17, 1.42, 0], [0.17, 1.42, 0], 0.095),
  );
  parts.push(cap([0, 1.42, 0], [0, 1.6, -0.01], 0.07, 0.06));
  if (hero) for (const e of [-1, 1]) parts.push(cap([e * 0.12, 0.06, e * 0.05], [e * 0.11, 0.75, 0], 0.075, 0.1), cap([e * 0.12, 0.05, e * 0.05 - 0.14], [e * 0.12, 0.06, e * 0.05], 0.05, 0.06)); // prettier-ignore
  // a cloak, over the back
  if (!hero || h(3) < 0.4)
    for (const e of [-1, 0, 1])
      parts.push(cap([e * 0.17, hem + 0.05, 0.2], [e * 0.13, 1.38, 0.1], 0.13, 0.07));
  // what the arms do: 0 both on something before them, 1 one raised, 2 open, 3 one at the breast
  const pose = q.pose ?? (god ? 2 : hero ? 1 : h(4) < 0.45 ? 0 : h(4) < 0.75 ? 1 : 3),
    lost = q.arm === false;
  let hold = null;
  if (pose === 0) {
    parts.push(
      ...arm(-1, [-0.33, 1.13, -0.08], [-0.05, 1.03, -0.27]),
      ...arm(1, [0.33, 1.13, -0.08], [0.05, 1.07, -0.28]),
    );
    hold = [0, 1.08, -0.3];
  } else if (pose === 1) {
    parts.push(...arm(-1, [-0.32, 1.14, 0.0], [-0.24, 0.9, -0.12]));
    if (!lost) parts.push(...arm(1, [0.38, 1.24, -0.1], [0.42, 1.52, -0.22]));
    else parts.push(cap([0.2, 1.42, 0], [0.29, 1.32, -0.04], 0.085, 0.075));
    hold = lost ? null : [0.42, 1.52, -0.22];
  } else if (pose === 2)
    for (const e of [-1, 1]) {
      if (lost && e > 0) parts.push(cap([0.2, 1.42, 0], [0.3, 1.32, -0.04], 0.085, 0.075));
      else
        parts.push(
          ...arm(e, [e * 0.4, 1.18, -0.05], [e * 0.52, 1.28, -0.28]),
          cap([e * 0.36, 0.95, 0.0], [e * 0.33, 1.2, 0], 0.05, 0.09),
        );
    }
  else {
    parts.push(...arm(-1, [-0.33, 1.13, -0.05], [-0.02, 1.24, -0.23]));
    if (!lost) parts.push(...arm(1, [0.32, 1.14, 0.0], [0.27, 0.9, -0.14]));
    hold = lost ? null : [0.27, 0.9, -0.14];
  }
  const worn = 0.003 + 0.009 * age,
    n = (x, y, z) => sin(x * 31 + y * 17 + q.k * 9) * sin(y * 27 - z * 23) * worn,
    rough = (x, y, z) => {
      const a = atan2(x, z),
        low = min(1, max(0, (1.12 - y) / 0.7));
      return (
        n(x, y, z) +
        (sin(a * folds + 0.6 * sin(y * 1.9 + q.k * 5)) * 0.024 + sin(a * folds * 2.3 + y * 3) * 0.007) *
          low *
          (1 - 0.5 * age)
      );
    };
  return { parts, rough, hold, pose, cell };
}
function head(q, { age }) {
  const h = i => hash(floor((q.k ?? 0) * 7919), i, 2002),
    y = 1.72,
    old = (q.age ?? 20 + 50 * h(1)) > 45,
    beard = q.of !== 'god' && h(2) < 0.55,
    p = [
      egg([0, y, 0], [0.092, 0.125, 0.105]),
      egg([0, y - 0.065, -0.03], [0.068, 0.075, 0.075]),
      egg([0, y - 0.13, 0.0], [0.055, 0.1, 0.055]),
    ];
  p.push(cap([-0.045, y + 0.028, -0.092], [0.045, y + 0.028, -0.092], 0.017)); // brow
  if (!q.chipped) p.push(cap([0, y + 0.02, -0.1], [0, y - 0.035, -0.125], 0.012, 0.02)); // nose: the first thing to go
  p.push(cap([-0.022, y - 0.072, -0.1], [0.022, y - 0.072, -0.1], 0.012));
  if (beard) p.push(egg([0, y - 0.13, -0.07], [0.062, old ? 0.12 : 0.07, 0.05]));
  if (q.of === 'god')
    for (const e of [-1, 0, 1])
      p.push(cap([e * 0.085, y - 0.24, 0.06], [e * 0.075, y + 0.06, 0.045], 0.06, 0.065)); // a hood
  else if (h(3) < 0.5)
    for (const e of [-1, 1])
      p.push(cap([e * 0.085, y - (old ? 0.16 : 0.08), 0.03], [e * 0.075, y + 0.06, 0.02], 0.035, 0.045));
  p.push(egg([0, y + 0.045, 0.02], [0.102, 0.1, 0.11]));
  return {
    parts: p,
    rough: (x, v, z) => sin(x * 60 + v * 45) * sin(v * 50 - z * 70) * (0.001 + 0.004 * age),
  };
}
const cut = (o, cell, melt, glyph, seed) =>
  all(skin({ ...o, cell, melt, most: 0.04, seed, mark: p => ({ mat: OLD, glyph, u: p[0] + p[2], v: p[1] }) })).geometry; // prettier-ignore
export const stoneOf = q => STONES[floor((q.clan ?? hash(floor((q.k ?? 0) * 7919), 1, 2003)) * 2.999)];

// b: a Mason (or a frame of one: give it as `in` with x, y, z, yaw). s: how much larger than life. years: how long it has stood.
// fine: how far one is meant to look into it, 1 beside a street, 0.5 up in a wall.
export function person(b, q, { x = 0, y = 0, z = 0, yaw = 0, s = 1, years = 0, fine = 1 } = {}) {
  const age = min(1, years / 160),
    glyph = stoneOf(q),
    f = figure(q, { age }),
    T = { mat: OLD, glyph, ...no, seed: 0.4 },
    cell = 0.045 / fine,
    grow = g => (g.scale(s, s, s), g),
    tip = q.down ? PI / 2 : 0,
    at = q.down ? [x, y + 0.2 * s, z] : [x, y, z],
    dx = q.down ? put(b, x, y, z, yaw) : put(b, x, y, z, yaw);
  set(b, grow(cut(f, cell, 0.06, glyph, 0.4)), at, yaw, -tip);
  if (q.head !== false) {
    const n = q.head ?? q, // another's head on the old shoulders
      g = grow(
        cut(
          head({ of: q.of, ...n, chipped: q.chipped }, { age: q.head ? 0 : age }),
          0.03 / fine,
          0.022,
          q.head ? stoneOf(n) : glyph,
          0.41,
        ),
      );
    if (q.down) {
      // it rolled a little way off
      g.translate(0, -1.72 * s, 0);
      const c = cos(yaw), w = sin(yaw), u = 0.5 * s, v = -2.15 * s; // prettier-ignore
      set(b, g, [x + u * c + v * w, y + 0.1 * s, z - u * w + v * c], yaw + 1.1, 1.3);
    } else set(b, g, at, yaw);
    if (q.of === 'ruler' && !q.down) {
      // a band, and points on it; no two houses have the same
      const h = i => hash(floor((n.k ?? 0) * 7919), i, 2004),
        N = 5 + floor(h(1) * 5);
      for (let i = 0; i < 10; i++) {
        const [a, c] = [i, i + 1].map(j => (2 * PI * j) / 10),
          P = (a, r, v) => [sin(a) * r * s, (1.785 + v) * s, (cos(a) * r * 1.08 + 0.01) * s];
        dx.hex([P(a, 0.1, 0), P(c, 0.1, 0), P(c, 0.118, 0), P(a, 0.118, 0), P(a, 0.106, 0.05), P(c, 0.106, 0.05), P(c, 0.124, 0.05), P(a, 0.124, 0.05)], { ...T, seed: 0.5 }); // prettier-ignore
      }
      for (let i = 0; i < N; i++) {
        if (age > 0.5 && h(10 + i) < 0.4) continue;
        const a = (2 * PI * i) / N;
        dx.block(sin(a) * 0.114 * s, 1.83 * s, (cos(a) * 0.122 + 0.01) * s, 0.035 * s, (0.05 + 0.03 * h(2)) * s, 0.02 * s, { ...T, yaw: a, tx: 0.2, thin: 1 }); // prettier-ignore
      }
    }
  }
  // what is in their hands: cut from the same stone, or it was iron, and rusts down over it
  if (f.hold && !q.down) {
    const [a, v, c] = f.hold.map(e => e * s),
      M = { ...T, seed: 0.45 },
      rod = (p, r, w = 0.03) => stick(dx, p, r, w * s, M);
    if (q.of === 'hero') {
      // what they did, by the tool they did it with
      const t = q.tool ?? 'staff';
      if (t === 'spear') rod([a, 0.1 * s, c - 0.02], [a, 2.5 * s, c - 0.02]), dx.block(a, 2.45 * s, c - 0.02, 0.09 * s, 0.3 * s, 0.03 * s, { ...M, tx: 0.05, thin: 1 }); // prettier-ignore
      else if (t === 'bowl') dx.block(a, v, c - 0.04, 0.24 * s, 0.1 * s, 0.24 * s, { ...M, tx: 1.35, tz: 1.35 });
      else if (t === 'child') dx.block(a, v, c, 0.13 * s, 0.32 * s, 0.13 * s, { ...M, tx: 0.7, tz: 0.7, roll: 0.5 });
      else if (t === 'axe') rod([a, v - 0.35 * s, c], [a, v + 0.5 * s, c]), dx.block(a + 0.09 * s, v + 0.3 * s, c, 0.2 * s, 0.2 * s, 0.04 * s, M); // prettier-ignore
      else rod([a, 0.05 * s, c - 0.02], [a, 2.1 * s, c - 0.02], 0.028), t === 'crook' && rod([a, 2.08 * s, c], [a - 0.16 * s, 2.2 * s, c], 0.028); // prettier-ignore
    } else if (f.pose === 0) {
      // a sword, point down
      dx.block(a, 0.08 * s, c, 0.085 * s, 0.86 * s, 0.03 * s, { ...M, thin: 1 });
      dx.block(a, 0.93 * s, c, 0.32 * s, 0.05 * s, 0.05 * s, M);
      dx.block(a, 0.97 * s, c, 0.04 * s, 0.2 * s, 0.04 * s, M);
      dx.block(a, 1.16 * s, c, 0.075 * s, 0.075 * s, 0.075 * s, M);
    } else if (f.pose === 1) {
      rod([a, v - 0.4 * s, c], [a, v + 0.45 * s, c], 0.022);
      dx.block(a, v + 0.44 * s, c, 0.1 * s, 0.12 * s, 0.1 * s, { ...M, yaw: 0.78, tx: 0.5, tz: 0.5 });
    } else rod([a, 0.08 * s, c], [a, 1.0 * s, c], 0.024);
  }
  if (q.of === 'god' && q.sign && !q.down)
    sign(put(dx, 0, 2.05 * s, 0.05), q.sign, 0.8 * s, { ...T, seed: 0.45 });
}

// A row of letters nobody can read from afar and everybody who stops can: the prompt says what they are. gone: chiselled away.
function letters(b, x0, x1, y, z, k, h, gone) {
  // read from in front, where +x is to the left
  const f = {
    block: (u, v, w, ...o) => b.block(-u, v, w, ...o),
    box: (u0, u1, ...o) => b.box(-u1, -u0, ...o),
  };
  let x = x0;
  for (let i = 0; x < x1; i++) {
    const w = h * (0.35 + 0.35 * hash(i, k, 2005));
    if (hash(i, k, 2006) > 0.16) {
      if (gone)
        f.block(x + w / 2, y - 0.01, z, w * 1.25, h * 1.2, 0.012, { mat: OLD, glyph: -4, ...no, seed: hash(i, k, 2007), roll: 0.3 * (hash(i, k, 2008) - 0.5) }); // prettier-ignore
      else {
        const t = floor(hash(i, k, 2009) * 5),
          D = { mat: BURNT, ...no, seed: 0.3, thin: 1 },
          v = (a, d = 0) =>
            f.box(x + a * w - 0.004, x + a * w + 0.004, y + d, y + h, z - 0.004, z + 0.002, D),
          e = (b, a = 0, c = 1) =>
            f.box(x + a * w, x + c * w, y + b * h - 0.004, y + b * h + 0.004, z - 0.004, z + 0.002, D);
        if (t !== 3) v(0.05);
        if (t === 0 || t === 4) (v(0.9), e(t ? 1 : 0.5));
        else if (t === 1) (e(0.97), e(0.5, 0, 0.7), e(0));
        else if (t === 2) (e(0.97), v(0.85, h * 0.5), e(0.5));
        else (v(0.5), e(0.97));
      }
    }
    x += w + h * 0.22;
  }
}
// The whole monument: steps, a block with the name on it, and whoever stands (or stood) there. s: how much larger than life.
export function monument(b, q, { s = 1.25, years = 0, plinth = 1.35, candles = 0 } = {}) {
  const k = floor((q.k ?? 0) * 7919),
    glyph = stoneOf(q),
    T = { mat: OLD, glyph, ...no },
    base = q.foot ?? { glyph: STONES[(STONES.indexOf(glyph) + 1) % 3] }, // reused: someone else's name was on it first
    B = { mat: OLD, glyph: base.glyph, ...no },
    W = 0.82 * s,
    h = i => hash(k, i, 2010),
    lean = 0.02 * min(1, years / 80) * (h(1) - 0.5);
  b.block(0, -0.8, 0, 2.3 * W, 0.98, 2.3 * W, { ...B, course: 0.18, seed: 0.3 });
  b.block(0, 0.18, 0, 1.75 * W, 0.18, 1.75 * W, { ...B, seed: 0.4, yaw: 0.01 });
  b.block(0, 0.36, 0, 1.32 * W, 0.16, 1.32 * W, { ...B, seed: 0.5, tx: 0.88, tz: 0.88 });
  b.block(0, 0.52, 0, W * 1.06, plinth - 0.7, W * 1.06, { ...B, seed: 0.6, roll: lean });
  b.block(0, plinth - 0.2, 0, 1.3 * W, 0.2, 1.3 * W, { ...B, seed: 0.7, roll: lean });
  b.solidOnly([[-W, -0.5, -W], [W, -0.5, -W], [W, -0.5, W], [-W, -0.5, W], [-W, plinth, -W], [W, plinth, -W], [W, plinth, W], [-W, plinth, W]], OLD); // prettier-ignore
  const f = put(b, 0, 0, 0),
    z = -W * 0.53 - 0.006,
    H = plinth - 0.72,
    gone = !!q.shamed;
  if (q.foot) {
    // the older name, hacked away, and the new one on a slab let in over it
    letters(f, -W * 0.44, W * 0.44, 0.55 + H * 0.12, z, k + 5, 0.055, true);
    f.box(-W * 0.45, W * 0.45, 0.55 + H * 0.36, 0.55 + H * 0.95, z - 0.03, z, { ...T, seed: 0.8 });
    letters(f, -W * 0.38, W * 0.38, 0.55 + H * 0.66, z - 0.034, k, 0.075, gone);
    letters(f, -W * 0.25, W * 0.25, 0.55 + H * 0.44, z - 0.034, k + 1, 0.055, gone);
  } else {
    letters(f, -W * 0.42, W * 0.42, 0.55 + H * 0.68, z, k, 0.09, gone);
    letters(f, -W * 0.3, W * 0.3, 0.55 + H * 0.42, z, k + 1, 0.06, gone);
    letters(f, -W * 0.4, W * 0.4, 0.55 + H * 0.16, z, k + 2, 0.045, gone);
  }
  if (q.gone) {
    // only its feet are left, and the iron that held it
    for (const e of [-1, 1]) {
      b.block(e * 0.13 * s, plinth, -0.05, 0.13 * s, 0.09 + 0.12 * h(e + 3), 0.26 * s, {
        ...T,
        seed: 0.3,
        tx: 0.7,
        tz: 0.6,
      });
      stick(b, [e * 0.13 * s, plinth, 0], [e * 0.13 * s + 0.03, plinth + 0.3, 0.02], 0.018, {
        mat: IRON,
        ...no,
      });
    }
  } else if (q.down) {
    person(b, q, { x: W * 1.2, z: -W * 1.4, y: 0.05, yaw: 0.5 + h(5), s, years });
    for (const e of [-1, 1])
      b.block(e * 0.13 * s, plinth, -0.05, 0.13 * s, 0.12, 0.26 * s, { ...T, seed: 0.3, tx: 0.7, tz: 0.6 });
    for (let i = 0; i < 7; i++) b.block(W * (0.4 + 1.6 * h(i + 20)), 0, -W * (1.2 + 1.4 * h(i + 30)), 0.1 + 0.2 * h(i), 0.08 + 0.1 * h(i + 40), 0.12, { ...T, yaw: 6 * h(i + 50), pitch: 0.4 * h(i + 60) }); // prettier-ignore
    if (q.rope) stick(b, [W * 0.7, 0.35, -W * 1.6], [W * 2.6, 0.02, -W * 3], 0.025, { mat: STRAW, ...no });
  } else person(b, q, { y: plinth, s, years });
  for (let i = 0; i < min(5, q.flowers ?? 0); i++) flowers(put(b, (h(70 + i) - 0.5) * 1.5 * W, i % 2 ? 0.36 : 0.18, -W * (i % 2 ? 0.74 : 1)), k + i, 6, 0.17); // prettier-ignore
  for (let i = 0; i < candles; i++) {
    const x = (i - (candles - 1) / 2) * 0.22;
    b.block(x, 0.36, -W * 0.78, 0.05, 0.1 + 0.1 * h(i + 80), 0.05, { mat: DAUB, course: 1, ...no });
    b.block(x, 0.48 + 0.1 * h(i + 80), -W * 0.78, 0.022, 0.06, 0.022, { mat: GLOW, ...no, tx: 0.2, tz: 0.2 });
  }
}
export const near = (x, z) => hypot(x, z) < 3.2; // close enough to read it
