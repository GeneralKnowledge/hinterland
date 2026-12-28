// Things of wood and willow made by hand: traps, and what somebody with a knife makes of a stick by the fire. Everything is built with a Mason in the
// stuff of homes.js, in a frame of its own, y 0 at the ground (for a fish trap: at the water). Whoever made it was no carpenter: nothing is quite straight.
import { hash } from './random.js';
import { WOOD, STRAW, EARTH, DAUB, BURNT, IRON } from './homes.js';
import { put, stick, chips } from './goods.js';
import { drum } from './homestead.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  T = { mat: STRAW, ...no },
  E = { mat: EARTH, ...no },
  { sin, cos, abs, PI, max, min } = Math,
  lerp = (a, b, t) => a + (b - a) * t;

// A round body along z, thicker in the middle: [z, y, radius] from end to end.
const bodied = (b, l, o) => {
  for (let i = 1; i < l.length; i++) {
    const [z0, y0, r0] = l[i - 1],
      [z1, y1, r1] = l[i];
    drum(b, [0, y0, z0], [0, y1, z1], r0, { ...o, thin: r1 / r0 });
  }
};
// A rabbit, lying on its side when hung is 0, hanging by the neck or the feet when it is 1; its nose to -z.
export function rabbit(b, hung = 0) {
  const o = put(b, 0, 0, 0);
  if (hung) {
    bodied2(o, [[0, 0, 0.012], [0, -0.05, 0.036], [0, -0.1, 0.03], [0, -0.2, 0.058], [0, -0.33, 0.066], [0, -0.4, 0.03]], E);
    for (const e of [-1, 1]) {
      stick(o, [e * 0.018, -0.02, 0], [e * 0.035, 0.07, 0.02], 0.011, E);
      stick(o, [e * 0.03, -0.17, -0.03], [e * 0.035, -0.28, -0.05], 0.011, E);
      stick(o, [e * 0.035, -0.36, 0], [e * 0.045, -0.53, -0.01], 0.015, E);
    }
    o.block(0, -0.4, 0.05, 0.05, 0.05, 0.05, { mat: DAUB, ...no });
    return;
  } // prettier-ignore
  bodied(o, [[-0.27, 0.05, 0.016], [-0.21, 0.055, 0.04], [-0.15, 0.05, 0.034], [-0.05, 0.06, 0.06], [0.1, 0.065, 0.068], [0.17, 0.05, 0.03]], E); // prettier-ignore
  for (const e of [0, 1]) {
    stick(o, [0.01, 0.085 - 0.02 * e, -0.19], [0.05 + 0.03 * e, 0.09 - 0.05 * e, -0.09], 0.012, E);
    stick(o, [0.05, 0.04, -0.06], [0.15, 0.015, -0.12 + 0.05 * e], 0.012, E);
    stick(o, [0.05, 0.04, 0.11], [0.2, 0.015, 0.15 + 0.06 * e], 0.016, E);
  }
  o.block(0, 0.04, 0.19, 0.05, 0.05, 0.05, { mat: DAUB, ...no });
}
const bodied2 = (b, l, o) => {
  for (let i = 1; i < l.length; i++) drum(b, l[i - 1].slice(0, 2).concat(0), l[i].slice(0, 2).concat(0), l[i - 1][2], { ...o, thin: l[i][2] / l[i - 1][2] }); // prettier-ignore
};

// ------------------------------------------------------------------ on land
// A bent hazel rod, a cord, a peg with a notch, and a noose a hand's breadth above the run. stage: as traps.js has it.
export function snare(b, stage, h = () => 0, k = 0) {
  const r = q => hash(k, q, 1721) - 0.5,
    up = stage !== 'set',
    at = (x, y, z) => [x, h(x, z) + y, z],
    foot = at(0.62 + 0.1 * r(1), -0.2, 0.1 * r(2)),
    // bent over while it waits, standing up when it has gone off
    rod = up
      ? [foot, at(0.6, 0.45, 0.02), at(0.52, 0.95, 0.03), at(stage === 'caught' ? 0.2 : 0.42, stage === 'caught' ? 1.2 : 1.42, 0.03)]
      : [foot, at(0.6, 0.38, 0.02), at(0.44, 0.7, 0.03), at(0.05, 0.62, 0.02)],
    tip = rod[3]; // prettier-ignore
  for (let i = 1; i < 4; i++) stick(b, rod[i - 1], rod[i], 0.02 - 0.0045 * i, { ...w, thin: 0.8 });
  // two pegs either side of the run, one with the bark still on
  stick(b, at(-0.13 + 0.03 * r(3), -0.15, 0.02), at(-0.12, 0.3, 0.03 * r(4)), 0.014, w);
  stick(b, at(0.14, -0.15, 0), at(0.13 + 0.03 * r(5), 0.24, 0), 0.016, { mat: BURNT, ...no });
  if (!up) {
    stick(b, tip, at(0.02, 0.26, 0), 0.004, T);
    stick(b, at(-0.12, 0.26, 0), at(0.13, 0.23, 0), 0.008, w); // the bar the trigger sits under
    for (let i = 0; i < 10; i++) {
      const p = a => at(0.09 * cos(a), 0.17 + 0.085 * sin(a), 0.01 * sin(a * 3));
      stick(b, p((i / 10) * 2 * PI), p(((i + 1) / 10) * 2 * PI), 0.0035, { ...T, thin: 1 });
    }
  } else if (stage === 'caught') {
    stick(b, tip, [tip[0], tip[1] - 0.5, tip[2]], 0.004, T);
    rabbit(put(b, tip[0], tip[1] - 0.5, tip[2], 0.6), 1);
  } else {
    stick(b, tip, [tip[0] - 0.06, tip[1] - 0.45, tip[2] + 0.03], 0.004, { ...T, thin: 0.6 });
    if (stage === 'robbed' || stage === 'spoilt')
      for (let i = 0; i < 9; i++) {
        const x = 0.6 * r(10 + i),
          z = 0.6 * r(30 + i);
        b.block(x, h(x, z) + 0.005, z, 0.05, 0.012, 0.03, { mat: i % 3 ? EARTH : DAUB, ...no, yaw: i });
      } // fur, and nothing else
  }
}
// A long box of split boards with a gate at one end that slides down when the bait is touched. It takes them alive.
export function boxTrap(b, stage, h = () => 0, k = 0) {
  const r = q => 0.03 * (hash(k, q, 1722) - 0.5),
    y = h(0, 0),
    W = 0.3,
    L = 0.86,
    H = 0.3,
    down = stage !== 'set';
  const o = put(b, 0, y, 0);
  for (const e of [-1, 1])
    for (let j = 0; j < 2; j++)
      o.block(e * (W / 2), 0.005 + j * 0.15, r(j + e), 0.022, 0.142, L + 2 * r(4 + j + e), { ...w, yaw: r(7 + j + e), roll: r(9 + j) }); // prettier-ignore
  for (let j = 0; j < 5; j++)
    o.block(r(12 + j), H, -L / 2 + 0.1 + j * 0.165, W + 0.05 + r(20 + j), 0.02, 0.15, {
      ...w,
      yaw: 2 * r(26 + j),
    });
  o.block(0, 0, L / 2, W, H, 0.022, w);
  // one board has split, and has been mended with a bit of another one and two nails
  o.block(W / 2 + 0.02, 0.08, 0.16, 0.016, 0.17, 0.11, { ...T, roll: 0.12, pitch: 0.3 });
  for (const z of [0.13, 0.2]) o.block(W / 2 + 0.03, 0.15, z, 0.012, 0.014, 0.014, { mat: IRON, ...no });
  // the gate between its two posts, and the crooked arm that holds it up
  for (const e of [-1, 1])
    stick(o, [e * 0.13, 0, -L / 2 - 0.02], [e * (0.13 + r(32)), 0.68, -L / 2 - 0.02], 0.013, w);
  stick(o, [-0.16, 0.66, -L / 2 - 0.02], [0.16, 0.67 + r(33), -L / 2 - 0.02], 0.012, w);
  o.block(0, down ? 0 : 0.31, -L / 2 - 0.02, W - 0.06, 0.3, 0.02, { ...w, roll: down ? 0 : r(34) });
  stick(o, [0, 0.32, 0.08], [0, 0.6, 0.08], 0.013, w);
  if (!down) {
    stick(o, [0, 0.6, -L / 2 - 0.02], [0, 0.6, 0.26], 0.012, w);
    stick(o, [0, 0.59, 0.24], [0, 0.32, 0.24], 0.004, T);
  } else stick(o, [0, 0.61, -0.3], [0.02, 0.56, 0.26], 0.012, w);
  if (stage === 'caught') {
    // two ears between the boards
    for (const e of [-1, 1]) stick(o, [e * 0.03, 0.27, 0.05], [e * 0.045, 0.37, 0.08], 0.012, E);
  }
}

// ------------------------------------------------------------------ in the water. y 0 is the surface; h: the bed below it.
// A bottle of woven willow lying on its side: the mouth to -z, a second funnel inside it that leads in and not out. s: how much of it is woven, 0..1.
export function creel(b, s = 1, { L = 1.05, R = 0.21 } = {}) {
  const n = 11,
    rows = 19,
    rad = u =>
      R * (u < 0.1 ? lerp(1.28, 1, u / 0.1) : u < 0.55 ? 1 : lerp(1, 0.24, ((u - 0.55) / 0.45) ** 1.3)),
    at = (i, u, k = 1) => {
      const a = (i / n) * 2 * PI;
      return [cos(a) * rad(u) * k, sin(a) * rad(u) * k, -L / 2 + L * u];
    };
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) stick(b, at(i, j / 4), at(i, (j + 1) / 4), 0.006, { ...T, thin: 1 });
  for (let j = 0; j <= rows * s; j++)
    for (let i = 0; i < n; i++) {
      const u = j / rows,
        e = (i + j) % 2 ? 1.04 : 0.97;
      stick(b, at(i, u, e), at(i + 1, u, 2.01 - e), j % 19 ? 0.0125 : 0.017, { ...(j % 5 === 2 ? w : T), thin: 1, seed: hash(i, j, 1723) });
    } // prettier-ignore
  if (s < 1) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 2 * PI;
    stick(
      b,
      [cos(a) * R * 1.2, sin(a) * R * 1.2, -L / 2],
      [cos(a) * 0.05, sin(a) * 0.05, -L * 0.12],
      0.006,
      T,
    );
  }
  drum(b, [0, 0, L / 2 - 0.05], [0, 0, L / 2 + 0.03], 0.055, w); // the bung it is emptied through
}
const fish = (b, x, y, z, l, yaw) => {
  const o = put(b, x, y, z, yaw),
    m = { mat: IRON, ...no, seed: 0.13 };
  o.block(0, 0, 0, l * 0.13, l * 0.24, l * 0.6, { ...m, tx: 0.6, tz: 0.5 });
  o.block(0, l * 0.05, l * 0.38, l * 0.04, l * 0.22, l * 0.18, m);
};
// How it lies in the water: just under the surface with its back out, tied to a stake with a rag on it.
export function sunk(b, got = 0, h = () => -0.5, k = 0) {
  const r = q => hash(k, q, 1724) - 0.5,
    bed = max(-1.6, h(0, 0)),
    y = max(bed + 0.2, 0.0); // what is under the surface can't be seen, so its back stands well out
  creel(put(b, 0, y, 0));
  for (let i = 0; i < min(got, 6); i++)
    fish(b, 0.07 * sin(i * 2.4), y - 0.06 + 0.035 * i, 0.02 + 0.09 * cos(i * 1.9), 0.2, i * 1.3);
  const z = 0.62,
    x = 0.12 * r(1);
  stick(b, [x, bed - 0.4, z], [x + 0.12 * r(2), 0.78 + 0.2 * r(3), z + 0.14 * r(4)], 0.024, {
    mat: WOOD,
    ...no,
  });
  stick(b, [x, 0.12, z], [0, y, 0.47], 0.005, T);
  b.block(x + 0.05, 0.55, z + 0.02, 0.13, 0.17, 0.012, { mat: 10 + (k % 6), glyph: -1, ...no, roll: 0.3 });
}
// Two wings of stakes with withies woven between them, across the brook and narrowing downstream (+z) to where the basket lies. W: how wide it has to
// be; k: how much of it stands.
// A net for deer, hung loosely on poles so that it falls over whatever runs into it. W: how long; k: how far it has got: first the poles, then the net.
export function deerNet(b, k = 1, W = 14, h = () => 0, seed = 0) {
  const r = q => hash(seed, q, 1729) - 0.5,
    n = Math.max(2, Math.round(W / 3.6)),
    x = i => (i / n - 0.5) * W,
    // the upper edge hangs between the poles
    top = u => 1.62 - 0.26 * abs(sin(u * n * PI)),
    p = (u, y, z = 0) => [(u - 0.5) * W, h((u - 0.5) * W, z) + y, z + 0.1 * sin(u * 23 + y * 2)];
  for (let i = 0; i <= n; i++) {
    if (k < 0.5 && i / n > k * 2) break;
    const X = x(i) + 0.2 * r(i);
    stick(b, [X, h(X, 0) - 0.3, 0.05 * r(i + 9)], [X + 0.16 * r(i + 20), h(X, 0) + 1.85 + 0.2 * r(i + 30), 0.2 * r(i + 40)], 0.032, { ...w, thin: 0.7 }); // prettier-ignore
  }
  const far = min(1, (k - 0.4) / 0.6);
  if (far <= 0) return;
  const m = Math.round(W / 0.42),
    c = { ...T, thin: 1 };
  for (let i = 0; i < m * far; i++) {
    const u = i / m,
      v = (i + 1) / m,
      s = min(1, u + 3 / m),
      q = max(0, u - 3 / m);
    stick(b, p(u, top(u)), p(v, top(v)), 0.009, c);
    // the meshes, slantwise both ways
    stick(b, p(u, top(u)), p(s, 0.03), 0.0045, c);
    stick(b, p(u, top(u)), p(q, 0.03), 0.0045, c);
  }
}
export function weir(b, k = 1, W = 5, got = 0, h = () => -0.5, seed = 0) {
  const r = q => hash(seed, q, 1725) - 0.5,
    long = W * 0.62,
    n = Math.ceil(long / 0.36);
  for (const e of [-1, 1]) {
    const at = i => {
      const u = i / n;
      return [e * lerp(W / 2 + 0.25, 0.24, u) + 0.05 * r(i * 7 + e), lerp(-long * 0.62, long * 0.38, u) + 0.05 * r(i * 11 + e)];
    }; // prettier-ignore
    const m = Math.ceil((n + 1) * min(1, k * 1.6)),
      rows = Math.floor(7 * max(0, min(1, (k - 0.35) / 0.6)));
    for (let i = 0; i < m; i++) {
      const [x, z] = at(i),
        top = 0.3 + 0.22 * (r(i * 3 + e + 50) + 0.5);
      stick(b, [x, h(x, z) - 0.45, z], [x + 0.09 * r(i + 80), top, z + 0.09 * r(i + 90)], 0.026 + 0.012 * r(i + 70), { ...w, thin: 0.9 });
    } // prettier-ignore
    for (let i = 1; i < m; i++)
      for (let j = 0; j < rows; j++) {
        const [x0, z0] = at(i - 1),
          [x1, z1] = at(i),
          low = max(h(x0, z0), h(x1, z1), -0.75) + 0.05,
          y = lerp(low, 0.2, j / 6),
          s = ((i + j) % 2 ? 1 : -1) * 0.022;
        stick(b, [x0 + s * 0.6, y + 0.03 * r(i * 5 + j), z0 + s], [x1 - s * 0.6, y + 0.03 * r(i * 5 + j + 5), z1 - s], 0.013, { ...(j % 3 ? T : w), thin: 1, seed: hash(i, j, 1726) }); // prettier-ignore
      }
  }
  if (k >= 1) sunk(put(b, 0, 0, long * 0.38 + 0.4), got, (x, z) => h(x, z + long * 0.38 + 0.4), seed);
}

// ------------------------------------------------------------------ with a knife, by the fire
// k: how far it has got, 0 a split billet, 1 done. All of them stand on y 0, about a hand high, and look to -z.
const pale = { mat: STRAW, ...no, seed: 0.42 },
  stage4 = (k, a, b) => max(0, min(1, (k - a) / (b - a)));
export const CARVED = {
  spoon: b => {
    drum(b, [0, 0.012, 0.13], [0, 0.02, -0.04], 0.008, { ...pale, thin: 0.8 });
    drum(b, [0, 0.016, -0.03], [0, 0.012, -0.07], 0.008, { ...pale, thin: 2.8 });
    drum(b, [0, 0.012, -0.07], [0, 0.014, -0.115], 0.0225, { ...pale, thin: 0.45 });
  },
  cup: b => {
    drum(b, [0, 0, 0], [0, 0.085, 0], 0.034, { ...pale, thin: 1.22 }, 10);
    drum(b, [0, 0.0855, 0], [0, 0.0865, 0], 0.033, { mat: BURNT, ...no }, 10);
    stick(b, [0.036, 0.066, 0], [0.075, 0.056, 0], 0.007, pale);
    stick(b, [0.074, 0.06, 0], [0.05, 0.018, 0], 0.006, pale);
  },
  bird: b => {
    bodied(b, [[-0.082, 0.077, 0.003], [-0.062, 0.079, 0.011], [-0.045, 0.08, 0.022], [-0.026, 0.066, 0.019], [0.005, 0.045, 0.034], [0.045, 0.047, 0.022], [0.115, 0.066, 0.009]], pale);
    for (const e of [-1, 1]) {
      b.block(e * 0.03, 0.035, 0.022, 0.006, 0.032, 0.085, { ...w, yaw: -e * 0.16, pitch: -0.18, tz: 0.6 });
      b.block(e * 0.02, 0.083, -0.047, 0.004, 0.006, 0.006, { mat: BURNT, ...no });
    }
    drum(b, [0, 0, 0], [0, 0.02, 0], 0.026, { ...w, thin: 0.6 });
  }, // prettier-ignore
  horse: b => {
    bodied(b, [[-0.06, 0.085, 0.024], [0, 0.08, 0.023], [0.055, 0.086, 0.026], [0.075, 0.084, 0.012]], pale);
    drum(b, [0, 0.09, -0.05], [0, 0.135, -0.085], 0.019, { ...pale, thin: 0.75 });
    drum(b, [0, 0.142, -0.075], [0, 0.118, -0.125], 0.015, { ...pale, thin: 0.6 });
    for (const e of [-1, 1]) {
      stick(b, [e * 0.006, 0.14, -0.08], [e * 0.01, 0.163, -0.078], 0.004, pale);
      stick(b, [e * 0.014, 0.075, -0.052], [e * 0.017, 0, -0.056 - 0.012 * e], 0.0085, pale);
      stick(b, [e * 0.014, 0.075, 0.056], [e * 0.018, 0, 0.062 + 0.01 * e], 0.0095, pale);
    }
    b.block(0, 0.1, -0.056, 0.007, 0.045, 0.022, { ...w, pitch: 0.6 });
    stick(b, [0, 0.093, 0.075], [0, 0.03, 0.1], 0.006, w);
  }, // prettier-ignore
  bear: b => {
    bodied(b, [[-0.062, 0.072, 0.03], [-0.02, 0.08, 0.036], [0.04, 0.072, 0.038], [0.078, 0.06, 0.018]], pale);
    bodied(b, [[-0.125, 0.06, 0.008], [-0.1, 0.066, 0.014], [-0.085, 0.075, 0.024], [-0.05, 0.078, 0.02]], pale);
    for (const e of [-1, 1]) {
      b.block(e * 0.017, 0.093, -0.074, 0.011, 0.012, 0.008, pale);
      stick(b, [e * 0.022, 0.06, -0.045], [e * 0.025, 0, -0.054 + 0.012 * e], 0.0125, pale);
      stick(b, [e * 0.022, 0.055, 0.045], [e * 0.026, 0, 0.05 - 0.012 * e], 0.0135, pale);
    }
  }, // prettier-ignore
};
// The billet it began as, getting smaller, until the thing itself is there.
export function carving(b, what, k = 1) {
  if (k >= 0.66) return CARVED[what](b);
  const u = stage4(k, 0, 0.66),
    n = u < 0.5 ? 4 : 8;
  drum(b, [0, 0.035, 0.11 - 0.02 * u], [0, 0.04 + 0.02 * u, -0.11 + 0.01 * u], 0.034 - 0.008 * u, { ...(u < 0.25 ? w : pale), thin: 1 - 0.45 * u }, max(6, n)); // prettier-ignore
  if (u > 0.4) drum(b, [0, 0.055, 0.02], [0, 0.075, -0.06], 0.026, { ...pale, thin: 0.7 });
}
export const knife = b => {
  stick(b, [0, -0.06, 0], [0, 0.045, 0], 0.012, { ...w, thin: 0.9 });
  b.hex([[-0.0025, 0.045, 0.01], [0.0025, 0.045, 0.01], [0.0025, 0.045, -0.012], [-0.0025, 0.045, -0.012], [-0.0008, 0.15, 0.002], [0.0008, 0.15, 0.002], [0.0008, 0.13, -0.01], [-0.0008, 0.13, -0.01]], { mat: IRON, ...no }); // prettier-ignore
};
export const shavings = (b, n = 14, r = 0.45) => chips(b, n, r, 5);
