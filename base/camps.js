// What the camp of a people in the wild looks like, and why. No people is written down here, and none has a name: style() works out from what they hold to
// (rites.js), what drove them out, and what lies round their fire, which of a few ways of living they have come to. camp.js has the plain camp that
// everybody starts from; what is here stands instead of its shelters and its post, in the same places, so that a day (campday.js) can be lived in any of them.
//   style({ to, why, keeps }, { water, field, stone, wood }) => 'stakes' | 'reeds' | 'fallen' | 'cords' | 'embers' | null, the plain one
//      to: what they turn to (TO in rites.js); why: 'robbed' | 'war' | 'hunger' | 'shunned' | 'cold' | 'belief' ...; keeps: rules they live by (RULES there)
//      the land: metres to the nearest open water and to an old battlefield, or null; stone, wood: 0 .. 1 how much there is of it
//   camps[style](b, { many, shore }, h)    draws it with a Mason; h(x, z): how high the ground is. shore: { x, z, y, out }, for those who live by water
//      only: [parts]: fire, edge, homes and what else each has. built() below puts parts of several together, for a people that is like none of the five
//   clad(style, i, first)                  what the i-th of them wears and carries, as people.js takes it
//   STYLES[style]                          in words: how they live, what they do in the evening, how they move
import { hash } from './random.js';
import { STONE, DAUB, WOOD, THATCH, BURNT, GLOW, STRAW, IRON, EARTH } from './stuff.js';
import { stick, put, rag, firestones } from './goods.js';
import { drum } from './homestead.js';
import { heap } from './handmade.js';
import { dens } from './camp.js';
import { RING, POSTS } from './campday.js';
import { KIT, dyed, told } from './clothes.js';
import { DYES } from './homes.js';
import { WEAR, GEAR, WILD, SKINS } from './crowd.js';
import { DID } from './lived.js';
import { FINERY } from './looks.js';
import { services, served } from './services.js';
import { daymarks } from './daymarks.js';

const { sin, cos, PI, max, hypot, atan2, round } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  pale = { mat: DAUB, ...no },
  reed = { mat: STRAW, ...no },
  iron = { mat: IRON, ...no };
export const EDGE = 21.5; // how far from the fire whatever stands round the camp is: outside the place where they work

export const STYLES = {
  stakes: { lives: 'behind sharpened stakes', evening: 'everybody cuts one more stake, for somebody they lost', moves: 'crouched, and often looking back' },
  reeds: { lives: 'at the edge of the water, in houses of tied reeds', evening: 'small fires are set out on the water', moves: 'on stilts, where it is wet' },
  fallen: { lives: 'beside an old battlefield, from what lies on it', evening: 'they stand in line and beat on their shields, once for each of the dead', moves: 'in step' },
  cords: { lives: 'without a word, among standing stones and knotted cords', evening: 'a knot is tied for the day, and nobody moves until it is dark', moves: 'slowly, all as one, and they speak with their hands' },
  embers: { lives: 'round one fire that must never go out', evening: 'each carries a light from it to their own door', moves: 'with a bowl of fire held before them' },
} // prettier-ignore

// The strongest reason wins; one alone is not enough to make a people of its own, unless it is very near or very plain.
export function style(
  { to = null, why = null, keeps = [] } = {},
  { water = null, field = null, stone = 0, wood = 0.5 } = {},
) {
  const near = (d, r) => (d === null ? 0 : max(0, 1 - d / r)),
    has = k => +keeps.includes(k),
    on = l => +l.includes(to),
    l = [
      ['stakes', 0.9 * +['robbed', 'war', 'marked'].includes(why) + 0.5 * has('no strangers') + 0.2 * wood],
      ['reeds', water === null ? 0 : 0.9 * near(water, 90) + 0.6 * on(['lake', 'wind'])],
      ['fallen', field === null ? 0 : 0.9 * near(field, 500) + 0.6 * on(['dead', 'raven'])],
      ['cords', 0.6 * has('no names') + 0.4 * has('no strangers') + 0.5 * on(['stone', 'moon', 'tree']) + 0.3 * stone + 0.2 * +(why === 'shunned')],
      ['embers', has('no fire') ? 0 : 0.7 * on(['fire', 'sun', 'earth']) + 0.5 * +(why === 'cold') + 0.2 * wood],
    ]; // prettier-ignore
  const [best, much] = l.sort((a, b) => b[1] - a[1])[0];
  return much >= 0.85 ? best : null;
}

const at = (h, x, z, a) => (u, v, d) => [
    x + cos(a) * u + sin(a) * d,
    h(x, z) + v,
    z - sin(a) * u + cos(a) * d,
  ], // d: away from the fire, where a faces out
  chance = (i, q) => hash(i, q, 2041),
  // round a circle, but for the ways in
  round_ = (n, R, gaps, f) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * PI;
      if (gaps.some(([g, wide]) => Math.abs(atan2(sin(a - g), cos(a - g))) * R < wide)) continue;
      const r = R + 0.5 * sin(2 * a + 1) + 0.35 * sin(5 * a) + 0.35 * (hash(i, n, 2043) - 0.5), // nobody had a string
        q = a + ((hash(i, n, 2044) - 0.5) * 2.4) / n;
      f(sin(q) * r, cos(q) * r, q, i);
    }
  },
  GAPS = [
    [0.35, 2.1],
    [3.6, 1.7],
  ];
// Stones in a ring, ash, and sticks that burn.
function fire(b, h, R = 1, n = 12) {
  const y = h(0, 0);
  firestones(put(b, 0, y, 0), 1.15 * R, n);
  b.block(0, y - 0.06, 0, 1.6 * R, 0.12, 1.6 * R, { mat: BURNT, ...no });
  for (let i = 0; i < 8; i++) stick(b, [sin(i * 0.8) * 0.85 * R, y + 0.02, cos(i * 0.8) * 0.85 * R], [sin(i * 0.8 + 2.6) * 0.16, y + 0.75 * R + 0.2 * chance(i, 1), cos(i * 0.8 + 2.6) * 0.16], 0.055, i % 3 ? w : { mat: BURNT, ...no }); // prettier-ignore
  b.block(0, y, 0, 0.6 * R, 0.45 * R, 0.6 * R, { mat: GLOW, tx: 0.3, tz: 0.3, ...no });
}
// Cloth or hide over a line, from corner to corner: four points round, hanging a little.
const sheet = (b, l, o) => b.hex([...l, ...l.map(([x, y, z]) => [x, y + 0.025, z])], { ...o, solid: false });
const bed = (b, p) => {
  for (const [u, k] of [[-0.5, 0], [0.5, 1]]) b.block(...p(u, 0.0, 0.1), 0.85, 0.14, 1.75, { ...reed, yaw: k, tx: 0.95 }); // prettier-ignore
};

// What people hang up who have more than they need and time on their hands (bands.js `gives`): poles round the fire with strings of flowers from one
// to the next, a wreath on each, and beds of them planted wherever nobody walks.
export function flowers(b, h) {
  const N = 9,
    R = 7.6,
    top = i => {
      const a = (i / N) * 2 * PI + 0.3,
        [x, z] = [sin(a) * R, cos(a) * R];
      return [x, h(x, z) + 2.3 + 0.5 * chance(i, 61), z];
    };
  for (let i = 0; i < N; i++) {
    const [x, y, z] = top(i),
      [X, Y, Z] = top((i + 1) % N);
    drum(b, [x, h(x, z) - 0.3, z], [x, y, z], 0.05, { ...w, thin: 0.7 }, 5);
    for (let k = 0; k < 6; k++)
      b.block(x + 0.16 * sin(k), y - 0.05, z + 0.16 * cos(k), 0.16, 0.14, 0.16, rag((i + k) % 8, { yaw: k })); // a wreath
    if (i === 2) continue; // the way in
    for (let k = 1; k < 12; k++) {
      const t = k / 12,
        sag = 0.7 * 4 * t * (1 - t);
      b.block(
        x + (X - x) * t,
        y + (Y - y) * t - sag,
        z + (Z - z) * t,
        0.13,
        0.13,
        0.13,
        rag((i * 3 + k) % 8, { yaw: k, roll: 0.6 }),
      );
    }
  }
  for (let i = 0; i < 70; i++) {
    const a = 6.283 * chance(Math.floor(i / 7), 62) + 0.35 * (chance(i, 63) - 0.5),
      r = 10 + 4 * chance(Math.floor(i / 7), 64) + 1.3 * (chance(i, 65) - 0.5),
      [x, z] = [sin(a) * r, cos(a) * r],
      y = h(x, z);
    b.block(x, y + 0.14, z, 0.03, 0.3, 0.03, { mat: STRAW, ...no });
    b.block(x, y + 0.32, z, 0.2, 0.12, 0.2, rag(Math.floor(i / 7) % 8, { yaw: i }));
  }
}
// A pole as tall as two men, and on it what is left of a head. It is meant to be seen from the road.
function pike(b, x, z, i, h) {
  const y = h(x, z),
    lean = 0.25 * (chance(i, 31) - 0.5),
    top = [x + lean, y + 3.9 + 0.9 * chance(i, 32), z + 0.2 * (chance(i, 33) - 0.5)];
  drum(b, [x, y - 0.3, z], top, 0.075, { ...w, thin: 0.5 }, 5);
  b.block(top[0], top[1] - 0.02, top[2], 0.26, 0.3, 0.28, {
    ...pale,
    yaw: 6 * chance(i, 34),
    tx: 0.8,
    tz: 0.85,
  });
  b.block(top[0], top[1] - 0.14, top[2], 0.17, 0.12, 0.2, { ...pale, yaw: 6 * chance(i, 34) });
}
// Stakes round a whole farm (bands.js `rings`): trunks set side by side, each cut to a point, as tall as the eaves and following the ground. One way in, towards
// `gate`, between two posts with a beam across; two leaves of split logs, shut or standing open. left: nobody keeps it up, some have fallen in or been taken for
// firewood. grim: poles beside the way in. o: { R, gate, shut, left: 0..1, grim }
export function palisade(b, { R = 40, gate = 0, shut = false, left = 0, grim = true }, h) {
  const n = Math.round((2 * PI * R) / 0.6),
    WIDE = 2.3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI,
      off = atan2(sin(a - gate), cos(a - gate)) * R;
    if (Math.abs(off) < WIDE || chance(i, 41) < 0.5 * left) continue;
    const r = R + 0.25 * sin(7 * a) + 0.2 * (chance(i, 42) - 0.5),
      [x, z] = [sin(a) * r, cos(a) * r],
      y = h(x, z),
      tall = 4.5 + 0.9 * chance(i, 43),
      lean = left * 0.5 * (chance(i, 44) - 0.3),
      top = [x + sin(a) * lean * tall, y + tall * (1 - 0.3 * lean * lean), z + cos(a) * lean * tall],
      thick = 0.27 + 0.07 * chance(i, 45),
      fresh = chance(i, 46) > 0.3 + 0.7 * left;
    drum(b, [x, y - 0.4, z], [x + (top[0] - x) * 0.86, y + (top[1] - y) * 0.86, z + (top[2] - z) * 0.86], thick, { mat: WOOD, thin: 0.9, seed: chance(i, 47), course: 0, solid: left < 0.5 }, 5); // prettier-ignore
    drum(
      b,
      [x + (top[0] - x) * 0.86, y + (top[1] - y) * 0.86, z + (top[2] - z) * 0.86],
      top,
      thick * 0.9,
      { ...(fresh ? pale : w), thin: 0.08 },
      5,
    );
  }
  // the way in
  const at = (off, d = 0) => [sin(gate + off / R) * (R + d), cos(gate + off / R) * (R + d)];
  const posts = [-1, 1].map(s => {
    const [x, z] = at(s * WIDE),
      y = h(x, z);
    drum(b, [x, y - 0.5, z], [x, y + 6.4, z], 0.3, { mat: WOOD, thin: 0.85, solid: true }, 6);
    return [x, y + 5.8, z];
  });
  stick(b, posts[0], posts[1], 0.16, w);
  for (const s of [-1, 1]) {
    // a leaf: split logs on two bars, hung on the post
    const [px, pz] = at(s * WIDE),
      open = shut ? 0 : 1.25 + 0.2 * chance(s + 2, 48),
      a = gate + PI / 2 + (s > 0 ? PI : 0) + s * open, // along the wall towards the middle, or swung inwards
      [ux, uz] = [sin(a), cos(a)];
    if (left > 0.6 && s > 0) continue;
    for (let k = 0; k < 7; k++) {
      const d = 0.2 + k * 0.29,
        [x, z] = [px + ux * d, pz + uz * d],
        y = h(x, z);
      drum(
        b,
        [x, y + 0.1, z],
        [x, y + 4.4 + 0.15 * chance(k, 49 + s), z],
        0.13,
        { mat: WOOD, thin: 0.95, solid: shut },
        5,
      );
    }
    for (const v of [0.9, 3.4])
      stick(b, [px, h(px, pz) + v, pz], [px + ux * 2.1, h(px, pz) + v, pz + uz * 2.1], 0.06, w);
  }
  if (grim)
    for (const s of [-1, 1])
      for (const k of [3.4, 5.2, 7.4]) pike(b, ...at(s * k, 4.5 + 1.5 * chance(k, 50 + s)), k + s, h);
}
const on = (only, k) => !only || only.includes(k); // of a camp, all of it or only some of its parts
export const camps = {
  // They were robbed, or burnt out, and it will not happen again. Two rows of stakes lean out, the new ones white where they were cut. No stake has ever
  // stopped anybody: it is so that they can sleep.
  stakes(b, { many = 8, only = null, site = 0, grim = false }, h) {
    if (on(only, 'fire')) {
      fire(b, h, 0.8);
    }
    const stake = (x, z, a, i, len, lean) => {
      const y = h(x, z),
        out = len * lean,
        up = len * Math.sqrt(1 - lean * lean),
        s = 0.5 * (chance(i, 2) - 0.5),
        p = k => [
          x + (sin(a) * out + cos(a) * s) * k,
          y - 0.3 + (up + 0.3) * k,
          z + (cos(a) * out - sin(a) * s) * k,
        ],
        r = 0.06 + 0.03 * chance(i, 3),
        fresh = chance(i, 4);
      drum(b, p(0), p(0.84), r, { ...w, thin: 0.86, seed: fresh, course: fresh > 0.7 ? 1 : 0 }, 6);
      drum(b, p(0.84), p(1), r * 0.88, { ...(fresh > 0.35 ? pale : w), thin: 0.06, seed: fresh }, 6);
      if (chance(i, 5) < 0.09) {
        // for somebody
        const [X, Y, Z] = p(0.72);
        for (const k of [0, 1]) sheet(b, [[X - 0.07, Y, Z + 0.07], [X + 0.07, Y, Z + 0.07], [X + 0.05 + 0.06 * k, Y - 0.42, Z + 0.1], [X - 0.05 + 0.06 * k, Y - 0.38, Z + 0.1]], rag(3 + 2 * k)); // prettier-ignore
      }
    };
    if (on(only, 'edge')) {
      round_(150, EDGE, GAPS, (x, z, a, i) =>
        stake(x, z, a + 0.18 * (chance(i, 1) - 0.5), i, 2.15 + 0.75 * chance(i, 6), 0.62),
      );
      round_(96, EDGE - 1.5, GAPS, (x, z, a, i) => stake(x, z, a, i + 300, 2.5 + 0.9 * chance(i, 7), 0.16));
      // what holds the inner row together: withies in and out
      for (const v of [0.6, 1.35]) round_(96, EDGE - 1.44, GAPS, (x, z, a, i) => {
      const a1 = a + (2 * PI) / 96,
        X = sin(a1) * (EDGE - 1.44),
        Z = cos(a1) * (EDGE - 1.44);
      stick(b, [x, h(x, z) + v + 0.08 * chance(i, 8), z], [X, h(X, Z) + v + 0.08 * chance(i + 1, 8), Z], 0.03, w);
    }); // prettier-ignore
      // at each way in a pair crossed over it, and a skull that was a cow's
      for (const [g, wide] of GAPS)
        for (const s of [-1, 1]) {
          const a = g + (s * wide) / EDGE,
            x = sin(a) * (EDGE - 0.7),
            z = cos(a) * (EDGE - 0.7),
            X = sin(g - (s * 0.5) / EDGE) * (EDGE - 0.7),
            Z = cos(g - (s * 0.5) / EDGE) * (EDGE - 0.7),
            to = [X, h(X, Z) + 3.7, Z];
          drum(b, [x, h(x, z) - 0.3, z], to, 0.1, { mat: WOOD, solid: true, thin: 0.8 }, 6);
          drum(
            b,
            to,
            [to[0] - s * 0.2 * cos(g), to[1] + 0.5, to[2] + s * 0.2 * sin(g)],
            0.08,
            { ...pale, thin: 0.06 },
            6,
          );
        }
    }
    if (grim && on(only, 'edge')) for (const [g] of GAPS) for (const s of [-1, 1]) for (const k of [3.2, 5]) pike(b, sin(g + (s * k) / EDGE) * (EDGE + 1.6), cos(g + (s * k) / EDGE) * (EDGE + 1.6), k + g, h); // prettier-ignore
    if (on(only, 'tower')) {
      // somewhere to look out from
      const X = -13.5, Z = -8.5, y = h(X, Z); // prettier-ignore
      for (const [u, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) drum(b, [X + u * 1.5, y - 0.3, Z + d * 1.5], [X + u * 0.75, y + 5.2, Z + d * 0.75], 0.09, { mat: WOOD, thin: 0.8 }, 6); // prettier-ignore
      for (const v of [1.6, 3.2]) for (const s of [-1, 1]) { const k = 1.5 - 0.75 * (v / 5.2); stick(b, [X - k, y + v, Z + s * k], [X + k, y + v + 0.5, Z + s * k], 0.04); stick(b, [X + s * k, y + v + 0.4, Z - k], [X + s * k, y + v, Z + k], 0.04); } // prettier-ignore
      for (let i = 0; i < 7; i++)
        stick(b, [X - 0.95 + i * 0.32, y + 4.1, Z - 1.1], [X - 0.95 + i * 0.32, y + 4.12, Z + 1.1], 0.09);
      for (const s of [-1, 1]) for (const v of [4.6, 5.0]) { stick(b, [X - 0.95, y + v, Z + s * 0.9], [X + 0.95, y + v, Z + s * 0.9], 0.035); stick(b, [X + s * 0.9, y + v, Z - 0.95], [X + s * 0.9, y + v, Z + 0.95], 0.035); } // prettier-ignore
      for (const s of [-0.28, 0.28]) stick(b, [X + s, y - 0.1, Z + 2.3], [X + s, y + 4.3, Z + 1.05], 0.045);
      for (let i = 0; i < 11; i++) stick(b, [X - 0.34, y + 0.35 + i * 0.36, Z + 2.18 - i * 0.104], [X + 0.34, y + 0.35 + i * 0.36, Z + 2.18 - i * 0.104], 0.028); // prettier-ignore
    }
    if (on(only, 'homes')) {
      // they sleep dug in, with their backs to a bank of earth
      for (const [i, [x, z, a]] of dens(many, site).entries()) {
        const p = at(h, x, z, a);
        for (const u of [-1.35, 1.35])
          drum(b, p(u, -0.2, -0.9), p(u * 0.96, 1.5, -0.8), 0.07, { mat: WOOD }, 6);
        stick(b, p(-1.6, 1.5, -0.8), p(1.6, 1.52, -0.8), 0.06);
        for (let j = 0; j < 13; j++) stick(b, p(-1.5 + j * 0.25, 1.56, -0.95), p(-1.5 + j * 0.25 + 0.08 * (chance(j, i) - 0.5), 0.0, 1.9), 0.075, { ...w, seed: chance(j, 9 + i) }); // prettier-ignore
        heap(b, ...p(0, -0.1, 1.35), 1.9, 1.15, 0.2 + 0.1 * i);
        for (let j = 0; j < 9; j++) b.block(...p(-1.3 + 0.33 * j, 1.0 - 0.1 * chance(j, 3), 0.35 + 0.35 * chance(j, 4)), 0.5, 0.16, 0.7, { mat: EARTH, ...no, pitch: 0.5, yaw: a, seed: chance(j, 5) }); // prettier-ignore
        bed(b, p);
      }
    }
    if (on(only, 'work')) {
      // the ones still to be cut, and what falls off
      const s = put(b, 3.4, h(3.4, 4.6), 4.6, 0.6);
      for (let i = 0; i < 12; i++) stick(s, [-1.4, 0.08 + 0.1 * Math.floor(i / 5), (i % 5) * 0.17], [1.35 + 0.2 * chance(i, 1), 0.08 + 0.1 * Math.floor(i / 5), (i % 5) * 0.17 + 0.05], 0.065, w); // prettier-ignore
      for (let i = 0; i < 26; i++)
        s.block(2.0 + 1.3 * chance(i, 2), 0.0, 1.4 * chance(i, 3) - 0.3, 0.14, 0.02, 0.05, {
          ...pale,
          yaw: i,
        });
    }
  },

  // At the edge of still water, where nobody else wants to live. Everything is reeds, tied into bundles as thick as a man and bent.
  reeds(b, { many = 8, only = null, site = 0, shore = null }, h) {
    // the fire stands on clay, clear of the wet
    const y = h(0, 0);
    if (on(only, 'fire')) {
      b.pillar(0, y - 0.2, 0, 1.75, 1.45, 0.5, { mat: EARTH });
      fire(b, () => y + 0.34, 0.75, 10);
    }
    if (on(only, 'edge')) {
      // bundles that lean in over the way round the camp, each with its own weight in its head
      round_(34, EDGE - 1, GAPS, (x, z, a, i) => {
        const tall = 4.2 + 2.1 * chance(i, 1),
        n = 6,
        p = k => [x - sin(a) * 2.6 * k * k + cos(a) * 0.5 * (chance(i, 2) - 0.5) * k, h(x, z) - 0.3 + (tall + 0.3) * (k - 0.12 * k ** 4), z - cos(a) * 2.6 * k * k - sin(a) * 0.5 * (chance(i, 2) - 0.5) * k]; // prettier-ignore
        for (let j = 0; j < n; j++) {
          drum(
            b,
            p(j / n),
            p((j + 1) / n),
            0.2 * (1 - 0.1 * j),
            { ...reed, thin: 0.9, seed: chance(i, 3) },
            8,
          );
          if (j) drum(b, p(j / n - 0.012), p(j / n + 0.012), 0.215 * (1 - 0.1 * j), { ...w, seed: 0.3 }, 8);
        }
        for (let j = 0; j < 5; j++) stick(b, p(1), p(1).map((v, q) => v + [0.34 * sin(j * 1.26 + i), 0.2 - 0.5 * chance(i, j + 10), 0.34 * cos(j * 1.26 + i)][q]), 0.035, { ...reed, thin: 0.3 }); // prettier-ignore
        if (i % 4 === 1) {
          // a light hung in it: a pot with holes
          const q = p(0.93);
          stick(b, q, [q[0], q[1] - 0.7, q[2]], 0.01, reed);
          drum(
            b,
            [q[0], q[1] - 0.72, q[2]],
            [q[0], q[1] - 1.0, q[2]],
            0.13,
            { mat: EARTH, ...no, thin: 0.8 },
            8,
          );
          b.block(q[0], q[1] - 0.93, q[2], 0.2, 0.14, 0.2, { mat: GLOW, ...no, yaw: 0.4 });
        }
      });
    }
    if (on(only, 'homes')) {
      // houses like a boat turned over: five arches, and mats over them
      for (const [i, [x, z, a]] of dens(many, site).entries()) {
        const p = at(h, x, z, a),
          L = 3.3,
          arch = (d, k) => {
            const t = (k - 0.5) * PI;
            return p(sin(t) * 1.5, 0.42 + cos(t) * 2.15, d);
          };
        for (const [u, d] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.7], [1.3, 1.7], [0, 0.2]]) drum(b, p(u, -0.5, d), p(u, 0.42, d), 0.08, { mat: WOOD }, 6); // prettier-ignore
        b.block(...p(0, 0.34, 0.2), 3.1, 0.1, L + 0.3, { mat: WOOD, yaw: a });
        const N = 9;
        for (let j = 0; j < 5; j++) for (let k = 0; k < N; k++) drum(b, arch(-1.45 + (j * L) / 4, k / N), arch(-1.45 + (j * L) / 4, (k + 1) / N), 0.13, { ...reed, seed: 0.2 + 0.1 * j }, 6); // prettier-ignore
        for (let j = 0; j < 4; j++)
          for (let k = 0; k < N; k++) {
            const d0 = -1.45 + (j * L) / 4,
              d1 = d0 + L / 4;
            sheet(b, [arch(d0, k / N), arch(d1, k / N), arch(d1, (k + 1) / N), arch(d0, (k + 1) / N)], { mat: (k + i) % 4 ? THATCH : STRAW, seed: chance(j * 9 + k, i) }); // prettier-ignore
          }
        // its back is a fan of reeds; the front is open, with a mat half rolled up
        for (let k = 0; k < 11; k++) drum(b, p(-1.35 + k * 0.27, 0.42, 1.85), arch(1.85, 0.12 + 0.076 * k), 0.12, { ...reed, seed: chance(k, i) }, 6); // prettier-ignore
        drum(b, p(-1.0, 1.95, -1.5), p(1.0, 1.95, -1.5), 0.11, { ...reed, seed: 0.6 }, 8);
        for (let k = 0; k < 3; k++)
          b.block(...p(0, 0.02 + 0.1 * k, -2.15 + 0.2 * k), 0.9, 0.08, 0.24, { mat: WOOD, yaw: a });
        b.block(...p(0, 0.45, 0.4), 2.0, 0.1, 2.3, { ...reed, yaw: a });
      }
    }
    if (on(only, 'boats')) {
      // a boat drawn up, its ends tied up into horns
      for (const [x, z, a] of [
        [-15.2, -4, 0.5],
        [-14.2, 1.2, 0.9],
      ]) {
        const p = at(h, x, z, a);
        for (const s of [-1, 0, 1]) {
          const l = [[-2.5, 1.15], [-2.0, 0.55], [-1.2, 0.22], [0, 0.14], [1.2, 0.22], [2.0, 0.55], [2.5, 1.15]]; // prettier-ignore
          for (let j = 0; j < l.length - 1; j++) drum(b, p(s * 0.36 * (1 - (l[j][0] / 2.9) ** 2), l[j][1] + 0.16 * Math.abs(s), l[j][0]), p(s * 0.36 * (1 - (l[j + 1][0] / 2.9) ** 2), l[j + 1][1] + 0.16 * Math.abs(s), l[j + 1][0]), 0.23, { ...reed, seed: 0.3 + 0.2 * s }, 8); // prettier-ignore
        }
        stick(b, p(0.9, 0.05, -1.8), p(0.75, 0.3, 2.1), 0.03);
      }
      if (shore) {
        // lights on poles in the water, and the small fires of this evening, that drift. shore: where open water begins, how high it stands, and which way is out
        const { x, z, y, out } = shore,
          q = (u, d) => [x + sin(out) * d + cos(out) * u, z + cos(out) * d - sin(out) * u];
        for (let i = 0; i < 7; i++) {
          const [X, Z] = q(-9 + 3 * i + 1.6 * chance(i, 30), 2.5 + 3 * chance(i, 31)),
            up = y + 1.3 + 0.7 * chance(i, 32);
          drum(b, [X, y - 1.6, Z], [X + 0.12, up, Z], 0.045, w, 6);
          drum(b, [X + 0.12, up, Z], [X + 0.12, up + 0.16, Z], 0.09, { mat: EARTH, ...no, thin: 1.6 }, 8);
          drum(
            b,
            [X + 0.12, up + 0.12, Z],
            [X + 0.12, up + 0.36, Z],
            0.09,
            { mat: GLOW, ...no, thin: 0.15 },
            6,
          );
        }
        for (let i = 0; i < 11; i++) {
          const [X, Z] = q(-7 + 14 * chance(i, 33), 3 + 11 * chance(i, 34)),
            a = 6 * chance(i, 35),
            e = [sin(a), cos(a)];
          for (const s of [-1, 0, 1]) for (const f of [-1, 1]) { drum(b, [X + e[1] * 0.09 * s, y + 0.03, Z - e[0] * 0.09 * s], [X + e[1] * 0.07 * s + e[0] * 0.3 * f, y + 0.08, Z - e[0] * 0.07 * s + e[1] * 0.3 * f], 0.055, { ...reed }, 6); stick(b, [X + e[1] * 0.07 * s + e[0] * 0.3 * f, y + 0.08, Z - e[0] * 0.07 * s + e[1] * 0.3 * f], [X + e[0] * 0.46 * f, y + 0.26, Z + e[1] * 0.46 * f], 0.05, { ...reed, thin: 0.6 }); } // prettier-ignore
          drum(b, [X, y + 0.08, Z], [X, y + 0.36, Z], 0.1, { mat: GLOW, ...no, thin: 0.15 }, 6);
        }
      }
    }
    if (on(only, 'work')) {
      // traps for eels on a line, and bundles that dry standing up
      for (const u of [0, 2.2])
        stick(
          b,
          [7.2 + u, h(7.2, 6.4) - 0.2, 6.4 + u * 0.4],
          [7.2 + u, h(7.2, 6.4) + 1.8, 6.4 + u * 0.4],
          0.045,
        );
      stick(b, [7, h(7.2, 6.4) + 1.72, 6.3], [9.7, h(7.2, 6.4) + 1.72, 7.35], 0.035);
      for (let i = 0; i < 4; i++) { const x = 7.5 + i * 0.52, z = 6.52 + i * 0.21, Y = h(7.2, 6.4); drum(b, [x, Y + 1.6, z], [x, Y + 0.75, z], 0.08, { ...reed, thin: 2 }, 8); } // prettier-ignore
      for (let i = 0; i < 9; i++) { const a = i * 0.7, x = -7.6 + 0.42 * sin(a), z = 5.6 + 0.42 * cos(a), Y = h(-7.6, 5.6); drum(b, [x + 0.35 * sin(a), Y - 0.05, z + 0.35 * cos(a)], [-7.6 + 0.1 * sin(a), Y + 2.2, 5.6 + 0.1 * cos(a)], 0.13, { ...reed, thin: 0.7 }, 6); } // prettier-ignore
    }
  },

  // On the edge of a field where two armies were. Shields stand edge to edge between spears, each side's as they were found; nobody here fought for either.
  fallen(b, { many = 8, only = null, site = 0 }, h) {
    if (on(only, 'fire')) {
      fire(b, h, 0.85);
    }
    const dyes = [3, 1, 13, 4, 8, 10],
      shield = (p, i, r = 0.46) => {
        // round, of three boards, with a boss; some are split
        const m = rag(dyes[i % dyes.length], { seed: chance(i, 1) });
        const N = 10,
          rim = (k, q, d) => p(sin((k / N) * 2 * PI) * r * q, cos((k / N) * 2 * PI) * r * q, d),
          gone = chance(i, 2) < 0.3 ? Math.floor(chance(i, 3) * N) : -9; // a piece is out of it
        for (let k = 0; k < N; k++) {
          if (k === gone || k === (gone + 1) % N) continue;
          const o = chance(i, 12) < 0.4 && k % 5 > 1 ? w : m; // painted in halves, or the paint is off
          b.hex([p(0, 0, 0.02), rim(k, 1, 0), rim(k + 1, 1, 0), p(0, 0, 0.021), p(0, 0, 0.06), rim(k, 1, 0.045), rim(k + 1, 1, 0.045), p(0, 0, 0.061)], o); // prettier-ignore
          stick(b, rim(k, 1, 0.02), rim(k + 1, 1, 0.02), 0.022, w);
        }
        drum(b, p(0, 0, 0.03), p(0, 0, 0.12), 0.11, { ...iron, thin: 0.5 }, 8);
      },
      spear = (x, z, tall, i, lean = 0) => {
        const y = h(x, z),
          X = x + lean * (chance(i, 4) - 0.5),
          Z = z + lean * (chance(i, 5) - 0.5);
        stick(b, [x, y - 0.3, z], [X, y + tall, Z], 0.026, w);
        if (chance(i, 6) < 0.72)
          drum(b, [X, y + tall - 0.03, Z], [X, y + tall + 0.32, Z], 0.045, { ...iron, thin: 0.05 }, 4);
        return [X, y + tall, Z];
      };
    if (on(only, 'edge')) {
      round_(116, EDGE, GAPS, (x, z, a, i) => {
        const t = spear(x, z, 1.9 + 0.9 * chance(i, 7), i, 0.4);
        if (i % 9 === 4) {
          // a strip of somebody's banner
          const l = 0.9 + 0.5 * chance(i, 8);
          sheet(b, [[t[0], t[1] - 0.05, t[2]], [t[0] + cos(a) * 0.5, t[1] - 0.14, t[2] - sin(a) * 0.5], [t[0] + cos(a) * 0.42, t[1] - l, t[2] - sin(a) * 0.42], [t[0], t[1] - l * 0.8, t[2]]], rag(dyes[(i * 5) % 6])); // prettier-ignore
        }
        const p = (u, v, d) => [
          x + cos(a) * u + sin(a) * (d + 0.08),
          h(x, z) + 0.62 + 0.14 * chance(i, 9) + v,
          z - sin(a) * u + cos(a) * (d + 0.08),
        ];
        if (chance(i, 10) < 0.93) shield(p, i, 0.5 + 0.08 * chance(i, 11));
      });
    }
    if (on(only, 'graves')) {
      // swords in the ground, one for everybody they have buried, and a helmet on some
      for (let i = 0; i < 40; i++) {
        const x = -17 + (i % 10) * 0.95 + 0.2 * chance(i, 12),
          z = -5.5 + Math.floor(i / 10) * 1.3 + 0.2 * chance(i, 13),
          y = h(x, z);
        if (hypot(x, z) < 12.8 || hypot(x, z) > 20) continue;
        const q = put(b, x, y, z, 0.3 * (chance(i, 14) - 0.5));
        q.block(0, -0.1, 0, 0.06, 0.85, 0.016, iron).block(0, 0.74, 0, 0.26, 0.035, 0.04, iron).block(0, 0.77, 0, 0.035, 0.18, 0.035, w); // prettier-ignore
        if (chance(i, 15) < 0.4) { drum(b, [x, y + 0.92, z], [x, y + 1.08, z], 0.13, { ...iron, thin: 0.85 }, 8); drum(b, [x, y + 1.08, z], [x, y + 1.2, z], 0.11, { ...iron, thin: 0.15 }, 8); } // prettier-ignore
      }
    }
    if (on(only, 'homes')) {
      // tents of banners, sewn together as they came
      for (const [i, [x, z, a]] of dens(many, site).entries()) {
        const p = at(h, x, z, a);
        for (const d of [-1.3, 1.5])
          for (const s of [-1, 1]) stick(b, p(s * 1.25, -0.2, d), p(-s * 0.12, 2.35, d), 0.032);
        stick(b, p(0, 2.2, -1.6), p(0, 2.22, 1.8), 0.035);
        for (const s of [-1, 1])
          for (let j = 0; j < 4; j++)
            for (let k = 0; k < 2; k++) {
              const d0 = -1.4 + j * 0.76,
                q = (e, d) => p(s * 1.3 * e, 2.22 * (1 - e) + 0.03 - 0.1 * sin(e * PI), d);
              sheet(b, [q(k / 2, d0), q(k / 2, d0 + 0.76), q((k + 1) / 2, d0 + 0.76), q((k + 1) / 2, d0)], rag([3, 1, 13, 4, 8, 5, 13][round(chance(i * 9 + j, k + (s > 0 ? 20 : 30)) * 6)], { seed: chance(j, k) })); // prettier-ignore
            }
        bed(b, p);
      }
    }
    if (on(only, 'standard')) {
      // in the middle of it all what they found of the two standards, on one pole, over a heap of helmets
      const X = -2.6, Z = 8.4, y = h(X, Z); // prettier-ignore
      for (let i = 0; i < 26; i++) {
        const lay = i < 13 ? 0 : i < 21 ? 1 : 2,
          a = i * 2.4,
          r = [0.85, 0.5, 0.15][lay],
          q = [X + sin(a) * r, y + 0.02 + lay * 0.23, Z + cos(a) * r];
        drum(b, q, [q[0], q[1] + 0.15, q[2]], 0.155, { ...iron, thin: 0.9, seed: chance(i, 16) }, 8);
        drum(
          b,
          [q[0], q[1] + 0.15, q[2]],
          [q[0], q[1] + 0.27, q[2]],
          0.135,
          { ...iron, thin: 0.2, seed: chance(i, 16) },
          8,
        );
      }
      drum(b, [X, y - 0.3, Z], [X, y + 5.2, Z], 0.07, { mat: WOOD, thin: 0.7 }, 6);
      stick(b, [X - 1.15, y + 4.7, Z], [X + 1.15, y + 4.75, Z], 0.035);
      for (const [s, dye] of [[-1, 3], [1, 4]]) for (let k = 0; k < 4; k++) sheet(b, [[X + s * 0.06, y + 4.68 - k * 0.6, Z + 0.05 * (k % 2)], [X + s * 1.05, y + 4.7 - k * 0.6, Z + 0.05 * (k % 2)], [X + s * (1.05 - 0.04 * k - (k === 3 ? 0.3 : 0)), y + 4.1 - k * 0.6, Z + 0.05 * ((k + 1) % 2)], [X + s * 0.06, y + 4.08 - k * 0.6, Z + 0.05 * ((k + 1) % 2)]], rag(dye, { seed: 0.2 })); // prettier-ignore
    }
  },

  // Nobody here has spoken for years. What there is to say is tied into cords, and the cords run from one mast to a ring of stones they raised themselves.
  cords(b, { many = 8, only = null, site = 0 }, h) {
    if (on(only, 'fire')) {
      fire(b, h, 0.55, 9);
    }
    if (on(only, 'web')) {
      const n = 26,
        X = 0,
        Z = -5.2,
        y = h(X, Z),
        top = [X, y + 8.2, Z];
      drum(b, [X, y - 0.4, Z], top, 0.13, { mat: WOOD, thin: 0.6 }, 8);
      for (const v of [7.4, 7.7, 8.0])
        drum(b, [X, y + v, Z], [X, y + v + 0.12, Z], 0.17, { ...reed, seed: v % 1 }, 8);
      round_(n, EDGE, GAPS, (x, z, a, i) => {
        const tall = 1.7 + 1.3 * chance(i, 1),
          g = h(x, z);
        put(b, x, g, z, a + 0.3 * (chance(i, 2) - 0.5)).block(0, -0.3, 0, 0.95 + 0.4 * chance(i, 3), tall + 0.3, 0.38, { mat: STONE, course: -1, tx: 0.62 + 0.2 * chance(i, 4), tz: 0.7, roll: 0.09 * (chance(i, 5) - 0.5), pitch: 0.08 * (chance(i, 6) - 0.5), seed: chance(i, 7) }); // prettier-ignore
        // a cord hangs between them in a bow; every day is a knot, and the days that mattered have a rag in them
        const to = [x * 0.985, g + tall * 0.86, z * 0.985],
          N = 14,
          p = k => [0, 1, 2].map(q => top[q] + (to[q] - top[q]) * k - (q === 1 ? 2.3 * sin(k * PI) : 0));
        for (let j = 0; j < N; j++) {
          stick(b, p(j / N), p((j + 1) / N), 0.013, { ...reed, thin: 1 });
          const q = p((j + 0.5) / N);
          if (chance(i * 20 + j, 8) < 0.75)
            b.block(q[0], q[1] - 0.035, q[2], 0.07, 0.07, 0.07, { ...reed, yaw: j });
          if (j > 1 && chance(i * 20 + j, 9) < 0.42) {
            const l = 0.3 + 0.45 * chance(i * 20 + j, 10),
              c = cos(a) * 0.055,
              s = sin(a) * 0.055;
            sheet(b, [[q[0] - c, q[1], q[2] + s], [q[0] + c, q[1], q[2] - s], [q[0] + c * 0.7, q[1] - l, q[2] - s * 0.7], [q[0] - c * 0.8, q[1] - l * 0.9, q[2] + s * 0.8]], rag(chance(i * 20 + j, 11) < 0.12 ? 4 : 5, { seed: 0.9 })); // prettier-ignore
          }
        }
        drum(
          b,
          [x * 0.985, g + tall * 0.83, z * 0.985],
          [x * 0.985, g + tall * 0.9, z * 0.985],
          0.05,
          { ...reed },
          6,
        );
      });
    }
    if (on(only, 'homes')) {
      // low round houses of turf, all alike and all open to where the sun comes up
      for (const [i, [x, z]] of dens(many, site).entries()) {
        const p = at(h, x, z, atan2(-x, -z) + PI);
        for (const [r0, r1, v, t] of [[1.95, 1.8, -0.25, 0.85], [1.8, 1.3, 0.6, 0.55], [1.3, 0.45, 1.15, 0.38]]) b.pillar(...p(0, v, 0.55), r0, r1, t, { mat: v < 0 ? STONE : THATCH, seed: 0.35 + 0.03 * i, course: v < 0 ? 0.4 : 0 }); // prettier-ignore
        b.block(...p(0, -0.05, -1.25), 0.95, 1.3, 0.5, { mat: BURNT, ...no, yaw: atan2(-x, -z), tx: 0.8 });
        for (const s of [-1, 1]) b.block(...p(s * 0.62, -0.15, -1.35), 0.27, 1.5, 0.4, { mat: STONE, ...no, course: -1, yaw: atan2(-x, -z), tx: 0.85, seed: 0.2 }); // prettier-ignore
        b.block(...p(0, 1.3, -1.35), 1.7, 0.24, 0.45, {
          mat: STONE,
          ...no,
          course: -1,
          yaw: atan2(-x, -z),
          seed: 0.6,
        });
      }
    }
    if (on(only, 'path')) {
      // small white stones, laid in a line that goes round and round and comes to the fire: they walk along it, and there is no hurry
      for (let i = 0; i < 230; i++) {
        const a = 0.4 + 0.27 * Math.sqrt(i * 14),
          r = 1.9 + (a - 0.4) * 0.36;
        if (r > 7.6) break;
        const x = sin(a) * r,
          z = cos(a) * r;
        b.block(x, h(x, z) - 0.03, z, 0.17 + 0.07 * chance(i, 12), 0.11, 0.14, {
          ...pale,
          yaw: i,
          tx: 0.7,
          tz: 0.7,
          seed: 0.95,
        });
      }
    }
  },

  // The fire was lit by somebody's great-grandmother and has been carried from camp to camp ever since. It has the best house; they live round it.
  embers(b, { many = 8, only = null, site = 0 }, h) {
    const y = h(0, 0),
      c = { mat: EARTH };
    if (on(only, 'fire')) {
      // a hearth of clay as high as two men, with four mouths
      b.pillar(0, y - 0.3, 0, 2.15, 1.95, 0.75, c);
      for (let i = 0; i < 4; i++) {
        const a = i * (PI / 2) + 0.4,
          p = at(() => y, sin(a) * 1.02, cos(a) * 1.02, a);
        b.block(...p(0, 0.42, -0.35), 0.7, 0.75, 0.7, { mat: GLOW, ...no, yaw: a });
        for (let j = 0; j < 4; j++)
          stick(b, p(-0.24 + 0.16 * j, 0.5 + 0.06 * (j % 2), 0.45), p(0.1 * (j - 1.5), 0.72, -0.1), 0.055, {
            mat: BURNT,
            ...no,
          });
        for (const s of [-1, 1])
          b.block(...p(s * 0.62, 0.4, 0), 0.55, 1.0, 0.75, { ...c, yaw: a + s * 0.42, tx: 0.85 });
        b.block(...p(0, 1.12, 0.02), 1.25, 0.42, 0.72, { ...c, ...no, yaw: a, tx: 0.8, tz: 0.8 });
        // hands, pressed into it while it was wet
        for (let j = 0; j < 3; j++)
          b.block(...p(0.4 * (j - 1), 0.12, 0.98 - 0.02 * j), 0.13, 0.17, 0.03, {
            mat: DAUB,
            ...no,
            yaw: a,
            seed: 0.9,
          });
      }
      b.pillar(0, y + 1.42, 0, 1.12, 0.62, 0.95, { ...c });
      b.pillar(0, y + 2.35, 0, 0.62, 0.42, 0.95, { ...c });
      b.block(0, y + 3.24, 0, 0.55, 0.14, 0.55, { mat: GLOW, ...no });
    }
    if (on(only, 'edge')) {
      // all the wood it will want this winter, stacked round them like a wall
      round_(58, EDGE, GAPS, (x, z, a, i) => {
        const p = at(h, x, z, a),
          tall = 3 + Math.floor(4.4 * (0.5 + 0.5 * sin(i * 0.37 + 1)) + 2 * chance(i, 1)),
          W = (2 * PI * EDGE) / 58;
        for (let k = 0; k < tall; k++)
          for (let j = 0; j < 5; j++) {
            const u = -W / 2 + (W * (j + 0.5 + 0.5 * (k % 2) + 0.2 * (chance(k * 11 + j, i) - 0.5))) / 5,
              v = 0.09 + 0.2 * k,
              r = 0.095 + 0.035 * chance(i * 9 + j, k),
              far = [-0.5 - 0.12 * chance(k * 7 + j, i), 0.5 + 0.12 * chance(k * 5 + j, i)];
            drum(
              b,
              p(u, v, far[0]),
              p(u, v, far[1]),
              r,
              { ...w, seed: chance(i * 40 + k * 5 + j, 2), course: chance(i, 3) > 0.6 ? 1 : 0 },
              7,
            );
            // where the axe went through it is pale
            drum(
              b,
              p(u, v, far[1]),
              p(u, v, far[1] + 0.012),
              r * 0.86,
              { ...pale, seed: 0.3 + 0.6 * chance(i * 3 + j, k) },
              7,
            );
          }
        b.block(...p(0, -0.1, 0), W - 0.5, 0.05 + 0.2 * tall, 0.4, { mat: BURNT, yaw: a });
        if (i % 5 === 2) {
          // a bowl of it on a post
          const q = p(0.2, 0, -1.3);
          drum(b, [q[0], q[1] - 0.3, q[2]], [q[0], q[1] + 1.65, q[2]], 0.06, { mat: WOOD }, 6);
          drum(b, [q[0], q[1] + 1.62, q[2]], [q[0], q[1] + 1.82, q[2]], 0.12, { ...c, ...no, thin: 1.8 }, 8);
          b.block(q[0], q[1] + 1.76, q[2], 0.26, 0.13, 0.26, { mat: GLOW, ...no, yaw: 0.6 });
        }
      });
    }
    if (on(only, 'homes')) {
      // houses of the same clay, built up by hand in rings, dried, and then fired whole from the inside, so that each is one great pot. Soot at the smoke hole.
      for (const [i, [x, z, a]] of dens(many, site).entries()) {
        const p = at(h, x, z, a),
          big = 0.92 + 0.2 * chance(i, 21),
          rows = [[1.75, -0.2], [1.86, 0.45], [1.78, 0.95], [1.55, 1.42], [1.18, 1.82], [0.72, 2.12], [0.4, 2.32], [0.36, 2.55], [0.44, 2.75]], // prettier-ignore
          n = 14,
          g = (k, j) => {
            const t = ((k + 0.5) / n) * 2 * PI + PI,
              r = rows[j][0] * big * (1 + 0.035 * sin(k * 2.3 + j * 1.7 + i)); // thumbs, not a wheel
            return p(sin(t) * r, rows[j][1] * big, 0.45 + cos(t) * r);
          };
        for (let j = 0; j < rows.length - 1; j++)
          for (let k = 0; k < n; k++) {
            if (j < 2 && k === n - 1) continue; // the door
            b.hex([g(k, j), g(k + 1, j), g(k + 1, j + 1), g(k, j + 1)].flatMap((q, _, l) => (_ ? [] : [...l, ...l.map(([X, Y, Z]) => [X + (p(0, 0, 0.45)[0] - X) * 0.09, Y, Z + (p(0, 0, 0.45)[2] - Z) * 0.09])])), { mat: j > 5 ? BURNT : EARTH, seed: 0.25 + 0.1 * chance(i, j), solid: j < 4 }); // prettier-ignore
          }
        // the ridges between the rings, scratched with a comb, and a lip round the door
        for (const j of [1, 3, 5]) for (let k = 0; k < n; k++) if (j > 1 || k !== n - 1) stick(b, g(k, j), g(k + 1, j), 0.045, { ...c, seed: 0.6 }); // prettier-ignore
        stick(b, g(n - 1, 0), g(n - 1, 2), 0.09, { ...c, seed: 0.5 });
        stick(b, g(n, 0), g(n, 2), 0.09, { ...c, seed: 0.5 });
        stick(b, g(n - 1, 2), g(n, 2), 0.1, { ...c, seed: 0.5 });
        // a light of their own inside, taken from the hearth
        const f = p(0, 0, 0.55);
        drum(b, [f[0], f[1] - 0.02, f[2]], [f[0], f[1] + 0.2, f[2]], 0.22, { ...c, ...no, thin: 1.4 }, 8);
        drum(
          b,
          [f[0], f[1] + 0.15, f[2]],
          [f[0], f[1] + 0.5, f[2]],
          0.18,
          { mat: GLOW, ...no, thin: 0.15 },
          6,
        );
        b.block(...p(0.75, -0.02, 0.9), 0.7, 0.14, 1.6, { ...reed, yaw: a });
      }
    }
    if (on(only, 'work')) {
      // what it travels in: a pot slung from a pole on two forks
      for (const u of [-1.2, 1.2]) for (const s of [-1, 1]) stick(b, [6.6 + u + s * 0.3, h(6.6, 4.4) - 0.1, 4.4], [6.6 + u - s * 0.06, h(6.6, 4.4) + 1.2, 4.4], 0.035); // prettier-ignore
      stick(b, [4.9, h(6.6, 4.4) + 1.12, 4.4], [8.3, h(6.6, 4.4) + 1.12, 4.4], 0.045);
      drum(
        b,
        [6.6, h(6.6, 4.4) + 0.35, 4.4],
        [6.6, h(6.6, 4.4) + 0.75, 4.4],
        0.24,
        { ...c, ...no, thin: 1.15 },
        8,
      );
      for (const s of [-1, 1])
        stick(b, [6.6 + s * 0.25, h(6.6, 4.4) + 0.72, 4.4], [6.6, h(6.6, 4.4) + 1.12, 4.4], 0.012, reed);
    }
  },
};

// ---------------------------------------------------------------- put together from what happened to them
// How things look that somebody may have on their mind: [shape, dye of homes.js, how long in metres]. This describes the world and offers no choice: a thing that
// is not here is wrapped in cloth, and nobody can see what it is.
const LOOK = {
  carrots: ['root', 11, 0.5], onions: ['ball', 14, 0.2], cabbages: ['ball', 2, 0.32], bread: ['ball', 0, 0.3], eggs: ['ball', 5, 0.14], honey: ['ball', 14, 0.26], salt: ['ball', 5, 0.24], fish: ['fish', 12, 0.5],
  'a wolf': ['skull', 5, 0.4], 'a bear': ['skull', 5, 0.55], 'a cow': ['skull', 5, 0.55], 'a stag': ['skull', 5, 0.45], 'a boar': ['skull', 5, 0.45], 'a raven': ['feather', 15, 0.4], 'a spider': ['web', 5, 0.6], bees: ['ball', 14, 0.4],
  'a key': ['key', 8, 0.35], fire: ['bowl', 11, 0.25], 'a bell': ['bell', 8, 0.35], battle: ['shield', 3, 0.5],
  acorns: ['ball', 12, 0.16], eels: ['fish', 15, 0.55], hazelnuts: ['ball', 12, 0.16], snails: ['ball', 5, 0.18], mushrooms: ['ball', 0, 0.26], turnips: ['root', 5, 0.4], 'bitter roots': ['root', 12, 0.45], frogs: ['bundle', 2, 0.2], nettles: ['bundle', 2, 0.4], 'salt fish': ['fish', 5, 0.5],
  'the wolf': ['skull', 5, 0.4], 'the bear': ['skull', 5, 0.55], 'the stag': ['skull', 5, 0.45], 'the raven': ['feather', 15, 0.4], 'an owl': ['feather', 12, 0.45], 'a white goose': ['feather', 5, 0.5], 'a heron': ['feather', 8, 0.55], 'a crane': ['feather', 8, 0.6], 'a jackdaw': ['feather', 15, 0.35], 'a hare': ['skull', 5, 0.22], 'a horse': ['skull', 5, 0.65], 'a one-horned goat': ['skull', 5, 0.4], 'a stray dog': ['skull', 5, 0.32], 'a blind fox': ['skull', 5, 0.28], 'an adder': ['fish', 15, 0.7], 'an old pike': ['fish', 8, 0.8],
  'a horn': ['skull', 5, 0.3], 'a long chain': ['key', 8, 0.6], 'an iron helmet': ['bell', 8, 0.32], 'a tin crown': ['bell', 8, 0.24], 'an iron trap': ['key', 8, 0.5], 'a rusty nail': ['key', 12, 0.3], gold: ['ball', 14, 0.18], amber: ['ball', 14, 0.2], silver: ['ball', 8, 0.18], copper: ['ball', 11, 0.2], 'red ochre': ['ball', 11, 0.3], 'blue clay': ['ball', 10, 0.32], salt_: ['ball', 5, 0.24],
  // nobody can hang these up
  lightning: null, 'the echo': null, 'a light over the marsh': null, 'a falling star': null, 'smoke with no fire': null, 'the fog': null, 'a humming under the ground': null, 'the wind in a hollow tree': null, 'the first frost': null, 'a red moon': null, 'a dream they all had': null, 'a voice in the water': null, 'their own shadows': null, silence: null, 'an empty road': null, 'a falling tree': null, 'bad water': null, 'thin ice': null, 'the fever': null, 'the cold': null, 'a rockfall': null, 'the river': null, sleep: null, light: null, company: null, 'clean water': null, 'the battle': null, soldiers: null, 'the sickness': null, 'a debt': null, robbers: null,
  'the water': null, riders: null, 'a voice': null, days: null, 'the dead': null, firewood: null, 'a hole': null, stone: null, reeds: null,
} // prettier-ignore
export const looks = thing => LOOK[thing] ?? ['bundle', 5, 0.3];
const HELD = thing => LOOK[thing] !== null && LOOK[thing]?.[0] !== 'shield';
// One of it, hung from (x, y, z), turned to face `a`; k: how large. i: which one, so that no two are alike.
export function token(b, thing, [x, y, z], a = 0, i = 0, k = 1) {
  const [shape, dye, size] = looks(thing),
    L = size * k * (0.8 + 0.4 * chance(i, 40)),
    m = rag(dye, { seed: chance(i, 41) }),
    q = (u, v, d) => [x + cos(a) * u + sin(a) * d, y + v, z - sin(a) * u + cos(a) * d];
  if (shape === 'root') {
    drum(b, q(0, 0, 0), q(0.03 * k * sin(i), -L, 0), 0.075 * k, { ...m, thin: 0.12 }, 7);
    for (let j = 0; j < 4; j++) stick(b, q(0, 0, 0), q(0.09 * k * sin(j * 1.6 + i), 0.17 * k, 0.09 * k * cos(j * 1.6 + i)), 0.013 * k, rag(2)); // prettier-ignore
  } else if (shape === 'skull') {
    drum(b, q(0, 0, -0.06 * k), q(0, -0.12 * k, 0.08 * k), 0.12 * k, { ...pale, seed: 0.9 }, 7);
    drum(
      b,
      q(0, -0.09 * k, 0.05 * k),
      q(0, -L * 0.75, 0.2 * k),
      0.085 * k,
      { ...pale, seed: 0.8, thin: 0.55 },
      6,
    );
    for (const s of [-1, 1]) drum(b, q(s * 0.055 * k, -0.07 * k, 0.1 * k), q(s * 0.06 * k, -0.075 * k, 0.15 * k), 0.028 * k, { mat: BURNT, ...no }, 5); // prettier-ignore
  } else if (shape === 'fish') {
    drum(b, q(0, 0, 0), q(0, -L * 0.45, 0), 0.03 * k, { ...m, thin: 2.6 }, 6);
    drum(b, q(0, -L * 0.45, 0), q(0, -L, 0), 0.078 * k, { ...m, thin: 0.3 }, 6);
    sheet(b, [q(-0.09 * k, 0.09 * k, 0), q(0.09 * k, 0.09 * k, 0), q(0.015, 0, 0), q(-0.015, 0, 0)], m);
  } else if (shape === 'web') {
    for (let j = 0; j < 8; j++)
      stick(b, q(0, 0, 0), q(sin(j * 0.785) * L, cos(j * 0.785) * L, 0), 0.008, reed);
    for (let r = 1; r < 5; r++) for (let j = 0; j < 8; j++) stick(b, q(sin(j * 0.785) * L * r * 0.22, cos(j * 0.785) * L * r * 0.22, 0), q(sin(j * 0.785 + 0.785) * L * r * 0.22, cos(j * 0.785 + 0.785) * L * r * 0.22, 0), 0.006, reed); // prettier-ignore
  } else if (shape === 'key') {
    stick(b, q(0, 0, 0), q(0, -L, 0), 0.018 * k, iron);
    for (let j = 0; j < 6; j++) stick(b, q(0.07 * k * sin(j * 1.047), 0.07 * k + 0.07 * k * cos(j * 1.047), 0), q(0.07 * k * sin(j * 1.047 + 1.047), 0.07 * k + 0.07 * k * cos(j * 1.047 + 1.047), 0), 0.014 * k, iron); // prettier-ignore
    stick(b, q(0, -L * 0.9, 0), q(0.09 * k, -L * 0.9, 0), 0.02 * k, iron);
  } else if (shape === 'feather') {
    for (let j = -1; j < 2; j++) sheet(b, [q(j * 0.05, 0, 0), q(j * 0.05 + 0.02, 0, 0), q(j * 0.11 + 0.05, -L * 0.7, 0), q(j * 0.12 - 0.01, -L, 0)], m); // prettier-ignore
  } else if (shape === 'bell') drum(b, q(0, 0, 0), q(0, -L * 0.8, 0), 0.07 * k, { ...iron, thin: 1.9 }, 8);
  else if (shape === 'bowl') {
    drum(b, q(0, -0.1, 0), q(0, 0, 0), 0.07 * k, { mat: EARTH, ...no, thin: 1.7 }, 8);
    drum(b, q(0, -0.03, 0), q(0, 0.2, 0), 0.07 * k, { mat: GLOW, ...no, thin: 0.15 }, 6);
  } else if (shape === 'shield') {
    drum(b, q(0, 0, 0), q(0, 0, 0.05), 0.42 * k, m, 10);
    drum(b, q(0, 0, 0.05), q(0, 0, 0.12), 0.1 * k, { ...iron, thin: 0.5 }, 8);
  } else {
    drum(b, q(0, 0.02, 0), q(0, -L * 0.35, 0), 0.03 * k + L * 0.12, { ...m, thin: 2 }, 7);
    drum(b, q(0, -L * 0.35, 0), q(0, -L * 0.9, 0), 0.06 * k + L * 0.24, { ...m, thin: 0.5 }, 7);
    if (shape === 'bundle') drum(b, q(0, -0.03, 0), q(0, 0.02, 0), 0.05 * k + L * 0.12, reed, 7);
  }
}
// What a camp is made of, out of what its people share (lived.js: shared) and what is to be had there. all: every mark of every one of them. land as for style().
// Every line is a reason, and none of them asks what the thing is, but for fire, which has to be somewhere anyway. Comes back as
//   { edge, homes, fire, more: [parts], hang, about, out, gait, up, why: { part: [events] } }
//   edge: 'stakes' ...: whose way of closing off a camp it is like, or 'hoard', or null. hang: what is hung up where they sit; out: it hangs outside, to keep it off.
export function parts({ first, also = [] }, all = [], land = {}) {
  const { water = null, field = null, stone = 0 } = land,
    list = [first, ...also],
    why = {},
    say = (part, m) => void (why[part] = m.from.slice(0, 3)),
    find = f => list.find(f) ?? null,
    // whatever came for them where they lay is what they shut out
    came = find(m => m.fear > 0.28 && m.came),
    lacks = find(m => m.feel === 'craving'),
    counts = find(m => m.did === 'counted'),
    lost = find(m => m.grief > 0.3),
    dear = first.feel === 'longing' || first.feel === 'awe',
    lay = [...list, ...all].find(m => m.way === 'slept'),
    legs = list.find(m => DID[m.did]?.gait),
    // they build with what lies about
    near = field !== null && field < 400 ? 'fallen' : water !== null && water < 60 ? 'reeds' : stone > 0.6 ? 'cords' : null,
    o = { edge: null, homes: null, fire: null, more: [], hang: null, about: first.about, out: false, gait: legs ? DID[legs.did].gait : null }; // prettier-ignore
  if (came) (o.edge = near === 'fallen' ? 'fallen' : 'stakes'), say('edge', came);
  else if (lacks) (o.edge = lacks.about === 'firewood' ? 'embers' : 'hoard'), (o.hoard = lacks.about), say('edge', lacks);
  else if (near === 'fallen') o.edge = 'fallen';
  else if (near === 'reeds') o.edge = 'reeds';
  if (counts) o.more.push('web'), say('web', counts);
  if (came) o.more.push('tower');
  if (lost) o.more.push(near === 'fallen' ? 'graves' : near === 'reeds' ? 'boats' : 'names'), say('names', lost);
  if (near === 'fallen' && lost) o.more.push('standard');
  o.homes = { 'a hole': 'stakes', earth: 'stakes', reeds: 'reeds', 'a boat': 'reeds', banners: 'fallen', cloth: 'fallen', stone: 'cords', 'a cave': 'cords', 'an oven': 'embers', clay: 'embers' }[lay?.about] ?? near ?? 'stakes'; // prettier-ignore
  if (lay) say('homes', lay);
  o.fire = dear && first.about === 'fire' ? 'embers' : o.homes === 'reeds' ? 'reeds' : first.did === 'kept quiet' || came ? 'cords' : 'fallen'; // small, where nobody is to see it
  if (first.about !== 'fire' && HELD(first.about)) (o.hang = first.about), (o.out = first.feel === 'fear'), say('hang', first);
  if (legs) say('gait', legs);
  return { ...o, why };
} // prettier-ignore
// Draws that. names: how many dead of theirs there are.
export function built(b, o, { many = 8, shore = null, names = 5, site = 0 } = {}, h) {
  const part = (of, ...only) => camps[of](b, { many, shore, only, site }, h);
  part(o.fire, 'fire');
  if (camps[o.homes]) part(o.homes, 'homes');
  if (camps[o.edge]) part(o.edge, 'edge');
  if (o.more.includes('web')) part('cords', 'web', 'path');
  if (o.more.includes('tower')) part('stakes', 'tower', 'work');
  if (o.more.includes('graves')) part('fallen', 'graves');
  if (o.more.includes('standard')) part('fallen', 'standard');
  if (o.more.includes('boats')) part('reeds', 'boats', 'work');
  if (o.edge === 'hoard')
    // what they were without they now have more of than they will ever need, in heaps under straw, all the way round
    round_(30, EDGE, GAPS, (x, z, a, i) => {
      const y = h(x, z),
        tall = 1.0 + 0.7 * chance(i, 42);
      b.pillar(x, y - 0.25, z, 1.5 + 0.3 * chance(i, 43), 0.35, tall + 0.25, { mat: THATCH, seed: chance(i, 44) });
      drum(b, [x, y + tall - 0.05, z], [x, y + tall + 0.4, z], 0.16, { ...reed, thin: 0.5 }, 7);
      for (let j = 0; j < 9; j++) {
        const t = a + PI + (j - 4) * 0.27,
          r = 1.55 + 0.25 * chance(i * 10 + j, 45);
        token(b, o.hoard, [x + sin(t) * r, y + 0.12 + 0.1 * (j % 2), z + cos(t) * r], t, i * 10 + j, 0.8);
      }
    }); // prettier-ignore
  if (o.more.includes('names'))
    // a post for each of them, and on it something they wore
    for (let i = 0; i < names; i++) {
      const [x, z] = [-15.5 + 1.1 * i + 0.4 * chance(i, 46), -7 - 1.6 * chance(i, 47)],
        y = h(x, z),
        t = 1.5 + 0.5 * chance(i, 48);
      drum(b, [x, y - 0.3, z], [x + 0.1, y + t, z], 0.055, w, 6);
      stick(b, [x - 0.35, y + t - 0.25, z], [x + 0.4, y + t - 0.2, z], 0.03, w);
      sheet(b, [[x - 0.3, y + t - 0.24, z + 0.03], [x + 0.35, y + t - 0.2, z + 0.03], [x + 0.3, y + 0.55, z + 0.08], [x - 0.24, y + 0.65, z + 0.08]], rag(Math.floor(16 * chance(i, 49)))); // prettier-ignore
    }
  if (!o.hang) return;
  if (o.out)
    // it is not spoken of; but it is shown to itself, all round and facing out, so that it goes away
    return void round_(26, EDGE + 1.3, GAPS, (x, z, a, i) => {
      const y = h(x, z),
        t = 1.9 + 0.8 * chance(i, 50);
      drum(b, [x, y - 0.3, z], [x + 0.15 * (chance(i, 51) - 0.5), y + t, z], 0.045, w, 6);
      token(b, o.hang, [x + sin(a) * 0.08, y + t + 0.05, z + cos(a) * 0.08], a, i, 1.25);
    });
  // on lines between crooked poles, over their heads where they sit
  const P = Array.from({ length: 9 }, (_, i) => {
    const a = 0.75 + (i / 9) * 2 * PI,
      r = 7 + 0.7 * chance(i, 52);
    return [sin(a) * r, cos(a) * r, 2.6 + 0.7 * chance(i, 53)];
  });
  P.forEach(([x, z, t], i) => {
    const y = h(x, z),
      [X, Z, T] = P[(i + 1) % 9],
      Y = h(X, Z);
    drum(b, [x, y - 0.3, z], [x + 0.2 * (chance(i, 54) - 0.5), y + t, z], 0.06, w, 6);
    token(b, o.hang, [x, y + t + 0.1, z], atan2(x, z), i, 1.8);
    if (i === 8) return; // the way in
    const line = k => [x + (X - x) * k, y + t + (Y + T - y - t) * k - 0.45 * sin(k * PI), z + (Z - z) * k];
    for (let j = 0; j < 8; j++) {
      stick(b, line(j / 8), line((j + 1) / 8), 0.012, reed);
      if (j) token(b, o.hang, line(j / 8), atan2(x, z), i * 9 + j, 0.75);
    }
  });
}

// What a people has settled (folkways.js), as far as it can be seen from outside: o: { dead, strangers, lead, of: the thing it goes by, kept: how many, finds }.
// Each stands outside the ring where they sit and sleep, on a side of its own.
export function customs(b, { dead, strangers, lead, have, of, kept = 0, finds = [], gone = 3, badge, rose, fights, rite, known, days, daysOf }, h) {
  const spot = (a, r) => [sin(a) * r, cos(a) * r],
    n = max(1, Math.min(5, gone));
  if (dead === 'trees')
    // between four trunks, as high as anybody can climb
    for (let i = 0; i < n; i++) {
      const [x, z] = spot(1.15 + 0.32 * i, 19 + 1.5 * chance(i, 71)),
        y = h(x, z),
        t = 3.3 + 0.8 * chance(i, 72);
      for (const [u, v] of [[-0.8, -0.35], [0.8, -0.35], [-0.8, 0.35], [0.8, 0.35]]) drum(b, [x + u, y - 0.3, z + v], [x + 0.9 * u, y + t, z + 0.9 * v], 0.07, w, 6); // prettier-ignore
      b.block(x, y + t, z, 2, 0.1, 0.9, { ...w });
      drum(b, [x - 0.85, y + t + 0.25, z], [x + 0.85, y + t + 0.25, z], 0.24, { ...rag(Math.floor(16 * chance(i, 73))), thin: 0.8 }, 8); // somebody in a cloth
    }
  else if (dead === 'buries' || dead === 'named' || dead === 'does')
    for (let i = 0; i < n; i++) {
      const [x, z] = spot(1.2 + 0.17 * i, 18.5 + 0.6 * chance(i, 71)),
        y = h(x, z);
      b.block(x, y - 0.1, z, 0.9, 0.34, 2, { mat: EARTH, yaw: 1.2, ...no });
      drum(b, [x + 0.9, y - 0.2, z + 0.3], [x + 0.9, y + 0.9, z + 0.3], 0.05, w, 5);
      if (HELD(of)) token(b, of, [x + 0.9, y + 0.95, z + 0.3], 1.2, i, 0.8);
    }
  else if (dead === 'burns') {
    const [x, z] = spot(1.35, 20),
      y = h(x, z);
    b.block(x, y - 0.06, z, 3.4, 0.16, 2.4, { mat: BURNT, ...no });
    for (let i = 0; i < 9; i++) stick(b, [x - 1.4 + 0.35 * i, y + 0.05, z - 1], [x - 1.3 + 0.33 * i, y + 0.25 * chance(i, 71), z + 1], 0.07, { mat: BURNT, ...no }); // prettier-ignore
  } else if (dead === 'seat')
    for (let i = 0; i < Math.min(3, n); i++) {
      // a place by the fire where nobody sits, with a bowl before it
      const [x, z] = spot(3.6 + 0.5 * i, 5.4),
        y = h(x, z);
      b.block(x, y - 0.05, z, 0.7, 0.42, 0.45, { ...w, yaw: 3.6 + 0.5 * i });
      sheet(b, [[x - 0.35, y + 0.4, z - 0.2], [x + 0.35, y + 0.4, z - 0.2], [x + 0.35, y + 0.4, z + 0.2], [x - 0.35, y + 0.4, z + 0.2]], rag(i * 5)); // prettier-ignore
      drum(b, [x * 0.86, y, z * 0.86], [x * 0.86, y + 0.12, z * 0.86], 0.13, { mat: EARTH, ...no }, 8);
    }
  else if (dead === 'carries' || dead === 'works')
    for (let i = 0; i < n + 1; i++) {
      // bundles of bones on a pole, ready to be taken along
      const [x, z] = spot(1.25 + 0.06 * i, 13.5);
      if (!i) for (const s of [0, 5]) drum(b, [...spot(1.2 + 0.075 * s, 13.5)].flatMap((v, k) => (k ? [h(...spot(1.2 + 0.075 * s, 13.5)) - 0.3, v] : [v])), [...spot(1.2 + 0.075 * s, 13.5)].flatMap((v, k) => (k ? [h(...spot(1.2 + 0.075 * s, 13.5)) + 1.9, v] : [v])), 0.06, w, 6); // prettier-ignore
      for (let j = 0; j < 6; j++) stick(b, [x + 0.04 * j, h(x, z) + 1.85, z], [x + 0.04 * j + 0.03, h(x, z) + 1.25 + 0.2 * chance(i * 7 + j, 71), z + 0.05], 0.022, pale); // prettier-ignore
    }
  if (strangers === 'silent') {
    // the stone where things are laid out, for whoever comes when nobody is there
    const [x, z] = spot(5.2, 30),
      y = h(x, z);
    b.block(x, y - 0.3, z, 2.1, 0.95, 1.2, { mat: STONE, yaw: 0.4 });
    finds.slice(0, 3).forEach((t, i) => token(b, t, [x - 0.6 + 0.6 * i, y + 0.95, z], 0.4, i, 0.8));
  } else if (strangers === 'toll' || strangers === 'must' || strangers === 'asks') {
    // two posts and something across, where one has to come in
    const P = [-1.5, 1.5].map(s => [sin(GAPS[0][0]) * 27 + s * cos(GAPS[0][0]), cos(GAPS[0][0]) * 27 - s * sin(GAPS[0][0])]);
    for (const [x, z] of P) drum(b, [x, h(x, z) - 0.3, z], [x, h(x, z) + 2.4, z], 0.1, w, 7);
    const [[x, z], [X, Z]] = P;
    stick(b, [x, h(x, z) + (strangers === 'toll' ? 1 : 2.3), z], [X, h(X, Z) + (strangers === 'toll' ? 1 : 2.3), Z], 0.06, w);
    if (strangers !== 'toll' && HELD(of)) for (let i = 1; i < 5; i++) token(b, of, [x + ((X - x) * i) / 5, h(x, z) + 2.25, z + ((Z - z) * i) / 5], GAPS[0][0], i, 0.9); // prettier-ignore
  }
  if (lead === 'thing' && HELD(of)) {
    // what they ask stands by itself, higher than anybody, and the ground before it is worn
    const [x, z] = spot(0, -11.5),
      y = h(x, z);
    b.block(x, y - 0.1, z, 2.6, 0.45, 2.6, { mat: STONE, yaw: 0.5 });
    drum(b, [x, y, z], [x + 0.1, y + 3.1, z], 0.13, w, 8);
    token(b, of, [x + 0.1, y + 3.4, z], PI, 3, 2.6);
  } else if (lead === 'most' || lead === 'strongest' || lead === 'eldest') {
    const [x, z] = spot(PI, 6.2),
      y = h(x, z);
    b.block(x, y - 0.05, z, 1, 0.6, 0.6, { ...w });
    b.block(x, y + 0.5, z - 0.28, 1, 1.2, 0.12, { ...w });
  }
  if (rose) {
    // what was round their necks, cut through and nailed up where whoever comes in has to pass it, one above the other
    const g = GAPS[0][0] + 0.13,
      [x, z] = spot(g, 24),
      y = h(x, z);
    drum(b, [x, y - 0.4, z], [x + 0.08, y + 3.5, z], 0.14, w, 8);
    for (let i = 0; i < 11; i++) {
      const a = i * 2.1,
        Y = y + 0.9 + 0.23 * i,
        c = [x + sin(a) * 0.2, Y, z + cos(a) * 0.2],
        open = 0.9 + 0.5 * chance(i, 81),
        m = rose === 'a rope' ? reed : rose === 'gold' || rose === 'amber' ? { mat: STRAW, ...no } : iron;
      let p = null;
      for (let k = 0; k <= 7; k++) {
        const t = open / 2 + (k / 7) * (2 * PI - open),
          q = [c[0] + sin(a) * 0.1 + cos(a) * 0.14 * sin(t), Y - 0.14 * cos(t), c[2] + cos(a) * 0.1 - sin(a) * 0.14 * sin(t)];
        if (p) stick(b, p, q, 0.022, m);
        p = q;
      }
      if (i % 3 === 0) for (let k = 0; k < 5; k++) stick(b, [c[0] + sin(a) * 0.1, Y - 0.14 - 0.09 * k, c[2] + cos(a) * 0.1], [c[0] + sin(a) * 0.1 + 0.03 * (k % 2), Y - 0.2 - 0.09 * k, c[2] + cos(a) * 0.1 + 0.03 * ((k + 1) % 2)], 0.017, m); // prettier-ignore
    }
  }
  if (fights) {
    // a ring trodden bare, with a rope of stones round it, and posts wound with straw that have been hit for a long time
    const [x, z] = RING;
    b.block(x, h(x, z) - 0.09, z, 4.6, 0.12, 4.6, { mat: EARTH, yaw: 0.4, ...no });
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * 2 * PI,
        [X, Z] = [x + sin(a) * 2.7, z + cos(a) * 2.7];
      if (i !== 4) b.block(X, h(X, Z) - 0.1, Z, 0.34 + 0.2 * chance(i, 82), 0.24 + 0.16 * chance(i, 83), 0.3, { mat: STONE, yaw: 3 * chance(i, 84), ...no }); // prettier-ignore
    }
    POSTS.forEach(([X, Z], i) => {
      const y = h(X, Z);
      drum(b, [X, y - 0.4, Z], [X + 0.12 * (chance(i, 85) - 0.5), y + 1.75, Z], 0.11, w, 7);
      drum(b, [X, y + 0.95, Z], [X, y + 1.45, Z], 0.17, reed, 8);
      stick(b, [X - 0.5, y + 1.32, Z], [X + 0.5, y + 1.3 + 0.1 * chance(i, 86), Z], 0.045, w);
      if (i) b.block(X + 0.02, y + 1.72, Z, 0.24, 0.26, 0.24, { mat: IRON, tx: 0.7, tz: 0.7, ...no }); // somebody's helmet
    });
  }
  if (badge === 'colours')
    // the banners of both sides, on one pole each and leaning together, so that nobody can say which side this is
    for (const s of [-1, 1]) {
      const [x, z] = spot(3.95 + 0.05 * s, 11.3),
        [X, Z] = spot(3.95 - 0.03 * s, 11.6),
        y = h(x, z),
        u = cos(3.95),
        v = -sin(3.95);
      drum(b, [x, y - 0.3, z], [X, y + 3.9, Z], 0.05, w, 6);
      for (let k = 0; k < 4; k++) {
        const t = (0.16 + 0.24 * k) * s,
          low = [1.5, 2.1, 1.75, 2.4][(k + (s > 0 ? 2 : 0)) % 4];
        sheet(b, [[X + u * t, y + 3.75, Z + v * t], [X + u * (t + 0.22 * s), y + 3.72, Z + v * (t + 0.22 * s)], [X + u * (t + 0.2 * s) + 0.08, y + low, Z + v * (t + 0.2 * s) + 0.06], [X + u * t + 0.05, y + low - 0.12, Z + v * t + 0.06]], rag(s > 0 ? 3 : 9)); // prettier-ignore
      }
      stick(b, [X, y + 3.78, Z], [X + u * 1.2 * s, y + 3.74, Z + v * 1.2 * s], 0.03, w);
    }
  if (badge === 'pot')
    // fire carried out to the edge of the camp in baskets on poles, one beside each way in and one behind
    for (const a of [GAPS[0][0] - 0.16, GAPS[1][0] + 0.16, 5.35]) {
      const [x, z] = spot(a, 18.5),
        y = h(x, z);
      for (let k = 0; k < 3; k++) drum(b, [x + 0.42 * sin(k * 2.1), y - 0.3, z + 0.42 * cos(k * 2.1)], [x - 0.13 * sin(k * 2.1), y + 2.3, z - 0.13 * cos(k * 2.1)], 0.05, w, 6); // prettier-ignore
      for (let k = 0; k < 8; k++) stick(b, [x + 0.14 * sin(k * 0.785), y + 2.05, z + 0.14 * cos(k * 0.785)], [x + 0.32 * sin(k * 0.785), y + 2.62, z + 0.32 * cos(k * 0.785)], 0.022, { mat: BURNT, ...no }); // prettier-ignore
      b.block(x, y + 2.15, z, 0.36, 0.34, 0.36, { mat: GLOW, tx: 0.6, tz: 0.6, ...no });
    }
  if (rite === 'leap') {
    // the bed of embers they jump (gathering.js LEAP): stones on both sides, ash, and what still glows in it
    const [x, z] = spot(2.05, 6.7),
      along = (u, v) => [x + cos(2.05) * u + sin(2.05) * v, z - sin(2.05) * u + cos(2.05) * v];
    for (let i = 0; i < 10; i++) {
      const [X, Z] = along(i % 2 ? 0.36 : -0.36, -0.95 + 0.21 * i);
      b.block(X, h(X, Z) - 0.06, Z, 0.85, 0.12 + 0.04 * chance(i, 87), 0.6, { mat: BURNT, yaw: i, ...no });
    }
    for (let i = 0; i < 26; i++) {
      const [X, Z] = along(1.3 * chance(i, 89) - 0.65, 2 * chance(i, 90) - 1),
        s = 0.07 + 0.13 * chance(i, 91);
      b.block(X, h(X, Z) + 0.05, Z, s, 0.08, 0.6 * s + 0.05, { mat: GLOW, yaw: 3 * chance(i, 92), roll: 0.4 * chance(i, 93), ...no });
    }
    for (let i = 0; i < 14; i++) {
      const [X, Z] = along(i % 2 ? 0.95 : -0.95, -1.1 + 0.17 * i);
      b.block(X, h(X, Z) - 0.06, Z, 0.28, 0.2 + 0.1 * chance(i, 88), 0.26, { mat: STONE, yaw: 2 * i, ...no });
    }
  }
  services[known]?.(b, h); // what they do for a village
  daymarks[days]?.(b, h, HELD(daysOf) ? daysOf : null, token); // and what they do every day
  if (have === 'drowned' || have === 'lowest') return;
  // what they have found, kept where all can see it
  finds.slice(0, 3).forEach((t, i) => {
    const [x, z] = spot(4.35 + 0.1 * i, 12.4);
    b.block(x, h(x, z) - 0.05, z, 0.7, 0.4, 0.5, { ...w, yaw: 4.3 });
    token(b, t, [x, h(x, z) + 0.75, z], 4.3, i, 0.9);
  });
  // where those they keep sleep: a post with rings, apart from everybody
  for (let i = 0; i < Math.min(kept, 4); i++) {
    const [x, z] = spot(2.55 + 0.16 * i, 16);
    drum(b, [x, h(x, z) - 0.3, z], [x, h(x, z) + 1.3, z], 0.09, w, 7);
    b.block(x + 0.6, h(x, z) - 0.02, z, 1, 0.12, 1.8, { ...reed, yaw: 0.3 * i });
  }
} // prettier-ignore

// ---------------------------------------------------------------- what they have on
// id: their own number. first: whoever speaks for them. Comes back as the crowd takes it (crowd.js): wear, fit, hood, tall, build, gear, tone, and gait, how they
// go about (gaits.js). Nothing here is a uniform: a look is what is to be had where they live, and everybody has got hold of something else.
const { helmet, plates, hide, shield, dark, mantle, feathers, teeth, loins, bare, scar, wraps, skull } = WEAR,
  { gown, apron, cloak, shawl, kerchief, straw, pouch, cowl, rope, strips } = KIT;
export function clad(style, id, { first = false, grim = false } = {}) {
  const h = k => hash(id, k, 2042),
    of = (l, k) => l[Math.floor(h(k) * l.length) % l.length],
    has = (k, much, bit) => (h(k) < much ? bit : 0),
    o = { worn: 0, tall: 0.92 + 0.14 * h(1), build: h(2) + h(3) - 0.9, tone: h(4), hood: WILD.none },
    cloth = { worn: 7 + Math.floor(6 * h(5)), cut: Math.floor(6 * h(6)), cloth: h(7) < 0.5 ? 0 : 3, shut: Math.floor(4 * h(8)), sleeves: of([0, 1, 2, 3], 9), hem: of([0, 1, 2], 10), patches: Math.floor(3.9 * h(11)), sex: h(12) < 0.45 ? 2 : 1, on: 1 }; // prettier-ignore
  let kit = 0,
    main = 0x5e4a38,
    trim = 0x3a3330;
  if (style === 'stakes') {
    main = of([0x3b3631, 0x4a4038, 0x2e3436, 0x51442f, 0x37302c], 20);
    trim = of([0x2a2624, 0x6e2a1f, 0x4c4038], 21);
    kit = strips + has(22, 0.55, cloak) + has(23, 0.5, cowl) + has(24, 0.4, rope) + has(25, 0.4, pouch);
    o.worn = has(26, 0.35, mantle) + has(27, 0.3, wraps) + (first ? teeth : 0) + has(28, 0.3, scar);
    o.hood = h(29) < 0.35 ? WILD.ash : h(29) < 0.65 ? WILD.none : 1; // soot, against being seen
    o.gait = 'wary';
    if (h(30) < 0.45) o.gear = GEAR.spear;
    if (grim) {
      // those who are marked (bands.js `ate`): nothing is hidden any more. Red on the face and on every edge, teeth on a string, and no one unarmed
      trim = 0x6e1f18;
      o.worn |= teeth | (h(31) < 0.5 ? scar : 0);
      o.hood = h(29) < 0.75 ? WILD.red : WILD.ash;
      o.gear = h(30) < 0.6 ? GEAR.spear : GEAR.mace;
      o.gait = 'march';
    }
  } else if (style === 'reeds') {
    main = of([0x6d7550, 0x8c7f52, 0x70828c, 0x55604a, 0x9a8c60], 20);
    trim = of([0xb8a35c, 0xa89552, 0xc4ae6a], 21); // plaited reeds
    kit = has(22, 0.75, straw) + has(23, 0.55, cloak) + rope + has(25, 0.3, pouch);
    if (!(kit & cloak)) kit += has(24, 0.6, shawl);
    cloth.cut = Math.floor(3 * h(6)); // nobody wants a hem in the water
    o.worn = first ? feathers + teeth : has(26, 0.35, teeth);
    if (o.worn & feathers) kit &= ~straw;
    o.hood = h(29) < 0.7 ? WILD.blue : WILD.none;
    o.gait = 'stilts';
  } else if (style === 'fallen') {
    // from both sides, as it was found
    main = of([0x5e2a22, 0x2c3a58, 0x6b5a47, 0x4c4038, 0x6e3a22], 20);
    trim = of([0x7a2a20, 0x26406a, 0x7a7267], 21);
    kit = strips + has(22, 0.5, cloak) + has(23, 0.6, pouch);
    cloth.patches = 1 + Math.floor(2.9 * h(11));
    o.worn = has(26, 0.6, helmet) + has(27, 0.5, plates) + shield + has(28, 0.5, scar) + has(31, 0.25, wraps);
    o.gear = h(30) < 0.65 ? GEAR.sword : GEAR.spear;
    if (first) o.worn |= helmet + plates;
    o.gait = 'march';
  } else if (style === 'cords') {
    main = of([0xc9c0aa, 0xb9b09a, 0xd2c9b4, 0xaaa08a], 20);
    trim = of([0xbdb39c, 0xa39a84, 0xcfc6b0], 21);
    kit = gown + rope + has(22, 0.25, kerchief) + has(23, 0.35, shawl);
    Object.assign(cloth, { worn: 2 + Math.floor(4 * h(5)), cloth: 0, patches: 0, sleeves: 0, hem: 0 });
    o.hood = kit & kerchief ? 0 : 1;
    if (first) kit = (kit & ~shawl) | cloak;
    o.gait = 'glide';
  } else if (style === 'flowers') {
    // whoever gives things away (bands.js `gives`): whatever dye the wood has, all of it at once, nothing on the feet and nothing in the hands
    main = of([0xd9a441, 0xc8648a, 0x6fa8c9, 0x7fae5a, 0xe0c9a0, 0xb07ac0], 20);
    trim = of([0xe6d27a, 0xf0b0c0, 0xffffff, 0x9ed0a0], 21);
    kit = has(22, 0.6, gown) + has(23, 0.5, shawl) + has(24, 0.45, straw) + has(25, 0.3, kerchief);
    Object.assign(cloth, { worn: 1 + Math.floor(3 * h(5)), patches: 0, hem: 0 });
    o.worn = has(26, 0.5, feathers);
    o.hood = WILD.none;
    o.gait = 'glide';
  } else if (style === 'embers') {
    main = of([0x8a3a22, 0x9c4a2a, 0x7a2a20, 0x5a2c20], 20);
    trim = of([0x2c2420, 0x3a2a22, 0xa0634c], 21);
    const open = h(24) < 0.55 && cloth.sex === 1;
    kit = (open ? 0 : has(22, 0.5, gown) + has(23, 0.4, apron)) + has(25, 0.3, rope);
    o.worn = (open ? bare + loins : has(26, 0.4, mantle)) + (first || h(27) < 0.5 ? teeth : 0);
    if (first) o.worn |= mantle;
    o.worn |= o.worn & mantle ? 0 : has(28, 0.3, hide + dark);
    o.hood = h(29) < 0.6 ? WILD.clay : WILD.none;
    o.gait = 'bearer';
  }
  return { ...o, fit: [kit, dyed(main), dyed(trim), told(cloth)] };
}
// The same for a people put together by parts(): dressed as one is who lives in such houses, some of it in the colour of what is on their minds; and whoever
// is drawn to an animal wears what is left of it.
export function dressed(o, id, { first = false } = {}) {
  const arms = o.edge === 'fallen', // only by an old battlefield is there armour for everybody
    d = clad(o.homes === 'fallen' && !arms ? 'stakes' : (o.homes ?? 'stakes'), id, { first }),
    h = k => hash(id, k, 2045),
    l = LOOK[o.about],
    gait = { ...(o.gait && o.gait !== 'fours' && { gait: o.gait }) };
  delete d.gait;
  if (o.edge !== 'stakes' && !arms) delete d.gear;
  if (l && !o.out && h(1) < 0.55) d.fit = [d.fit[0], h(2) < 0.5 ? dyed(DYES[l[1]]) : d.fit[1], dyed(DYES[l[1]]), ...d.fit.slice(3)];
  const skin = !o.out && { 'a wolf': SKINS.wolf, 'a bear': SKINS.bear, 'a stag': SKINS.stag, 'a raven': SKINS.raven }[o.about];
  if (skin && (first || h(3) < 0.5)) d.worn = skin;
  return { ...d, ...gait };
} // prettier-ignore

// How a people goes about that has come to it by itself (folkways.js): wear: 'plain' | 'bloody' | 'fine' | 'patched' | 'alike' | 'bare' | 'masked'. band: a number of theirs, so that
// they have a colour. kept: one of those who are there against their will; worn: what marks these ('a rope', 'iron', 'gold', 'paint' ...).
const METAL = { gold: 0, amber: 0, silver: 1, iron: 1, salt: 1, copper: 2 },
  PAINT = { 'red ochre': 0x9a1420, 'blue clay': 0x1f3a8a, paint: 0xc8841a };
export function attired(
  d,
  { wear, worn, band = 0, kept = false, badge, fights = false, known },
  id,
  { first = false } = {},
) {
  const h = k => hash(id, k, 2046),
    own = dyed(
      [0x7a2a20, 0x26406a, 0x2d5030, 0x96701e, 0x29242c, 0x8c3a1e, 0x4c4038, 0x70828c][Math.abs(band) % 8],
    );
  let [kit, main, trim, how, ...look] = d.fit ?? clad('stakes', id).fit;
  const o = { ...d };
  const pieces = (n, metal = 0, colour = 0x7a2a20) => (look = [0, n, colour, 8 * metal]);
  if (kept) {
    o.gear = GEAR.none;
    delete o.gait;
    o.worn = 0;
    o.hood = worn === 'a shaved head' ? 1 : worn in PAINT ? { 'red ochre': WILD.red, 'blue clay': WILD.blue, paint: WILD.clay }[worn] : WILD.none; // prettier-ignore
    if (worn in METAL) {
      // whatever there is most of hangs on those who have no say, and they are washed and dressed to go with it
      pieces(FINERY.chain + (worn === 'iron' ? 0 : FINERY.circlet), METAL[worn]);
      if (worn !== 'iron') [kit, main, trim, how] = [KIT.gown, dyed(0xcfc8b8), dyed(0x96701e), told({ worn: 0, cut: 6, hem: 3, sleeves: 0, sex: h(1) < 0.5 ? 1 : 2, on: 1 })]; // prettier-ignore
    } else if (worn === 'a rope') kit |= KIT.rope;
  } else if (wear === 'bloody') {
    trim = dyed(0x5a1410);
    if (h(1) < 0.6) main = dyed([0x3b2a24, 0x4a2a20, 0x2e2422][Math.floor(3 * h(2))]);
    o.worn = (o.worn ?? 0) | (h(3) < 0.4 ? scar : 0) | (h(4) < 0.4 ? teeth : 0);
    if (h(5) < 0.5) o.hood = WILD.red;
  } else if (wear === 'fine') {
    trim = dyed(0x96701e);
    main = own;
    if (first || h(1) < 0.35) pieces(first ? FINERY.chain + FINERY.circlet : FINERY.sash, 0, 0x96701e);
    o.hood = 0;
  } else if (wear === 'sworn') {
    // over it, all of them, the same colour, long out of use
    [main, trim] = [own, dyed(0xcfc8b8)];
    kit |= KIT.cloak;
    o.hood = 0;
  } else if (wear === 'alike') {
    kit = KIT.rope + KIT.cowl;
    [main, trim] = [own, own];
    how = told({ worn: 4, cut: 5, on: 1 });
    o.worn = 0;
    o.hood = 0;
  } else if (wear === 'bare') {
    kit = 0;
    o.worn = bare + loins;
  } else if (wear === 'patched') {
    how = told({ worn: 6, cut: Math.floor(4 * h(1)), cloth: 3, sleeves: 3, hem: 3, patches: 3, on: 1 });
    kit |= KIT.apron;
  } else if (wear === 'masked') {
    kit |= KIT.cowl + KIT.cloak;
    o.worn = first ? skull : h(1) < 0.5 ? feathers : 0;
    o.hood = WILD.ash;
  }
  if (known && !kept) {
    const d = { kit, main, trim, look, o };
    served(d, known, id, first);
    ({ kit, main, trim, look } = d);
  }
  if (badge && !kept) {
    // over all of that, the one thing by which one knows them. The first of them has it more so
    const has = k => (first || h(20) < k ? 1 : 0),
      [, had = 0, colour = 0x7a2a20, rich = 0] = look,
      two = Math.abs(band) % 4,
      put = { collar: FINERY.yoke, colours: FINERY.tatters, pot: FINERY.pot, bones: FINERY.bones, mask: FINERY.visor, charm: FINERY.charm }[badge] ?? 0; // prettier-ignore
    let l = had | put | (fights && has(0.35) ? FINERY.spaulder : 0);
    if (badge === 'collar' && fights) l |= FINERY.tatters;
    if (badge === 'pot' && first) l |= FINERY.burnt;
    if (badge !== 'mask' && badge !== 'bones') kit &= ~(KIT.cloak | KIT.cowl);
    if (badge === 'collar' || badge === 'charm') kit &= ~(KIT.cowl | KIT.shawl | KIT.kerchief);
    if (l & (FINERY.burnt | FINERY.visor)) kit &= ~KIT.straw;
    if (l & FINERY.burnt) kit &= ~(KIT.cowl | KIT.kerchief);
    if (badge !== 'mask') o.worn = (o.worn ?? 0) & ~(mantle | plates | teeth);
    if (l & (FINERY.burnt | FINERY.visor)) o.worn = (o.worn ?? 0) & ~(helmet | feathers | skull);
    if (l & FINERY.tatters) {
      trim = dyed([0x2b3c56, 0xa89f8a, 0x35503a, 0x80642c][two]);
      look = [look[0] ?? 0, l, [0x74241e, 0x2c3f6e, 0x9a6f26, 0x4a2f4c][two], rich];
    } else look = [look[0] ?? 0, l, colour, rich];
  }
  return { ...o, fit: [kit, main, trim, how, ...look] };
}
