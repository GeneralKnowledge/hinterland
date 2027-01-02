// Repairs with the wrong thing: a gap in a fence or a hole in a wall, shut with whatever stood nearest that was about the right size. A cart side, an old
// door on its side, a drying rack, the top of a table with its legs still on. None of it was made for the place, and one sees what it was.
// Built with a Mason or put() from goods.js, like everything else; handmade.js calls it for fences and houses, and anything new may too.
import { hash } from './random.js';
import { WOOD, STRAW, IRON, DAUB, STONE } from './stuff.js';
import { put, stick, rag, wheel } from './goods.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  DYES = [3, 1, 7, 0, 11, 12]; // what is left of the paint
// Each fills about W by H, standing on y 0 with its middle at x 0 and its face to -z. h: chances of its own.
export const ODD = {
  // the side of a cart: long boards, the stakes it hung by, some paint
  cartside(b, W, H, h) {
    const n = 3,
      each = (H * 0.8) / n,
      dye = DYES[Math.floor(h(1) * DYES.length)];
    for (let i = 0; i < n; i++) {
      b.block(0.03 * (h(2 + i) - 0.5), 0.1 + i * each, 0, W, each * 0.9, 0.04, { ...w, seed: h(5 + i), true: true }); // prettier-ignore
      if (i !== 1) b.block(W * 0.14 * (h(8 + i) - 0.5), 0.12 + i * each, -0.022, W * 0.72, each * 0.7, 0.012, rag(dye, { tx: 0.96 })); // prettier-ignore
    }
    for (const u of [-0.4, 0, 0.38])
      b.block(u * W, -0.02, -0.05, 0.09, H * (0.94 + 0.2 * h(12 + u * 10)), 0.06, { ...w, seed: h(14), tx: 0.8 }); // prettier-ignore
    for (const u of [-0.4, 0.38]) b.block(u * W, 0.1 + each * 1.3, -0.085, 0.13, 0.05, 0.02, I);
  },
  // a door that shuts nothing any more, on its side because that was the way it fitted
  door(b, W, H, h) {
    const n = 5,
      each = (H * 0.92) / n,
      dye = h(1) < 0.6 ? DYES[Math.floor(h(2) * DYES.length)] : null;
    for (let i = 0; i < n; i++)
      b.block(0, 0.03 + i * each, 0, W * (0.97 + 0.03 * h(3 + i)), each - 0.012, 0.055, { ...(dye === null || i === 3 ? w : rag(dye)), seed: h(8 + i) }); // prettier-ignore
    for (const u of [-0.32, 0.3]) {
      b.block(u * W, 0.02, -0.045, 0.11, H * 0.92, 0.035, { ...w, seed: h(14) });
      b.block(u * W, 0.05, -0.07, 0.045, H * 0.5, 0.014, I); // its hinges, pointing at the ground
    }
    b.block(0.06 * W, H * 0.74, -0.05, 0.2, 0.045, 0.045, I); // and its latch
  },
  // a rack that cheeses or bricks were dried on: slats with gaps, on three bearers
  rack(b, W, H, h) {
    const n = Math.max(5, Math.round(W / 0.2)),
      lost = Math.floor(h(1) * n * 1.6);
    for (const v of [0.08, 0.47, 0.84]) b.block(0, v * H, 0.045, W, 0.09, 0.08, { ...w, seed: h(2) });
    for (let i = 0; i < n; i++)
      if (i !== lost)
        b.block(((i + 0.5) / n - 0.5) * W, 0.02 * h(3 + i), -0.012, (W / n) * 0.68, H * 0.98, 0.028, { ...w, roll: 0.03 * (h(20 + i) - 0.5), seed: h(40 + i), course: h(60 + i) < 0.2 ? 0.7 : 0 }); // prettier-ignore
  },
  // two sides of crates, not of the same crate
  crates(b, W, H, h) {
    for (const e of [-1, 1]) {
      const a = W * (e < 0 ? 0.56 : 0.5),
        up = H * (e < 0 ? 0.92 : 0.74),
        o = put(b, e * W * 0.24, e < 0 ? 0 : 0.05, e * 0.02);
      for (let i = 0; i < 4; i++)
        o.block(0, (i * up) / 4 + 0.01, 0, a, up / 4 - 0.02, 0.024, {
          ...w,
          seed: h(5 + i + e),
          roll: 0.03 * e,
        });
      for (const x of [-1, 1])
        o.block(x * (a / 2 - 0.05), 0, -0.026, 0.08, up, 0.03, { ...w, seed: h(12 + e) });
      stick(o, [-a / 2 + 0.1, 0.05, -0.04], [a / 2 - 0.1, up - 0.05, -0.04], 0.03, { ...w, thin: 1 });
    }
  },
  // a table top; two of its legs were left on
  table(b, W, H, h) {
    for (let i = 0; i < 3; i++)
      b.block(0, 0.03 + (i * H * 0.9) / 3, 0, W * (0.96 + 0.04 * h(i + 1)), (H * 0.9) / 3 - 0.01, 0.06, { ...w, seed: h(4 + i), course: 0.3 }); // prettier-ignore
    for (const [x, y, l] of [[-0.4, 0.16, 0.5], [0.38, 0.72, 0.62]]) stick(b, [x * W, y * H, -0.02], [x * W * 1.06, y * H + 0.05, -l], 0.034, { ...w, thin: 0.75 }); // prettier-ignore
    b.block(0.38 * W, 0.12 * H, -0.05, 0.09, 0.09, 0.05, w); // where another was
  },
  // a wheel, and sticks through it so that nothing small gets in
  wheel(b, W, H, h) {
    const R = Math.min(H * 0.54, W * 0.36);
    wheel(put(b, -W / 2 + R + 0.05, -0.04, 0, 1.5708), R, 0.06);
    for (let i = 0; i < 4; i++) stick(b, [-W * 0.5, 0.12 + H * 0.2 * i, 0.05], [W * 0.5, 0.05 + H * (0.22 * i + 0.1 * h(i)), 0.03], 0.025, { ...w, seed: h(5 + i) }); // prettier-ignore
    const n = Math.max(2, Math.round((W - 2 * R) / 0.19));
    for (let i = 0; i < n; i++) b.block(W / 2 - (i + 0.5) * 0.18, 0, -0.03, 0.13, H * (0.7 + 0.3 * h(10 + i)), 0.03, { ...w, seed: h(15 + i), roll: 0.09 * (h(20 + i) - 0.5) }); // prettier-ignore
  },
};
const FENCED = ['cartside', 'door', 'rack', 'crates', 'table', 'wheel'],
  WALLED = ['cartside', 'door', 'rack', 'table'],
  chances = seed => {
    const k = Math.floor(seed * 65521) + 7;
    return q => hash(k, q, 1811);
  };
// A gap W wide and H high, from (x, z) to either side, looking to -z. Never quite level, never quite the right size. slope: how
// much the ground rises along it.
export function patch(b, x, y, z, W, H, seed, { what, tied = true, slope = 0 } = {}) {
  const h = chances(seed),
    kind = what ?? FENCED[Math.floor(h(1) * FENCED.length)],
    tilt = Math.atan(slope) + (kind === 'wheel' ? 0.03 : 0.12) * (h(2) - 0.5) * 2,
    o = put(b, x, y, z),
    c = Math.cos(tilt),
    s = Math.sin(tilt),
    // leaning along the fence as well: everything is turned about the middle of its foot
    P = p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2] + 0.05 * p[1] * (h(3) - 0.5)];
  const draw = q => ODD[kind](q, W * (0.92 + 0.16 * h(4)), H * (0.86 + 0.26 * h(5)), q2 => h(q2 + 100));
  o.bend(P, draw);
  if (!tied) return kind;
  // cord at both posts, and a stake where it would not stay
  for (const e of [-1, 1])
    for (const v of [0.3, 0.72]) o.block(e * W * 0.49, H * v + 0.05 * h(6), 0, 0.15, 0.06, 0.16, { ...T, yaw: 0.3 * e, seed: 0.4 }); // prettier-ignore
  if (h(7) < 0.5) {
    const u = (h(8) - 0.5) * W * 0.5;
    stick(o, [u, -0.3, 0.62], [u + 0.06, H * 0.72, 0.06], 0.032, { ...w, course: 0.6 });
  }
  return kind;
}
// Nailed over a hole in a wall that looks to -z at (x, y, z), y being the lower edge.
export function plate(b, x, y, z, W, H, seed, what) {
  const h = chances(seed),
    kind = what ?? WALLED[Math.floor(h(9) * WALLED.length)];
  if (kind !== 'table')
    b.block(x + 0.04, y + H * 0.1, z + 0.01, W * 1.15, H * 0.95, 0.03, {
      mat: DAUB,
      ...no,
      course: 0.6,
      tx: 0.86,
    }); // smeared round with mud against the draught
  patch(b, x, y, z - 0.035, W, H, seed, { what: kind, tied: false });
  return kind;
}

// ---- how people from elsewhere close what they found open (again.js): every people with what they are used to
// A wall that looks to -z at (x, y, z), W wide and H high, y its foot. what: logs, boards, daub, stone, brick or hides.
export function filled(b, x, y, z, W, H, seed, what, dye = 3) {
  const h = chances(seed),
    o = put(b, x, y, z),
    rows = (high, draw) => {
      const n = Math.max(2, Math.round(H / high));
      for (let i = 0; i < n; i++) draw(i, (i * H) / n, H / n);
    };
  if (what === 'logs')
    // laid one on the other, their ends sticking out at both sides
    rows(0.24, (i, v, t) => o.block(0.1 * (h(i) - 0.5), v, -0.06, W + 0.3 + 0.25 * h(i + 20), t * 0.96, 0.24, { ...w, seed: h(i + 40), course: 0.5, tx: 0.99, tz: 0.7 })); // prettier-ignore
  else if (what === 'boards') {
    const n = Math.max(3, Math.round(W / 0.24));
    for (let i = 0; i < n; i++) o.block(((i + 0.5) / n - 0.5) * W, 0.06 * (h(i) - 0.5), -0.05, (W / n) * 0.92, H * (0.94 + 0.1 * h(i + 20)), 0.05, { ...w, seed: h(i + 40), course: 0.3 + 0.6 * h(i + 60) }); // prettier-ignore
    for (const v of [0.2, 0.75]) o.block(0, v * H, -0.09, W * 0.98, 0.09, 0.04, { ...w, seed: h(9) });
  } else if (what === 'stone' || what === 'brick') {
    const s = what === 'stone';
    rows(s ? 0.27 : 0.15, (i, v, t) => {
      for (let u = -W / 2 - (i % 2) * 0.12, k = 0; u < W / 2 - 0.05; k++) {
        const l = Math.min(W / 2 - u, (s ? 0.3 + 0.35 * h(i * 9 + k) : 0.36) + 0.01);
        o.block(u + l / 2, v, -0.03 - 0.03 * h(i * 9 + k + 50), l * 0.95, t * 0.94, 0.16, { mat: s ? STONE : DAUB, ...no, seed: h(i * 9 + k + 90), course: s ? 0.5 : 0.9, tx: s ? 0.9 : 1, tz: 0.9 }); // prettier-ignore
        u += l;
      }
    });
  } else if (what === 'hides') {
    const n = Math.max(2, Math.round(W / 0.9));
    for (let i = 0; i < n; i++) o.block(((i + 0.5) / n - 0.5) * W, 0.03, -0.04 - 0.02 * (i % 2), (W / n) * 1.16, H, 0.03, rag([0, 9, 11][Math.floor(3 * h(i))], { tx: 0.86, roll: 0.08 * (h(i + 9) - 0.5) })); // prettier-ignore
    for (const u of [-0.5, 0, 0.5])
      stick(o, [u * W, -0.05, -0.09], [u * W * 0.96, H + 0.15, -0.09], 0.035, w);
  } else {
    // daub over wattle, coloured the way it is done where they come from
    o.block(0, 0, -0.04, W, H, 0.07, { mat: DAUB, ...no, course: 0.9, tx: 0.96, seed: h(1) });
    o.block(0, H * 0.1, -0.06, W * 0.94, H * 0.72, 0.06, rag(dye, { tx: 0.97 }));
  }
}
// What the first of them put up before their own houses, so that it is known whose corner this is. y 0 the ground, about 2 m high.
export const MARKS = {
  post(b, h, dye) {
    b.block(0, -0.3, 0, 0.3, 2.6, 0.3, { mat: WOOD, tx: 0.85, tz: 0.85 });
    for (const [i, v] of [0.9, 1.35, 1.8].entries()) b.block(0, v, 0, 0.36, 0.2, 0.36, rag((dye + i * 5) % 16, { yaw: 0.2 * i })); // prettier-ignore
    b.block(0, 2.25, -0.06, 0.5, 0.34, 0.3, { ...w, tx: 0.5 });
  },
  rags(b, h, dye) {
    for (const e of [-1, 1]) stick(b, [e * 1.5, -0.3, 0], [e * 1.35, 2.5, 0], 0.05, w);
    stick(b, [-1.38, 2.3, 0], [1.38, 2.2, 0], 0.015, { ...T, thin: 1 });
    for (let i = 0; i < 9; i++) b.block(-1.15 + i * 0.29, 1.72 + 0.1 * h(i), 0, 0.2, 0.5, 0.015, rag(i % 3 ? dye : (dye + 7) % 16, { roll: 0.2 * (h(i + 9) - 0.5) })); // prettier-ignore
  },
  cairn(b, h) {
    for (let i = 0; i < 6; i++) b.block(0.07 * (h(i) - 0.5), -0.15 + i * 0.26, 0, 1.1 - i * 0.16, 0.28, 1 - i * 0.15, { mat: STONE, solid: i < 3, yaw: 0.9 * i, tx: 0.9, tz: 0.9, seed: h(i + 9) }); // prettier-ignore
    stick(b, [0, 1.2, 0], [0.1, 2.3, 0], 0.025, w);
  },
  shrine(b, h, dye) {
    b.block(0, -0.3, 0, 0.9, 1.1, 0.8, { mat: STONE, tx: 0.9, tz: 0.9 });
    for (const e of [-1, 1]) b.block(e * 0.34, 0.8, 0, 0.1, 0.75, 0.6, w);
    b.block(0, 0.8, 0.28, 0.6, 0.75, 0.05, rag(dye));
    b.block(0, 0.8, 0, 0.16, 0.4, 0.14, { mat: STONE, ...no, tx: 0.6, tz: 0.6 });
    for (const e of [-1, 1]) b.block(e * 0.24, 1.55, 0, 0.66, 0.07, 0.95, { ...w, roll: -e * 0.6 });
  },
  jars(b, h, dye) {
    for (let i = 0; i < 5; i++) {
      const r = 0.34 + 0.22 * h(i);
      b.block((i - 2) * 0.55, -0.05, 0.3 * (h(i + 9) - 0.5), r, r * 1.7, r, { mat: DAUB, ...no, tx: 0.62, tz: 0.62, course: 0.9, seed: h(i + 20) }); // prettier-ignore
      b.block((i - 2) * 0.55, r * 0.7, 0.3 * (h(i + 9) - 0.5), r * 0.98, r * 0.3, r * 0.98, rag(dye));
    }
  },
  oars(b, h, dye) {
    for (const e of [-1, 1]) {
      stick(b, [e * 0.9, -0.3, 0], [-e * 0.45, 2.7, 0.06 * e], 0.04, w);
      b.block(-e * 0.52, 2.35, 0.06 * e, 0.24, 0.8, 0.04, rag(dye, { roll: e * 0.42 }));
    }
  },
  skull(b, h) {
    stick(b, [0, -0.3, 0], [0.05, 2, 0], 0.06, w);
    b.block(0.05, 1.95, -0.05, 0.26, 0.24, 0.42, { mat: STONE, ...no, tz: 0.6, course: 1 });
    for (const e of [-1, 1]) {
      stick(b, [0.05, 2.12, 0], [0.05 + e * 0.5, 2.5, 0], 0.03, { mat: STONE, ...no });
      stick(b, [0.05 + e * 0.35, 2.36, 0], [0.05 + e * 0.38, 2.75, -0.1], 0.02, { mat: STONE, ...no });
    }
  },
};
// seed 0 to 1, dye: the colour they paint things with
export const marked = (b, mark, x, y, z, yaw, seed, dye) =>
  MARKS[mark]?.(put(b, x, y, z, yaw), chances(seed), dye);
