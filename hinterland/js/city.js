// The great cities, Meridian at the edge of the sand and Hartholm in the forest, each on its own hill of three terraces and each
// with about a thousand people in it. None of them is
// simulated from day to day as villagers are (base/world.js): where each one is follows from who they are and what hour it is, so a thousand
// cost less than one village, and only what has been done to them is remembered. Those near by are full people (base/people.js) who talk,
// flee and fight; the rest are drawn by a Throng (base/crowd.js).
// Everything in it is given as r and a: how far from the middle, and in which direction.
import { TOWER, FLOOR, DOOR, STEPS } from './palace.js';
import { Part } from './part.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { Homes, STONE, DAUB, WOOD, GLOW, IRON, STRAW, OLD, THATCH } from 'base/homes.js';
import { People } from 'base/people.js';
import { Throng, GEAR, WEAR } from 'base/crowd.js';
import { bearing } from 'base/world.js';
import { hash, lerp } from 'base/random.js';
import { CITIES, rise } from './lands.js';
import { SWORD, SPEAR } from 'base/arms.js';
import { arm } from './wares.js';
import { Soil, soilMesh } from 'base/soil.js';
import { USES } from 'base/uses.js';
import { habit } from 'base/moves.js';
import { StreetLife } from './street/street.js';
import { Quarter } from './quarter.js';
import { Minster } from './minster.js';
import { Places } from './places.js';
import { Clubs } from './clubs.js';
import { Hall, COURT } from './court.js';
import { Rampart } from './rampart.js';
import { NEAREST as WALL } from './wall.js';
import { crooked, rough, door as planks, shutters, boards, board, keepsakes } from 'base/handmade.js';
import { streets, BY_WALL } from './streets.js';

const BALL = new THREE.Sphere();
const TAU = Math.PI * 2,
  wrap = a => a - TAU * Math.round(a / TAU),
  INNER = 140,
  HIGH = 70,
  STREETS = [82, 97, 128, 150, 186, 219],
  LANES = 16;
let CLOTHS;
const X = (r, a) => Math.cos(a) * r,
  Z = (r, a) => Math.sin(a) * r,
  out = a => Math.PI / 2 - a; // out: the yaw that turns +z outwards
const FOLK = 'city';
// Ground for a cathedral and the square before it, level, 52 m along the streets by 24. minster.js builds it.
export const CATHEDRAL = [152.1, 181.5, 4.734, 5.083];
// A piece of ground nobody has built on, about 26 m by 24, for a church and its graves: [r from, r to, a from, a to].
export const CHURCH = [154.6, 180.6, 3.659, 3.802];
// What sets one apart from the other. gable: pitched roofs. first: what is said about the place itself.
const KINDS = {
  meridian: {
    name: 'Meridian',
    def: { name: 'the Throne of Meridian', throne: true, wants: { rule: 1 }, arms: 0.9, dye: 13, sign: 4 },
    daub: 0xc9a77c,
    old: 0xc2a87c,
    dyes: [0, 2, 3, 4, 6, 7, 9, 11, 12, 13],
    sand: true, // what the wind leaves along the walls
    look: 500,
    rival: 'Hartholm',
  },
  hartholm: {
    name: 'Hartholm',
    def: {
      name: 'the Commons of Hartholm',
      commons: true,
      wants: { free: 1, rule: 0.2 },
      arms: 0.75,
      dye: 2,
      sign: 6,
    },
    daub: 0xcfc3a4,
    old: 0x8f8e84,
    dyes: [0, 1, 2, 7, 9, 10, 11, 12, 14, 5],
    gable: true,
    look: 900,
    rival: 'Meridian',
    // the lanes between which it was not laid out but grew (quarter.js), and what it grew round
    quarter: {
      from: 0,
      to: 16,
      main: 4,
      keep: [
        [100, 114, 0.085, 0.32], // the tavern, and the brewhouse beside it
        [204.4, 217.5, 0.045, 0.14], // the stable, and where carts stop before it
        [204.4, 217.5, TAU - 0.14, TAU], // the smithy, open towards the gate
        [215, 226, 0, 0.09], // where loads wait
        ...BY_WALL.map(({ a, w }) => [221, 230, a - w / 226, a + w / 226]),
        CHURCH,
        CATHEDRAL,
      ],
    },
    // its middle from the middle of the city, and which way it is long
    minster: { at: { x: 32, z: -162 }, along: [0.981, 0.195], L: 52, street: 186 },
  },
};
const near16 = a => (Math.round((a / TAU) * LANES) * TAU) / LANES,
  near8 = a => (Math.round((a / TAU) * 8) * TAU) / 8,
  zone = r => (r > INNER ? 0 : r > HIGH ? 1 : 2);

// ------------------------------------------------------------------ building it
// A house of one to three floors, front towards -z.
function house(b, w, d, h, k, grand, gable, how, dye) {
  const q = i => hash(k, i, 941),
    floors = Math.max(1, Math.round(h / 3)),
    door = (q(1) - 0.5) * w * 0.4,
    mat = q(2) < (grand ? 0.75 : 0.28) ? OLD : DAUB,
    seed = q(3);
  b.block(0, -1.5, 0, w, 2.2, d, { mat: OLD, seed, course: 0.5 });
  let y = 0.7,
    W = w - 0.15,
    D = d - 0.15;
  for (let f = 0; f < floors; f++) {
    const H = (h - 0.7) / floors,
      over = f && q(4 + f) < 0.4 ? 0.7 : 0;
    b.block(0, y, -over / 2, W, H, D + over, {
      mat: f && q(9) < 0.4 ? DAUB : mat,
      seed: seed + f * 0.13,
      tx: 0.985,
      tz: 0.985,
    });
    if (f) {
      b.block(0, y - 0.14, -over / 2, W + 0.24, 0.2, D + over + 0.24, { mat: WOOD, solid: false });
    }
    for (let i = -1; i <= 1; i++) {
      const x = i * w * 0.29;
      if (!f && Math.abs(x - door) < 1.2) continue;
      const gone = q(20 + f * 3 + i) < 0.25,
        at = [x, y + (f ? H * 0.36 : H * 0.42), -D / 2 - over - 0.02];
      if (gone && !grand && q(40 + f * 3 + i) < 0.22)
        boards(b, at[0], at[1] + 0.45, at[2], 0.85, 0.95, q(50 + f * 3 + i));
      if (!gone) {
        if (f === 1 && !(Math.abs(x - door) > Math.abs((how.high?.x ?? 99) - door)))
          how.high = { x, y, z: -D / 2 - over };
        if (q(60 + f * 3 + i) < 0.55)
          shutters(b, at[0], at[1] + 0.25, at[2] - 0.02, {
            plain: true,
            s: 0.7,
            seed: q(70 + f * 3 + i),
            years: how.years,
            means: how.means,
            dye: grand || q(8) < 0.35 ? CLOTHS[Math.floor(q(7) * CLOTHS.length)] : null,
          });
        b.block(x, y + (f ? H * 0.36 : H * 0.42), -D / 2 - over - 0.01, 0.62, 0.95, 0.12, {
          mat: GLOW,
          solid: false,
        });
        b.block(x, y + (f ? H * 0.36 : H * 0.42) - 0.12, -D / 2 - over - 0.08, 0.9, 0.12, 0.3, {
          mat: WOOD,
          solid: false,
        });
      }
    }
    y += H;
    if (q(11) < 0.3 && f === floors - 2) {
      W *= 0.72;
      D *= 0.8;
    }
  }
  if (gable) {
    b.block(0, y - 0.1, 0, W + 0.9, D * 0.62, D + 1.1, {
      mat: THATCH,
      tz: 0.03,
      tx: q(12) < 0.5 ? 1 : 0.8,
      seed: q(13),
    });
    if (q(14) < 0.6) b.block(W * 0.32, y, D * 0.12, 0.9, D * 0.62 + 0.9, 0.9, { mat: STONE, solid: false });
  } else
    for (const [x, z, a, c] of [
      [0, -D / 2 + 0.15, W, 0.3],
      [0, D / 2 - 0.15, W, 0.3],
      [-W / 2 + 0.15, 0, 0.3, D],
      [W / 2 - 0.15, 0, 0.3, D],
    ])
      b.block(x, y - 0.02, z, a, 0.6, c, { mat, seed, solid: false });
  planks(b, door, -d / 2 - 0.08, {
    plain: true,
    W: 1.02,
    H: 2.0,
    seed: q(30),
    years: how.years,
    means: how.means,
    dye: grand ? dye : null,
  });
  if (!grand) {
    keepsakes(b, {
      seed: q(31),
      at: door,
      z: -d / 2,
      H: 2.3,
      eaves: 2.45,
      out: 0.3,
      half: w / 2,
      busy: 0.36,
    });
    if (q(32) < 0.4 * how.years)
      board(
        b,
        (q(33) - 0.5) * w * 0.7,
        0.9 + q(34),
        -d / 2 - 0.02,
        1 + 0.6 * q(35),
        0.5 * (q(36) - 0.5),
        q(37),
        0.2,
      );
  }
  b.block(door, 2.1, -d / 2 - 0.1, 1.7, 0.22, 0.4, { mat: OLD, solid: false });
  b.block(door, -0.4, -d / 2 - 0.45, 1.5, 0.55, 0.9, { mat: OLD });
  const top = gable ? 1 : q(12);
  if (top < 0.16) {
    b.block(0, y, 0, W * 0.62, 1.1, D * 0.62, { mat, seed });
    for (let i = 0; i < 3; i++)
      b.block(0, y + 1.1 + i * 0.75, 0, W * [0.6, 0.5, 0.3][i], 0.76, D * [0.6, 0.5, 0.3][i], {
        mat: DAUB,
        tx: [0.83, 0.6, 0.1][i],
        tz: [0.83, 0.6, 0.1][i],
        seed: 0.2,
        solid: false,
        big: true,
      });
  } // a dome
  else if (top < 0.42)
    b.block(W * (q(13) - 0.5) * 0.4, y, D * 0.16, W * 0.45, 2.2, D * 0.5, { mat, seed: seed + 0.2 });
  else if (top < 0.56) {
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        b.block(x * W * 0.36, y, z * D * 0.3, 0.12, 2.1, 0.12, { mat: WOOD, solid: false });
    b.block(0, y + 2.1, 0, W * 0.86, 0.08, D * 0.76, {
      mat: 10 + CLOTHS[Math.floor(q(14) * CLOTHS.length)],
      solid: false,
      roll: 0.03,
    });
  } // a room, or a shade, on the roof
  if (q(15) < 0.38) {
    const g = 10 + CLOTHS[Math.floor(q(16) * CLOTHS.length)];
    b.block(door, 2.55, -d / 2 - 0.95, 2.6, 0.07, 1.9, { mat: g, solid: false, pitch: -0.22 });
    for (const x of [-1.2, 1.2])
      b.block(door + x, 0, -d / 2 - 1.8, 0.09, 2.4, 0.09, { mat: WOOD, solid: false });
  }
  if (q(17) < 0.3)
    for (let i = 0; i < 3; i++)
      b.block(door + 1.6 + i * 0.55, -0.1, -d / 2 - 0.5 - 0.3 * (i % 2), 0.45, 0.6 + 0.3 * q(18 + i), 0.45, {
        mat: i % 2 ? WOOD : STRAW,
        yaw: i,
        solid: false,
      });
  return door;
}
function stall(b, k) {
  const g = 10 + CLOTHS[Math.floor(hash(k, 1, 942) * CLOTHS.length)];
  b.block(0, 0, 0, 2.6, 0.85, 1.1, { mat: WOOD });
  for (const x of [-1.35, 1.35])
    for (const z of [-0.9, 0.9]) b.block(x, 0, z, 0.09, z < 0 ? 2.2 : 2.6, 0.09, { mat: WOOD, solid: false });
  b.block(0, 2.35, 0, 3.1, 0.07, 2.4, { mat: g, solid: false, pitch: 0.17 });
  for (let i = 0; i < 5; i++)
    b.block(-1 + i * 0.5, 0.85, ((i % 2) - 0.5) * 0.4, 0.42, 0.16 + 0.25 * hash(k, i, 943), 0.4, {
      mat: [STRAW, 10 + CLOTHS[(k + i) % CLOTHS.length], WOOD][i % 3],
      solid: false,
      tx: 0.8,
      tz: 0.8,
    });
}
// The room behind the door of one of these houses (js/indoors.js): its ground floor, in the house's own frame.
export function roomOf({ W, dep, h, k, dx, grand }) {
  const q = i => hash(k, i, 941),
    H = (h - 0.7) / Math.max(1, Math.round(h / 3)),
    F = 0.45 - dep / 2,
    // Whoever can pay for it has all of the ground floor, in several rooms (base/chambers.js); in the others this is what is theirs, and the rest is somebody else's.
    left = grand ? 0.45 - W / 2 : Math.max(0.45 - W / 2, dx - 2.9 - 0.8 * q(60)),
    right = grand ? W / 2 - 0.45 : Math.min(W / 2 - 0.45, left + 5.6 + q(61)),
    back = grand ? dep / 2 - 0.45 : Math.min(dep / 2 - 0.45, F + 4.3 + 0.9 * q(62));
  return {
    pts: [[left, F], [right, F], [right, back], [left, back]],
    high: Math.min(2.7, 0.4 + H),
    door: { x: dx, z: F, wide: 1 },
    windows: [-1, 0, 1].map(i => ({ i, x: i * W * 0.29 })).filter(({ i, x }) => Math.abs(x - dx) >= 1.2 && q(20 + i) >= 0.25 && x > left + 0.4 && x < right - 0.4)
      .map(({ x }) => ({ x, z: F, wide: 0.62, sill: 0.55 + H * 0.42, tall: 0.8 })),
  }; // prettier-ignore
}
// All of it, some at a time: yields between parts so that a frame is never held up.
function* build(list, CITY, kind, places) {
  const {
    gable,
    def: { dye: FLAG, sign },
  } = kind;
  CLOTHS = kind.dyes;
  const S = Array.from({ length: LANES }, () => ({
      near: new Mason(0.5),
      fine: new Mason(0.3),
      soil: new Soil(0.3, { sand: kind.sand }),
    })),
    doors = [],
    sector = a => S[((Math.floor((a / TAU) * LANES) % LANES) + LANES) % LANES];
  const thing = (r, a, yaw, y, make, o = {}) => {
    const b = new Mason(hash(list.length, 1, 944)),
      small = new Mason(0.6),
      { block } = b;
    if (o.fine)
      b.block = (...p) => {
        if (p[6]?.solid === false && !p[6].big) small.block(...p);
        else block.apply(b, p);
        return b;
      };
    b.stretch = small.stretch = 6; // there are hundreds of them
    if (o.fine) {
      const { hex } = b;
      b.hex = (c, m) => {
        if (m?.solid === false && !m.big) small.hex(c, m);
        else hex.call(b, c, m);
        return b;
      };
    }
    const got = o.askew
        ? crooked(small, o.askew, () => crooked(b, o.askew, make))
        : o.rough
          ? rough(small, o.rough, () => rough(b, o.rough, make, 0.028), 0.028)
          : make(b),
      d = { x: CITY.x + X(r, a), z: CITY.z + Z(r, a), y: CITY.y + y, yaw },
      c = Math.cos(yaw),
      s = Math.sin(yaw),
      big = b,
      main = o.into ?? sector(a).near,
      x = X(r, a),
      z = Z(r, a);
    for (const [b, g] of o.fine
      ? [
          [big, main],
          [small, sector(a).fine],
        ]
      : [[big, main]]) {
      for (let i = 0; i < b.p.length; i += 3) {
        const u = b.p[i],
          w = b.p[i + 2],
          n = b.n[i],
          m = b.n[i + 2];
        g.p.push(x + u * c + w * s, y + b.p[i + 1], z - u * s + w * c);
        g.n.push(n * c + m * s, b.n[i + 1], -n * s + m * c);
      }
      for (const v of b.f) g.f.push(v);
      for (const v of b.m) g.m.push(v);
    }
    let R = 0;
    for (const h of b.solids)
      R = Math.max(
        R,
        Math.hypot(h.lo[0], h.lo[2]),
        Math.hypot(h.hi[0], h.hi[2]),
        Math.hypot(h.lo[0], h.hi[2]),
        Math.hypot(h.hi[0], h.lo[2]),
      );
    if (b.solids.length) list.push({ d, solids: b.solids, rooms: [], R, reach: R });
    return got;
  };
  // Rows of houses along the streets. in: whether they face the middle.
  let k = 0;
  for (const [r, dep, wide, tall, inward, street, grand] of [
    [160.5, 9.5, 10, 6.5, true, 150, 0],
    [175, 9.5, 9.5, 6, false, 186, 0],
    [197, 10, 9, 5, true, 186, 0],
    [209, 8.5, 8.5, 4.2, false, 219, 0],
    [118, 10, 12.5, 9, false, 128, 1],
    [107.5, 9, 12, 8.5, true, 97, 1],
  ]) {
    for (let l = 0; l < LANES; l++) {
      const a0 = (l * TAU) / LANES,
        a1 = a0 + TAU / LANES,
        g = i => (i % 4 === 0 ? 10.5 : i % 2 === 0 ? 6 : 2.4) / r;
      let a = a0 + g(l);
      const end = a1 - g(l + 1),
        n = Math.max(1, Math.round(((end - a) * r) / wide)),
        w = (end - a) / n;
      for (let i = 0; i < n; i++, k++) {
        let at = a + w * (i + 0.5);
        if (kind.quarter && l >= kind.quarter.from && l < kind.quarter.to) continue;
        if (!grand && hash(k, 2, 945) < 0.05) continue;
        const mine = Places.taken(r, l, i, n), // the tavern, the smithy or the stable stands there; whoever lived in that house lives behind it
          h = tall * (0.6 + 0.85 * hash(k, 3, 945));
        let W = w * r * (0.9 + 0.08 * hash(k, 4, 945));
        const less = places.city.clubs.wedge(r, l, i, at, W, w * r); // half its ground has gone to something very narrow
        if (less) ({ at, W } = less);
        const yaw = out(at) + (inward ? 0 : Math.PI),
          // town houses lean on each other; the great ones were built by masons
          askew = {
            seed: hash(k, 5, 945),
            years: 0.3 + 0.7 * hash(k, 6, 945),
            means: grand ? 0.9 : 0.25 + 0.4 * hash(k, 7, 945),
            much: grand ? 0.35 : 0.9,
            W,
            D: dep,
            H: h,
            top: gable ? h + dep * 0.6 : h,
          },
          make = b => (
            sector(at).soil.square(X(r, at), Z(r, at), W, dep, yaw, rise(r, at) + 0.05, {
              wide: kind.sand ? 1.1 : 0.55,
              full: 0.8,
              moss: 0.7,
            }),
            house(b, W, dep, h, k + kind.look, grand, gable, askew, kind.def.dye)
          ),
          dx = mine ? make(new Mason(0.5)) : thing(r, at, yaw, rise(r, at), make, { fine: true, askew }),
          f = inward ? -1 : 1;
        const { high } = askew,
          [hc, hs] = [Math.cos(yaw), Math.sin(yaw)]; // an upper window over the door
        doors.push({ high: high && { x: CITY.x + X(r, at) + high.x * hc + high.z * hs, y: CITY.y + rise(r, at) + high.y, z: CITY.z + Z(r, at) - high.x * hs + high.z * hc, yaw }, r: r + f * (dep / 2 + 0.9), a: at + (((inward ? 1 : -1) * dx) / r) * -1, street, i: k, in: mine ? null : { d: { x: CITY.x + X(r, at), y: CITY.y + rise(r, at), z: CITY.z + Z(r, at), yaw }, W, dep, h, k: k + kind.look, dx, grand, means: askew.means } }); // prettier-ignore
      }
    }
    yield;
  }
  places.raise(thing, list, rise);
  places.city.clubs.raise(thing, list, rise);
  yield;
  // What everybody shares: eight great halls round the inside of the market.
  for (let l = 0; l < 8; l++) {
    const a = ((l + 0.5) * TAU) / 8;
    thing(
      84.5 - 9,
      a,
      out(a) + Math.PI,
      rise(80, a),
      b => {
        const n = 6;
        b.block(0, -1, 0, 26, 2, 11, { mat: OLD, course: 0.6 });
        b.block(0, 1, 1.4, 24, 9, 7.6, { mat: OLD, course: 0.7 });
        for (let i = 0; i < n; i++) b.pillar(-11 + (i * 22) / (n - 1), 1, -4.4, 0.75, 0.6, 7.2, { mat: OLD });
        b.block(0, 8.2, -1.2, 26, 1.5, 11, { mat: OLD, course: 0.5 });
        if (l % 2) {
          for (let i = 0; i < 4; i++)
            b.block(0, 9.7 + i * 1.7, 0.6, [13, 12, 9.4, 5.4][i], 1.72, [9.6, 9, 7, 4][i], {
              mat: OLD,
              tx: [0.93, 0.79, 0.57, 0.1][i],
              tz: [0.93, 0.79, 0.57, 0.1][i],
              solid: i < 2,
            });
        } else b.block(0, 9.7, -0.6, 25, 4, 10, { mat: THATCH, tz: 0.03 });
        for (const x of [-6.6, 6.6])
          b.block(x, 2.4, -4.4 + 0.75, 2.4, 5, 0.08, {
            mat: 10 + [3, 4, 7, 13][l % 4],
            glyph: 1 + l,
            solid: false,
          });
        b.block(0, 1, -2.42, 3, 4.6, 0.12, { mat: GLOW, solid: false });
      },
      {},
    );
  }
  yield;
  for (let i = 0; i < 44; i++) {
    const a = ((i + 0.5) * TAU) / 44;
    if (Math.abs(wrap(a - near8(a))) * 97 < 7) continue;
    if (Places.clear(97, a)) continue; // the way into the tavern
    const r = 97 + (i % 2 ? 1.3 : -1.3);
    thing(r, a, out(a) + (i % 2 ? Math.PI : 0), rise(r, a), b => stall(b, i), {
      fine: true,
      rough: hash(i, 8, 945),
    });
  }
  // The two walls of the terraces, with a way up in eight places.
  for (const [R, n, gap] of [
    [INNER, 96, [8.4, 4.6]],
    [HIGH, 56, [8.4, 4.6]],
  ])
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) * TAU) / n,
        v = Math.abs(wrap(a - near8(a))) * R,
        half = (Math.PI * R) / n,
        big = Math.round((near8(a) / TAU) * 8) % 2 === 0;
      if (v - half < gap[big ? 0 : 1] - 1) continue;
      const lo = rise(R + 4, a + 0),
        hi = rise(R - 4, a);
      thing(R + 0.4, a, out(a), lo, b => {
        b.block(0, -1.5, 0, half * 2 + 0.25, hi - lo + 2.5, 2.4, { mat: OLD, course: 0.8, tz: 0.8 });
        if (i % 4 === 0) b.block(0, -1.5, 1.2, 1.8, hi - lo + 1.7, 1.9, { mat: OLD, course: 0.8, tz: 0.5 });
      });
    }
  for (let l = 0; l < 8; l++) {
    const a = (l * TAU) / 8,
      w = l % 2 ? 4 : 8;
    for (const [R, L] of [
      [INNER, 32],
      [HIGH, 28],
    ])
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++) {
          const r = R + ((i + 0.5) * L) / 7 - 1.5,
            y = rise(r, a),
            A = a + (s * (w + 0.45)) / r;
          if (y - rise(r, a + (s * (w + 6)) / r) < 0.2) continue;
          thing(r, A, out(a), y, b =>
            b.block(0, -y - 1 + rise(R + 40, a), 0, 0.9, y - rise(R + 40, a) + 1.9, L / 7 + 0.1, {
              mat: OLD,
              course: 0.7,
            }),
          );
        }
  }
  yield;
  // In the middle: the seat of the throne, and over it the ring the city is named for.
  const C = new Mason(0.7);
  thing(
    0,
    0,
    Math.PI / 8,
    rise(0, 0),
    b => {
      for (let i = 0; i < 3; i++)
        b.block(0, -1 + i * 1.1, 0, 52 - i * 5, 1.12, 52 - i * 5, { mat: OLD, course: 0.6 });
      let y = 2.3;
      for (const [w, h] of [
        [34, 16],
        [27, 18],
        [20, 22],
        [13.5, 26],
      ]) {
        b.block(0, y, 0, w, h, w, { mat: OLD, course: 1.3, tx: 0.9, tz: 0.9 });
        b.block(0, y + h - 0.6, 0, w * 0.96, 1.4, w * 0.96, { mat: OLD, solid: false });
        for (let s = 0; s < 4; s++) {
          const a = (s * TAU) / 4,
            c = Math.cos(a),
            q = Math.sin(a);
          for (const u of [-0.42, 0.42])
            b.block(c * w * 0.47 - q * u * w, y, q * w * 0.47 + c * u * w, 2.4, h + 3.5, 2.4, {
              mat: OLD,
              course: 1.1,
              tx: 0.7,
              tz: 0.7,
              yaw: -a,
              solid: false,
            });
          for (let j = -1; j <= 1; j++)
            b.block(
              c * w * 0.478 - q * j * w * 0.2,
              y + h * 0.3,
              q * w * 0.478 + c * j * w * 0.2,
              0.3,
              h * 0.42,
              1.5,
              { mat: GLOW, yaw: -a, solid: false },
            );
          b.block(c * w * 0.49, y + h * 0.25, q * w * 0.49, 0.1, h * 0.55, w * 0.09, {
            mat: 10 + FLAG,
            glyph: sign + 1,
            yaw: -a,
            solid: false,
          });
        }
        y += h;
      }
      // the door, and the way up to it (js/palace.js has what is behind)
      const w = DOOR.wide,
        z = TOWER / 2;
      b.block(0, FLOOR, z - 0.02, w, DOOR.high, 0.3, { mat: WOOD, solid: false });
      for (const e of [-1, 1]) {
        b.block(e * (w / 2 + 0.45), FLOOR, z, 0.8, DOOR.high + 0.1, 1.1, { mat: OLD, course: 0.5 });
        b.block(e * 2.9, -1, z + 6.4, 0.7, 4.1, 5, { mat: OLD, course: 0.6 });
      }
      b.block(0, FLOOR + DOOR.high, z, w + 2.1, 0.7, 1.25, { mat: OLD, course: 0.7 });
      for (let i = 0; i < STEPS; i++) {
        const y = FLOOR - 0.02 - (FLOOR / (STEPS + 1)) * (i + 1);
        b.block(0, -1, z + 4 + 0.43 * i + 0.2, 5.1, y + 1, 0.46, { mat: OLD, course: 0.8 });
      }
      b.ring(0, y + 15, 0, 15, 2.2, 2.2, { mat: OLD, gap: 0.16, n: 56, solid: false });
      b.block(0, y - 1, 0, 3, 5, 3, { mat: OLD, tx: 0.5, tz: 0.5 });
      b.block(0, y + 4, 0, 1.6, 1.6, 1.6, { mat: GLOW, solid: false });
    },
    { into: C },
  );
  // where whoever rules sits by day, before the steps
  thing(
    31,
    SEAT,
    out(SEAT) + Math.PI,
    rise(31, SEAT),
    b => {
      b.block(0, -0.4, 0.06, 1.1, 0.4 + THRONE[0], 0.72, { mat: OLD });
      b.block(0, -0.4, 0.52, 1.3, 1.65, 0.28, { mat: OLD, solid: false }); // low, to look over from behind
      for (const e of [-1, 1]) b.block(e * 0.56, -0.4, 0.1, 0.2, 1.1, 0.8, { mat: OLD });
    },
    { into: C },
  );
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * TAU) / 24;
    thing(
      58,
      a,
      out(a),
      rise(58, a),
      b => {
        b.pillar(0, -0.5, 0, 1.15, 0.9, 13, { mat: OLD });
        b.block(0, 12.5, 0, 3, 1.1, 3, { mat: OLD });
        if (i % 3 === 1) {
          b.block(0, 13.6, 0, 1.5, 3.2, 1.2, { mat: OLD, tx: 0.75 });
          b.block(0, 16.8, 0, 0.8, 1.0, 0.8, { mat: OLD });
        } else b.block(0, 13.6, 0, 0.9, 0.9, 0.9, { mat: GLOW, solid: false });
      },
      { into: C },
    );
  }
  // where people have trades of their own, their doors say so themselves (street/look.js)
  const on = LIVED[Object.keys(KINDS).find(k => KINDS[k] === kind)],
    plain = doors.filter(d => !(on && d.street === on.r && d.a > on.span[0] && d.a < on.span[1])),
    stand = streets({ thing, rise, doors: plain, kind });
  return { sectors: S, middle: C, doors, stand };
}

// ------------------------------------------------------------------ who lives there
const A = [
    'Ser',
    'Mar',
    'Il',
    'Dav',
    'Oth',
    'Cal',
    'Ven',
    'Tam',
    'Ros',
    'Hel',
    'Bas',
    'Nur',
    'Per',
    'Lio',
    'Ang',
    'Zev',
  ],
  B = ['ana', 'ek', 'is', 'ou', 'eth', 'ian', 'or', 'a', 'ina', 'us', 'el', 'ara', 'im', 'ede'];
const SAY = {
  guard: [
    'Keep to the right on the ramps.',
    'Nine hundred and some behind these walls, and every one of them has lost something.',
    'If you mean trouble, mean it somewhere else.',
    'We shut the gate on people we know. We do not shut it on people we do not.',
  ],
  trader: [
    "Everything here came down the King's Road on somebody's back.",
    'You can look. Looking has been free since spring.',
    'Iron from the ruins? I do not ask, and it does not say.',
  ],
  maker: [
    'Third ring today that will not sit straight.',
    'They want it by dark. They always want it by dark.',
    'My mother cut the stones on the second ramp. Look for a small bird.',
  ],
  faithful: [
    'I come up here to put things down.',
    'You can hear the whole city from here, if you stop talking.',
  ],
  carrier: [
    'Mind your back!',
    'Up the ramp loaded, down the ramp empty. Twelve times.',
    'Outer street to the granary. You get to know the cobbles.',
  ],
  child: [
    'I can get to the top without going through a gate. I will not say how.',
    'Is it true there are trees that go on for ever?',
    'You have sand in your hair.',
  ],
  townsman: [
    'You will want the market. It is up one ramp and round.',
    'My window looks at the wall. I have learned to like the wall.',
    'There are more of us every year. Nobody is ever seen arriving.',
    'Quiet, the outer street. That is why I live there.',
    'If you are friendly with the Takers, do not say so here.',
  ],
};
const MORE = {
  meridian: {
    faithful: [
      'At noon the sun stands inside the ring. Some days.',
      'It was here when they dug the first well. We only built the rest around it.',
      'Nobody knows who made the ring. Everybody will tell you.',
    ],
    townsman: ['They say Hartholm would have our gates off, if it could agree who goes first.'],
    trader: ['The forest sends honey, the desert sends salt, and I stand in the middle.'],
  },
  hartholm: {
    faithful: [
      'We put the ring up because Meridian has one. Do not tell anybody I said so.',
      'The bell is for the ones still in the trees after dark.',
    ],
    townsman: [
      'Nobody rules here. It takes a great many meetings.',
      'Meridian counts its people. We just have dinner.',
    ],
    trader: ['Timber, honey, iron. The sand has none of it and pays for all of it.'],
    guard: ['Nobody gave me this spear. We drew lots.'],
  },
};
const CLIPS = [
  'idle-a',
  'idle-subtle',
  'idle-foldarms',
  'idle-talking',
  'idle-listening',
  'walk',
  'walk-relaxed',
  'walk-female',
  'walk-formal',
  'walk-carry',
  'walk-injured',
  'jog',
  'sprint',
  'sitting-idle',
  'sitting-talking',
  'hammering',
  'fixing-kneeling',
  'sit-ground-idle',
  'pray',
  'clapping',
  'drumming',
  'guitar-playing',
  'dance-simple',
  'singing',
  'farm-watering',
  'shovel-dig',
];
const homeOf = ({ i, q }, doors) => doors[(i * 7 + Math.floor(q(1) * 5)) % doors.length];
const SLOT = 0.06,
  PEOPLE = 1000;
// Each one: { p, tall, home (a door), job, spot(k) } where a spot is { r, a, street, act, yaw, gear, in }.
function* settle(doors, kind) {
  const { dyes, look } = kind;
  const l = [];
  for (let i = 0; i < PEOPLE; i++) {
    const q = n => hash(i + look, n, 946),
      home = homeOf({ i, q }, doors),
      job =
        i < 104 || i >= 990
          ? 'guard'
          : i < 200
            ? 'trader'
            : i < 330
              ? 'maker'
              : i < 420
                ? 'faithful'
                : i < 520
                  ? 'carrier'
                  : i < 640
                    ? 'child'
                    : 'townsman',
      child = job === 'child',
      dye = job === 'guard' ? kind.def.dye : job === 'faithful' ? 5 : dyes[Math.floor(q(2) * dyes.length)];
    l.push({
      i,
      job,
      home,
      q,
      tall: child ? 0.6 + 0.25 * q(3) : 0.93 + 0.13 * q(3),
      gear: GEAR.none,
      pace: (child ? 1.7 : 1.2) + 0.35 * q(4),
      role: ROLES[i],
      p: {
        id: i + 1,
        name: A[Math.floor(q(5) * A.length)] + B[Math.floor(q(6) * B.length)],
        folk: FOLK,
        job: job === 'guard' ? 'guard' : 'townsman',
        trade: child ? 'child' : job,
        home: 'city',
        health: 1,
        bold: job === 'guard' ? 1 : 0.2 * q(7),
        born: child ? -9 : -30 - 30 * q(8),
        dye,
        grudge: {},
        parents: [],
      },
      k: NaN,
      way: null,
      tone: q(9),
      hood: job === 'faithful' ? 1 : +(q(10) < 0.25),
    });
    if (i % 250 === 249) yield;
  }
  return l;
}
const at = (r, a, act, o = {}) => ({
  r,
  a,
  act,
  yaw: undefined,
  gear: GEAR.none,
  street: STREETS.reduce(
    (b, s) =>
      (zone(s) === zone(r) && Math.abs(s - r) < Math.abs(b - r)) ||
      (zone(b) !== zone(r) && zone(s) === zone(r))
        ? s
        : b,
    r < HIGH ? 62 : 82,
  ),
  ...o,
});
// How far apart people stand across a street: two of them are narrower than the others.
const broad = s => (s === 128 || s === 150 || s === 219 ? 3 : 4);
// Where somebody is during one stretch of the day.
function spot(m, k, places, from) {
  if (m.role) return office(m, k);
  if (m.round) return aloft(m, k);
  const work =
    places.spot(m, k, (((k * SLOT) % 1) + 1) % 1, from) ??
    places.city.clubs.spot(m, k, (((k * SLOT) % 1) + 1) % 1) ??
    places.city.minster?.spot(m, from ?? k * SLOT, SLOT);
  if (work) return work;
  const { q, home, job, i } = m,
    h = n => hash(i, k, 950 + n),
    part = (((k * SLOT) % 1) + 1) % 1,
    night = part > 0.68 && part < 0.965,
    a0 = home.a;
  if (job === 'guard') {
    if (i < 32) {
      const g = i >> 3,
        j = i & 7,
        a = (g * TAU) / 4,
        s = j & 1 ? 1 : -1,
        row = j >> 1,
        r = [WALL + 8.5, WALL + 8.5, WALL - 8, WALL - 14][row],
        v = s * [3.2, 6.2, 4.4, 4.6][row];
      return at(r, a + v / r, 'idle-a', {
        yaw: out(a) + (row < 2 ? Math.PI : 0) + 0.25 * s,
        gear: GEAR.spear,
        street: 219,
        post: g,
        // they stay at their post, and if they ever leave it, go through the gate and not through its tower
        via: (m.gateway ??= row < 2 ? [[222, a + (s * 2.6) / 222], [WALL + 7, a + (s * 2.6) / 239]] : [[r, a + v / r]]), // prettier-ignore
      });
    }
    if (i < 64) {
      const j = i - 32,
        a = ((j >> 2) * TAU) / 8,
        s = j & 1 ? 1 : -1,
        up = j & 2,
        r = up ? HIGH - 3.5 : INNER - 3.5,
        w = (j >> 2) % 2 ? 3.2 : 7;
      return at(r, a + (s * w) / r, 'idle-a', {
        yaw: out(a) + Math.PI,
        gear: GEAR.spear,
        street: up ? 62 : 128,
      });
    }
    const s = [219, 186, 150, 128, 97, 62][i % 6];
    return at(s, i * 0.777 + (i & 1 ? 1 : -1) * k * (118 / s), 'idle-a', { gear: GEAR.spear, march: true }); // round and round
  }
  if ((night && h(0) < 0.93) || h(1) < 0.1)
    return at(home.r, home.a, 'in', { street: home.street, in: true, via: home.via });
  const wander = (w, n = 2) => a0 + (h(n) - 0.5) * w,
    stand = ['idle-a', 'idle-subtle', 'idle-foldarms', 'idle-listening'][Math.floor(h(3) * 4)];
  if (job === 'trader') {
    const n = (i * 5) % 44,
      a = ((n + 0.5) * TAU) / 44,
      side = n % 2 ? 1 : -1;
    return at(97 + side * 2.6, a + ((q(12) - 0.5) * 1.6) / 97, h(4) < 0.4 ? 'idle-talking' : stand, {
      yaw: out(a) + (n % 2 ? 0 : Math.PI),
      street: 97,
    });
  }
  if (job === 'maker') {
    if (h(4) < 0.25) return at(97 + (h(5) - 0.5) * 7, wander(1), stand, { street: 97 });
    return at(
      home.by?.[0] ?? home.r,
      home.by?.[1] ?? home.a + 2.2 / home.r,
      q(13) < 0.55 ? 'hammering' : 'fixing-kneeling',
      {
        street: home.street,
        via: home.via,
        gear: q(13) < 0.55 ? GEAR.tool : GEAR.none,
        yaw: h(6) * TAU,
      },
    );
  }
  if (job === 'faithful') {
    const row = i % 6,
      a = ((i * 0.618) % 1) * TAU,
      r = 34 + row * 3;
    return h(4) < 0.7
      ? at(r, a, ['pray', 'pray', 'sit-ground-idle', 'singing'][Math.floor(h(5) * 4)], {
          yaw: out(a),
          street: 62,
        })
      : at(62 - 6 * h(6), a + (h(7) - 0.5) * 1.5, stand, { street: 62 });
  }
  if (job === 'carrier') {
    const up = k % 2;
    return at(
      up ? 97 + (h(5) - 0.5) * 6 : 219 - 1.2 + 2.4 * h(5),
      a0 + (h(6) - 0.5) * 0.5,
      up ? 'interact' : 'idle-subtle',
      { street: up ? 97 : 219, gear: GEAR.basket },
    );
  }
  if (job === 'child')
    return at(
      home.street + (h(5) - 0.5) * broad(home.street),
      a0 + ((h(6) - 0.5) * 80) / home.street,
      h(7) < 0.3 ? 'sit-ground-idle' : h(7) < 0.5 ? 'dance-simple' : 'idle-subtle',
      { street: home.street },
    );
  // two by two, talking; round the players in the four squares; or just about
  const w = h(4);
  if (w < 0.34) {
    const c = i >> 1,
      s = i & 1 ? 1 : -1,
      H = n => hash(c, k, 960 + n),
      S = STREETS[1 + Math.floor(H(1) * 5)],
      A2 = (i & 1 ? (m.pair ?? a0) : a0) + (H(2) - 0.5) * 0.9;
    return at(
      S + (H(3) - 0.5) * broad(S),
      A2 + (s * 0.55) / S,
      (i + Math.floor(k)) & 1 ? 'idle-talking' : 'idle-listening',
      { yaw: out(A2) + (s * Math.PI) / 2, street: S },
    );
  }
  if (w < 0.56) {
    const g = Math.floor((a0 / TAU) * 4 + 4.5) % 4,
      c = ((g + 0.5) * TAU) / 4 + 0.13,
      j = i % 40,
      play = j < 3,
      ring = 2.6 + 1.5 * h(5) + (j > 20 ? 1.4 : 0),
      b = play ? j * 2.1 : h(6) * TAU,
      x = X(97, c) + X(play ? 0.9 : ring, b),
      z = Z(97, c) + Z(play ? 0.9 : ring, b);
    return at(
      Math.hypot(x, z),
      Math.atan2(z, x),
      play
        ? ['drumming', 'guitar-playing', 'singing'][j]
        : h(7) < 0.3
          ? 'dance-simple'
          : h(7) < 0.65
            ? 'clapping'
            : 'idle-listening',
      { street: 97, yaw: play ? Math.atan2(-X(1, b), -Z(1, b)) : Math.atan2(X(1, b), Z(1, b)) },
    );
  }
  const S = STREETS[Math.floor(h(8) * 6)];
  return at(S + (h(9) - 0.5) * broad(S), wander(1.3), h(3) < 0.15 ? 'sit-ground-idle' : stand, {
    street: S,
    yaw: h(5) * TAU,
  });
}
// Guards on the wall: half of them walk from gatehouse to gatehouse, the others stand where they can see something, looking out.
function aloft(m, k) {
  const { round: w, i } = m,
    stands = i % 4 < 2,
    n = w.length - 1,
    u = stands
      ? hash(i, Math.floor(k / 4), 966)
      : (k + (i >> 2)) & 1
        ? 0.03 + 0.1 * m.q(23)
        : 0.97 - 0.1 * m.q(23),
    j = Math.round(u * n);
  return at(w[j][0], w[j][1], stands ? 'idle-a' : 'idle-listening', {
    yaw: out(w[j][1]) + Math.PI,
    gear: GEAR.spear,
    street: 219,
    j,
  });
}
// Along the wall from one place on it to another.
const between = (w, A, B) => {
  const l = w.slice(Math.min(A.j, B.j), Math.max(A.j, B.j) + 1);
  return A.j > B.j ? l.reverse() : l;
};
// The way from one spot to another by the streets: legs of [r, a] to [r, a], each straight in both. Whoever lives off a street goes by the
// corners there are on the way to it (`via`, from the street inwards).
function path(m, A, B) {
  const off = (m.q(20) - 0.5) * 2.8,
    W = [[A.r, A.a]];
  let a = A.a;
  // inside a house one goes by its door: out of the one, and into the other
  const within = A.via && B.via && A.place === B.place && (A.place || A.via === B.via),
    out = A.via && !within ? A.via.toReversed() : [],
    into = B.via && !within ? B.via : [];
  if (within) {
    if (Math.abs(A.r - B.r) + Math.abs(wrap(A.a - B.a)) > 1e-6) W.push(A.via.at(-1));
    W.push([B.r, B.a]);
    return along(W);
  }
  const go = (r, b) => {
      b = a + wrap(b - a);
      W.push([r, b]);
      a = b;
    },
    s = A.street + off,
    t = B.street + off,
    to = into[0]?.[1] ?? B.a;
  for (const q of out) go(...q);
  go(s, a);
  if (Math.abs(A.street - B.street) > 1) {
    const same = zone(A.street) === zone(B.street),
      mid = a + wrap(to - a) * 0.5,
      l = (same ? near16 : near8)(mid) + 0;
    const v = off * (same ? 0.35 : 0.8);
    go(s, l + v / s);
    go(t, l + v / t);
  }
  go(t, to);
  for (const q of into) go(...q);
  go(B.r, B.a);
  return along(W);
}
function along(W) {
  const L = [];
  let d = 0;
  for (let i = 1; i < W.length; i++) {
    const p = W[i - 1],
      q = W[i],
      e = Math.hypot(q[0] - p[0], ((q[1] - p[1]) * (p[0] + q[0])) / 2);
    if (e < 0.01) continue;
    L.push([p[0], p[1], q[0], q[1], d, e]);
    d += e;
  }
  return { L, long: d };
}
// Who rules, who leads the guards, and those who stand by them: the last few of the thousand. By day the ruler sits before the seat and walks
// the top terrace; the commander keeps to the armoury, which is the hall behind the market at STORE.
const ROLES = { 999: 'ruler', 998: 'commander' },
  STORE = (2.5 * TAU) / 8,
  SEAT = TAU / 8; // which way from the middle
export const THRONE = [0.52, 0.32]; // how high, and how far its edge is from where one sits
for (const i in COURT) ROLES[i] = COURT[i].role; // the ministers (court.js)
for (let i = 0; i < 4; i++) {
  ROLES[990 + i] = 'by the ruler';
  ROLES[994 + i] = 'by the armoury';
}
function office(m, k) {
  if (m.i in COURT) return Hall.spot(m, k, SLOT, at);
  const part = (((k * SLOT) % 1) + 1) % 1,
    night = part > 0.66 && part < 0.97,
    j = m.i & 1 ? 1 : -1,
    back = m.i % 4 > 1,
    guard = { gear: GEAR.spear },
    a = SEAT + (part > 0.3 && part < 0.5 ? 0.9 * ((Math.floor(k) % 3) - 1) : 0),
    sits = a === SEAT;
  if (m.role === 'ruler')
    return night
      ? at(30.5, SEAT, 'in', { in: true, street: 40 })
      : at(sits ? 31 : 44, a, sits ? 'sitting-idle' : 'idle-foldarms', {
          seat: sits && THRONE,
          yaw: out(a) + Math.PI,
          street: 40,
        });
  if (m.role === 'by the ruler')
    return at(night ? 32 : sits ? 33 - (back ? 2.5 : 0) : 46, a + (j * (back ? 3.4 : 2.3)) / 33, 'idle-a', {
      yaw: out(a) + Math.PI,
      street: 40,
      ...guard,
    });
  if (m.role === 'commander')
    return night
      ? at(76.6, STORE + 0.1, 'in', { in: true, street: 82 })
      : k % 3 === 0
        ? at(INNER - 3, STORE, 'idle-foldarms', { yaw: out(STORE) + Math.PI, street: 128, gear: GEAR.sword })
        : at(83.4, STORE + 1.5 / 83, 'idle-foldarms', {
            yaw: out(STORE) + Math.PI,
            street: 82,
            gear: GEAR.sword,
          });
  return at(back ? 84.5 : 82.6, STORE + (j * (back ? 6 : 2.4)) / 83, night && back ? 'in' : 'idle-a', {
    yaw: out(STORE) + Math.PI,
    street: 82,
    in: night && back,
    ...guard,
  });
}

// Streets whose people are somebody, each with a trade, coin and a door (street/rules.js): so far one, inside the first gate of Meridian. store: the granary,
// which is the hall behind the market nearest to it.
const LIVED = {
  meridian: { r: 186, span: [0, TAU / 8], gate: [224, 0], store: [84, TAU / 16] },
  // the middle street of the quarter that grew (quarter.js), and the alleys off it. hire: where one stands who looks for work
  hartholm: {
    r: 186,
    span: [TAU / 4, TAU / 2],
    gate: [224, TAU / 4],
    store: [84, (3.5 * TAU) / 8],
    hire: [217.5, TAU / 4 + 0.05],
  },
};

export class City extends Part {
  constructor(g, { day, id }) {
    super();
    const CITY = (this.at = CITIES.find(c => c.id === id)),
      kind = (this.kind = KINDS[id]),
      DEF = (this.def = { kin: 'human', first: [], ...kind.def });
    this.g = g;
    this.secs = day;
    const stage = (this.stage = g.stage.part());
    this.name = id;
    this.title = kind.name;
    this.eye = stage.eye;
    this.things = [];
    this.places = new Places(this);
    this.clubs = new Clubs(this);
    this.hall = new Hall(this);
    this.grid = new Map();
    this.built = false;
    this.folk = [];
    this.alert = 0;
    this.gates = [0, 1, 2, 3].map(i => ({ a: (i * TAU) / 4, shut: 0, want: 0, told: 0 }));
    const world = (this.world = {
      tag: 901 + CITIES.indexOf(CITY),
      s: {
        people: {},
        folks: { [FOLK]: { leader: null, regard: {} } },
        parties: [],
        log: [],
        marks: [],
        places: { city: { folk: FOLK, houses: 0 } },
        roads: {},
        you: {},
        hour: 0,
      },
      set: { folks: {} },
      at: () => [],
      abroad: () => true,
      kin: () => 'human',
      age: p => -p.born,
      def: () => DEF,
      leader: () => null,
      fighters: () => [],
      own: f => world.s.you[f] ?? 0,
      you: f => Math.min(this.g.law?.bars(this) ?? 1, Math.max(-1, Math.min(1, world.own(f) + (bearing.of?.sway(DEF) ?? 0)))), // prettier-ignore
      wrong: (f, by) => {
        world.s.you[FOLK] = Math.max(-1, Math.min(1, world.own(FOLK) + by));
        bearing.of?.done(DEF, by);
      },
      talk: (o, n) => this.#say(o, n),
      calm: () => this.places.brawling(this.g.st), // a blow with the fist in a tavern is nobody else's business
      strike: (p, hurt) => {
        if (this.places.brawling(this.g.st)) return (this.places.punched(p), false);
        const fresh = p.health,
          armed = p.job === 'guard';
        p.health -= hurt;
        if (fresh > 0) world.wrong(FOLK, armed ? -0.3 : -0.35);
        if (!armed && world.you(FOLK) > -0.95) bearing.of?.wicked(p.health < 0.05 ? 0.25 : 0.06);
        this.alert = 40;
        if (p.health > 0.05) {
          if (p.street) this.street.struck(p, false);
          return false;
        }
        world.wrong(FOLK, -0.4);
        p.dead = true;
        if (this.folk[p.id - 1]) this.dead[p.id - 1] = this.now;
        if (this.folk[p.id - 1])
          this.#killed(this.folk[p.id - 1]); // others are guests
        else if (p.street) {
          this.#killed({ p, job: p.job });
          this.street.struck(p, true);
        }
        return true;
      },
    });
    this.homes = new Homes(stage, {
      homes: [{ id: 'city', x: CITY.x, y: CITY.y, z: CITY.z, world, fire: false, lamps: [] }],
      road: () => 99,
      sample: () => CITY.y,
      daub: kind.daub,
      smoke: 0,
    });
    this.homes.U.uOld.value.set(kind.old);
    this.people = new People(
      stage,
      this.homes,
      { up: (x, z) => this.up(x, z), clear: () => true },
      { day, max: 80 },
    );
    this.people.more = (add, now) => this.#near(add, now);
    this.throng = new Throng(stage, g.stage.moves, CLIPS, {
      max: PEOPLE,
      uFolk: this.homes.U.uFolk,
      uFire: this.homes.U.uFire,
      uBounce: this.homes.U.uBounce,
    });
    this.quarter = kind.quarter ? new Quarter(this, kind.quarter) : null;
    this.rampart = new Rampart(this, { keep: BY_WALL, crowded: !!kind.quarter });
    this.minster = kind.minster ? new Minster(this, { ...kind.minster, names: [A, B] }) : null;
    this.lamps = [];
    for (const [r, n] of [
      [186, 32],
      [150, 24],
      [128, 20],
      [97, 22],
      [62, 16],
      [219, 32],
    ])
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.3) * TAU) / n;
        this.lamps.push([X(r, a), rise(r, a) + 3.4, Z(r, a), 0.9, 0.9]);
      }
    this.lamps.push([0, rise(0, 0) + 90, 0, 9, 2]);
    this.street = LIVED[id] ? new StreetLife(this, { ...LIVED[id], path, names: [A, B] }) : null;
    if (this.street) this.lamps.push(...this.street.look.lamps);
  }
  get ready() {
    return this.built && (!this.street || !!this.street.today);
  }
  get dead() {
    return ((this.g.st.cityDead ??= {})[this.name] ??= {});
  }
  // How high the streets and courts are, from the city's middle. Not the wall, which goes over them.
  #floor(x, z) {
    return (
      this.at.y +
      rise(Math.hypot(x, z), Math.atan2(z, x)) +
      (this.quarter?.lift(x, z) ?? 0) +
      (this.minster?.lift(x, z) ?? 0)
    );
  }
  up(x, z) {
    const CITY = this.at;
    const r = Math.hypot(x - CITY.x, z - CITY.z);
    if (r > WALL - 4) {
      const y = this.rampart.walk(x - CITY.x, z - CITY.z);
      if (y !== null) return CITY.y + y;
    }
    return this.rampart.within(x - CITY.x, z - CITY.z, 3)
      ? this.#floor(x - CITY.x, z - CITY.z)
      : this.stage.clip.h(x, z);
  }
  *build() {
    const b = yield* build(this.things, this.at, this.kind, this.places),
      CITY = this.at;
    this.stand = b.stand; // what stands in the streets: [{ r, a, what }]
    this.boards = b.stand
      .filter(o => o.what === 'board')
      .map(({ r, a }) => ({ x: CITY.x + X(r, a), z: CITY.z + Z(r, a) }));
    this.rows = b.doors;
    if (this.quarter) {
      if (!this.quarter.start) this.quarter.begin(this.g.st.seed, this.g.st.era + this.g.st.T);
      while (this.quarter.tend()) yield;
    }
    while (this.rampart.tend()) yield;
    this.minster?.begin(this.g.st.seed);
    this.doors = [...this.rows, ...(this.quarter?.list ?? [])];
    const put = (m, casts = true) => {
      const o = new THREE.Mesh(given(m.geometry()), this.homes.mat);
      o.renderOrder = 1;
      this.stage.put(o, CITY, casts);
      return o;
    };
    for (const s of b.sectors) {
      put(s.near);
      this.stage.put(soilMesh(s.soil, this.stage, this.homes), CITY, false);
      const o = put(s.fine, false),
        g = o.geometry.boundingSphere;
      (this.fine ??= []).push([o, CITY.x + g.center.x, CITY.z + g.center.z, g.radius]);
      yield;
    }
    put(b.middle);
    this.#grilles();
    for (const t of this.things) {
      const C = 24,
        r = t.R + 2;
      for (let i = Math.floor((t.d.x - r) / C); i <= Math.floor((t.d.x + r) / C); i++)
        for (let j = Math.floor((t.d.z - r) / C); j <= Math.floor((t.d.z + r) / C); j++) {
          const k = i * 4096 + j;
          let l = this.grid.get(k);
          if (!l) this.grid.set(k, (l = []));
          l.push(t);
        }
    }
    this.folk = yield* settle(this.doors, this.kind);
    this.#walls();
    for (const m of this.folk) {
      if (m.i & 1) m.pair = this.folk[m.i - 1].home.a;
      this.world.s.people[m.p.id] = m.p;
    }
    if (this.street) this.folk.forEach(m => (m.moved = this.street.mine(m) && !Places.has(m.i)));
    this.built = true;
  }
  #grilles() {
    // iron, let down between the towers when somebody is not wanted
    const CITY = this.at;
    for (const g of this.gates) {
      const b = new Mason(0.3);
      for (let i = 0; i < 12; i++)
        b.block(-4.4 + i * 0.8, 0, 0, 0.16, 10.4, 0.16, { mat: IRON, solid: false });
      for (let i = 0; i < 9; i++) b.block(0, 0.7 + i * 1.15, 0, 9.4, 0.16, 0.2, { mat: IRON, solid: false });
      b.solidOnly(
        [
          [-5, -1, -0.4],
          [5, -1, -0.4],
          [5, -1, 0.4],
          [-5, -1, 0.4],
          [-5, 10, -0.4],
          [5, 10, -0.4],
          [5, 10, 0.4],
          [-5, 10, 0.4],
        ],
        IRON,
      );
      const o = new THREE.Mesh(b.geometry(), this.homes.mat),
        r = WALL + 3;
      o.rotation.y = out(g.a);
      g.at = { x: CITY.x + X(r, g.a), y: CITY.y + 10, z: CITY.z + Z(r, g.a) };
      this.stage.put(o, g.at, false);
      g.thing = {
        d: { x: g.at.x, z: g.at.z, y: CITY.y, yaw: out(g.a) },
        solids: b.solids,
        rooms: [],
        R: 6,
        reach: 6,
      };
    }
  }
  // Which guards have the wall: every third of those who otherwise go round the streets.
  #walls() {
    const { ways } = this.rampart;
    this.drawn = ways;
    for (const m of this.folk)
      if (m.job === 'guard' && m.i >= 64 && !m.role && m.i % 3 === 0) {
        m.round = ways[Math.floor(m.i / 3) % ways.length];
        m.k = NaN;
      }
  }
  // Houses have come or gone. Whoever lost theirs moves in where there is room, and a new house is taken by the two who live most crowded.
  moved(added, gone) {
    const { folk } = this,
      out = new Set(gone.map(d => d.i));
    this.doors = [...this.rows, ...this.quarter.list];
    const at = new Map(this.doors.map(d => [d.i, d]));
    const many = new Map(this.doors.map(d => [d.i, 0]));
    for (const m of folk) if (many.has(m.home.i)) many.set(m.home.i, many.get(m.home.i) + 1);
    const move = (m, d) => {
      many.set(m.home.i, (many.get(m.home.i) ?? 1) - 1);
      many.set(d.i, many.get(d.i) + 1);
      m.home = d;
      m.k = NaN;
    };
    const free = [...added];
    for (const m of folk) {
      if (!out.has(m.home.i)) {
        m.home = at.get(m.home.i) ?? m.home;
        continue;
      }
      const l = free.length ? free : this.quarter.list,
        d = l.reduce((b, d) => (many.get(d.i) < many.get(b.i) ? d : b));
      move(m, d);
    }
    for (const d of added)
      while (many.get(d.i) < 2) {
        const m = folk.reduce((b, m) => (many.get(m.home.i) > many.get(b.home.i) ? m : b));
        if (many.get(m.home.i) < 3) break;
        move(m, d);
      }
    for (const m of folk) if (m.i & 1) m.pair = folk[m.i - 1].home.a;
    if (this.street) {
      for (const m of folk) m.moved = this.street.mine(m);
      this.street.moved();
    }
    this.onDoors?.(added, gone);
  }
  // Another world: everybody lives where they would have lived in it from the start.
  #resettle() {
    if (!this.quarter || !this.rows) return;
    this.doors = [...this.rows, ...this.quarter.list];
    for (const m of this.folk) {
      m.home = homeOf(m, this.doors);
      m.k = NaN;
    }
    for (const m of this.folk) if (m.i & 1) m.pair = this.folk[m.i - 1].home.a;
    if (this.street) for (const m of this.folk) m.moved = this.street.mine(m);
  }
  // An upper window over a door, by the door's number: { x, y: of that floor, z, yaw }, or nothing.
  window(i) {
    return this.quarter?.high.get(i) ?? this.rows?.find(d => d.i === i)?.high ?? null;
  }
  around(x, z, r) {
    const C = 24,
      l = this.grid.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) ?? [],
      o = l.filter(t => Math.hypot(t.d.x - x, t.d.z - z) < r + t.R);
    for (const g of this.gates)
      if (g.shut > 0.5 && g.thing && Math.hypot(g.at.x - x, g.at.z - z) < r + 6) o.push(g.thing);
    if (this.quarter) o.push(...this.quarter.around(x, z, r));
    if (this.street) o.push(...this.street.around(x, z, r));
    o.push(...this.rampart.around(x, z, r));
    this.places.around(x, z, r, o);
    this.clubs.around(x, z, r, o);
    this.minster?.around(x, z, r, o);
    return o;
  }
  // Where somebody is now. Their way through a stretch of the day is worked out once, when it begins.
  where(m, day, o) {
    const CITY = this.at;
    const off = m.q(21) * SLOT,
      k = Math.floor((day + off) / SLOT);
    if (m.k !== k) {
      const from = k * SLOT - off;
      m.A = m.k === k - 1 ? m.B : spot(m, k - 1, this.places, from - SLOT); // what somebody does can hang on what has happened: they start from where they were
      m.k = k;
      m.B = spot(m, k, this.places, from);
      m.way = m.round ? along(between(m.round, m.A, m.B)) : path(m, m.A, m.B);
    }
    const { way, B } = m,
      gone = (day + off - k * SLOT) * this.secs,
      v = Math.max(m.pace, way.long / (SLOT * this.secs * 0.9)),
      d = gone * v;
    let r = B.r,
      a = B.a,
      go = 0,
      yaw = B.yaw;
    if (d < way.long) {
      const L = way.L;
      let i = 0;
      while (i < L.length - 1 && d > L[i + 1][4]) i++;
      const [r0, a0, r1, a1, s, e] = L[i],
        u = Math.min(1, (d - s) / e);
      r = lerp(r0, r1, u);
      a = lerp(a0, a1, u);
      go = v;
      const dr = r1 - r0,
        da = (a1 - a0) * r,
        dx = Math.cos(a) * dr - Math.sin(a) * da,
        dz = Math.sin(a) * dr + Math.cos(a) * da;
      yaw = Math.atan2(-dx, -dz);
    }
    o.x = CITY.x + Math.cos(a) * r;
    o.z = CITY.z + Math.sin(a) * r;
    o.y = m.round ? this.up(o.x, o.z) : this.#floor(o.x - CITY.x, o.z - CITY.z);
    o.yaw = yaw ?? m.q(22) * TAU;
    o.go = go;
    o.act = go ? null : B.act;
    o.gear = go || B.act !== 'in' ? B.gear : GEAR.none;
    o.hid = !go && B.in;
    o.seat = !go && B.seat;
    o.high = go ? undefined : B.high;
    return o;
  }
  // Whether somebody so far off can be in the picture. The view is that of the last frame, hence the room round it for someone turning.
  #seen(x, y, z, d) {
    BALL.center.set(x, y, z);
    BALL.radius = 2 + d * 0.2;
    return this.stage.frustum.intersectsSphere(BALL);
  }
  // The nearest are full people; the others are only seen.
  #near(add, day) {
    const { eye, throng, people } = this,
      o = (this.o ??= {}),
      CITY = this.at,
      near = (this.close ??= []);
    near.length = 0;
    throng.begin();
    if (!this.built || this.asleep) {
      throng.end();
      return;
    }
    const { fray } = people,
      W = this.world,
      far = Math.hypot(eye.x - CITY.x, eye.z - CITY.z),
      share = this.g.quality?.people ?? 1, // Settings: how many people are drawn
      see = far > 700 ? 0 : 460 * (0.4 + 0.6 * share);
    let seen = 0;
    // whoever is playing may be the one who rules here
    const reign = this.office('ruler')?.you ? this.g.life.now : null,
      { st } = this.g;
    reign?.guests?.((p, q) => add(W, p, { doing: 'city', y: this.up(q.x, q.z), ...q }));
    const show = (m, o) => {
      const dx = o.x - eye.x,
        dz = o.z - eye.z,
        d = Math.hypot(dx, dz),
        busy = fray.has(W.tag * 1e5 + m.p.id);
      if (d > see) return;
      seen++;
      // whoever has a body keeps it a little longer, or they would go to and fro at the edge
      const has = throng.of(m).bodied >= throng.tick - 1;
      if (d < (has ? 48 : 46) || busy || throng.lingers(m))
        near.push([
          busy ? -1 : has ? d * 0.95 : d,
          m,
          {
            x: o.x,
            z: o.z,
            y: o.y,
            yaw: o.yaw,
            act: o.act,
            gear: o.gear,
            go: o.go,
            seat: o.seat,
            high: o.high,
            time: o.time,
            exact: o.exact,
            doing: 'city',
          },
          !busy && d > 48,
        ]);
      else if (d < 70 || this.#seen(dx, o.y + 1 - eye.y, dz, d)) this.#afar(m, o);
    };
    for (const m of this.folk) {
      if (m.moved || m.gone || (reign && m.role === 'ruler')) continue;
      if (m.p.dead) {
        if (
          m.role === 'ruler' || m.role === 'commander'
            ? this.office(m.role) && this.office(m.role).since > (this.dead[m.i] ?? 0)
            : day - (this.dead[m.i] ?? 0) > 25
        ) {
          m.p.dead = false;
          m.p.health = 1;
          delete this.dead[m.i];
        } else continue;
      } else if (m.p.health < 1) m.p.health = Math.min(1, m.p.health + 0.00004);
      this.where(m, day, o);
      const busy = fray.has(W.tag * 1e5 + m.p.id);
      if (o.hid && !busy) continue;
      if (reign && !busy && !o.go && Math.hypot(o.x - st.x, o.z - st.z) < 8) {
        o.act = m.job === 'guard' ? 'salute' : 'kneel';
        o.gear = GEAR.none;
        o.yaw = Math.atan2(o.x - st.x, o.z - st.z);
      }
      show(m, o);
    }
    this.street?.each(show);
    near.sort((a, b) => a[0] - b[0]);
    const most = 78 * share;
    near.forEach(([, m, q, off], i) => {
      off ||= i >= most;
      if (!off || (i < most + 8 && throng.lingers(m))) {
        const w = throng.bodied(m, off);
        q.from = throng.of(m);
        add(W, m.p, {
          ...q,
          act: q.act ?? undefined,
          armed: m.job === 'guard' && q.act !== 'lantern',
          hood: m.hood,
          tone: m.tone,
          wear: m.role === 'ruler' ? undefined : q.wear,
        });
        if (off || w > 0) this.#afar(m, q, w);
      } else this.#afar(m, q);
    });
    this.seen = seen;
    throng.end();
  }
  // The city as the trade of the whole map knows it: its ruler and commander, how many men it has, and what is in its armoury.
  get trade() {
    return this.g.roads?.trade;
  }
  get side() {
    return this.name === 'meridian' ? 'throne' : 'free';
  }
  get books() {
    return this.trade?.s.sides[this.side];
  }
  office(what) {
    return this.books?.[what];
  }
  #killed(m) {
    const { trade, side, at: C } = this;
    if (!trade) return;
    const seen = this.people.list.some(o => !o.dead && o.p !== m.p && o.d < 45),
      e =
        m.role === 'ruler' || m.role === 'commander'
          ? trade.fell(side, m.role, 'you')
          : m.i in COURT
            ? trade.fell(side, trade.court(side).post(this.hall.has(m.role)) ?? m.role, 'you')
            : this.g.ledger.note('murdered', Math.floor(this.now), C.x, C.z, {
                by: 'you',
                to: side,
                name: m.p.name,
                w: 1,
              });
    if (seen)
      trade.want(
        side,
        'you',
        { ruler: 9, commander: 5, regent: 7 }[m.role] ??
          (m.i in COURT ? 4 : undefined) ??
          (m.job === 'guard' ? 1.2 : 1.5),
        this.g.st.x,
        this.g.st.z,
        e?.id,
      );
    if (m.role === 'ruler' || m.role === 'commander') this.onFell?.(m.role, m.p.name, this);
  }
  // The armoury, for whoever gets as far as its racks: [{ d, label, act }]
  hands(st) {
    const l = [],
      B = this.books;
    if (this.built && this.street) l.push(...this.street.hands(st));
    if (!this.built || !B) return l;
    const x = this.at.x + X(82, STORE),
      z = this.at.z + Z(82, STORE),
      d = Math.hypot(x - st.x, z - st.z);
    // the stalls round the market, while there is light
    const hour = ((this.now % 1) + 1) % 1,
      r = Math.hypot(st.x - this.at.x, st.z - this.at.z);
    if (Math.abs(r - 97) < 6 && hour < 0.62) {
      const a = Math.atan2(st.z - this.at.z, st.x - this.at.x),
        n = Math.floor((a / TAU + 1) * 44) % 44,
        at = ((n + 0.5) * TAU) / 44,
        q = 97 + (n % 2 ? 1.3 : -1.3),
        far = Math.hypot(this.at.x + X(q, at) - st.x, this.at.z + Z(q, at) - st.z),
        kind = ['weaver', 'smith', 'bowyer', 'weaver'][n % 4];
      if (far < 3.2 && Math.abs(wrap(at - near8(at))) * 97 >= 7 && !Places.clear(97, at))
        l.push({
          d: far * 0.5,
          label: { weaver: 'See the clothes', smith: 'See what the smith has', bowyer: 'See the bows' }[kind],
          act: () => (kind === 'smith' ? this.g.trade(kind, '', this.places.counter()) : this.g.trade(kind)),
        });
    }
    this.places.hands(st, l);
    this.clubs.hands(st, l);
    this.hall.hands(st, l);
    this.hall.tellable(st, l);
    this.minster?.hands(st, l);
    if (d > 6 || B.arms < 4) return l;
    const caught = w => {
      const g = this.people.list.filter(o => o.p.job === 'guard' && !o.dead && o.d < 32);
      if (!g.length) return this.onNews?.('Nobody saw you. In the morning they will count.');
      this.world.wrong(FOLK, -w);
      this.alert = 60;
      this.trade.want(this.side, 'you', 5 * w, st.x, st.z);
      for (const o of g) this.people.rouse(o, 'fight');
    };
    if (st.sword === 2 && B.arms > 8)
      l.push({
        d: d * 0.3 + 0.1,
        label: 'Set fire to the armoury',
        act: () => {
          this.trade.plunder(this.side, B.arms * 0.85, 'you', true);
          this.burning = this.now;
          bearing.of?.wicked(0.08);
          caught(0.8);
        },
      });
    else
      l.push({
        d: d * 0.3,
        label: 'Take arms from the racks',
        act: () => {
          this.trade.plunder(this.side, 16, 'you');
          arm(st, SWORD);
          arm(st, SPEAR);
          st.sword = SWORD;
          st.shield = 1;
          st.wear |= WEAR.helmet | WEAR.plates;
          st.bag.coin += 6;
          caught(0.5);
        },
      });
    return l;
  }
  // Somebody seen from afar. w: how much of them, while they change from a body to a picture or back (Throng).
  #afar(m, o, w = 1) {
    const { throng, people, world } = this,
      id = people.id(world, m.p),
      guard = m.job === 'guard',
      does = (this.does ??= { sit: 0, work: 0 });
    // the same choice their body makes
    Object.assign(does, { id, p: m.p, gear: guard && o.gear === undefined ? GEAR.spear : o.gear, act: o.act, tall: m.tall }); // prettier-ignore
    const q = throng.step(
      m,
      habit(does, o.go ?? 0, this.stage.U.uTime.value, USES),
      people.crowd.known.get(id)?.mover,
    );
    // a little beside their place, as their body is (base/weave.js)
    const [dx, dz, turn] = people.weave?.far(m, id, o.x, o.z, o.yaw, o.go > 0.35) ?? [0, 0, 0];
    throng.add(
      o.x + dx,
      o.y,
      o.z + dz,
      o.yaw + turn,
      m.tall,
      q.clip,
      q.t,
      m.p.dye,
      m.tone,
      m.hood,
      guard ? GEAR.spear + WEAR.helmet : -1,
      people.fit(world, m.p, { x: o.x, z: o.z, hood: m.hood, armed: guard }),
      w,
    );
  }
  #say(o, n) {
    if (o.p.street) return this.street.says(o.p, n) ?? 'Hm.';
    const m = this.folk[o.p.id - 1],
      own = this.g.life?.says(o.p, n, m, this);
    if (own) return own;
    const T = this.places.says(m, n) ?? this.clubs.says(m, n) ?? this.#hears(m, n);
    if (T) return T;
    const v = this.world.you(FOLK),
      any = l => l[Math.floor(hash(m.i, n, 947) * l.length)];
    if (v < -0.4)
      return any(['Guards! Guards!', 'Please. I have not done anything.', 'It is them. It is them!']);
    if (v < -0.15)
      return m.job === 'guard'
        ? 'You have been let in. Do not make me sorry.'
        : any(['I would rather not be seen with you.', 'I have heard about you.']);
    if (v > 0.45 && n === 0)
      return any(['You! They talk about you at the well.', 'Go where you like. Everyone knows you here.']);
    return any(SAY[m.job].concat(MORE[this.name][m.job] ?? []));
  }
  // What the people of a city talk about, when there is something to talk about.
  #hears(m, n) {
    const { books: B, trade } = this;
    if (!B || this.world.you(FOLK) < -0.15) return null;
    const other = this.kind.rival,
      war = trade.atWar('throne', 'free'),
      R = B.ruler,
      one = l => l[Math.floor(hash(m.i, n, 948) * l.length)];
    if (m.i in COURT) return this.hall.says(m.role, n);
    const q = this.trade.court(this.side).regent;
    if (m.role === 'ruler' && q)
      return n ? `${q.name} says I may keep the dog.` : `I am not to say anything. You can ask ${q.name}.`;
    if (m.role === 'ruler')
      return n
        ? one([
            'You may go down the way you came up.',
            B.uproar > 0.3
              ? 'I have not been doing this long. Nor will I, if they have their way.'
              : 'Nine hundred people, and each of them wants the road to be safe.',
          ])
        : R.just > 0.62
          ? 'You came all the way up. Say what you need, if I can give it.'
          : R.just < 0.33
            ? 'Who let this up here?'
            : 'Speak, then. Briefly.';
    if (m.role === 'commander')
      return n
        ? `I have ${Math.round(B.men)} who can stand in a line, and arms for ${Math.round(B.arms / 1)}.`
        : war
          ? `If you are for ${other}, say it now and save us both the walk.`
          : B.arms < 25
            ? 'Do not look in there. There is nothing in there. That is the trouble.'
            : 'The racks are counted every morning.';
    if (m.role) return null;
    if (!R && hash(m.i, 5, 949) < 0.7)
      return one([
        'Have you heard? Dead. Up there, in front of everybody.',
        'Who gives the orders now? Nobody will say.',
        'My brother is on the gate. He says none of them know what to do.',
      ]);
    if (B.uproar > 0.4 && n % 2 === 0)
      return `${R?.name ?? 'Nobody'}. That is who we have now. ${R?.just > 0.62 ? 'It could be worse.' : R?.just < 0.33 ? 'It could not be worse.' : 'We will see.'}`;
    const told = this.hall.gossip(m, n);
    if (told) return told;
    if (war && hash(m.i, n, 951) < 0.4)
      return one([
        `My son has gone to fight ${other}.`,
        `They say ${other} started it.`,
        'Bread is up again. It is always up, in a war.',
      ]);
    const seen = n % 3 === 2 && hash(m.i, 7, 949) < 0.5 && this.quarter?.news(this.now, m.i);
    if (seen) return seen;
    if (n % 3 === 1 && hash(m.i, 6, 949) < 0.6) return this.g.roads.news(m.i % 7);
    return null;
  }
  spots() {
    return this.clubs.spots();
  }
  tend(dt, all) {
    if (this.built && !this.asleep) {
      while (this.quarter?.tend() && all);
      while (this.rampart.tend() && all);
    }
    if (!this.work && !this.built) this.work = this.build();
    if (this.work) {
      do {
        if (this.work.next().done) {
          this.work = null;
          break;
        }
      } while (all);
    }
    if (this.built) this.street?.tend(all);
  }
  update(dt, { day, playing }) {
    this.now = day;
    const { st } = this.g,
      { eye, at: CITY } = this,
      far = Math.hypot(st.x - CITY.x, st.z - CITY.z);
    this.asleep = far > 900;
    if (!this.built) return;
    this.quarter?.update(st.era + st.T, st);
    this.rampart.update(dt);
    if (this.drawn !== this.rampart.ways) this.#walls();
    this.world.s.hour = day * 24;
    const you = this.world.you(FOLK);
    this.alert = Math.max(0, this.alert - dt);
    if ((this.lit = (this.lit ?? 0) - dt) < 0) {
      this.lit = 0.4;
      const h = this.homes.list[0];
      h.lamps =
        this.homes.stage.sky.sun.y > 0.1
          ? this.places.flames()
          : this.lamps
              .map(l => [Math.hypot(l[0] + CITY.x - eye.x, l[2] + CITY.z - eye.z) - (l[3] > 5 ? 1e4 : 0), l])
              .sort((a, b) => a[0] - b[0])
              .slice(0, 14)
              .map(l => l[1])
              .concat(this.places.flames());
    }
    if (this.fine && (this.sort = (this.sort ?? 0) - dt) < 0) {
      this.sort = 0.3;
      for (const [l, far] of [
        [this.fine, 130],
        [this.quarter?.fine ?? [], 85], // where houses stand close one doesn't see far
        [this.rampart.fine, 130],
      ])
        for (const [o, x, z, r] of l) o.visible = Math.hypot(x - eye.x, z - eye.z, eye.y - CITY.y) < r + far;
    }
    for (const what of ['ruler', 'commander']) {
      const p = this.office(what),
        m = this.folk[what === 'ruler' ? 999 : 998];
      if (p && !m.p.dead && m.p.name !== p.name) {
        m.p.name = p.name;
        m.p.health = 1;
        m.p.dye = what === 'ruler' ? 3 : this.kind.def.dye;
        m.p.born = -p.age;
      }
    }
    this.hall.update(this.folk);
    this.#gate(dt, st, you, playing);
    if (far < WALL + 60) this.places.update(dt, day, st, playing);
    if (far < WALL + 60) this.clubs.update(dt);
    this.minster?.update(dt, day);
    this.people.update(dt, day, st, playing);
    this.street?.draw(dt);
    this.homes.update(dt, day, [], [], { x: 0, y: 0 });
    if (playing && you < -0.45 && this.rampart.within(st.x - CITY.x, st.z - CITY.z) && !st.out)
      for (const o of this.people.list)
        if (o.p.job === 'guard' && !o.dead && o.d < (this.alert ? 46 : 30) && Math.abs(o.y - st.y) < 4)
          this.people.rouse(o, 'fight'); // inside the walls and not wanted
  }
  // Who may come in. Guards on the gate look at whoever walks up: friends pass, strangers pass, those with a bad name find the grille down, and enemies are attacked.
  #gate(dt, st, you, playing) {
    const CITY = this.at,
      outside = !this.rampart.within(st.x - CITY.x, st.z - CITY.z, 3);
    for (const g of this.gates) {
      const x = st.x - g.at.x,
        z = st.z - g.at.z,
        d = Math.hypot(x, z);
      g.want = you < -0.15 && d < 60 && (outside || you < -0.45) ? 1 : 0;
      g.shut += Math.max(-dt * 0.5, Math.min(dt * 1.4, g.want - g.shut));
      g.at.y = CITY.y + 10.2 * (1 - g.shut);
      g.told = Math.max(0, g.told - dt);
      if (!playing || g.told > 0 || !outside || d > 26) continue;
      g.told = 60;
      this.onGate?.(you < -0.45 ? 'enemy' : you < -0.15 ? 'barred' : you > 0.45 ? 'friend' : 'stranger', g);
      if (you < -0.45) this.alert = 30;
    }
  }
  clear() {
    this.people.fray.clear();
    this.people.lying.length = 0;
  }
  save() {
    return {
      ...this.world.s.you,
      quarter: this.quarter?.save(),
      ...(this.street && { street: this.street.save() }),
    };
  }
  load(y) {
    const { quarter, street, ...you } = y ?? {};
    this.world.s.you = you;
    this.street?.load(street);
    if (this.quarter) {
      this.quarter.begin(this.g.st.seed, this.g.st.era + this.g.st.T, quarter, this.built);
      if (this.built) this.#resettle();
      if (this.built) this.minster?.begin(this.g.st.seed);
    }
    if (this.built) this.rampart.look(true);
    for (const i in this.dead) if (this.folk[i]) this.folk[i].p.dead = true;
  }
  // Outside the nearest gate: where somebody who was thrown out wakes up.
  outside(x, z) {
    const C = this.at,
      g = (Math.round(Math.atan2(z - C.z, x - C.x) / (TAU / 4)) * TAU) / 4,
      r = WALL + 62;
    return Math.hypot(x - C.x, z - C.z) > WALL + 40
      ? null
      : { x: C.x + X(r, g + 0.02), z: C.z + Z(r, g + 0.02), yaw: out(g), pitch: 0 };
  }
  front(k) {
    const its = this.minster?.front(k);
    if (its) return { ...its, y: this.up(its.x, its.z) };
    const C = this.at,
      [r, a, to = 0, y] =
        {
          gate: [WALL + 46, 0.03, 0],
          wall: [218, 0.5, 260, 0.62],
          market: [97, 0.1, 97, 0.9],
          seat: [47, SEAT, 0],
          armoury: [94, STORE, 70],
          street: [186.5, 0.1, 188, 0.4],
        }[k] ?? (k.startsWith('in ') ? this.places.inside(k.slice(3)) : this.places.front(k)),
      x = C.x + X(r, a),
      z = C.z + Z(r, a),
      tx = C.x + X(to, y ?? a),
      tz = C.z + Z(to, y ?? a);
    return { x, z, y: this.up(x, z), yaw: Math.atan2(x - tx, z - tz), pitch: k === 'gate' ? 0.16 : 0.05 };
  }
}
