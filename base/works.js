// Things somebody has built with their own hands, drawn as far as they have got: a plan of pegs and string, then what stands of it. What
// there is, whose it is and who lives in it is in the ledger (ledger.js); this draws what is near and says what can be bumped into.
import { Mason } from './blocks.js';
import {
  house,
  cart,
  STONE,
  DAUB,
  WOOD,
  THATCH,
  STRAW,
  GLOW,
  BURNT,
  EARTH,
  IRON,
  windowOf,
} from './homes.js';
import { dens, siteOf, DRUMS, yard } from './camp.js';
import { customs, camps, built, palisade, flowers } from './camps.js';
import { about, hash } from './random.js';
import { firestones, KINDS, put } from './goods.js';
import { brewing } from './homestead.js';
import { draw as shaped, doorway, heights, hearthAt, DOOR } from './shaped.js';
import { Doors } from './doors.js';
import { inside } from './plan.js';
import { grassy } from './climbers.js';
import { lost, straw, LEAKS, OPEN, WALLS } from './ruin.js';
import { Past, nail, leavings, prop } from './mended.js';
import { fence, crooked, rough, rick } from './handmade.js';
import { snare, boxTrap, sunk, weir, deerNet, CARVED } from './whittle.js';
import { count } from './traps.js';
import { remnant } from './leftovers.js';
import { span } from './spans.js';
import { outhouse } from './outhouse.js';
import { fort, plot, W as FW, D as FD, PLOT } from './stronghold.js';
import { hut as shanty } from './shanty.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  part = (k, a, b) => clamp((k - a) / (b - a));
export function pegs(b, w, d) {
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      b.block((x * w) / 2, -0.2, (z * d) / 2, 0.09, 0.85, 0.09, { mat: WOOD, solid: false });
  for (const s of [-1, 1]) {
    b.block(0, 0.5, (s * d) / 2, w, 0.025, 0.025, { mat: STRAW, solid: false });
    b.block((s * w) / 2, 0.5, 0, 0.025, 0.025, d, { mat: STRAW, solid: false });
  }
}
export function logs(b, x, z, n, yaw = 0) {
  for (let i = 0; i < Math.min(n, 12); i++) {
    const row = i % 4,
      up = Math.floor(i / 4);
    b.block(
      x + Math.cos(yaw) * (row - 1.5 + up * 0.4) * 0.34,
      up * 0.28 - 0.05,
      z - Math.sin(yaw) * (row - 1.5 + up * 0.4) * 0.34,
      0.3,
      0.28,
      2.6,
      { mat: WOOD, yaw, tx: 0.8, solid: i === 1 },
    );
  }
}
// Each kind: wood it takes, how much room it needs, and how it looks when it is `k` done. h(x, z): how high the ground is there, from where it stands.
export const WORKS = {
  // the seat of sworn brothers, and what belongs to it: nobody builds these by hand
  fort: { name: 'a fort', wood: 99, room: 20, w: 2 * FW, d: 2 * FD, draw: fort },
  plot: { name: 'strips', wood: 9, room: 12, w: PLOT.w, d: PLOT.d, draw: plot },
  shanty: { name: 'a hut', wood: 9, room: 3, w: 3.2, d: 2.8, draw: (b, k, o, h) => void shanty(b, { W: 3.2, D: 2.8, seed: o.seed, years: o.years }, h) }, // prettier-ignore
  fire: {
    name: 'a fire',
    wood: 1,
    room: 1.4,
    bare: 1.5, // no grass this far round it, for roofs.js
    quick: true,
    draw(b, k, o) {
      firestones(b, 0.62, Math.round((o?.x ?? 0) * 7 + (o?.z ?? 0) * 13));
      for (let i = 0; i < 4; i++)
        b.block(0, 0.04 + i * 0.05, 0, 0.8, 0.1, 0.11, {
          mat: o.lit === false ? BURNT : i % 2 ? GLOW : BURNT,
          yaw: i * 0.8,
          solid: false,
        });
      if (o.lit !== false)
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257;
          b.block(Math.cos(a) * 0.2, 0.02, Math.sin(a) * 0.2, 0.07, 0.62, 0.07, {
            mat: BURNT,
            pitch: Math.sin(a) * -0.45,
            roll: Math.cos(a) * 0.45,
            solid: false,
          });
        }
    },
  },
  cabin: {
    name: 'a cabin',
    wood: 12,
    room: 5,
    w: 5.4,
    d: 4.4,
    door: () => ({ x: 0, y: 0.35, z: -2.2, yaw: 0, wide: 1.24, high: 1.95 }),
    high: 2.65,
    top: 4.25,
    draw(b, k, o, h0) {
      const w = 5.4,
        d = 4.4,
        h = 2.35,
        { worn = 0, burnt = 0 } = k < 1 ? {} : o, // ruin.js
        past = new Past(k < 1 ? {} : o, Math.abs(Math.round(o.x * 10))), // mended.js
        fallen = part(worn, WALLS, 1),
        own = Math.abs(Math.round(o.x * 10)) / 65521,
        lawn = [],
        old = i => past.wood(i + 100),
        down = q => Math.round(fallen * 9 * (0.35 + 0.6 * hash(q, Math.round(o.z), 869))); // rows of logs gone from a wall
      if (k < 1) pegs(b, w + 0.6, d + 0.6);
      if (k < 1 && k > 0) logs(b, w / 2 + 1.7, 0, Math.ceil(6 * (1 - k)) + 1);
      if (k <= 0) return;
      const s = part(k, 0, 0.25);
      for (const [x, z, a, c] of [
        [0, -d / 2, w, 0.4],
        [0, d / 2, w, 0.4],
        [-w / 2, 0, 0.4, d],
        [w / 2, 0, 0.4, d],
      ])
        b.block(x, -0.9, z, a, 0.9 + 0.35 * s, c, { mat: STONE });
      const n = Math.floor(9 * part(k, 0.2, 0.72)),
        t = 0.25;
      for (let i = 0; i < n; i++) {
        const y = 0.35 + i * t * 0.98,
          long = i % 2 ? 0.35 : 0;
        if (i < n - down(0)) b.block(0, y, d / 2, w + long, t, 0.24, { ...old(i), tz: 0.8 });
        for (const q of [-1, 1]) {
          const a = (w / 2 - 0.62) / 2 + long / 4;
          if (i < n - down(2 + q)) {
            if (i < 8) b.block(q * (0.62 + a), y, -d / 2, a * 2, t, 0.24, { ...old(i + 20 * q), tz: 0.8 });
            else b.block((q * w) / 4, y, -d / 2, w / 2, t, 0.24, { ...old(i + 20 * q), tz: 0.8 });
          }
          if (i < n - down(6 + q))
            b.block((q * w) / 2, y, 0, 0.24, t, d + (i % 2 ? 0 : 0.35), { ...old(i + 50 * q), tx: 0.8 });
        }
      }
      if (k > 0.6)
        for (let i = 0; i < 12; i++) {
          if (lost(own, 300 + i, worn, 0.75, 1.5)) continue;
          b.block(
            0,
            0.24,
            (i / 11 - 0.5) * (d - 0.66),
            w - 0.3,
            0.12 - 0.006 * hash(i, 5, 867),
            (d - 0.4) / 12,
            {
              mat: WOOD,
              seed: hash(i, 6, 867),
            },
          );
        }
      if (k > 0.72) {
        const r = part(k, 0.72, 1),
          ridge = h + 0.35 + 1.55,
          rows = Math.ceil(7 * r);
        for (const q of [-1, 1])
          if (worn < WALLS - 0.03 + 0.03 * q)
            b.block(q * (w / 2 - 0.1), h + 0.3, 0, 0.18, 1.55, d, {
              ...(r > 0.4 ? old(95 + q) : { mat: DAUB }),
              tz: 0.02,
              solid: false,
            });
        if (worn < WALLS + 0.01)
          b.block(0, ridge - 0.1, 0, w + 0.9, 0.18, 0.18, { ...old(90), solid: false });
        const cut = r >= 1 && (worn > 0.12 || past.done.length),
          U = cut ? 5 : 1;
        if (cut)
          for (const q of [-1, 1])
            for (let j = 0; j < 6; j++)
              if (!past.gone(0, 500 + j + 10 * q, worn, 0.66, WALLS + 0.01))
                b.block((w + 0.5) * (j / 5 - 0.5), h + 0.88, q * (d / 4 + 0.25), 0.09, 0.09, 3.2, { ...old(120 + j + 10 * q), pitch: q * 0.575, solid: false }); // prettier-ignore
        for (const q of [-1, 1])
          for (let i = 0; i < rows; i++)
            for (let j = 0; j < U; j++) {
              // a hole goes through two or three rows
              const u = (i + 0.5) / 7,
                id = 10 * (i >> 1) + j + (q > 0 ? 100 : 0),
                l = cut && past.since(0, id, l => straw(l.worn, l.burnt)),
                how = l ? past.patch(id, l) : 'old',
                // no two rows of a patch end in the same place
                edge = j => (j + (j % U && 0.7 * (hash(i + 9 * q, j + Math.round(o.x), 871) - 0.5))) / U - 0.5, // prettier-ignore
                e0 = edge(j),
                e1 = edge(j + 1);
              if (cut && past.gone(0, id, straw(worn, burnt))) continue;
              b.block(
                ((w + 0.9) * (e0 + e1)) / 2,
                h + 0.12 + u * 1.75 + (l ? 0.03 : 0),
                q * (d / 2 + 0.5) * (1 - u),
                (w + 0.9) * (e1 - e0),
                0.16,
                0.56,
                {
                  ...(how === 'old'
                    ? { mat: THATCH }
                    : how === 'turf'
                      ? { mat: EARTH }
                      : how === 'boards' || l.grey
                        ? past.fresh(l)
                        : { mat: STRAW }),
                  ...(how === 'straw' && l.grey && { mat: THATCH }),
                  pitch: q * 0.62,
                  solid: worn > LEAKS,
                },
              );
              if (
                how === 'turf' ||
                (i === 1 && worn > 0.12 && !burnt && !l && lost(own, id + 400, worn, 0.08, 0.7))
              ) {
                // seeds take root in old straw, near the eaves
                const p = (a, v) => [
                  (w + 0.9) * (e0 + (e1 - e0) * a),
                  h + 0.27 + v * 1.75,
                  q * (d / 2 + 0.5) * (1 - v),
                ];
                const [v0, v1] = how === 'turf' ? [u - 0.07, u + 0.07] : [0.02, 0.4];
                lawn.push([p(0, v0), p(1, v0), p(1, v1), p(0, v1)]);
              }
            }
        if (r >= 1 && worn <= LEAKS)
          b.solidOnly([
            [-w / 2, h + 0.3, -d / 2],
            [w / 2, h + 0.3, -d / 2],
            [w / 2, h + 0.3, d / 2],
            [-w / 2, h + 0.3, d / 2],
            [-w / 2, ridge, -0.1],
            [w / 2, ridge, -0.1],
            [w / 2, ridge, 0.1],
            [-w / 2, ridge, 0.1],
          ]);
      }
      if (k >= 1) {
        if (!o.has) {
          // whoever furnishes it themselves begins with bare boards (ownroom.js)
          b.block(-w / 2 + 1.0, 0.05, d / 2 - 1.05, 1.0, 0.4, 1.9, { mat: STRAW });
          b.block(w / 2 - 0.9, 0, d / 2 - 0.8, 1.1, 0.75, 0.7, { mat: WOOD });
        }
        if (!fallen) b.block(1.5, 1.2, -d / 2 - 0.02, 0.5, 0.5, 0.3, { ...windowOf(0.6, 0.3), solid: false });
        for (let i = 0; i < 16 * part(worn, LEAKS, 1); i++) {
          // what came down
          const x = (hash(i, 11, 869) - 0.5) * (w - 1.4),
            z = (hash(i, 12, 869) - 0.5) * (d - 1.6);
          if (i % 3 || worn < OPEN)
            b.block(x, 0.33, z, 0.9, 0.12 + 0.2 * worn * hash(i, 13, 869), 0.7, { mat: THATCH, yaw: i, tx: 0.6, tz: 0.6, solid: false }); // prettier-ignore
          else b.block(x, 0.4, z, 1.8, 0.16, 0.16, { ...old(200 + i), yaw: i, roll: 0.2, solid: false });
        }
        const side = q => ({ a: [(q * w) / 2, (q * d) / 2], b: [(q * w) / 2, (-q * d) / 2], L: d, u: [0, -q], n: [-q, 0], yaw: q * -Math.PI / 2 }); // prettier-ignore
        for (const l of past.done) {
          const q = l.n % 2 ? 1 : -1,
            u = m => hash(Math.round(o.x), l.n * 9 + m, 870);
          if (l.worn > LEAKS && !fallen) nail(b, side(q), d * (0.35 + 0.3 * u(1)), 1.1, u(2));
          leavings(b, side(-q), d * (0.4 + 0.2 * u(3)), h0, l, u(4));
          if (l.worn > OPEN && !fallen) prop(b, side(q), 0.5, 2.3, h0, past.fresh(l));
        }
        if (o.lives?.length) {
          logs(b, w / 2 + 1.2, 0.4, 7);
          for (let i = 0; i < 6; i++)
            b.block(-w / 2 - 1.8 + (i % 2) * 0.7, -0.1, -1.6 + i * 0.6, 0.35, 0.3, 0.35, {
              mat: i % 3 ? EARTH : STRAW,
              tx: 0.4,
              tz: 0.4,
              solid: false,
            });
        }
      }
      return { green: lawn.length ? grassy(lawn, { seed: 0.05 + 0.9 * (own % 1), per: 7 }) : null };
    },
  },
  // A tub, a kettle's worth of grain in hot water, and two barrels to leave alone. o.malt: the day it was filled; o.mugs: how many are left.
  brew: {
    name: 'a place to brew',
    wood: 4,
    room: 2.2,
    draw(b, k, o) {
      if (k < 1) pegs(b, 3.4, 1.5);
      if (k < 1 && k > 0) logs(b, 0.9, 0, Math.ceil(4 * k));
      if (k >= 1) brewing(b, o.stage ?? 'empty');
    },
  },
  // Of any outline: o.plan (shaped.js), o.wood what it takes, o.r how far it reaches.
  shaped: {
    name: 'a cabin',
    wood: 12,
    room: 5,
    door(o, h) {
      const d = doorway(o.plan, h);
      return { ...d, wide: DOOR.wide, high: DOOR.high };
    },
    draw: shaped,
  },
  // Behind the house, with a pit under it.
  privy: {
    name: 'an outhouse',
    wood: 3,
    room: 1.3,
    draw(b, k, o, h) {
      if (k < 1) {
        pegs(b, 1.3, 1.4);
        b.block(0, -0.1, 0.1, 0.8, 0.13, 0.7, { mat: BURNT, solid: false });
        b.block(1.1, -0.1, 0.4, 0.9, 0.2 + 0.4 * k, 0.8, { mat: EARTH, solid: false, tx: 0.4, tz: 0.4 });
        for (const [x, z] of [[-0.5, -0.55], [0.5, -0.55], [0.5, 0.55], [-0.5, 0.55]].slice(0, Math.round(6 * k))) b.block(x, h(x, z) - 0.3, z, 0.085, 2.2, 0.085, { mat: WOOD, solid: false }); // prettier-ignore
        return;
      }
      return outhouse(b, { k: Math.abs(Math.round(o.x * 7) + Math.round(o.z * 13)), sort: 'hut', means: 0.3, years: 1, g: h }); // prettier-ignore
    },
  },
  // A post with strips of cloth, a flat stone before it, and a ring of smaller ones.
  shrine: {
    name: 'a shrine',
    wood: 3,
    room: 2.4,
    draw(b, k, o, h) {
      if (k < 1) pegs(b, 2.2, 2.2);
      const n = Math.round(11 * part(k, 0, 0.7));
      for (let i = 0; i < n; i++) {
        const [a, r] = about(11, 3)[i],
          x = Math.sin(a) * 1.9 * r,
          z = Math.cos(a) * 1.9 * r,
          s = 0.75 + 0.5 * hash(i, 3, 866);
        b.block(x, h(x, z) - 0.15, z, 0.38 * s, 0.55 * s, 0.3 * s, { mat: STONE, yaw: a, tx: 0.7, tz: 0.7, solid: false }); // prettier-ignore
      }
      if (k <= 0) return;
      b.block(0, -0.3, 0.75, 1.15, 0.72, 0.6, { mat: STONE, tx: 0.92, tz: 0.9 });
      if (k < 0.6) return;
      b.block(0, -0.4, 0, 0.24, 3.0, 0.24, { mat: WOOD, tx: 0.75, tz: 0.75 });
      b.block(0, 2.05, 0, 1.5, 0.12, 0.12, { mat: WOOD, solid: false });
      if (k < 1) return;
      for (let i = 0; i < 7; i++)
        b.block(-0.63 + i * 0.21, 1.35 + 0.22 * hash(i, 4, 866), 0.02, 0.09, 0.72 - 0.22 * hash(i, 4, 866), 0.025, { mat: i % 3 ? THATCH : STRAW, roll: 0.05 * (i % 2 ? 1 : -1), solid: false }); // prettier-ignore
    },
  },
  farm: {
    name: 'a farm',
    wood: 18,
    room: 13,
    w: 22,
    d: 18,
    draw(b, k, o, h) {
      if (k <= 0) return pegs(b, 22, 18);
      if (k < 1) pegs(b, 22, 18);
      const f = part(k, 0.6, 1),
        P = {
          x: -5.2,
          z: 4.6,
          yaw: 0,
          w: 6.2,
          d: 4.4,
          h: 2.3,
          seed: 0.35 + 0.3 * hash(Math.round(o.x), 3, 861),
        };
      if (k > 0.55) house(b, P, { gone: k < 0.8 ? 0.5 : (o.worn ?? 0) > LEAKS ? o.worn : 0 });
      else {
        logs(b, -5, 4.6, Math.ceil(10 * k) + 2);
        b.block(-5.2, -0.9, 4.6, 6.2, 0.9 + 0.4 * part(k, 0.1, 0.5), 4.4, { mat: STONE });
      }
      if (k > 0.3)
        for (let r = 0; r < 7; r++)
          for (let i = 0; i < 6; i++) {
            const x = 1.2 + r * 1.35,
              z = -7 + i * 2.4;
            b.block(x, h(x, z) - 0.22, z, 0.8, 0.34, 2.5, { mat: EARTH, tx: 0.5, solid: false });
            if (f > 0.5)
              for (let q = 0; q < 15; q++) {
                // corn: thin stalks, no two alike, each with its ear
                const a = hash(r * 7 + i, q, 862),
                  c = hash(r * 7 + i, q, 863),
                  u = x + 0.5 * (a - 0.5),
                  w = z - 1.15 + q * 0.16,
                  y = h(u, w) + 0.08,
                  t = 0.5 + 0.3 * c;
                b.block(u, y, w, 0.025, t, 0.025, { yaw: 3 * a, mat: STRAW, tx: 0.3, tz: 0.3, solid: false });
                b.block(u, y + t * 0.85, w, 0.045, 0.16, 0.045, {
                  yaw: 3 * c,
                  mat: STRAW,
                  tx: 0.7,
                  tz: 0.7,
                  solid: false,
                });
              }
          }
      if (f > 0) {
        fence(
          b,
          [
            [-11, -9],
            [11, -9],
            [11, 9],
            [-11, 9],
            [-11, -9],
          ].slice(0, 2 + Math.ceil(3 * f)),
          h,
          {
            seed: hash(Math.round(o.x), 4, 861),
            years: 0.35,
            means: 0.4,
            gap: (i, q, n) => i === 4 && Math.abs(q - n / 2) < 1.2,
          },
        );
        rick(b, -6, h(-6, -4.5), -4.5, 2.2, 3, hash(Math.round(o.x), 6, 861));
      }
    },
  },
  // Rails round a piece of grass, for a horse or whatever else would rather be somewhere else; a gap of two bars at the front, and a trough.
  paddock: {
    name: 'a paddock',
    wood: 9,
    room: 5.4,
    draw(b, k, o, h) {
      const s = hash(Math.round(o.x), 9, 861),
        R = 4.6,
        // walked out by foot, round an eye's measure of a horse's length: eight corners, none of them right
        pts = Array.from({ length: 9 }, (_, i) => {
          const a = ((i % 8) + 0.5) * 0.7854 - Math.PI / 2 + 0.16 * (hash(i % 8, 3, 861) - 0.5),
            r = R * (0.95 + 0.12 * hash(i % 8, Math.round(o.z), 861));
          return [r * Math.cos(a), r * Math.sin(a)];
        });
      if (k < 1) pegs(b, 2 * R, 2 * R);
      if (k > 0.1) fence(b, pts.slice(0, 1 + Math.ceil(8 * Math.min(1, k))), h, { seed: s, years: 0.2, means: 0.4, kind: 'rails', high: 1.35, gap: (i, q, n) => i === 8 && n > 1 && q === 0 }); // prettier-ignore
      if (k < 1) return;
      const x = -2.6,
        z = 2.2,
        y = h(x, z);
      b.block(x, y, z, 1.5, 0.16, 0.5, { mat: WOOD, yaw: 0.3 });
      for (const e of [-1, 1]) b.block(x + 0.23 * e * Math.sin(0.3), y + 0.1, z + 0.23 * e * Math.cos(0.3), 1.5, 0.34, 0.07, { mat: WOOD, yaw: 0.3, solid: false }); // prettier-ignore
      rick(b, 2.5, h(2.5, 2.3), 2.3, 0.7, 0.8, s);
    },
  },
  // Canvas over a ridge pole: open towards -z, one flap tied back, and somebody's blanket inside.
  tent: {
    name: 'your tent',
    wood: 0,
    room: 2,
    draw(b, k, o, h) {
      const W = 1.02,
        L = 1.3,
        H = 1.42,
        LINEN = 10 + (o.dye ?? 5),
        sheet = (P, Q, R, S, out) => {
          // two threads of cloth thick, so that it is seen from both sides
          const t = p => [p[0] + out[0] * 0.018, p[1] + out[1] * 0.018, p[2] + out[2] * 0.018];
          b.hex([P, Q, R, S, t(P), t(Q), t(R), t(S)], { mat: LINEN, course: 0, seed: 0.4, solid: false });
        },
        side = (q, u, v) => {
          const z = -L + 2 * L * u,
            slack = Math.sin(Math.PI * v) * (0.055 + 0.03 * Math.sin(3 * Math.PI * u) ** 2),
            x = q * (W * v - slack * 0.8),
            y = H * (1 - v) - 0.07 * Math.sin(Math.PI * u) * (1 - v) - slack * 0.55;
          return [x, v > 0.99 ? h(x, z) - 0.02 : y, z];
        };
      for (const q of [-1, 1])
        for (let i = 0; i < 6; i++)
          for (let j = 0; j < 4; j++)
            sheet(
              side(q, i / 6, j / 4),
              side(q, (i + 1) / 6, j / 4),
              side(q, (i + 1) / 6, (j + 1) / 4),
              side(q, i / 6, (j + 1) / 4),
              [q * 0.8, 0.6, 0],
            );
      // the back is laced shut; in front one half hangs loose and the other is tied to the side
      const top = z => [0, H - 0.02, z];
      for (const q of [-1, 1])
        for (let j = 0; j < 4; j++) {
          const a = side(q, 1, j / 4),
            c = side(q, 1, (j + 1) / 4);
          sheet([0, a[1], L], a, c, [0, c[1], L], [0, 0, 1]);
        }
      for (let j = 0; j < 4; j++) {
        const a = side(1, 0, j / 4),
          c = side(1, 0, (j + 1) / 4),
          to = v => 0.16 + 0.28 * v;
        sheet(
          [a[0] * to(j / 4), a[1], -L - 0.05 * j],
          a,
          c,
          [c[0] * to((j + 1) / 4), c[1], -L - 0.05 * (j + 1)],
          [0, 0, -1],
        );
      }
      const e = side(-1, 0, 0.55),
        f = side(-1, 0, 1);
      sheet(top(-L), e, [f[0] * 0.92, f[1] + 0.1, -L], [f[0] * 0.74, 0.34, -L - 0.09], [0, 0, -1]);
      for (const z of [-L - 0.04, L + 0.04]) {
        for (const q of [-1, 1])
          b.block(q * 0.52, h(0, z) - 0.06, z, 0.045, H + 0.3, 0.045, {
            mat: WOOD,
            roll: q * 0.35,
            solid: false,
          });
        // a rope to a peg, fore and aft
        const s = Math.sign(z),
          out = z + s * 1.15,
          g = h(0, out),
          n = 5;
        for (let i = 0; i < n; i++) {
          const y0 = H + (g + 0.06 - H) * (i / n),
            y1 = H + (g + 0.06 - H) * ((i + 1) / n),
            z0 = z + (out - z) * (i / n),
            z1 = z + (out - z) * ((i + 1) / n);
          b.hex(
            [-0.008, 0.008].flatMap(t => [
              [-0.008, y0 + t, z0],
              [0.008, y0 + t, z0],
              [0.008, y1 + t, z1],
              [-0.008, y1 + t, z1],
            ]),
            { mat: STRAW, solid: false },
          );
        }
        b.block(0, g - 0.1, out, 0.04, 0.24, 0.04, { mat: WOOD, pitch: s * 0.4, solid: false });
      }
      b.block(0, H - 0.03, 0, 0.055, 0.055, 2 * L + 0.34, { mat: WOOD, solid: false });
      for (const q of [-1, 1])
        for (const u of [0.05, 0.5, 0.95]) {
          const z = -L + 2 * L * u,
            x = q * (W + 0.07);
          b.block(x, h(x, z) - 0.1, z, 0.035, 0.2, 0.035, { mat: WOOD, roll: -q * 0.4, solid: false });
        }
      b.block(0.1, h(0, 0) - 0.02, 0.1, 0.8, 0.09, 1.9, { mat: 10 + 8, tx: 0.92, tz: 0.97, solid: false });
      b.block(0.1, h(0, 0.85) + 0.05, 0.85, 0.5, 0.12, 0.26, { mat: STRAW, tx: 0.8, tz: 0.6, solid: false });
      const low = Math.min(h(-W, 0), h(W, 0)) - 0.2;
      b.solidOnly([
        [-W, low, -L],
        [W, low, -L],
        [W, low, L],
        [-W, low, L],
        [-0.05, H, -L],
        [0.05, H, -L],
        [0.05, H, L],
        [-0.05, H, L],
      ]);
    },
  },
  bridge: {
    name: 'a bridge',
    wood: 10,
    room: 3,
    draw(b, k, o) {
      // from one bank to the other: o.long metres, level at o.top above where it stands
      const L = o.long ?? 8,
        y = o.top ?? 0.4,
        n = Math.round(L / 0.42),
        m = Math.floor(n * part(k, 0.3, 0.9));
      if (k <= 0) return pegs(b, 2.4, L);
      for (const x of [-0.85, 0.85]) {
        b.block(x, y - 0.32, 0, 0.3, 0.3, L * part(k, 0, 0.3) + 0.2, { mat: WOOD, solid: k > 0.9 });
        for (const z of [-0.45, -0.15, 0.15, 0.45])
          if (k > 0.2) b.block(x, y - 3, z * L, 0.26, 2.9, 0.26, { mat: WOOD, solid: false });
      }
      for (let i = 0; i < m; i++)
        b.block(0, y - 0.04, -L / 2 + ((i + 0.5) * L) / n, 2.2, 0.09, 0.36, {
          mat: WOOD,
          yaw: (hash(i, 4, 863) - 0.5) * 0.04,
          solid: false,
        });
      if (k > 0.9) {
        b.solidOnly([
          [-1.1, y - 0.3, -L / 2],
          [1.1, y - 0.3, -L / 2],
          [1.1, y - 0.3, L / 2],
          [-1.1, y - 0.3, L / 2],
          [-1.1, y + 0.05, -L / 2],
          [1.1, y + 0.05, -L / 2],
          [1.1, y + 0.05, L / 2],
          [-1.1, y + 0.05, L / 2],
        ]);
        for (const e of [-1, 1])
          b.solidOnly([
            [-1.1, y - 1.5, e * (L / 2)],
            [1.1, y - 1.5, e * (L / 2)],
            [1.1, y - 1.5, e * (L / 2 + 1.6)],
            [-1.1, y - 1.5, e * (L / 2 + 1.6)],
            [-1.1, y + 0.05, (e * L) / 2],
            [1.1, y + 0.05, (e * L) / 2],
            [1.1, y - 0.75, e * (L / 2 + 1.6)],
            [-1.1, y - 0.75, e * (L / 2 + 1.6)],
          ]);
        for (const x of [-1.05, 1.05]) {
          for (let i = 0; i <= 4; i++)
            b.block(x, y - 0.1, (i / 4 - 0.5) * L, 0.1, 1.1, 0.1, { mat: WOOD, solid: false });
          b.block(x, y + 0.9, 0, 0.08, 0.08, L, { mat: WOOD, solid: false });
        }
      }
    },
  },
  // One that was always there, from people going that way (spans.js).
  span: {
    name: 'a bridge',
    wood: 0,
    room: 3,
    draw: (b, k, o, h) => span(b, o, h),
  },
  // Traps: what they catch is in traps.js, how they are made in whittle.js. o.stage, o.got. Those in the water stand at its surface (o.y).
  snare: {
    name: 'a snare',
    wood: 0,
    room: 0.5,
    draw: (b, k, o, h) => snare(b, o.stage, h, Math.round(o.x * 7)),
  },
  box: {
    name: 'a box trap',
    wood: 0,
    room: 0.7,
    draw: (b, k, o, h) => boxTrap(b, o.stage, h, Math.round(o.x * 7)),
  },
  creel: {
    name: 'a fish trap',
    wood: 0,
    room: 0.8,
    draw: (b, k, o, h) => sunk(b, count(o.got), h, Math.abs(Math.round(o.x * 7))),
  },
  weir: {
    name: 'a fish weir',
    wood: 5,
    room: 3,
    draw: (b, k, o, h) => weir(b, Math.max(k, 0.15), o.long, count(o.got), h, Math.abs(Math.round(o.x * 7))),
  },
  net: {
    name: 'a net for deer',
    wood: 4,
    room: 1,
    draw: (b, k, o, h) => deerNet(b, Math.max(k, 0.15), o.long, h, Math.abs(Math.round(o.x * 7))),
  },
  // Something small that was whittled and put down. o.what: one of CARVED
  carving: {
    name: 'something whittled',
    wood: 0,
    room: 0.2,
    draw: (b, k, o) => CARVED[o.what]?.(b),
  },
  stump: {
    name: 'a stump',
    wood: 0,
    room: 0.8,
    draw(b, k, o) {
      const r = o.r ?? 0.45;
      const top = o.tall ?? 0.45;
      b.pillar(0, -0.5, 0, r * 1.25, r, 0.5 + top, { mat: WOOD });
      b.block(0, top - 0.03, 0, r * 1.3, 0.06, r * 1.3, { mat: STRAW, yaw: 0.5, solid: false });
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1 + (o.yaw ?? 0);
        b.block(Math.cos(a) * r * 1.9, 0, Math.sin(a) * r * 1.9, 0.2, 0.05, 0.1, {
          mat: STRAW,
          yaw: a * 2,
          solid: false,
        });
      }
    },
  },
  grain: {
    name: 'spilt grain',
    wood: 0,
    room: 0.6,
    draw(b, k, o, h) {
      for (let i = 0; i < 7; i++) {
        const x = hash(i, 1, 866) * 1.6 - 0.8,
          z = hash(i, 2, 866) * 1.6 - 0.8;
        b.block(x, h(x, z) - 0.02, z, 0.16 + 0.2 * hash(i, 3, 866), 0.07, 0.14, {
          mat: STRAW,
          yaw: i,
          tx: 0.5,
          tz: 0.5,
          solid: false,
        });
      }
    },
  },
  // What is left of a cart that was robbed, with whatever is still on it, and where a gang lives: a fire, two lean-tos and what they took.
  wreck: {
    name: 'a broken cart',
    wood: 0,
    room: 2,
    draw(b, k, o) {
      let n = 0;
      if (o.stage > 2) return; // carried off, and not yet out of the book
      if (o.stage) return remnant(b, o.stage, o.grown, o.dry);
      for (const g in o.load ?? {}) n += o.load[g];
      cart(b, 0, 0, 0, 0, { broken: true });
      for (let i = 0; i < Math.min(8, Math.ceil(n / 3)); i++)
        b.block(
          -1.1 + (i % 4) * 0.55,
          -0.02 + Math.floor(i / 4) * 0.3,
          1.5 + (i % 2) * 0.35,
          0.5,
          0.36,
          0.55,
          { mat: i % 3 ? STRAW : WOOD, yaw: i, tx: 0.75, tz: 0.8, solid: false },
        );
      for (let i = 0; i < 5; i++)
        b.block(hash(i, 1, 865) * 5 - 2.5, 0, hash(i, 2, 865) * 5 - 2.5, 0.5, 0.05, 0.09, {
          mat: WOOD,
          yaw: i * 1.7,
          solid: false,
        });
    },
  },
  // One small thing in the grass, or on a step (happens.js): thing: a kind of goods.js, or what is only a glint.
  small: {
    name: 'something in the grass',
    wood: 0,
    room: 0.3,
    draw(b, k, o) {
      if (KINDS[o.thing]) return KINDS[o.thing].make(put(b, 0, 0, 0, 0));
      if (o.thing === 'figure') {
        // somebody has carved it: it has legs, at any rate
        for (const x of [-0.04, 0.04]) for (const z of [-0.07, 0.07]) b.block(x, 0, z, 0.03, 0.09, 0.03, { mat: WOOD, solid: false }); // prettier-ignore
        b.block(0, 0.09, 0, 0.1, 0.09, 0.22, { mat: WOOD, solid: false });
        b.block(0, 0.16, -0.13, 0.07, 0.09, 0.09, { mat: WOOD, solid: false });
        return;
      }
      if (o.thing === 'glove') return void b.block(0, 0, 0, 0.13, 0.03, 0.22, { mat: 11, yaw: 0.4, solid: false }); // prettier-ignore
      const long = { knife: 0.3, key: 0.2 }[o.thing] ?? 0.09;
      b.block(0, 0.01, 0, 0.08, 0.03, long, { mat: IRON, yaw: 0.7, solid: false });
    },
  },
  // What somebody has lost, dropped or put down (lies.js): goods, coin, weapons, a cart that is still whole.
  left: {
    name: 'something somebody has left',
    wood: 0,
    room: 1,
    draw(b, k, o) {
      const { food = 0, wood = 0, wares = 0, iron = 0, wool = 0 } = o.goods ?? {},
        n = food + wood + wares + iron + wool;
      if (o.cart) cart(b, 0, 0, 0, 0, { load: Math.min(1, n / 25) });
      const at = o.cart ? 1.5 : 0,
        lies = (kind, n, x, z) => {
          for (let i = 0; i < Math.min(3, Math.ceil(n / 7)); i++)
            KINDS[kind].make(
              put(b, at + x + 0.75 * (i % 2) * Math.sign(x), 0, z + 0.7 * i * Math.sign(z), 0.7 * i + x),
            );
        };
      if (food > 0.4)
        food < 5 ? KINDS.sack.make(put(b, at + 0.2, 0, 0.2, 0.4)) : lies('sacks', food, 0.45, 0.4);
      if (wool > 0.4) lies('sacks', wool, -0.5, -0.9);
      if (wares > 0.4) lies('crate', wares * 1.5, -0.5, 0.4);
      if (wood > 0.4) lies('billets', wood, 0.5, -0.6);
      for (let i = 0; i < Math.min(5, Math.ceil(iron / 3)); i++) b.block(at - 0.6 + 0.1 * (i % 2), 0.07 * i, -0.5, 0.09, 0.07, 0.5, { mat: IRON, yaw: 0.25 * i, solid: false }); // prettier-ignore
      for (let i = 0; i < Math.min(4, Math.ceil(o.arms ?? 0)); i++) b.block(at + 0.1 * i, 0.02 + 0.03 * i, 0.9, 0.05, 0.03, 0.95, { mat: IRON, yaw: 0.9 * i, solid: false }); // prettier-ignore
      if (o.coin > 0.5) b.block(at, 0, 0, 0.17, 0.12, 0.14, { mat: 12, yaw: 0.6, solid: false });
    },
  },
  // A cart with something long on it, wrapped so that nobody asks.
  bundles: {
    name: 'a cart, with a cloth over it',
    wood: 0,
    room: 2,
    draw(b, k, o) {
      cart(b, 0, 0, 0, 0, {});
      for (let i = 0; i < 6; i++)
        b.block(-0.5 + (i % 3) * 0.5, 0.95 + Math.floor(i / 3) * 0.26, 0.15 + 0.1 * (i % 2), 0.4, 0.25, 2.5, { mat: i % 4 ? THATCH : WOOD, yaw: 0.03 * (i - 2), solid: false }); // prettier-ignore
    },
  },
  // A small shed with one strong door.
  locker: {
    name: 'a shed with a lock',
    wood: 0,
    room: 1.6,
    draw(b, k, o) {
      for (const [x, z, w, d] of [
        [-0.95, 0, 0.12, 1.8],
        [0.95, 0, 0.12, 1.8],
        [0, -0.9, 2, 0.12],
        [-0.68, 0.9, 0.55, 0.12],
        [0.68, 0.9, 0.55, 0.12],
      ])
        b.block(x, -0.4, z, w, 2.35, d, { mat: WOOD });
      b.block(0, -0.1, 0.9, 0.84, 1.85, 0.1, { mat: o.open ? STONE : THATCH });
      b.block(0.28, 0.85, 0.97, 0.12, 0.16, 0.06, { mat: STONE, solid: false });
      b.block(0, 1.95, 0, 2.4, 0.14, 2.3, { mat: THATCH, pitch: 0.12, solid: false });
    },
  },
  // Something small that somebody has lost, with a rag tied to it.
  lost: {
    name: 'a rag, with something tied to it',
    wood: 0,
    room: 0.3,
    draw(b, k, o, h) {
      b.block(0, h(0, 0) + 0.02, 0, 0.5, 0.05, 0.3, { mat: STRAW, yaw: 0.6, solid: false });
      b.block(0.22, h(0.22, 0.1) + 0.03, 0.1, 0.26, 0.05, 0.07, { mat: STONE, yaw: 0.2, solid: false });
    },
  },
  // Grain on the ground.
  spilt: {
    name: 'grain on the ground',
    wood: 0,
    room: 0.3,
    draw(b, k, o, h) {
      for (let i = 0; i < 16; i++) {
        const x = Math.sin(i * 2.4) * (0.1 + i * 0.045),
          z = Math.cos(i * 2.4) * (0.1 + i * 0.05) + i * 0.05;
        b.block(x, h(x, z) + 0.01, z, 0.2 - i * 0.006, 0.03, 0.13, { mat: STRAW, yaw: i, solid: false });
      }
    },
  },
  // A board on two trestles, and baskets on it.
  stall: {
    name: 'a stall',
    wood: 0,
    room: 1.6,
    draw(b, k, o) {
      for (const x of [-0.95, 0.95]) b.block(x, -0.2, 0, 0.1, 1.0, 0.7, { mat: WOOD });
      b.block(0, 0.8, 0, 2.4, 0.07, 0.9, { mat: WOOD });
      for (let i = 0; i < 5; i++) b.pillar(-0.95 + i * 0.47, 0.87, i % 2 ? 0.12 : -0.14, 0.14, 0.2, 0.2, { mat: i % 3 ? STRAW : THATCH, solid: false }); // prettier-ignore
      for (const x of [-1.15, 1.15]) b.block(x, -0.2, -0.5, 0.08, 2.5, 0.08, { mat: WOOD, solid: false });
      b.block(0, 2.2, -0.1, 2.6, 0.05, 1.5, { mat: THATCH, pitch: 0.2, solid: false });
    },
  },
  camp: {
    name: 'a camp',
    wood: 0,
    room: 6,
    bare: 5.2,
    draw(b, k, o, h) {
      WORKS.fire.draw(b, 1, {});
      for (const [x, z, yaw] of [
        [-3.6, -1.6, 1.1],
        [3.4, -2.2, -1.0],
        [0.4, 4.2, 3.1],
      ]) {
        const c = Math.cos(yaw),
          s = Math.sin(yaw),
          at = (u, v, w) => [x + u * c + w * s, h(x, z) + v, z - u * s + w * c];
        for (const u of [-1.1, 1.1]) {
          const [X, Y, Z] = at(u, 0, 0.7);
          b.block(X, Y - 0.2, Z, 0.1, 1.75, 0.1, { mat: WOOD, yaw, solid: false });
        }
        const [X, Y, Z] = at(0, 0.05, -0.35);
        b.block(X, Y, Z, 2.7, 0.1, 2.6, { mat: THATCH, yaw, pitch: -0.72, solid: false });
        const [p, q, r] = at(0, 0, -0.1);
        b.block(p, q, r, 1.9, 0.14, 1.0, { mat: STRAW, yaw, solid: false });
      }
      const n = Math.min(12, Math.ceil((o.hoard ?? 0) / 3));
      for (let i = 0; i < n; i++)
        b.block(
          4.4 + (i % 4) * 0.6,
          h(4.4, 1.5) - 0.05 + Math.floor(i / 8) * 0.4,
          1.2 + (Math.floor(i / 4) % 2) * 0.62,
          0.52,
          0.45,
          0.55,
          { mat: i % 3 === 0 ? WOOD : STRAW, tx: 0.85, tz: 0.85, yaw: i * 0.4 },
        );
      for (let i = 0; i < 9; i++)
        b.block(-5 + hash(i, 3, 865) * 10, h(0, 0) - 0.03, -5 + hash(i, 4, 865) * 10, 0.12, 0.08, 0.3, {
          mat: i % 2 ? WOOD : STONE,
          yaw: i,
          solid: false,
        });
    },
  },
  // Stakes round a farm that people out of the wood have taken (bands.js `rings`, camps.js palisade). o: { R, gate, shut, left, grim }
  ring: {
    name: 'a ring of stakes',
    wood: 0,
    room: 0,
    draw: (b, k, o, h) => palisade(b, o, h),
  },
  // Where people live who have gone wild: shelters of branches and hides round a great fire, and the sign of whatever they hold to.
  // o: { sign, big: 0..1 how much of a fire they make, many: how many sleep here, poor: they came with what they could carry, and have no skins }
  wild: {
    name: 'a fire in the wild',
    wood: 0,
    room: 12,
    draw(b, k, o, h) {
      if (o.customs) customs(b, o.customs, h);
      if (o.style?.homes !== undefined) return void built(b, o.style, { ...o, site: siteOf(o) }, h);
      if (camps[o.style]) return void camps[o.style](b, { ...o, site: siteOf(o) }, h); // a people with a way of its own (camps.js)
      const big = o.big ?? 0,
        R = 1 + 0.7 * big;
      for (let i = 0; i < 14; i++) {
        const a = i * 0.4488;
        b.block(Math.cos(a) * 1.05 * R, h(0, 0) - 0.1, Math.sin(a) * 1.05 * R, 0.34, 0.3, 0.28, { mat: STONE, yaw: a, tx: 0.8, tz: 0.8, solid: false }); // prettier-ignore
      }
      b.block(0, h(0, 0) - 0.05, 0, 1.5 * R, 0.12, 1.5 * R, { mat: BURNT, solid: false });
      for (let i = 0; i < 9; i++) {
        const a = i * 0.698 + 0.2,
          tall = (1 + 1.5 * big) * (0.8 + 0.4 * hash(i, 1, 866));
        b.block(Math.cos(a) * 0.42 * R, h(0, 0), Math.sin(a) * 0.42 * R, 0.13, tall, 0.13, { mat: i % 3 ? WOOD : BURNT, yaw: -a, roll: 0.42, solid: i % 3 === 0 }); // prettier-ignore
      }
      b.block(0, h(0, 0), 0, 0.55 * R, 0.4 + 0.7 * big, 0.55 * R, {
        mat: GLOW,
        tx: 0.3,
        tz: 0.3,
        solid: false,
      });
      if (o.drums)
        for (const [x, z] of DRUMS) b.block(x, h(x, z + 0.16) - 0.06, z + 0.16, 0.8, 0.36, 0.34, { mat: WOOD, solid: false }); // prettier-ignore
      // skins to sit on, round the fire, and one stretched to dry
      const many = Math.min(7, o.many ?? 6);
      for (let i = 0; i < many && !o.poor; i++) {
        const a = 0.9 + (i / many) * 5.1 + 0.3 * hash(i, 4, 866),
          d = 6.6 + 1.1 * hash(i, 5, 866),
          t = a + 1.2 * hash(i, 6, 866),
          c = Math.cos(t),
          s = Math.sin(t),
          X = Math.sin(a) * d,
          Z = Math.cos(a) * d;
        pelt(b, (u, v, w) => [X + u * c + v * s, h(X + u * c + v * s, Z - u * s + v * c) + 0.11 + w, Z - u * s + v * c], 1.4 + 0.5 * hash(i, 7, 866)); // prettier-ignore
      }
      for (const [X, Z, a] of [
        [5.4, 8.2, 0.5],
        [-7.4, 5.6, -0.9],
      ].slice(o.poor ? 2 : 0)) {
        const c = Math.cos(a),
          s = Math.sin(a),
          y = h(X, Z);
        for (const u of [-0.95, 0.95]) b.block(X + u * c, y - 0.3, Z - u * s, 0.09, 2.6, 0.09, { mat: WOOD, yaw: a, solid: false }); // prettier-ignore
        for (const v of [0.25, 2.1])
          b.block(X, y + v, Z, 2.1, 0.07, 0.07, { mat: WOOD, yaw: a, solid: false });
        pelt(b, (u, v, w) => [X + u * c + w * s, y + 1.2 - v, Z - u * s + w * c], 1.15);
      }
      if (o.poor) {
        // logs to sit on, wood that has been gathered, and somebody's things in a bundle
        for (const [x, z, a] of [[-1.7, 2.6, 0.55], [2.9, 1.2, -1.2], [0.4, -3.1, 0.1]]) b.block(x, h(x, z) - 0.06, z, 1.7, 0.34, 0.34, { mat: WOOD, yaw: a }); // prettier-ignore
        logs(b, -4.6, -2.2, 5, 0.4);
        for (const [x, z, n] of [[4.9, -2.6, 0.5], [5.4, -2.1, 0.36], [-5.2, 3.4, 0.46]]) b.block(x, h(x, z) - 0.04, z, n, n * 0.8, n, { mat: STRAW, yaw: x, tx: 0.7, tz: 0.7, solid: false }); // prettier-ignore
      }
      for (const [i, [x, z, a]] of dens(o.many ?? 6, siteOf(o)).entries()) {
        const c = Math.cos(a),
          s = Math.sin(a),
          at = (u, v, w) => [x + u * c + w * s, h(x, z) + v, z - u * s + w * c]; // w: away from the fire
        for (const u of [-1.15, 1.15]) {
          const [X, Y, Z] = at(u, -0.2, -0.75);
          b.block(X, Y, Z, 0.1, 1.75, 0.1, { mat: WOOD, yaw: a, solid: false });
        }
        const [X, Y, Z] = at(0, 0.02, 0.35);
        b.block(X, Y, Z, 2.8, 0.12, 2.7, { mat: i % 2 ? EARTH : THATCH, yaw: a, pitch: 0.7, solid: false });
        const [p, q, r] = at(0, -0.02, 0);
        b.block(p, q, r, 2, 0.16, 1.1, { mat: STRAW, yaw: a, solid: false });
      }
      if (o.gentle) flowers(b, h);
      if (!o.sign) return;
      // A post for what they hold to, on the side where nobody sleeps.
      const x = -2.4,
        z = 8.6,
        y = h(x, z),
        disc = ['moon', 'lake', 'fire'].includes(o.sign);
      b.block(x, y - 0.4, z, 0.24, 3.3, 0.24, { mat: WOOD, yaw: 0.3, tx: 0.7, tz: 0.7 });
      if (disc)
        for (let i = 0; i < 4; i++) b.block(x, y + 2.5, z - 0.16, 0.8, 0.8, 0.06, { mat: STONE, roll: i * 0.393, solid: false }); // prettier-ignore
      else {
        b.block(x, y + 2.55, z - 0.1, 0.27, 0.3, 0.34, { mat: DAUB, tx: 0.8, tz: 0.8, solid: false });
        b.block(x, y + 2.5, z - 0.36, 0.15, 0.15, 0.3, { mat: DAUB, tx: 0.7, solid: false });
        for (const s of [-1, 1])
          if (o.sign === 'stag') {
            b.block(x + s * 0.24, y + 2.78, z, 0.06, 0.65, 0.06, { mat: DAUB, roll: -s * 0.6, solid: false });
            b.block(x + s * 0.42, y + 3.1, z, 0.05, 0.45, 0.05, { mat: DAUB, roll: s * 0.3, solid: false });
          } else b.block(x + s * 0.1, y + 2.82, z, 0.07, 0.2, 0.05, { mat: DAUB, tx: 0.2, solid: false });
        for (const s of [-1, 1]) b.block(x + s * 0.32, y + 1.5, z - 0.05, 0.05, 0.8, 0.05, { mat: STRAW, roll: s * 0.2, solid: false }); // prettier-ignore
      }
    },
  },
  // What their work leaves standing beside it (camp.js). o: as yard() there takes it.
  yard: {
    name: 'where they work',
    wood: 0,
    room: 19,
    draw: (b, k, o, h) => yard(b, o, h, pelt),
  },
  house: {
    name: 'a house',
    wood: 14,
    room: 5,
    w: 6,
    d: 4.6,
    draw(b, k, o) {
      const P = {
        x: 0,
        z: 0,
        yaw: 0,
        w: 5.6,
        d: 4.4,
        h: 2.3,
        seed: 0.3 + 0.4 * hash(Math.round(o.x), 5, 861),
      };
      if (k < 1) {
        pegs(b, 6.2, 5);
        if (k > 0) {
          logs(b, 4.4, 0, Math.ceil(8 * (1 - k)) + 1);
          b.block(0, -0.9, 0, 5.6, 0.9 + 0.7 * part(k, 0, 0.5), 4.4, { mat: STONE });
        }
        if (k > 0.5) house(b, P, { gone: 0.95 - 0.6 * part(k, 0.5, 1) });
      } else house(b, P, {});
    },
  },
};
// The skin of a beast, spread out: at(across, along, off its back) gives where. A bear's is about 1.6 across.
export function pelt(b, at, size = 1, mat = EARTH) {
  const seed = b.r(),
    part = (...q) => {
      const c = [0, 0.05].flatMap(w => q.map(([u, v]) => at(u * size, v * size, w)));
      b.hex(c, { mat, course: -1, seed, solid: false });
    };
  part([-0.3, -0.6], [0.3, -0.6], [0.36, 0], [-0.36, 0]);
  part([-0.36, 0], [0.36, 0], [0.32, 0.62], [-0.32, 0.62]);
  part([-0.12, -0.92], [0.12, -0.92], [0.19, -0.58], [-0.19, -0.58]);
  part([-0.05, 0.6], [0.05, 0.6], [0.02, 0.85], [-0.02, 0.85]);
  for (const s of [-1, 1])
    for (const [v, e] of [
      [-0.5, -0.78],
      [0.42, 0.8],
    ])
      part([s * 0.26, v - 0.1], [s * 0.72, e - 0.07], [s * 0.7, e + 0.09], [s * 0.3, v + 0.14]);
}
// How much room one of them takes, and how much wood, whatever its kind.
export const roomOf = o => o.r ?? WORKS[o.kind].room,
  woodOf = o => o.wood ?? WORKS[o.kind].wood;
// Is that under its roof?
export function indoors(o, x, z) {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw),
    a = (x - o.x) * c - (z - o.z) * s,
    b = (x - o.x) * s + (z - o.z) * c;
  return o.plan ? inside(o.plan.pts, a, b) : Math.abs(a) < 2.6 && Math.abs(b) < 2.1;
}
// A hearth somebody has set into a cabin that had none (ownroom.js), as hearthAt() in shaped.js has those that were built with it.
function setHearth(o, h) {
  const p = o.has?.find(p => p.kind === 'hearth');
  if (!p) return null;
  const H = o.plan ? heights(o.plan, h) : { base: 0.36, top: 2.7, ridge: 4.3 },
    at = s => [p.x + s * Math.sin(p.yaw), p.z + s * Math.cos(p.yaw)];
  return { fire: at(-0.1), back: at(0.1), yaw: p.yaw, base: H.base, top: Math.max(H.top + 1.6, Math.min(H.ridge + 0.95, H.top + 2.6)) }; // prettier-ignore
}
export class Works {
  // homes: Homes, whose materials and list of drawn things are used. ground(x, z): how high the ground is.
  constructor(homes, ledger, ground, sound) {
    Object.assign(this, { homes, ledger, ground, near: [], sigs: new Map(), hearths: new Map(), wait: 0 });
    homes.also = () => this.#smoke();
    this.doors = new Doors(homes, {
      sound,
      onTurn: d => d.o && ((d.o.open = !!d.to), this.ledger().touch()),
    });
  }
  tend(dt, at, day, all) {
    if ((this.wait -= dt) > 0 && !all) return;
    this.wait = 0.4;
    const { homes } = this,
      book = this.ledger(),
      keep = new Set();
    this.near = [...book.made(at.x, at.z, 420), ...(this.also?.(at) ?? [])].sort(
      (a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z),
    );
    let left = all ? 99 : 1;
    for (const o of this.near) {
      if (o.warm && o.warm < day) delete o.warm;
      const id = 'work' + o.id;
      keep.add(id);
      const sig = [
        Math.round(o.done * (o.wood ?? 20)),
        o.load ? Object.values(o.load).reduce((a, v) => a + v, 0) | 0 : 0,
        Math.ceil((o.hoard ?? 0) / 3),
        o.lives?.length ? 1 : 0,
        o.lit === false ? 0 : 1,
        o.long,
        o.sig,
        o.stage,
        count(o.got),
        o.grown,
        o.warm ? 1 : 0,
        Math.ceil((o.worn ?? 0) * 24),
        o.burnt ? 1 : 0,
        o.past?.map(l => [l.n, l.worn, l.grey, l.open]).join(),
        o.rests?.length,
        o.has?.map(p => p.kind === 'hearth' && [p.x, p.z]).join(),
      ].join();
      if (this.sigs.get(id) === sig || left <= 0) continue;
      left--;
      this.sigs.set(id, sig);
      this.draw(id, o);
    }
    for (const id of [...this.sigs.keys()])
      if (!keep.has(id)) {
        homes.drop(id);
        this.doors.drop(id);
        this.hearths.delete(id);
        this.sigs.delete(id);
      }
    for (const id in book.s.made) {
      const o = book.s.made[id];
      if (o.kind === 'fire' && day - o.day > 0.55) {
        if (o.lit !== false) {
          o.lit = false;
          book.touch();
        }
        if (day - o.day > 20) book.raze(id);
      }
    }
  }
  draw(id, o) {
    const y = o.y ?? this.ground(o.x, o.z),
      c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      b = new Mason(hash(Math.round(o.x), Math.round(o.z), 864)),
      k = WORKS[o.kind];
    const h = (x, z) => this.ground(o.x + x * c + z * s, o.z - x * s + z * c) - y;
    const seed = hash(Math.round(o.x), Math.round(o.z), 867),
      own = o.done >= 1 && setHearth(o, h),
      draw = q => {
        const r = k.draw(q, o.done, o, h);
        // the stones of a hearth that was set into it later, above the roof
        if (own) q.block(own.back[0], own.base + 2.1, own.back[1], 0.56, own.top - own.base - 2.1, 0.5, { mat: STONE, yaw: own.yaw, tx: 0.86, tz: 0.86, solid: false }); // prettier-ignore
        return r;
      },
      worn = o.done >= 1 ? (o.worn ?? 0) : 0,
      { green } =
        (k.top || (o.plan && (worn > 0.15 || o.past))
          ? crooked(
              b,
              {
                seed,
                years: k.top ? 0.4 : 0,
                means: 0.4,
                W: k.w ?? 1.4 * o.r,
                D: k.d ?? 1.4 * o.r,
                H: k.high ?? 2.6,
                top: k.top ?? 5,
                much: 1 + 1.6 * worn,
              },
              draw,
            )
          : rough(b, seed, draw)) ?? {},
      e = (o.plan && o.done >= 1 && hearthAt(o.plan, h)) || own;
    if (e)
      this.hearths.set(id, {
        o,
        x: o.x + e.fire[0] * c + e.fire[1] * s,
        y: y + e.base + 0.25,
        z: o.z - e.fire[0] * s + e.fire[1] * c,
        top: y + e.top + 0.1,
      });
    else this.hearths.delete(id);
    this.homes.thing(id, { x: o.x, y, z: o.z, yaw: o.yaw }, b, {
      green,
      bare: k.bare,
      reach: Math.max(roomOf(o) + 2, (o.long ?? 0) / 2 + 3),
    });
    if (!k.door || o.done < 1 || worn > OPEN) return this.doors.drop(id); // by then it has come off its hinges
    const d = k.door(o, h);
    this.doors.set(id, {
      ...d,
      x: o.x + d.x * c + d.z * s,
      y: y + d.y,
      z: o.z - d.x * s + d.z * c,
      yaw: o.yaw + d.yaw,
      open: +!!o.open,
    }).o = o;
  }
  // A metre outside the door of what somebody built: { x, z, yaw }, yaw looking out. Null for a thing without one.
  doorstep(o) {
    const k = WORKS[o.kind];
    if (!k.door || o.done < 1) return null;
    const y = o.y ?? this.ground(o.x, o.z),
      c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      d = k.door(o, (x, z) => this.ground(o.x + x * c + z * s, o.z - x * s + z * c) - y),
      a = o.yaw + d.yaw;
    return {
      x: o.x + d.x * c + d.z * s - Math.sin(a) * 1.2,
      z: o.z - d.x * s + d.z * c - Math.cos(a) * 1.2,
      yaw: a,
    };
  }
  // Every frame, for whatever moves.
  update(dt) {
    this.doors.update(dt);
  }
  // Fires that burn within r of a place, in the open, or on a hearth in the same room: walls keep that light in.
  fires(x, z, r) {
    const near = o => Math.hypot(o.x - x, o.z - z) < r;
    return this.near
      .filter(o => o.kind === 'fire' && o.lit !== false && near(o))
      .concat([...this.hearths.values()].filter(e => e.o.warm && near(e) && indoors(e.o, x, z)));
  }
  // Out of the chimneys under which something burns.
  #smoke() {
    const { stage, puffs } = this.homes,
      t = stage.U.uTime.value,
      w = stage.U.uBreeze?.value,
      l = [...this.hearths.values()].filter(e => e.o.warm);
    for (const p of puffs) {
      const e = l[Math.floor(p.i / 6)];
      if (!e) {
        p.thick = 0;
        p.y = -999;
        continue;
      }
      const u = (t * 0.05 + (p.i % 6) / 6) % 1;
      p.x = e.x + (w?.x ?? 1) * 7 * u * u + 0.35 * Math.sin(p.i * 2 + u * 5);
      p.z = e.z + (w?.y ?? 0.4) * 7 * u * u;
      p.y = e.top + u * 9;
      p.w = 0.3 + u * 2.6;
      p.h = 0.4 + u * 2.2;
      p.thick = 0.5 * Math.min(1, u * 9) * (1 - u);
    }
  }
}
