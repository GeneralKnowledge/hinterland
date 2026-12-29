// One man with two swords against two archers and a third with a sword: who is where when, and how one thing follows from another. Pure sums (base/staging.js).
// The order in which it is worked out is the point of it. First the archers stand, draw and let go, and both arrows fly as if nobody were there. Then it is known
// where they will be, and he is put out of the way of the one and his blade in the way of the other. The same with everything that is thrown: the hand that
// lets go of it and the place it has to arrive at are there first, and its flight and its spin follow.
//
// [to the right, up, forwards], as he sees it at the beginning; seconds from the beginning of the fight. Everything that can be moved is in T and at the top:
// put an archer somewhere else, and arrows, blade, throw and tackle go there too. hinterland/tests/duel.test.mjs measures whether all still meet.
import {
  Keys,
  Man,
  Shot,
  Fling,
  aim,
  ahead,
  aside,
  add,
  sub,
  dot,
  cross,
  mix,
  unit,
  smooth,
  rot,
} from 'base/staging.js';
import { outfit, KIT } from 'base/clothes.js';
import { WEAR } from 'base/crowd.js';
const { hypot, atan2, PI, max, min } = Math,
  RAD = PI / 180;
export const T = {
  runs: 0.15, // the third man
  first: 2.2, // the first arrow is let go
  second: 2.62,
  parry: 3.74,
  wrench: 3.98, // the sword is out of his hand
  kick: 4.56,
  down: 5.2,
  throws: 6.02,
  sticks: 6.8,
  off: 6.45, // he runs for the second archer
  tackle: 9.02,
  ground: 9.58,
  punch: 10.62,
  up: 11.4,
  back: 12.7,
  boot: 17.0,
  take: 19.9,
  end: 23,
};
export const ONE = [-6.5, 14], // the first archer
  TWO = [7, 13];
const yawTo = (a, b) => atan2(b[0] - a[0], b[1] - a[1]) / RAD,
  at3 = ([x, f], up) => [x, up, f],
  toward = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
// how something that is told by a few numbers goes on between them: [[t, v], ...]
const line = (l, t) => {
  let i = 0;
  while (i < l.length - 1 && l[i + 1][0] <= t) i++;
  const [a, b] = [l[i], l[i + 1]];
  return !b || t <= a[0] ? a[1] : a[1] + (b[1] - a[1]) * smooth((t - a[0]) / (b[0] - a[0]));
};
// What acts.js has for somebody at 0, 0 who faces forwards, for somebody who stands at p and faces `face`.
const placed = (keys, t0, p, face) =>
  keys.map(k => {
    const f = ahead(face),
      r = aside(face),
      way = v => [r[0] * v[0] + f[0] * v[2], v[1], r[2] * v[0] + f[2] * v[2]],
      at = v => (typeof v === 'string' ? v : add(way(v), [p[0], 0, p[1]])),
      o = { ...k, t: t0 + k.t };
    for (const c of ['hips', 'footL', 'footR', 'handL', 'handR']) if (o[c]) o[c] = at(o[c]);
    if (o.up) {
      o.front = way(o.front ?? unit(add([0, 0, 1], o.up, -o.up[2])));
      o.up = way(o.up);
    }
    return o;
  });

// ---------------------------------------------------------------- an archer
// draws: how far the string is back; lifts: how far the bow is up; both [[t, 0..1], ...]. nocks: [[from, to]] when an arrow is on the string.
function archer(name, keys, { target, draws, lifts, nocks, right, left = [], ...more }) {
  const m = new Man(name, keys, more),
    held = t => {
      // where the bow would be, held at whoever it is meant for
      const S = m.shown(t, [-0.185, 0.02, 0.02]),
        d = unit(sub(target(t), S)),
        k = line(lifts, t),
        low = { at: m.shown(t, [-0.2, -0.42, 0.34]), d: m.shown(t, [0.45, -0.62, 0.64], true) },
        way = unit(add(low.d, sub(d, low.d), k)),
        r = m.shown(t, [1, 0, 0], true),
        side = unit(cross([0, 1, 0], way));
      return {
        at: mix(low.at, add(S, d, 0.585), k),
        d: way,
        up: unit(add(unit(add([0, 1, 0], way, -way[1])), side, 0.14 + 0.9 * (1 - k))),
        r,
      };
    };
  m.bow = t => {
    const h = m.at(t).hands[0],
      q = held(t),
      k = line(draws, t);
    return { at: h.at, way: h.way, aims: q.d, k };
  };
  const string = { by: (_, t) => { const q = held(t); return { at: add(q.at, q.d, -0.15 - 0.43 * line(draws, t)), way: q.up, pole: add(add(q.r, [0, 0.2, 0]), q.d, -0.8) }; } }; // prettier-ignore
  const by = (_, t) => ({ at: held(t).at, way: held(t).up, pole: [0, -1, 0] });
  m.arms = {
    L: [{ t: -9, by }, ...left.map(k => (k.by === null ? { ...k, by } : k))],
    R: right.map(k => (k.string ? { ...string, t: k.t } : k)),
  };
  // the arrow while it is on the string: where its end is and which way it points
  m.nocked = t => {
    if (!nocks.some(([a, b]) => t >= a && t < b)) return null;
    const { at, aims } = m.bow(t),
      h = m.at(t).hands[1],
      k = line(draws, t);
    return { at: k > 0.02 ? add(at, aims, -0.137 - 0.433 * k) : h.at, way: aims, edge: h.edge };
  };
  return m;
}
const REST = { at: [0.24, -0.5, 0.14], way: [0, -0.1, 1] },
  QUIVER = { at: [0.2, 0.1, -0.17], way: [0.2, 1, 0.2], pole: [0.8, 0.5, 0.2] };

export function fight() {
  // ================================================================ first the arrows
  const HERO = [0, 1.32, 0], // where the archers aim: at the middle of him, as he stands now
    face1 = yawTo(ONE, [0, 0]) + 62,
    face2 = yawTo(TWO, [0, 0]) + 62,
    stand = (k, p, face) =>
      k.key(-1, { p, h: 0.94, face, lean: [0, 0], bend: [0, 0, 0], L: [-0.13, 0.02], R: [0.15, -0.02] });

  const k1 = stand(new Keys(), ONE, face1);
  k1.key(0.9, { h: 0.94, lean: [0, 0], bend: [0, 0, 0] })
    .key(1.5, { h: 0.9, L: [-0.27, 0.04], R: [0.25, -0.05], lean: [-0.02, 0.05], bend: [-3, 0, -24] })
    .key(T.first + 0.02, { h: 0.9, lean: [-0.03, 0.07], bend: [-5, 0, -30] })
    .key(T.first + 0.35, { h: 0.91, lean: [0, 0.03], bend: [0, 0, -18] })
    .key(3.5, { h: 0.94, bend: [4, 0, -4], lean: [0, 0] })
    .key(5.2, { h: 0.9, bend: [-3, 0, -24], lean: [-0.02, 0.05] })
    .key(T.sticks - 0.02, { h: 0.9, lean: [-0.03, 0.07], bend: [-5, 0, -30] });
  // struck: turned round by it, and over backwards, away from where it came from
  const from1 = yawTo(ONE, [0, 0]);
  k1.key(T.sticks + 0.1, { p: toward(ONE, [0, 0], -0.01), h: 0.89, lean: [-0.16, 0.1], bend: [14, 0, -10], head: [22, 0, 0], face: from1 + 36 })
    .key(T.sticks + 0.34, { p: toward(ONE, [0, 0], -0.027), h: 0.8, lean: [-0.3, 0.05], bend: [20, 4, 6], head: [10, 0, 0], face: from1 + 14, R: [0.17, -0.42] })
    .key(T.sticks + 0.62, { p: toward(ONE, [0, 0], -0.046), h: 0.66, lean: [-0.5, 0], bend: [16, 0, 4], L: [-0.2, 0.42] }); // prettier-ignore
  const down1 = toward(ONE, [0, 0], -0.062),
    b1 = ahead(from1).map(v => -v);
  k1.key(T.sticks + 0.86, { drop: 1, p: down1, h: 0.15, up: unit([b1[0], 0.75, b1[2]]), front: unit([-b1[0], 0.6, -b1[2]]), bend: [22, 0, 0], head: [20, 0, 0] })
    .key(T.sticks + 1.12, { drop: 1, p: toward(ONE, [0, 0], -0.065), h: 0.13, up: [b1[0], 0.04, b1[2]], front: [0.12, 1, 0], bend: [0, 0, 0], head: [4, 0, 14] })
    .key(T.sticks + 1.9, { head: [-6, 0, 38], bend: [0, 0, 0] }); // prettier-ignore

  const k2 = stand(new Keys(), TWO, face2);
  k2.key(1.2, { h: 0.94, bend: [0, 0, 0], lean: [0, 0] })
    .key(1.85, { h: 0.9, L: [-0.25, 0.03], R: [0.27, -0.03], lean: [-0.02, 0.05], bend: [-3, 0, -24] })
    .key(T.second + 0.02, { h: 0.9, lean: [-0.03, 0.07], bend: [-5, 0, -30] })
    .key(T.second + 0.35, { h: 0.92, lean: [0, 0.02], bend: [0, 0, -16] })
    .key(5.6, { h: 0.94, lean: [0, 0], bend: [2, 0, -6] })
    // he sees the other one fall, then who is coming
    .key(T.sticks + 0.35, { h: 0.92, lean: [-0.05, -0.02], bend: [2, 0, -20] })
    .key(7.7, { h: 0.93, bend: [10, 0, -14], lean: [0.03, 0] })
    .key(8.5, { h: 0.88, bend: [-3, 0, -26], lean: [-0.05, 0.05], R: [0.3, -0.12] });

  const men = {},
    of =
      (n, up = 0.4) =>
      t =>
        add(men[n].spot(t), [0, up, 0]);
  const one = archer('one', k1, {
    target: t => (men.hero ? (t < 3.2 ? HERO : of('hero')(t)) : HERO),
    lifts: [[1.0, 0], [1.6, 1], [2.75, 1], [3.4, 0.1], [4.7, 0.15], [5.4, 1], [9, 1]],
    draws: [[1.35, 0], [T.first - 0.15, 1], [T.first, 1], [T.first + 0.03, 0], [5.35, 0], [6.4, 1], [T.sticks + 0.04, 1], [T.sticks + 0.07, 0]],
    nocks: [[-9, T.first], [4.2, T.sticks + 0.05]],
    right: [
      { t: -9, string: true }, { t: T.first, string: true }, { t: T.first + 0.12, at: [0.5, -0.04, -0.2], way: [0, 0.8, 0.6], pole: [0.7, -0.1, -0.6] },
      { t: 2.95, ...REST, at: [0.32, -0.2, 0.05] }, { t: 3.6, ...QUIVER }, { t: 3.85, ...QUIVER }, { t: 4.45, string: true }, { t: T.sticks + 0.04, string: true },
      { t: T.sticks + 0.3, at: [0.46, 0.0, 0.3], way: [0, 0.8, 0.5], pole: [0.8, 0.1, -0.4] }, { t: T.sticks + 0.8, free: true },
    ],
    left: [{ t: T.sticks + 0.08, by: null }, { t: T.sticks + 0.5, at: [-0.45, 0.1, 0.32], way: [0.3, 0.8, 0.4] }, { t: T.sticks + 1.1, at: [-0.52, -0.12, 0.02], way: [0.5, 0.5, 0.2] }],
    alive: [[-9, 1], [T.sticks, 0]],
    jolts: [{ t: T.sticks, bend: [-16, 0, 22], head: [18, 0, -10] }, { t: T.sticks + 1.12, head: [14, 0, 0], bend: [-6, 0, 0] }],
  }); // prettier-ignore
  const TACKLE = unit([TWO[0], 0, TWO[1]]); // the way he comes
  // he is taken off his feet the way the other comes, and lies with his head on that side
  const h2 = (d, h) => ({ p: [TWO[0] + TACKLE[0] * d, TWO[1] + TACKLE[2] * d], h }),
    along = (up, k) => unit([TACKLE[0] * k, up, TACKLE[2] * k]),
    U = TACKLE;
  k2.key(T.tackle, { ...h2(0, 0.88), face: yawTo(TWO, [0, 0]) + 40, bend: [0, 0, -14], lean: [0.02, 0] })
    .key(T.tackle + 0.14, {
      ...h2(0.34, 0.88),
      up: along(1, 0.06),
      front: unit([-U[0], 0, -U[2]]),
      bend: [30, 0, 0],
      head: [22, 0, 0],
      L: 'free',
      R: 'free',
      long: 0.1,
    })
    .key(T.tackle + 0.34, {
      ...h2(1.02, 0.66),
      up: along(0.72, 0.7),
      front: unit([-U[0] * 0.7, 0.72, -U[2] * 0.7]),
      bend: [22, 0, 0],
      head: [20, 0, 0],
    })
    .key(T.ground, {
      ...h2(1.62, 0.13),
      drop: 1,
      up: along(0.1, 1),
      front: [0, 1, 0],
      bend: [4, 0, 0],
      head: [16, 0, 0],
      L: 'free',
      R: 'free',
    })
    .key(T.ground + 0.3, {
      ...h2(1.72, 0.13),
      up: along(0.03, 1),
      front: [0, 1, 0],
      bend: [0, 0, 0],
      head: [2, 0, 0],
    });
  const lies2 = [TWO[0] + U[0] * 1.72, TWO[1] + U[2] * 1.72],
    side2 = [-U[2], 0, U[0]], // to the left of whoever comes
    foot2 = (d, s) => [lies2[0] - U[0] * d + side2[0] * s, lies2[1] - U[2] * d + side2[2] * s, 0.03];
  k2.key(T.ground + 0.4, { at: true, L: foot2(0.52, -0.3), R: foot2(0.74, 0.24), long: 0.35 })
    .key(10.3, { bend: [10, 0, 0], head: [24, 0, 0] })
    .key(T.punch, { bend: [8, 0, 0], head: [20, 0, 6] })
    .key(T.punch + 0.09, { head: [2, 0, 40], bend: [2, 0, 8] })
    .key(T.punch + 0.8, { head: [-4, 0, 52], bend: [0, 0, 0], at: true, L: foot2(0.8, -0.26), R: foot2(0.82, 0.24), long: 0.6 }); // prettier-ignore
  const two = archer('two', k2, {
      target: t => (men.hero && t > 3.2 ? of('hero')(t) : HERO),
      lifts: [[1.35, 0], [1.95, 1], [3.1, 1], [3.8, 0.12], [7.75, 0.15], [8.45, 1], [T.tackle, 1]],
      draws: [[1.7, 0], [T.second - 0.12, 1], [T.second, 1], [T.second + 0.03, 0], [8.25, 0], [T.tackle, 0.8], [T.tackle + 0.05, 0]],
      nocks: [[-9, T.second], [7.35, T.tackle + 0.03]],
      right: [
        { t: -9, string: true }, { t: T.second, string: true }, { t: T.second + 0.12, at: [0.5, -0.04, -0.2], way: [0, 0.8, 0.6], pole: [0.7, -0.1, -0.6] },
        { t: 3.4, ...REST }, { t: 6.2, ...REST }, { t: 6.75, ...QUIVER }, { t: 7.05, ...QUIVER }, { t: 7.8, string: true }, { t: T.tackle, string: true },
        { t: T.tackle + 0.2, at: [0.42, 0.0, 0.42], way: [0, 0.8, 0.3], pole: [0.8, 0.1, -0.4] }, { t: T.tackle + 0.45, at: [0.55, 0.15, 0.1], way: [0, 0.4, 0.5] },
        { t: 9.95, at: [0.2, 0.05, 0.42], way: [-0.3, 0.9, 0.2] }, { t: 10.4, at: [0.06, 0.12, 0.34], way: [-0.5, 0.8, 0.1] }, { t: T.punch, at: [0.16, 0.06, 0.32], way: [-0.5, 0.8, 0.1] },
        { t: T.punch + 0.5, at: [0.55, 0.02, 0.02], way: [0.2, 0.9, 0], w: 1 },
      ],
      left: [
        { t: T.tackle, by: null }, { t: T.tackle + 0.2, at: [-0.4, 0.05, 0.42], way: [0.2, 0.8, 0.4] }, { t: T.tackle + 0.5, at: [-0.58, 0.12, 0.05], way: [0, 0.3, 0.9] },
        { t: 10.1, at: [-0.3, 0.0, 0.42], way: [0.3, 0.9, 0.2] }, { t: T.punch, at: [-0.28, 0.0, 0.4], way: [0.3, 0.9, 0.2] }, { t: T.punch + 0.55, at: [-0.56, -0.05, 0.02], way: [0.2, 0.9, 0] },
      ],
      alive: [[-9, 1], [T.punch, 0.35]],
      jolts: [{ t: T.tackle, bend: [18, 0, 0], head: [-26, 0, 0] }, { t: T.ground, head: [18, 0, 0], bend: [-8, 0, 0], k: 7 }, { t: T.punch, head: [4, 10, 34], bend: [0, 0, 9], k: 5 }],
    }); // prettier-ignore

  Object.assign(men, { one, two });
  one.looks = [
    { t: -1, to: HERO },
    { t: T.sticks, to: HERO },
    { t: T.sticks + 0.2, to: null },
  ];
  two.looks = [{ t: -1, to: HERO }, { t: T.sticks, to: HERO }, { t: T.sticks + 0.25, to: one }, { t: 7.25, to: one }, { t: 7.55, to: [2, 1.4, 4] }, { t: T.tackle, to: [2, 1.4, 4] }, { t: T.tackle + 0.1, to: null }]; // prettier-ignore
  const loosed = (m, t, speed = 40) => {
    const n = m.nocked(t - 0.001),
      tip = add(n.at, n.way, 0.74),
      { v } = aim(tip, HERO, speed);
    return new Shot(t, tip, v);
  };
  const arrow1 = loosed(one, T.first),
    arrow2 = loosed(two, T.second);

  // ================================================================ then where he has to be
  // The first goes by: he turns side-on to it, so that it passes along his chest, and leans back out of its line.
  const when = (a, d) => {
      let t = a.legs[0].t; // its point is d metres from the middle of where he stood
      while (hypot(a.tip(t).p[0], a.tip(t).p[2]) > d && t < a.end) t += 0.001;
      return t;
    },
    passes = when(arrow1, 0.06),
    way1 = unit(arrow1.legs[0].v),
    dodge = atan2(-way1[2], way1[0]) / RAD; // the way his chest looks then: across the line, and to the right
  const side1 = ahead(dodge),
    meets = when(arrow2, 0.53), // the second: this far in front of him
    way2 = unit(arrow2.tip(meets).v);
  T.passes = passes;
  T.meets = meets;
  const gone2 = [TWO[0] + U[0] * 0.05, TWO[1] + U[2] * 0.05],
    bump = [gone2[0] - U[0] * 0.42, gone2[1] - U[2] * 0.42];

  const K = new Keys();
  K.key(-1, { p: [0, 0], h: 0.945, face: 4, lean: [0, 0], bend: [2, 0, 0], L: [-0.15, 0.1], R: [0.15, -0.1] })
    .key(1.3, { h: 0.945, face: 4, bend: [2, 0, 0], lean: [0, 0] })
    .key(1.95, {
      h: 0.89,
      face: 10,
      lean: [0.05, 0],
      bend: [6, 0, 4],
      L: [-0.2, 0.26],
      R: [0.2, -0.24],
      long: 0.38,
    })
    .key(T.first + 0.04, { p: [0.0, 0.0], h: 0.86, face: 8, lean: [0.06, 0], bend: [8, 0, 0] })
    // out of the way of the first
    .key(passes - 0.02, {
      p: [-side1[0] * 0.13, -side1[2] * 0.13 - 0.02],
      h: 0.83,
      face: dodge,
      lean: [-0.3, 0.02],
      bend: [-18, 0, 6],
      head: [14, 0, 0],
      at: true,
      R: [-0.1, -0.44],
      long: 0.3,
    })
    .key(passes + 0.09, {
      p: [-side1[0] * 0.14, -side1[2] * 0.14],
      h: 0.82,
      face: dodge - 2,
      lean: [-0.27, 0.03],
      bend: [-15, 0, 8],
      head: [10, 0, 0],
    })
    // and round again into the second
    .key(meets - 0.13, { p: [-0.05, 0.0], h: 0.81, face: 58, lean: [-0.02, 0.05], bend: [2, 0, 26] })
    .key(meets, { p: [0.02, 0.06], h: 0.86, face: 34, lean: [0.06, 0.02], bend: [4, 0, -2] })
    .key(meets + 0.17, { p: [0.0, 0.12], h: 0.91, face: 4, lean: [0.02, -0.06], bend: [-4, 0, -30] })
    .key(meets + 0.42, {
      p: [-0.02, 0.12],
      h: 0.9,
      face: -4,
      lean: [0, 0],
      bend: [0, 0, -12],
      at: true,
      R: [0.2, -0.22],
      long: 0.26,
    })
    // the third man is there: under his blade, and a step into him
    .key(T.parry - 0.12, {
      p: [0, 0.16],
      h: 0.86,
      face: 4,
      lean: [0.06, 0],
      bend: [0, 0, 10],
      at: true,
      L: [-0.14, 0.42],
      long: 0.26,
    })
    .key(T.parry, { p: [0.0, 0.2], h: 0.82, face: 8, lean: [0.05, 0], bend: [2, 0, 12] })
    .key(T.parry + 0.08, { h: 0.8, bend: [4, 0, 8], lean: [0.02, 0] })
    .key(T.wrench, { p: [0.02, 0.24], h: 0.87, face: -8, lean: [0.03, 0], bend: [2, 0, -14] })
    .key(T.wrench + 0.18, { p: [0.0, 0.27], h: 0.92, face: -18, lean: [0, -0.02], bend: [-2, 0, -22] })
    // the knee comes up, and the boot goes out
    .key(T.kick - 0.2, { p: [-0.08, 0.32], h: 0.92, face: -4, lean: [-0.1, -0.03], bend: [10, 0, -4] })
    .key(T.kick, {
      p: [-0.06, 0.44],
      h: 0.9,
      face: 6,
      lean: [-0.34, -0.06],
      bend: [14, 0, 6],
      head: [16, 0, 0],
    })
    .key(T.kick + 0.1, {
      p: [-0.05, 0.5],
      h: 0.9,
      face: 8,
      lean: [-0.34, -0.06],
      bend: [14, 0, 8],
      head: [16, 0, 0],
    })
    .key(T.kick + 0.42, {
      p: [0.0, 0.72],
      h: 0.86,
      face: 8,
      lean: [0.1, 0],
      bend: [8, 0, 4],
      head: [0, 0, 0],
    })
    .key(5.25, { p: [0.0, 0.74], h: 0.9, face: -6, lean: [0.03, 0], bend: [2, 0, 0] });
  const reach = [0.02, 1.02, 1.3], // where the boot meets the other one's belly
    chamber = [0.08, 0.62, 0.74];
  K.key(T.kick - 0.42, { at: true, R: [0.2, -0.22] })
    .key(T.kick - 0.17, { at: true, R: [chamber[0], chamber[2], chamber[1]], long: 0.25 })
    .key(T.kick, { at: true, R: [reach[0], reach[2], reach[1]], long: 0.16 })
    .key(T.kick + 0.1, { at: true, R: [reach[0], reach[2] + 0.1, reach[1] - 0.02], long: 0.1 })
    .key(T.kick + 0.22, { at: true, R: [0.1, 1.06, 0.6], long: 0.1 })
    .key(T.kick + 0.42, { at: true, R: [0.16, 1.02], long: 0.2 }); // prettier-ignore
  // the throw: side-on to the first archer, the weight goes back, then forwards, and the blade leaves the hand on the line to him
  const to1 = yawTo([0, 0.8], ONE);
  K.key(T.throws - 0.42, { p: [0.05, 0.72], h: 0.88, face: to1 + 34, lean: [-0.1, 0.03], bend: [-10, 0, 40], at: true, R: [0.24, 0.62], long: 0.3 })
    .key(T.throws - 0.3, { p: [0.06, 0.71], h: 0.88, face: to1 + 36, lean: [-0.12, 0.03], bend: [-12, 0, 44], at: true, L: [-0.16, 0.44] })
    .key(T.throws - 0.09, { p: [-0.1, 0.92], h: 0.87, face: to1 + 14, lean: [0.03, 0], bend: [-6, 0, 16], at: true, L: [-0.36, 1.1], long: 0.21 })
    .key(T.throws, { p: [-0.16, 1.0], h: 0.86, face: to1 - 2, lean: [0.12, 0], bend: [6, 0, -10] })
    .key(T.throws + 0.15, { p: [-0.21, 1.05], h: 0.83, face: to1 - 14, lean: [0.24, -0.02], bend: [18, 0, -34] })
    .key(T.off - 0.05, { p: [-0.14, 1.08], h: 0.86, face: 10, lean: [0.12, 0.04], bend: [6, 0, -10], at: true, R: [0.12, 1.2], long: 0.28 }); // prettier-ignore
  // through the grass to the second archer, and into him
  const u = ahead(yawTo([-0.1, 1.1], TWO));
  K.go(T.off, T.tackle - 0.24, [bump[0] - u[0] * 1.15, bump[1] - u[2] * 1.15], { slow: 0, speed: 0.7, lean: [0.2, 0], wide: 1.45, foot: 0.05, fade: [0.35, 0.2] }); // prettier-ignore
  const h = (d, o) => ({ p: [bump[0] + U[0] * d, bump[1] + U[2] * d], ...o }),
    yaw = yawTo([0, 0], TWO);
  K.key(T.tackle - 0.1, h(-0.5, { h: 0.72, face: yaw, lean: [0.75, 0], bend: [6, 0, 8], head: [-20, 0, 0], L: 'free', R: 'free' }))
    .key(T.tackle, h(-0.16, { h: 0.74, lean: [1.1, 0.05], bend: [4, 0, 10], head: [-26, 0, 0] }))
    .key(T.tackle + 0.16, h(0.2, { h: 0.74, lean: [1.4, 0.05], bend: [8, 0, 4], head: [-20, 0, 0] }))
    .key(T.tackle + 0.36, h(0.78, { h: 0.6, up: unit([U[0], 0.36, U[2]]), front: unit([U[0] * 0.36, -1, U[2] * 0.36]), bend: [6, 0, 0], head: [-14, 0, 0] }))
    .key(T.ground, h(1.36, { drop: 1, h: 0.42, up: unit([U[0], 0.3, U[2]]), front: unit([U[0] * 0.3, -1, U[2] * 0.3]), bend: [8, 0, 0], head: [-22, 0, 0] })); // prettier-ignore
  // astride him, and one blow
  const knee = (d, s, up = 0.05) => [
      bump[0] + U[0] * d + side2[0] * s,
      bump[1] + U[2] * d + side2[2] * s,
      up,
    ],
    sits = 1.98;
  K.key(T.ground + 0.02, { at: true, L: knee(1.0, 0.27), R: knee(0.95, -0.27), long: 0.25 })
    .key(T.ground + 0.36, { at: true, L: knee(1.5, 0.3), long: 0.22 })
    .key(T.ground + 0.5, { at: true, R: knee(1.52, -0.3), long: 0.22 })
      .key(T.ground + 0.5, h(sits, { h: 0.47, face: yaw, lean: [0.45, 0], bend: [16, 0, 0], head: [-8, 0, 0] }))
    .key(T.punch - 0.26, h(sits - 0.02, { h: 0.52, lean: [0.12, 0.03], bend: [4, 0, 38], head: [10, 0, -20] }))
    .key(T.punch - 0.12, h(sits, { h: 0.53, lean: [0.18, 0.02], bend: [6, 0, 40], head: [10, 0, -22] }))
    .key(T.punch, h(sits + 0.1, { h: 0.45, lean: [0.72, -0.06], bend: [22, 0, -20], head: [-6, 0, 8] }))
    .key(T.punch + 0.12, h(sits + 0.11, { h: 0.44, lean: [0.76, -0.06], bend: [24, 0, -26] }))
    .key(T.up - 0.1, h(sits, { h: 0.5, lean: [0.2, 0], bend: [10, 0, -4], head: [8, 0, 0] })); // prettier-ignore
  // up, a look over the shoulder, and back
  const aside2 = [bump[0] + U[0] * 1.7 - side2[0] * 0.8, bump[1] + U[2] * 1.7 - side2[2] * 0.8];
  K.key(T.up + 0.35, h(sits - 0.05, { h: 0.6, face: yaw + 8, lean: [0.34, 0], bend: [14, 0, 0], at: true, R: [...knee(2.2, -0.42, 0)], long: 0.36 }))
    .key(T.up + 0.8, { p: toward([bump[0] + U[0] * 1.98, bump[1] + U[2] * 1.98], aside2, 0.6), h: 0.9, face: yaw + 40, lean: [0.1, 0], bend: [6, 0, 0], at: true, L: [...knee(1.75, -0.6, 0)], long: 0.4 })
    .key(T.back - 0.1, { p: aside2, h: 0.94, face: yaw + 120, lean: [0.02, 0], bend: [2, 0, 20], at: true, R: [aside2[0] - 0.1, aside2[1] - 0.16], long: 0.4 }); // prettier-ignore

  // ---- the third man, as far as the sword he goes for in the end
  const CROWN = [0.98, 3.55], // where his sword will stand in the ground
    LOW = [0.3, 3.7], // where he is when his hand is nearly on it
    back = yawTo(LOW, aside2),
    comes = ahead(back), // from there he looks at whoever comes back
    boots = [LOW[0] + comes[0] * 1.2, LOW[1] + comes[2] * 1.2];
  K.go(T.back, T.boot - 0.62, boots, { clip: 'jog', wide: 1.15, slow: 0.35, speed: 0.6, lean: [0.06, 0], h: 0.94, foot: 0.1, fade: [0.35, 0.3] }); // prettier-ignore
  const b = back + 180,
    B = ahead(b),
    R = aside(b),
    after = [boots[0] + R[0] * 0.02 + B[0] * 0.56, boots[1] + R[2] * 0.02 + B[2] * 0.56], // where he comes to stand
    toIt = yawTo(after, CROWN), // and from there to the sword
    by1 = toward(after, CROWN, 0.28),
    at1 = (r, f) => [
      by1[0] + aside(toIt)[0] * r + ahead(toIt)[0] * f,
      by1[1] + aside(toIt)[2] * r + ahead(toIt)[2] * f,
    ],
    local = (r, f, up = 0) => [boots[0] + R[0] * r + B[0] * f, boots[1] + R[2] * r + B[2] * f, up];
  K.key(T.boot - 0.36, { p: local(-0.02, 0.06).slice(0, 2), h: 0.9, face: b + 6, lean: [0.0, 0], bend: [6, 0, 8], at: true, L: local(-0.12, 0.16), R: local(0.16, -0.22), long: 0.2 })
    .key(T.boot - 0.15, { p: local(-0.06, 0.14).slice(0, 2), h: 0.92, face: b, lean: [-0.12, -0.03], bend: [12, 0, 0], at: true, R: local(0.06, 0.42, 0.66), long: 0.2 })
    .key(T.boot, { p: local(-0.05, 0.22).slice(0, 2), h: 0.9, face: b + 6, lean: [-0.26, -0.05], bend: [14, 0, 6], head: [14, 0, 0], at: true, R: local(0.0, 1.0, 0.95), long: 0.14 })
    .key(T.boot + 0.12, { p: local(-0.04, 0.3).slice(0, 2), h: 0.89, lean: [-0.22, -0.05], bend: [14, 0, 8], at: true, R: local(0.0, 1.16, 0.8), long: 0.12 })
    .key(T.boot + 0.45, { p: local(0.02, 0.5).slice(0, 2), h: 0.89, face: b, lean: [0.06, 0], bend: [8, 0, 0], head: [6, 0, 0], at: true, R: local(0.14, 0.72), long: 0.3 })
    .key(T.boot + 1.1, { p: local(0.02, 0.56).slice(0, 2), h: 0.945, face: b, lean: [0, 0], bend: [4, 0, 0], head: [8, 0, 0], at: true, L: local(-0.14, 0.52), long: 0.4 })
    // he takes the sword that stands there
    .key(T.boot + 1.5, { face: b, bend: [2, 0, 0], h: 0.945, p: local(0.02, 0.56).slice(0, 2), lean: [0, 0] })
    .key(T.take - 0.45, { face: toIt + 12, h: 0.9, p: by1, bend: [10, 0, 0], lean: [0.12, 0], at: true, R: at1(0.16, -0.02), long: 0.4 })
    .key(T.take, { h: 0.84, face: toIt + 4, bend: [16, 0, -10], lean: [0.2, 0.02], at: true, L: at1(-0.14, 0.16), long: 0.35 })
    .key(T.take + 0.3, { h: 0.86, bend: [12, 0, -8], lean: [0.14, 0] })
    .key(T.take + 0.9, { h: 0.945, face: toIt + 10, bend: [-2, 0, 6], lean: [-0.01, 0] })
    .key(T.take + 1.7, { face: toIt + 14, bend: [0, 0, 0], lean: [0, 0] }); // prettier-ignore

  const hero = new Man('hero', K, {
    alive: [[-9, 0.8], [1.9, 0.2], [T.off, 0], [T.punch + 0.2, 1.8], [T.back, 0.5], [T.boot + 0.6, 2.2]],
    jolts: [{ t: T.parry, bend: [-7, 0, 5], head: [-6, 0, 0], k: 9 }, { t: meets, bend: [0, 0, 4], k: 10 }, { t: T.kick, bend: [-5, 0, 0], k: 9 }, { t: T.ground, bend: [9, 0, 0], head: [14, 0, 0] }, { t: T.punch, bend: [-6, 0, 0], k: 9 }, { t: T.boot, bend: [-5, 0, 0], k: 9 }],
  }); // prettier-ignore
  men.hero = hero;
  hero.looks = [
    { t: -1, to: at3([-0.7, 19.5], 1.5) }, { t: 0.9, to: at3(ONE, 1.4) }, { t: 1.5, to: at3(TWO, 1.4) }, { t: 1.95, to: at3(ONE, 1.4) }, { t: T.first + 0.1, to: at3(ONE, 1.4) },
    { t: passes, to: at3([1.2, 0.4], 1.35) }, { t: passes + 0.22, to: at3(TWO, 1.4) }, { t: meets + 0.12, to: at3([0.2, 3], 1.5) },
  ]; // prettier-ignore

  // ================================================================ the third man
  const Q = new Keys(),
    START = [-0.7, 19.5],
    STOPS = [-0.05, 1.98];
  Q.key(-1, {
    p: START,
    h: 0.92,
    face: 178,
    lean: [0.03, 0],
    bend: [4, 0, 0],
    L: [-0.14, 0.16],
    R: [0.16, -0.14],
  });
  Q.go(T.runs, T.parry - 0.26, STOPS, {
    slow: 0,
    speed: 0.6,
    lean: [0.14, 0],
    wide: 1.5,
    foot: 0.0,
    fade: [0.3, 0.2],
  });
  Q.key(T.parry - 0.12, { p: [-0.03, 1.72], h: 0.93, face: 182, lean: [0.02, 0], bend: [-14, 0, 16], at: true, L: [0.1, 1.45], R: [-0.16, 2.1], long: 0.2 })
    .key(T.parry, { p: [-0.02, 1.56], h: 0.88, face: 176, lean: [0.14, 0], bend: [12, 0, -8] })
    .key(T.parry + 0.08, { p: [-0.02, 1.53], h: 0.87, lean: [0.12, 0], bend: [10, 0, -8] })
    .key(T.wrench, { p: [-0.02, 1.54], h: 0.9, face: 170, lean: [0.04, 0.05], bend: [4, 6, -16] })
    .key(T.wrench + 0.16, { p: [-0.01, 1.58], h: 0.93, face: 172, lean: [-0.08, 0.03], bend: [-12, 4, 14], head: [4, 0, 0] })
    .key(T.kick - 0.08, { p: [0.0, 1.55], h: 0.92, face: 178, lean: [0.0, 0], bend: [2, 0, 4] })
    .key(T.kick, { p: [0.0, 1.56], h: 0.91, face: 180, lean: [-0.02, 0], bend: [6, 0, 0], at: true, L: [0.1, 1.45], R: [-0.16, 2.1] })
    // folded over the boot, and off his feet
    .key(T.kick + 0.1, { p: [0.0, 1.78], h: 0.88, lean: [0.12, 0], bend: [38, 0, 0], head: [24, 0, 0] })
    .key(T.kick + 0.3, { p: [0.02, 2.24], h: 0.72, lean: [-0.34, 0], bend: [34, 0, 4], head: [20, 0, 0], at: true, L: [0.12, 2.0], R: [-0.14, 2.5], long: 0.2 })
    .key(T.kick + 0.5, { drop: 1, p: [0.03, 2.6], h: 0.15, up: unit([0, 0.7, 0.72]), front: unit([0, 0.7, -0.72]), bend: [26, 0, 0], head: [16, 0, 0], at: true, L: [0.16, 1.98], R: [-0.16, 2.2], long: 0.14 })
    .key(T.down + 0.1, { drop: 1, p: [0.04, 2.7], h: 0.13, up: [0, 0.03, 1], front: [0, 1, 0], bend: [0, 0, 0], head: [6, 0, 0] })
    .key(T.down + 0.9, { head: [-4, 0, -24], bend: [0, 0, 0], at: true, L: [0.2, 2.02, 0.02], R: [-0.2, 1.95, 0.02], long: 0.5 }); // prettier-ignore
  // he comes to: over on to his front, hands and knees, along to the sword, and a foot under him
  const w = 13.0,
    s = t => w + t,
    head3 = unit([LOW[0] - 0.4, 0, 0.55]);
  Q.key(w, { p: [0.04, 2.7], h: 0.13, up: [0, 0.03, 1], front: [0, 1, 0], bend: [0, 0, 0], head: [-4, 0, -24], at: true, L: [0.2, 2.02, 0.02], R: [-0.2, 1.95, 0.02] })
    .key(s(0.55), { p: [0.14, 2.74], h: 0.17, up: [0.05, 0.02, 1], front: unit([1, 0.15, 0]), bend: [18, 0, 10], head: [4, 0, -10], at: true, L: [0.42, 2.3, 0.02], R: [0.2, 2.06, 0.04], long: 0.45 })
    .key(s(1.05), { p: [0.32, 2.76], h: 0.17, up: unit([0.04, 0.12, 1]), front: [0.1, -1, 0.1], bend: [-4, 0, 0], head: [-14, 0, 0], at: true, L: [0.18, 2.1, 0.05], R: [0.48, 2.06, 0.05], long: 0.4 })
    .key(s(1.75), { p: [0.32, 2.86], h: 0.44, up: unit([0.05, 0.02, 1]), front: unit([0, -1, 0.02]), bend: [8, 0, 0], head: [14, 0, 0], at: true, L: [0.2, 2.46, 0.05], R: [0.46, 2.44, 0.05], long: 0.5 })
    .key(s(2.3), { p: [0.34, 3.08], h: 0.48, bend: [6, 5, 5], head: [-16, 0, 0], at: true, R: [0.48, 2.74, 0.05], long: 0.4 })
    .key(s(2.75), { p: [0.32, 3.32], h: 0.48, up: unit([0.12, 0.05, 0.99]), front: unit([0, -1, 0.05]), bend: [6, -5, -5], at: true, L: [0.2, 3.02, 0.05], long: 0.4 })
    // on one knee; he hears him, looks up, and reaches
    .key(s(3.35), { p: [LOW[0], LOW[1] - 0.1], h: 0.52, face: back - 6, lean: [0.24, 0.04], bend: [12, 0, 0], head: [-8, 0, 0], at: true, R: [LOW[0] - comes[0] * 0.4 + 0.12, LOW[1] - comes[2] * 0.4 - 0.12, 0.05], L: [LOW[0] + comes[0] * 0.3 - 0.13, LOW[1] + comes[2] * 0.3 + 0.1], long: 0.5 })
    .key(T.boot - 0.12, { p: LOW, h: 0.56, face: back - 2, lean: [0.18, 0.16], bend: [10, 8, 14], head: [-14, 0, 0] })
    .key(T.boot, { p: LOW, h: 0.57, face: back, lean: [0.1, 0.12], bend: [4, 4, 8], head: [-10, 0, 0] }); // prettier-ignore
  const off = d => [LOW[0] - comes[0] * d, LOW[1] - comes[2] * d];
  Q.key(T.boot + 0.1, { p: off(0.12), h: 0.54, face: back, lean: [-0.2, 0], bend: [26, 0, -6], head: [26, 0, 0] })
    .key(T.boot + 0.28, { p: off(0.4), h: 0.34, up: unit([-comes[0], 0.75, -comes[2]]), front: unit([comes[0], 0.8, comes[2]]), bend: [24, 0, -4], head: [16, 0, 0], at: true, L: [...off(-0.2), 0.12], R: [...off(-0.12).map((v, i) => v + aside(back)[i * 2] * 0.24), 0.05], long: 0.2 })
    .key(T.boot + 0.46, { drop: 1, p: off(0.56), h: 0.13, up: unit([-comes[0], 0.05, -comes[2]]), front: [0, 1, 0], bend: [2, 0, 0], head: [14, 0, 0], at: true, L: [...off(-0.12).map((v, i) => v - aside(back)[i * 2] * 0.2), 0.05], long: 0.16 })
    .key(T.boot + 1.2, { p: off(0.58), bend: [0, 0, 0], head: [-6, 0, 44], at: true, L: [...off(-0.22).map((v, i) => v - aside(back)[i * 2] * 0.24), 0.03], R: [...off(-0.2).map((v, i) => v + aside(back)[i * 2] * 0.26), 0.03], long: 0.6 }); // prettier-ignore
  const three = new Man('three', Q, {
    alive: [[-9, 1], [T.runs, 0], [T.down, 1.6], [T.boot, 0], [T.boot + 1.2, 0.5]],
    jolts: [{ t: T.parry, bend: [8, 0, 0], head: [8, 0, 0], k: 9 }, { t: T.wrench, bend: [0, 8, 12], head: [0, 6, 14] }, { t: T.kick, head: [-26, 0, 0], k: 6 }, { t: T.kick + 0.5, bend: [-6, 0, 0], head: [10, 0, 0] }, { t: T.down + 0.1, head: [16, 0, 0], bend: [-7, 0, 0] }, { t: T.boot, head: [-24, 0, 6] }, { t: T.boot + 0.46, head: [18, 0, 0], bend: [-8, 0, 0] }],
  }); // prettier-ignore
  men.three = three;
  const of3 = { to: three };
  hero.looks.push(
    { t: T.parry - 0.3, ...of3 }, { t: T.down, ...of3 }, { t: 5.42, to: one }, { t: T.sticks + 0.05, to: one }, { t: T.sticks + 0.3, to: two }, { t: T.tackle - 0.2, to: two },
    { t: T.tackle + 0.05, to: null }, { t: T.ground + 0.4, to: at3([lies2[0] + U[0] * 0.75, lies2[1] + U[2] * 0.75], 0.15) }, { t: T.up + 0.5, to: at3([lies2[0] + U[0] * 0.75, lies2[1] + U[2] * 0.75], 0.15) },
    { t: T.up + 0.95, ...of3 }, { t: T.boot + 0.9, ...of3, up: 0.1 }, { t: T.boot + 1.7, ...of3, up: 0.1 }, { t: T.boot + 2.2, to: at3(CROWN, 0.6) }, { t: T.take + 0.4, to: at3(CROWN, 0.6) }, { t: T.take + 1.1, to: [2, 1.6, -9] },
  ); // prettier-ignore
  three.looks = [
    { t: -1, to: hero }, { t: T.wrench, to: hero }, { t: T.wrench + 0.3, to: at3([0.2, 1.6], 2.4) }, { t: T.kick - 0.1, to: hero }, { t: T.kick + 0.2, to: null },
    { t: 14.2, to: null }, { t: 14.5, to: at3(CROWN, 0.6) }, { t: 15.6, to: at3(CROWN, 0.6) }, { t: 15.95, to: hero }, { t: 16.3, to: hero }, { t: 16.55, to: at3(CROWN, 0.7) }, { t: T.boot - 0.05, to: hero }, { t: T.boot + 0.15, to: null },
  ]; // prettier-ignore

  // ================================================================ blades
  // ---- his right one in the way of the second arrow: the place is where the arrow will be, a hand's breadth behind its point
  const C = add(arrow2.tip(meets).p, way2, -0.16),
    b2 = unit(add(add([0, 0.86, 0], aside(yawTo([0, 0], TWO)), 0.3), way2, -0.42)), // upright, leaning out towards it
    R2 = { at: hero.seen(meets, add(C, b2, -0.52)), way: hero.seen(meets, b2, true) };
  // ---- crossed blades: his left one under the cut, from the left, and the other man's across it
  const P = [-0.06, 1.66, 0.88],
    grip3 = [-0.12, 1.6, 1.42],
    b3 = unit(sub(P, grip3)),
    bl = unit([0.74, 0.62, 0.05]),
    L3 = { at: hero.seen(T.parry, add(P, bl, -0.42)), way: hero.seen(T.parry, bl, true) },
    S3 = { at: three.seen(T.parry, grip3), way: three.seen(T.parry, b3, true) };
  // ---- and from there to the wrench both go round together, out to the left and down; the right one comes up under his hands
  const P2 = [-0.36, 1.36, 0.88],
    bl2 = unit([0.2, 0.82, 0.5]),
    grip4 = [-0.18, 1.3, 1.34],
    b4 = unit(sub(P2, grip4)),
    L4 = { at: hero.seen(T.wrench, add(P2, bl2, -0.4)), way: hero.seen(T.wrench, bl2, true) },
    S4 = { at: three.seen(T.wrench, grip4), way: three.seen(T.wrench, b4, true) },
    br = unit([-0.3, 0.5, 0.81]),
    W = add(grip4, b4, 0.13), // just above his fist
    R4 = { at: hero.seen(T.wrench, add(W, br, -0.66)), way: hero.seen(T.wrench, br, true) };
  // ---- the throw: the blade goes over his shoulder and leaves the hand up in front of him, all of it in one plane with whoever it is meant for
  const thr = t => {
      const d = unit(sub(at3(ONE, 1.3), hero.shown(T.throws, [0.18, 0.1, 0]))),
        a =
          line(
            [
              [T.throws - 0.36, 200],
              [T.throws - 0.2, 196],
              [T.throws, 52],
              [T.throws + 0.12, -20],
            ],
            t,
          ) * RAD; // of the blade over the line to him
      return unit([d[0] * Math.cos(a), Math.sin(a), d[2] * Math.cos(a)]);
    },
    hurl = t => ({ way: hero.seen(t, thr(t), true) });

  const LOWR = { at: [0.31, -0.52, 0.1], way: [0.24, -0.5, 0.84] },
    LOWL = { at: [-0.31, -0.52, 0.12], way: [-0.24, -0.5, 0.84] };
  hero.arms = {
    R: [
      { t: -1, ...LOWR },
      { t: 1.3, ...LOWR },
      { t: 1.95, at: [0.32, -0.36, 0.24], way: [0.2, 0.05, 0.98] },
      { t: T.first + 0.06, at: [0.32, -0.36, 0.24], way: [0.2, 0.1, 0.98] },
      { t: passes, at: [0.44, -0.4, 0.06], way: [0.5, -0.62, 0.45] },
      { t: meets - 0.14, at: [0.44, -0.42, -0.02], way: [0.72, -0.42, 0.3] },
      { t: meets, ...R2 },
      { t: meets + 0.1, at: hero.seen(meets + 0.1, add(add(C, b2, -0.46), add(aside(yawTo([0, 0], TWO)).map(v => -v * 0.3), [0, 0.2, 0]))), way: [-0.34, 0.9, 0.2] },
      { t: meets + 0.24, at: [0.02, 0.2, 0.4], way: [-0.62, 0.74, -0.16] },
      { t: meets + 0.46, at: [0.2, -0.08, 0.36], way: [-0.1, 0.8, 0.5] },
      { t: T.parry - 0.02, at: [0.36, -0.3, 0.16], way: [0.3, 0.1, 0.94] },
      { t: T.parry + 0.08, at: [0.36, -0.34, 0.16], way: [0.3, 0.0, 0.94] },
      { t: T.wrench, ...R4 },
      { t: T.wrench + 0.16, at: [0.04, 0.2, 0.44], way: [-0.6, 0.76, 0.1] },
      { t: T.kick - 0.12, at: [0.42, -0.02, 0.22], way: [0.2, 0.84, 0.42] },
      { t: T.kick + 0.1, at: [0.52, -0.02, 0.1], way: [0.5, 0.8, 0.2] },
      { t: T.kick + 0.5, at: [0.34, -0.28, 0.26], way: [0.1, 0.42, 0.9] },
      { t: 5.3, at: [0.3, -0.28, 0.3], way: [0.0, 0.42, 0.9] },
      { t: T.throws - 0.36, at: [0.3, 0.2, -0.16], way: hurl(T.throws - 0.36).way, pole: [0.8, 0.4, 0.1] },
      { t: T.throws - 0.2, at: [0.28, 0.26, -0.12], way: hurl(T.throws - 0.2).way, pole: [0.8, 0.5, 0.2] },
      { t: T.throws - 0.1, at: [0.24, 0.38, 0.12], way: hurl(T.throws - 0.1).way, pole: [0.8, 0.3, 0.5] },
      { t: T.throws, at: [0.18, 0.24, 0.48], way: hurl(T.throws).way, pole: [0.8, -0.3, 0.4] },
      { t: T.throws + 0.13, at: [-0.02, -0.12, 0.52], way: [-0.2, -0.5, 0.84] },
      { t: T.off, at: [0.2, -0.36, 0.24], way: [0, 0.4, 0.9] },
      { t: T.off + 0.35, at: [0.2, -0.36, 0.24], way: [0, 0.4, 0.9], w: 0 },
      { t: T.tackle - 0.3, at: [0.32, -0.1, 0.36], way: [-0.3, 0.8, 0.4], w: 0 },
      // round him, and down with him
      { t: T.tackle, at: [0.3, 0.02, 0.4], way: [-0.6, 0.3, 0.5] },
      { t: T.tackle + 0.14, at: [0.16, 0.08, 0.42], way: [-0.9, 0.2, 0.2] },
      { t: T.ground, at: [0.26, 0.2, 0.34], way: [-0.8, 0.2, 0.4] },
      { t: T.ground + 0.42, at: [0.24, -0.16, 0.42], way: [-0.7, 0.3, 0.4] },
      { t: T.punch - 0.26, at: [0.38, -0.02, -0.12], way: [-0.4, 0.84, 0.2], pole: [0.7, 0.1, -0.6] },
      { t: T.punch - 0.13, at: [0.38, 0.02, -0.15], way: [-0.4, 0.84, 0.2], pole: [0.7, 0.2, -0.6] },
      { t: T.punch, fist: true },
      { t: T.punch + 0.12, at: [0.02, -0.14, 0.5], way: [-0.8, 0.5, 0], pole: [0.8, 0.2, -0.4] },
      { t: T.punch + 0.6, at: [0.26, -0.34, 0.26], way: [-0.3, 0.7, 0.5] },
      { t: T.up + 0.4, at: [0.26, -0.44, 0.2], way: [-0.2, 0.2, 0.9], w: 0.6 },
      { t: T.up + 1, at: [0.26, -0.44, 0.2], way: [-0.2, 0.2, 0.9], w: 0 },
      { t: T.boot - 0.4, at: [0.32, -0.3, 0.2], way: [-0.2, 0.6, 0.7], w: 0 },
      { t: T.boot - 0.1, at: [0.4, -0.2, 0.16], way: [-0.2, 0.7, 0.6] },
      { t: T.boot + 0.12, at: [0.46, -0.16, 0.06], way: [-0.2, 0.7, 0.6] },
      { t: T.boot + 0.6, at: [0.3, -0.42, 0.16], way: [-0.2, 0.3, 0.9] },
      { t: T.boot + 1.2, at: [0.27, -0.55, 0.05], way: [-0.1, 0, 1], w: 0.5 },
      { t: T.take - 0.75, at: [0.27, -0.55, 0.05], way: [-0.1, 0, 1], w: 0.5 },
      { t: T.take - 0.05, take: true },
      { t: T.take + 0.12, take: true },
      { t: T.take + 0.55, at: [0.26, -0.18, 0.4], way: [0.1, 0.95, -0.3] },
      { t: T.take + 1.2, at: [0.29, -0.5, 0.12], way: [0.05, 0.62, 0.78] },
    ],
    L: [
      { t: -1, ...LOWL },
      { t: 1.3, ...LOWL },
      { t: 1.95, at: [-0.26, -0.3, 0.34], way: [0.12, 0.5, 0.84] },
      { t: T.first + 0.06, at: [-0.26, -0.28, 0.34], way: [0.12, 0.54, 0.8] },
      { t: passes, at: [-0.4, -0.3, 0.16], way: [-0.4, 0.5, 0.6] },
      { t: meets - 0.1, at: [-0.34, -0.22, 0.26], way: [-0.1, 0.6, 0.74] },
      { t: meets + 0.16, at: [-0.4, -0.36, 0.06], way: [-0.5, 0.1, 0.8] },
      { t: T.parry - 0.24, at: [-0.34, -0.2, 0.3], way: [0.24, 0.6, 0.7] },
      { t: T.parry, ...L3 },
      { t: T.parry + 0.08, at: add(L3.at, [0, -0.04, -0.02]), way: L3.way },
      { t: T.wrench, ...L4 },
      { t: T.wrench + 0.18, at: [-0.46, -0.32, 0.2], way: [-0.6, 0.1, 0.76] },
      { t: T.kick, at: [-0.42, -0.24, 0.28], way: [-0.3, 0.5, 0.8] },
      { t: T.kick + 0.45, at: [-0.34, -0.36, 0.26], way: [-0.1, 0.2, 0.96] },
      { t: 5.3, at: [-0.3, -0.34, 0.28], way: [-0.1, 0.3, 0.94] },
      { t: T.throws - 0.3, at: [-0.28, -0.02, 0.5], way: [0.1, 0.4, 0.9], pole: [-0.8, -0.4, -0.2] },
      { t: T.throws, at: [-0.44, -0.26, 0.16], way: [-0.3, 0.2, 0.9], pole: [-0.8, -0.3, -0.4] },
      { t: T.throws + 0.2, at: [-0.42, -0.34, -0.1], way: [-0.4, -0.1, 0.9] },
      { t: T.off + 0.1, at: [-0.34, -0.36, 0.16], way: [-0.3, 0.3, 0.9] },
      { t: T.off + 0.5, at: [-0.3, -0.38, 0.2], way: [-0.35, 0.35, 0.86], w: 0.5 },
      { t: T.tackle - 0.62, at: [-0.34, -0.36, 0.16], way: [-0.4, 0.2, 0.9], w: 0.6 },
      { t: T.tackle - 0.36, at: [-0.44, -0.3, -0.02], way: [-0.6, 0.1, 0.7] },
      { t: T.tackle, at: [-0.32, 0.02, 0.38], way: [0.6, 0.3, 0.5] },
      { t: T.tackle + 0.14, at: [-0.14, 0.1, 0.42], way: [0.9, 0.2, 0.2] },
      { t: T.ground, at: [-0.28, 0.2, 0.32], way: [0.8, 0.2, 0.4] },
      { t: T.ground + 0.45, at: [-0.16, -0.3, 0.44], way: [0.8, 0.3, 0.3] },
      { t: T.punch - 0.12, at: [-0.12, -0.34, 0.42], way: [0.8, 0.3, 0.3] },
      { t: T.punch, at: [-0.26, -0.2, 0.26], way: [0.7, 0.5, 0.3] },
      { t: T.punch + 0.6, at: [-0.22, -0.4, 0.3], way: [0.5, 0.5, 0.5] },
      { t: T.up + 0.4, at: [-0.24, -0.44, 0.24], way: [0.2, 0.2, 0.9], w: 0.6 },
      { t: T.up + 1, at: [-0.24, -0.44, 0.24], way: [0.2, 0.2, 0.9], w: 0 },
      { t: T.boot - 0.4, at: [-0.3, -0.3, 0.24], way: [0.2, 0.6, 0.7], w: 0 },
      { t: T.boot, at: [-0.4, -0.14, 0.24], way: [0.2, 0.7, 0.6] },
      { t: T.boot + 0.5, at: [-0.32, -0.38, 0.2], way: [0.2, 0.3, 0.9] },
      { t: T.boot + 1.2, at: [-0.27, -0.55, 0.05], way: [0.1, 0, 1], w: 0.5 },
    ],
  }; // prettier-ignore
  // the fist where his face is
  const face2at = two.part(T.punch, 'head'),
    FACE = add(face2at.at, [-U[0] * 0.02, 0.16, -U[2] * 0.02]);
  hero.arms = armsOf(hero, hero.hands, k =>
    k.fist ? { t: k.t, at: hero.seen(k.t, FACE), way: [-0.75, 0.6, 0.1], pole: [0.8, 0.3, -0.4] } : k,
  );

  const RUN3 = { at: [0.34, 0.02, 0.1], way: [0.2, 0.86, -0.3] };
  three.arms = {
    R: [
      { t: -1, at: [0.3, -0.4, 0.22], way: [0.1, 0.5, 0.86] },
      { t: T.runs + 0.2, at: [0.3, -0.4, 0.22], way: [0.1, 0.5, 0.86] },
      { t: 1.3, ...RUN3, w: 0.85 },
      { t: T.parry - 0.52, ...RUN3, w: 0.9 },
      { t: T.parry - 0.32, at: [0.36, 0.06, 0.12], way: [0.15, 0.97, 0.1], pole: [0.8, -0.3, 0.1] },
      { t: T.parry - 0.16, at: [0.2, 0.42, -0.02], way: [0.1, 0.3, -0.95], pole: [0.8, 0.3, 0.5] },
      { t: T.parry, ...S3, pole: [0.85, 0, 0.3] },
      { t: T.parry + 0.08, at: add(S3.at, [0, -0.02, 0.0]), way: S3.way, pole: [0.85, -0.1, 0.2] },
      { t: T.wrench, ...S4, pole: [0.85, -0.3, 0.1] },
      // it is gone, and his hands fly up after it
      { t: T.wrench + 0.14, at: [0.5, 0.2, 0.26], way: [0.3, 0.9, 0.1] },
      { t: T.kick - 0.06, at: [0.4, -0.1, 0.34], way: [0.1, 0.9, 0.3] },
      { t: T.kick + 0.1, at: [0.24, -0.16, 0.54], way: [-0.2, 0.9, 0.3] },
      { t: T.kick + 0.36, at: [0.46, 0.0, 0.36], way: [0, 0.9, 0.3] },
      { t: T.down + 0.12, at: [0.55, 0.06, -0.02], way: [0.1, 1, 0] },
      { t: 13, at: [0.5, -0.1, 0.02], way: [0.1, 1, 0] },
      { t: 13.5, at: [0.2, -0.24, 0.4], way: [0, 1, 0.2] },
      { t: 14.05, world: true, at: [0.62, 0.05, 3.2], way: [-0.6, 0, 0.6] },
      { t: 15.1, world: true, at: [0.62, 0.05, 3.2], way: [-0.6, 0, 0.6] },
      { t: 15.45, world: true, at: [0.6, 0.05, 3.72], way: [-0.6, 0, 0.6] },
      { t: 16.0, world: true, at: [0.6, 0.05, 3.72], way: [-0.6, 0, 0.6] },
      { t: 16.4, at: [0.36, -0.36, 0.3], way: [-0.1, 0.4, 0.8] },
      { t: T.boot - 0.02, hilt: true },
      { t: T.boot + 0.1, at: [0.46, -0.02, 0.4], way: [0, 0.9, 0.3] },
      { t: T.boot + 0.36, at: [0.5, 0.08, 0.2], way: [0, 0.9, 0.3] },
      { t: T.boot + 0.62, at: [0.58, 0.0, -0.02], way: [0, 1, 0] },
    ],
    L: [
      { t: -1, free: true },
      { t: T.parry - 0.4, at: [-0.3, -0.2, 0.3], way: [0.3, 0.7, 0.5], w: 0 },
      { t: T.parry - 0.16, at: [-0.34, 0.0, 0.36], way: [0.3, 0.7, 0.5] },
      { t: T.parry, at: [-0.36, -0.3, 0.1], way: [0.3, 0.5, 0.8] },
      { t: T.wrench, at: [-0.38, -0.2, 0.2], way: [0.2, 0.6, 0.7] },
      { t: T.wrench + 0.16, at: [-0.5, 0.12, 0.22], way: [-0.2, 0.9, 0.2] },
      { t: T.kick - 0.06, at: [-0.38, -0.12, 0.34], way: [0, 0.9, 0.4] },
      { t: T.kick + 0.1, at: [-0.24, -0.18, 0.54], way: [0.2, 0.9, 0.3] },
      { t: T.kick + 0.36, at: [-0.48, -0.02, 0.32], way: [0, 0.9, 0.3] },
      { t: T.down + 0.12, at: [-0.52, 0.1, -0.02], way: [-0.1, 1, 0] },
      { t: 13, at: [-0.3, -0.36, 0.24], way: [0.8, 0.4, 0] }, // on his ribs
      { t: 13.5, at: [-0.16, -0.16, 0.44], way: [0.5, 0.8, 0] },
      { t: 14.05, world: true, at: [0.04, 0.05, 3.22], way: [0.6, 0, 0.6] },
      { t: 14.85, world: true, at: [0.04, 0.05, 3.22], way: [0.6, 0, 0.6] },
      { t: 15.2, world: true, at: [0.08, 0.05, 3.56], way: [0.6, 0, 0.6] },
      { t: 15.7, world: true, at: [0.08, 0.05, 3.56], way: [0.6, 0, 0.6] },
      { t: 16.3, at: [-0.2, -0.5, 0.34], way: [0.8, 0.1, 0.4] }, // on his knee
      { t: T.boot, at: [-0.22, -0.46, 0.34], way: [0.8, 0.1, 0.4] },
      { t: T.boot + 0.12, at: [-0.4, -0.06, 0.42], way: [0, 0.9, 0.3] },
      { t: T.boot + 0.36, at: [-0.5, 0.1, 0.2], way: [0, 0.9, 0.3] },
      { t: T.boot + 0.62, at: [-0.54, 0.12, -0.02], way: [0, 1, 0] },
    ],
  }; // prettier-ignore

  // ================================================================ what flies
  const blade = m => (side, t) => m.at(t).hands[side],
    his = blade(hero);
  // the arrow glances off whichever way the blade is turned and moving at that moment
  const now = his(1, meets),
    a = his(1, meets - 0.01),
    c = his(1, meets + 0.01),
    sweep = sub(add(c.at, c.way, 0.52), add(a.at, a.way, 0.52)).map(v => v / 0.02);
  const normal = arrow2.glance(meets, now.way, sweep);
  const met = add(now.at, now.way, 0.52);
  // the sword he has lost goes up over their heads and comes down point first
  const lost = new Fling(T.wrench, blade(three)(1, T.wrench), T.wrench + 1.28, { to: at3(CROWN, 0), way: [0.1, -1, 0.14], turns: 2, deep: 0.2, wag: 0.12, back: true }); // prettier-ignore
  // The one he throws: at the middle of the first archer's chest at the moment it arrives.
  const heart = one.shown(T.sticks, [0.0, -0.14, 0.1]),
    line1 = unit(sub(heart, his(1, T.throws).at)),
    thrown = new Fling(T.throws, his(1, T.throws), T.sticks, { to: heart, way: unit(add(line1, [0, -0.1, 0])), turns: 2, deep: 0.3 }), // prettier-ignore
    // from then on it goes with him
    stuck = thrown.at(T.sticks),
    fixed = { at: one.seen(T.sticks, stuck.at), way: one.seen(T.sticks, stuck.way, true), edge: one.seen(T.sticks, stuck.edge, true) }; // prettier-ignore
  // his left one he only lets go of, before he needs both arms
  const lets = T.tackle - 0.36,
    left = his(0, lets),
    drops = [left.at[0] + U[0] * 1.5 + side2[0] * 0.7, 0, left.at[2] + U[2] * 1.5 + side2[2] * 0.7],
    let1 = new Fling(lets, left, lets + 0.5, { to: add(drops, [0, 0.03, 0]), way: unit([U[0] + side2[0] * 0.4, 0.0, U[2] + side2[2] * 0.4]), turns: 0, deep: 0, balance: 0.2 }); // prettier-ignore
  // arrows that never got anywhere, and the bows
  const wild = (() => {
      const n = one.nocked(T.sticks + 0.04);
      return new Shot(T.sticks + 0.05, add(n.at, n.way, 0.74), add([ahead(from1)[0] * 9, 21, ahead(from1)[2] * 9], aside(from1), 4)); // prettier-ignore
    })(),
    spilt = (() => {
      const n = two.nocked(T.tackle + 0.02),
        o = new Fling(T.tackle + 0.03, n, T.tackle + 0.75, { to: [TWO[0] - U[0] * 0.4 + side2[0] * 1.1, 0.02, TWO[1] - U[2] * 0.4 + side2[2] * 1.1], way: unit([side2[0], 0.02, side2[2] + 0.5]), turns: 1, balance: 0.37, long: 0.74, deep: 0 }); // prettier-ignore
      return o;
    })(),
    fallen = (m, t0, long, to, way) => {
      const q = m.bow(t0),
        o = new Fling(t0, { at: q.at, way: q.way, edge: unit(cross(q.way, q.aims)) }, t0 + long, { to: at3(to, 0.03), way, edge: [0, 1, 0], turns: 0, balance: 0, long: 0, deep: 0 }); // prettier-ignore
      return o;
    },
    bow1 = fallen(one, T.sticks + 0.3, 0.5, toward(ONE, [0, 0], 0.02).map((v, i) => v + aside(from1)[i * 2] * -0.7), [0.5, 0.02, 0.86]),
    bow2 = fallen(two, T.tackle + 0.12, 0.6, [TWO[0] + U[0] * 0.3 - side2[0] * 1.2, TWO[1] + U[2] * 0.3 - side2[2] * 1.2], [0.8, 0.02, 0.4]); // prettier-ignore
  hiltAt();
  const hilt = lost.at(T.boot + 1.5);
  hero.arms = armsOf(hero, hero.hands, k =>
    k.take ? { t: k.t, take: true, world: true, at: hilt.at, way: hilt.way.map(v => -v) } : k,
  );
  function hiltAt() {
    // his hand is a finger's breadth from it when the boot comes
    const h = lost.at(T.boot),
      g = add(h.at, [-0.05, 0.05, 0.0]);
    three.arms = armsOf(three, three.hands, k => (k.hilt ? { t: k.t, at: three.seen(k.t, g), way: three.seen(k.t, [0, 1, 0], true) } : k)); // prettier-ignore
  }

  // ================================================================ all of it at a moment
  const bowOf = (m, gone, f, t) => {
    if (t < gone) {
      const q = m.bow(t);
      return { kind: 'bow', at: q.at, way: q.way, aims: q.aims, k: q.k };
    }
    const q = f.at(t);
    return { kind: 'bow', at: q.at, way: q.way, aims: cross(q.edge, q.way), k: 0 };
  };
  // he has it with the blade below his fist, as one pulls something out of the ground
  const turnedOver = h => ({ at: h.at, way: h.way.map(v => -v), edge: h.edge });
  const things = t => {
    const l = [];
    l.push({ kind: 'sword', id: 'right', ...(t < T.throws ? his(1, t) : t < T.sticks ? thrown.at(t) : { at: one.shown(t, fixed.at), way: one.shown(t, fixed.way, true), edge: one.shown(t, fixed.edge, true) }) }); // prettier-ignore
    l.push({ kind: 'sword', id: 'left', ...(t < lets ? his(0, t) : let1.at(t)) });
    l.push({
      kind: 'sword',
      id: 'three',
      ...(t < T.wrench ? blade(three)(1, t) : t < T.take + 0.1 ? lost.at(t) : turnedOver(his(1, t))),
    });
    l.push(
      { id: 'bow1', ...bowOf(one, T.sticks + 0.3, bow1, t) },
      { id: 'bow2', ...bowOf(two, T.tackle + 0.12, bow2, t) },
    );
    const arrow = (id, q) => q && l.push({ kind: 'arrow', id, ...q });
    arrow('a1', t < T.first ? one.nocked(t) : arrow1.at(t));
    arrow('a2', t < T.second ? two.nocked(t) : arrow2.at(t));
    arrow('a3', t < T.first + 1 ? null : t < T.sticks + 0.05 ? one.nocked(t) : wild.at(t));
    arrow('a4', t < T.second + 1 ? null : t < T.tackle + 0.03 ? two.nocked(t) : spilt.at(t));
    return l;
  };
  // sparks and dust: [when, where, which way, 1 iron or 0 cloth]
  const bursts = [
    [meets, met, normal, 1],
    [T.parry, P, [0.3, 0.6, -0.5], 1],
    [T.wrench, W, [-0.3, 0.8, 0], 1],
    [T.down, [0.04, 0.1, 2.8], [0, 1, 0], 0],
    [T.sticks + 1.1, add(at3(down1, 0.1), b1, 0.3), [0, 1, 0], 0],
    [T.ground, at3(h2(1.8, 0).p, 0.1), [0, 1, 0], 0],
    [T.boot + 0.46, at3(off(0.7), 0.1), [0, 1, 0], 0],
  ];
  const marks = [
    T.first,
    T.second,
    meets,
    T.parry,
    T.wrench,
    T.kick,
    T.throws,
    T.sticks,
    T.tackle,
    T.ground,
    T.punch,
    T.boot,
  ];
  for (const n in men) men[n].soften(marks);
  // who shouts, and when
  const mouths = {
    three: [[0.6, 0], [0.9, 0.55], [1.6, 0.7], [2.4, 0.2], [2.9, 0.3], [3.3, 0.95], [T.parry, 0.9], [T.wrench, 0.3], [T.kick, 0.2], [T.kick + 0.05, 0.9], [T.down, 0.3], [T.down + 1, 0.15], [T.boot, 0.1], [T.boot + 0.05, 0.8], [T.boot + 0.8, 0.1]],
    one: [[T.sticks, -0.7], [T.sticks + 0.06, 0.9], [T.sticks + 0.7, 0.5], [T.sticks + 1.5, 0.18]],
    two: [[T.second + 0.5, -0.8], [T.sticks + 0.6, 0.25], [T.tackle - 0.4, 0.3], [T.tackle - 0.1, 0.7], [T.ground, 0.9], [T.ground + 0.4, 0.3], [T.punch, 0.35], [T.punch + 0.5, 0.15]],
    hero: [[T.kick - 0.1, -1], [T.kick, 0.3], [T.kick + 0.3, -1], [T.throws - 0.15, -1], [T.throws, 0.4], [T.throws + 0.4, -1], [T.punch - 0.1, -1], [T.punch, 0.35], [T.punch + 0.4, -1], [T.boot + 1, -1], [T.boot + 2, -0.6]],
  }; // prettier-ignore
  return { T, men, things, bursts, mouths, arrow1, arrow2, met, C, P, W, reach, heart, FACE, thrown, lost, normal, sweep, LOW, comes, off, dodge, hilt: lost.at(T.boot).at }; // prettier-ignore
}
// The keys of somebody's arms again, some of them changed: what depends on where the body is can only be asked once the body is there.
function armsOf(m, [L, R], f = k => k) {
  const back = l =>
    l.map(k => {
      const { v, go, fixed, ...o } = k;
      (void v, go, fixed);
      return f(o);
    });
  return { L: back(L), R: back(R) };
}
(void dot, max, min, rot, placed);

// What they look like: who it is about is in midnight blue with a red hood that is down, to be found at once in any picture; the others are not soldiers, only people who were paid.
const worn = (id, trade, kit, main, trim, more = {}) => {
  // as clothes.js has it, but for the pieces and the two colours
  const o = outfit(id, { trade, sex: 0, rank: 0.3, ...more }),
    root = c =>
      [16, 8, 0].reduce((s, b) => s * 256 + Math.round(255 * Math.sqrt((((c >> b) & 255) / 255) ** 2.2)), 0);
  return [kit, root(main), root(trim), o.fit[3]];
};
export const DRESS = {
  hero: { folk: 0, tone: 0.72, build: 0.12, fit: worn(11, 'hunter', KIT.cowl + KIT.strips + KIT.pouch, 0x2c313b, 0x6e2a1e) },
  three: { folk: 1, tone: 0.3, build: 0.55, wear: WEAR.scar, fit: worn(23, 'woodcutter', KIT.apron + KIT.leather + KIT.strips, 0x8a6a45, 0x4c3826) },
  one: { folk: 2, tone: 0.55, build: -0.3, hood: 1, quiver: true, fit: worn(35, 'hunter', KIT.rope + KIT.strips, 0x56603f, 0x3c3328) },
  two: { folk: 3, tone: 0.85, build: 0, quiver: true, fit: worn(47, 'hunter', KIT.coif + KIT.rope, 0x7a4a30, 0xa8935a) },
}; // prettier-ignore
