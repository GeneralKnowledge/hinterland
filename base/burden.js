// What a beast of burden wears: a blanket and leather over its back, bags at its sides, the load tied down on top, or a collar and traces for a cart. Nothing of
// it is a shape of its own that is put near the animal: every point is so and so far out from that animal's own skin (fieldOf in rig.js), or from the piece
// below it, and goes with the bones of the back there. So it touches whoever wears it, a donkey or a mule, standing or walking.
//   BURDEN[name].many                   how many ways there are to be laden
//   laden(name, rig, which, { coarse })  that as one skin for bodies.js, in the numbers of rig.js; made once
// A rider's saddle, which is stiff, is in saddle.js; the leather is the same.
// Everything is measured in the height of the withers (H). y up, z behind, x aside. Colours (COATS in farmyard.js): 0 leather, 1 sacking, 2 dark leather, 3 rope,
// 4 the blanket, 5 wood, 6 clay and gourds. aMat.y says what it is made of (glsl-folk.js): 3 leather, 4 woven, 5 twisted or grown along its length;
// aFace.z how far the hem is, in metres, for the seam along it.
import * as THREE from './vendor/three.module.min.js';
import { AT, fieldOf } from './rig.js';

const { sin, cos, min, max, abs, hypot, PI, sign, floor, ceil, round } = Math,
  LEATHER = 3,
  WOVEN = 4,
  ALONG = 5,
  // from one value to the next as t goes from 0 to 1
  lerp = (a, b, t) => a + (b - a) * t,
  // a rounded box: how far out at v, -1 to 1
  pillow = (v, n = 3) => max(0, 1 - min(1, abs(v)) ** n) ** (1 / n),
  both = f => [-1, 1].forEach(f);

// What was felt of an animal's skin, kept for everything else that is laid on it.
const FELT = new WeakMap();
// What both kinds of harness are made with.
function bench(rig, coarse) {
  const felt = FELT.get(rig) ?? { back: new Map(), side: new Map(), wide: [] };
  FELT.set(rig, felt);
  const { H } = rig,
    { all, lofts, whose } = fieldOf(rig),
    trunk = lofts.find(q => q.part === 'trunk'),
    // legs swing under it, so only what does not
    solid = lofts.filter(
      q => q.part === 'trunk' || q.part === 'neck' || q.part === 'fore' || q.part === 'hind',
    ),
    out = { pieces: [], pos: [], nor: [], tint: [], face: [], mat: [], bone: [], much: [], index: [] },
    // as far along from `p` towards `d` as the skin is
    cast = (p, d) => {
      let a = 0,
        b = 0.9 * H;
      for (let i = 0; i < 14; i++) {
        const m = (a + b) / 2;
        if (all(solid, p[0] + d[0] * m, p[1] + d[1] * m, p[2] + d[2] * m) < 0) a = m;
        else b = m;
      }
      return a;
    },
    MID = 0.74, // the middle of its barrel
    known = new Map(),
    // felt for at the corners of a net, and as good as straight in between
    grid = (known, A, Z, feel) => {
      const at = (i, j) => {
        const k = i * 1000 + j;
        let r = known.get(k);
        if (r === undefined) known.set(k, (r = feel(i * A, j * Z)));
        return r;
      };
      return (a, z) => {
        const i = floor(a / A),
          j = floor(z / Z),
          u = a / A - i,
          v = z / Z - j;
        return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
      };
    },
    far = grid(felt.back, 0.07, 0.03, (a, z) => cast([0, MID * H, z * H], [sin(a), cos(a), 0]) / H),
    // over its back: a from 0 on top to PI underneath, either way
    round_ = (z, a, off = 0) => {
      const r = far(abs(a) > PI ? 2 * PI - abs(a) : abs(a), z) + off; // both sides are alike
      return [sin(a) * r, MID + cos(a) * r, z];
    },
    // how far out it is at its side, for what hangs: below the widest place it hangs straight down
    { wide } = felt,
    side = grid(felt.side, 0.025, 0.03, (y, z) => {
      const l = (wide[round(z * 1000)] ??= []);
      for (let i = l.length, k = round((1 - y) / 0.025); i <= k; i++) l.push(max(l[i - 1] ?? 0, cast([0, (1 - i * 0.025) * H, z * H], [1, 0, 0]) / H)); // prettier-ignore
      return l[max(0, round((1 - y) / 0.025))];
    }),
    // the bones of the back at a place
    back = (y, z) => {
      trunk.d(0, y * H, z * H);
      return trunk.bind(trunk.u).map(([b, m]) => [AT[b], m]);
    },
    less = n => (coarse ? max(3, ceil(n / 2.5)) : n);
  // One piece: at(u, v) gives [x, y, z], u and v from 0 to 1. from(p): a point inside it, to know which way out is. hem(u, v): how far its edge is; way: u or v goes along it
  const queue = [],
    piece = (...l) => queue.push(() => sewn(...l)),
    sewn = (nu, nv, at, { slot = 0, of = LEATHER, from, hem = () => 9, bones, uv }) => {
      const o = out.pos.length / 3,
        P = [],
        near = new Map();
      for (let i = 0; i <= nu; i++)
        for (let j = 0; j <= nv; j++) {
          const u = i / nu,
            v = j / nv,
            p = at(u, v);
          P.push(p);
          out.pos.push(p[0] * H, p[1] * H, p[2] * H);
          out.face.push(
            ...(uv ? uv(u, v, p) : [(p[2] + p[0] * 0.3) * H, (p[1] + abs(p[0]) * 0.3) * H]),
            hem(u, v) * H,
            90,
          );
          out.mat.push(10 + (slot > 3 ? slot : 0), of, 0.4, 0);
          out.tint.push(...[1, 2, 3].map(k => +(slot === k)), +(slot > 3));
          const l = (typeof bones === 'function' ? bones(p) : (bones ?? back(p[1], p[2])))
              .filter(q => q[1] > 0)
              .slice(0, 4),
            s = l.reduce((a, q) => a + q[1], 0);
          for (let k = 0; k < 4; k++) (out.bone.push(l[k]?.[0] ?? 0), out.much.push((l[k]?.[1] ?? 0) / s));
        }
      const I = [],
        w = nv + 1;
      for (let i = 0; i < nu; i++)
        for (let j = 0; j < nv; j++) {
          const a = i * w + j;
          I.push([a, a + w, a + 1], [a + 1, a + w, a + w + 1]);
        }
      out.pieces.push(o);
      const N = P.map(() => [0, 0, 0]),
        name = p => p.map(v => round(v * 1e4)).join(),
        faces = I.map(t => {
          const [a, b, c] = t.map(i => P[i]),
            e = [0, 1, 2].map(k => b[k] - a[k]),
            f = [0, 1, 2].map(k => c[k] - a[k]);
          return [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
        });
      let way = 0;
      I.forEach((t, i) => {
        const p = P[t[0]],
          q = from(p);
        way += faces[i].reduce((a, n, k) => a + n * (p[k] - q[k]), 0);
      });
      // corners in the same place share how the light falls on them
      P.forEach((p, i) => {
        const k = name(p);
        if (!near.has(k)) near.set(k, N[i]);
        N[i] = near.get(k);
      });
      I.forEach((t, i) => {
        if (hypot(...faces[i]) < 1e-9) return;
        for (const j of t) for (let k = 0; k < 3; k++) N[j][k] += faces[i][k] * sign(way);
        out.index.push(...(way > 0 ? t : [t[0], t[2], t[1]]).map(j => o + j));
      });
      for (const n of N) {
        const l = hypot(...n) || 1;
        out.nor.push(n[0] / l, n[1] / l, n[2] / l);
      }
    };
  // A sheet with its own thickness, lying at(u, v, how far out). Its rim is turned down onto what it lies on.
  const lay = (nu, nv, at, { off = 0, thick = 0.012, wide, long, ...o }) => {
    const [a, b] = [less(nu), less(nv)].map(n => n + 2),
      in_ = (t, n) => max(0, min(1, (t * n - 1) / (n - 2)));
    piece(
      a,
      b,
      (u, v) =>
        at(
          in_(u, a),
          in_(v, b),
          u < 1e-6 || v < 1e-6 || u > 1 - 1e-6 || v > 1 - 1e-6 ? off - 0.004 : off + thick,
        ),
      {
        ...o,
        hem: (u, v) => min(min(in_(u, a), 1 - in_(u, a)) * long, min(in_(v, b), 1 - in_(v, b)) * wide),
      },
    );
  };
  // A rope or a stick through points, r thick
  const cord = (pts, r, { slot = 3, of = ALONG, n = 6, shut = true, ...o } = {}) => {
    const l = pts.length,
      dir = pts.map((_, i) => {
        const a = pts[max(0, i - 1)],
          b = pts[min(l - 1, i + 1)],
          d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
          m = hypot(...d) || 1;
        return d.map(v => v / m);
      }),
      // one that is nowhere along the cord, so that it is not wrung
      ref = [0, 1, 2].map(k => max(...dir.map(d => abs(d[k])))),
      e = [0, 1, 2].map(k => +(k === ref.indexOf(min(...ref)))),
      long = [0];
    for (let i = 1; i < l; i++)
      long.push(long[i - 1] + hypot(...[0, 1, 2].map(k => pts[i][k] - pts[i - 1][k])));
    const N = l - 1 + (shut ? 2 : 0),
      on = u => max(0, min(l - 1, round(u * N) - (shut ? 1 : 0))),
      size = u => (shut && (u < 1e-6 || u > 1 - 1e-6) ? 0.01 : 1),
      R = typeof r === 'function' ? r : () => r;
    let i = 0;
    const m = coarse ? 3 : n;
    piece(
      N,
      m,
      (u, v) => {
        i = on(u);
        const d = dir[i],
          x = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]],
          k = hypot(...x) || 1,
          y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]],
          a = (v % 1) * 2 * PI,
          q = R(i / (l - 1)) * size(u);
        return pts[i].map((p, c) => p + ((x[c] * cos(a) + y[c] * sin(a)) * q) / k);
      },
      {
        slot,
        of,
        uv: (u, v) => [v * 2 * PI * R(0.5) * H, long[on(u)] * H],
        ...o,
        from: p =>
          pts.reduce((a, b) =>
            hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]) < hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2])
              ? b
              : a,
          ),
      },
    );
  };
  const line = (n, f) => Array.from({ length: less(n) + 1 }, (_, i) => f(i / less(n)));
  return {
    H,
    MID,
    coarse,
    round: round_,
    side,
    back,
    lay,
    piece,
    cord,
    line,
    whose,
    cast,
    all,
    solid,
    less,
    out,
    queue,
  };
}

const centre = MID => p => [0, MID, p[2]];
// A strap of leather right round it, or over its back only: a0 to a1
const strap = (b, z, a0, a1, { off = 0, wide = 0.03, n = 26, slot = 2, lean = 0 } = {}) =>
  b.lay(2, n, (u, v, o) => b.round(z + (u - 0.5) * wide + lean * abs(lerp(a0, a1, v)), lerp(a0, a1, v), o), {
    off,
    thick: 0.007,
    slot,
    from: centre(b.MID),
    wide: 1,
    long: wide,
  });

// Blanket, leather, and what keeps them there
function saddled(b, { z0, z1, a }) {
  const { round, lay } = b,
    from = centre(b.MID),
    // its corners are cut round
    cut = (u, a, q) => a * (1 - q * (1 - pillow(2 * u - 1, 5)));
  lay(12, 20, (u, v, o) => round(lerp(z0 - 0.045, z1 + 0.045, u), (2 * v - 1) * cut(u, a + 0.16, 0.12), o), {
    thick: 0.014,
    slot: 4,
    of: WOVEN,
    from,
    wide: 1,
    long: z1 - z0,
  });
  lay(12, 20, (u, v, o) => round(lerp(z0, z1, u), (2 * v - 1) * cut(u, a, 0.16), o), {
    off: 0.012,
    thick: 0.014,
    from,
    wide: 0.9,
    long: z1 - z0,
  });
  strap(b, lerp(z0, z1, 0.3), a - 0.12, 2 * PI - a + 0.12, { off: 0.002, n: 22, wide: 0.036 });
}

const PAD = 0.027, // how high blanket and leather are together
  LOW = 0.045; // the bags' straps lie over that

// A bag at one side. It lies against the flank all the way down, and is as thick as what is in it.
function pannier(b, s, { z = 0.03, top = 0.865, high = 0.33, half = 0.19, deep = 0.13, flap = 0.56 } = {}) {
  const { side, lay, piece, cord, H } = b,
    mid = top - high / 2,
    bones = b.back(0.9, z), // stiff: it goes as one
    N = 3.2,
    // f: round from its upper edge, at the flank, over the front, 0 to 1 and at 1 back at the flank; t from -1 to 1 along
    at = (f, t, o = 0) => {
      const c = cos(f * PI),
        y = sign(c) * abs(c) ** (2 / N),
        k = sin(f * PI) ** (2 / N),
        w = pillow(t, 4),
        Y = mid + (y * high) / 2,
        belly = 0.86 + 0.2 * f + 0.05 * sin(5 * t + 9 * f + s),
        Z = z + t * half * (0.9 + 0.1 * k);
      return [
        s * (side(Y, Z) + PAD - 0.006 + deep * k * w * belly + o),
        Y + o * y * 0.8,
        Z + o * sign(t) * abs(t) ** 6,
      ];
    },
    from = p => [s * 0.1, mid, lerp(z, p[2], 0.5)];
  piece(b.less(16), b.less(16), (u, v) => at(u, sin((v - 0.5) * PI) ** 1), { from, bones });
  // the flap, over the top and down the front, its lower corners round
  lay(9, 12, (u, v, o) => { const t = 1.96 * v - 0.98; return at(lerp(0.02, flap - 0.1 * (1 - pillow(t, 4)), u), t, o); }, { off: 0.002, thick: 0.011, from, bones, wide: half * 2, long: high, slot: 0 }); // prettier-ignore
  // two pockets under it, and two straps with a toggle each
  for (const q of [-1, 1]) {
    const t0 = 0.47 * q;
    lay(5, 6, (u, v, o) => { const w = 2 * v - 1, h = 2 * u - 1; return at(lerp(0.6, 0.79, u), t0 + 0.27 * w, o + (o > 0 ? 0.024 * pillow(w, 4) * pillow(h, 4) : 0)); }, { off: 0, thick: 0.008, from, bones, wide: half * 0.5, long: 0.09, slot: 2 }); // prettier-ignore
    lay(10, 2, (u, v, o) => at(lerp(0.02, 0.63, u), t0 + 0.07 * (2 * v - 1), o), { off: 0.011, thick: 0.007, from, bones, wide: half * 0.14, long: high, slot: 2 }); // prettier-ignore
    const [x, y, Z] = at(0.545, t0, 0.026);
    cord([[x, y, Z - 0.026], [x, y, Z], [x, y, Z + 0.026]], t => 0.009 + 0.003 * pillow(2 * t - 1, 2), { slot: 5, bones, n: 5 }); // prettier-ignore
  }
  return { at, bones };
}
// What hangs from a toggle on the front of a bag
function gourd(b, s, { at, bones }) {
  const [x, y, z] = at(0.5, 0.02, 0.05),
    r = t =>
      t < 0.28
        ? 0.012 + 0.02 * t
        : t < 0.5
          ? lerp(0.018, 0.034, (t - 0.28) / 0.22)
          : 0.056 * pillow((t - 0.72) / 0.3, 2.2) + 0.004;
  b.cord(
    b.line(10, t => [x - s * 0.014 * (1 - t), y + 0.03 - 0.19 * t, z]),
    r,
    { slot: 6, of: WOVEN, n: 9, bones },
  );
  b.cord(b.line(6, t => { const q = at(lerp(0.3, 0.5, t), 0.02, 0.022 + 0.016 * t); return q; }), 0.006, { bones, n: 4 }); // prettier-ignore
}
function coil(b, s, { at, bones }) {
  for (const k of [0, 1, 2])
    b.cord(b.line(20, t => { const a = t * 2 * PI; return at(0.55 + 0.15 * cos(a + k * 0.2) + 0.012 * k, (0.36 + 0.03 * k) * sin(a), 0.03 + 0.011 * k); }), 0.011, { bones, shut: false, n: 5 }); // prettier-ignore
}

// ---- what lies on top: each says how high it is at z, a
const TIED = 0.94; // as far down as the rope goes, to a ring at the edge of the bags
// two long sacks, one to each side, so that it is in balance
function sacks(b) {
  const L = (z, a, s) =>
    0.125 *
    pillow((a - s * 0.4) / 0.42, 2.4) *
    pillow((z - 0.02) / 0.25, 3.4) *
    (1 + 0.1 * sin(z * 19 + s) + 0.07 * sin(a * 11 + z * 13));
  both(s => {
    const from = p => { const q = b.round(p[2], s * 0.4, 0.05); return [q[0], q[1], lerp(0.02, p[2], 0.8)]; }; // prettier-ignore
    b.piece(b.less(18), b.less(14), (u, v) => {
      const z = 0.02 + 0.25 * sin((u - 0.5) * PI), a = s * 0.4 + 0.42 * sin((v - 0.5) * PI); // prettier-ignore
      return b.round(z, a, PAD - 0.004 + L(z, a, s));
    }, { slot: 1, of: WOVEN, from }); // prettier-ignore
    // its neck, tied shut
    const e = b.round(0.262, s * 0.4, PAD + 0.045);
    b.cord([[e[0], e[1] - 0.008, 0.245], [e[0], e[1], 0.268], [e[0], e[1] + 0.006, 0.285], [e[0], e[1] - 0.004, 0.318]], t => [0.04, 0.017, 0.02, 0.036][round(t * 3)], { slot: 1, of: WOVEN, n: 8 }); // prettier-ignore
    b.cord(
      b.line(10, t => [e[0] + 0.021 * cos(t * 2 * PI), e[1] + 0.021 * sin(t * 2 * PI), 0.276]),
      0.006,
      { shut: false, n: 4 },
    );
  });
  return (z, a) => max(L(z, a, 1), L(z, a, -1), 0.05 * pillow(a / 0.35, 2) * pillow((z - 0.02) / 0.25, 3)); // a rope does not go down into the gap
}
// firewood: every stick lies on the leather or on two others
function sticks(b) {
  const r = 0.021,
    rows = [
      [7, 0],
      [6, 1],
      [4, 2],
    ];
  let i = 0;
  for (const [n, k] of rows)
    for (let j = 0; j < n; j++, i++) {
      const a = (j - (n - 1) / 2) * 0.215,
        h = PAD + r + k * r * 1.72,
        q = ((i * 0.618) % 1) - 0.5,
        l = 0.27 + 0.05 * q,
        z = 0.03 + 0.05 * (((i * 0.37) % 1) - 0.5);
      // straight, so as high as the highest place under it asks
      const A = [-1, 0, 1].map(t => b.round(z + t * 0.2, a, h)),
        x = (A[0][0] + A[2][0]) / 2,
        top = [0, 1].map(e => A[e * 2][1]),
        up = max(0, A[1][1] - (top[0] + top[1]) / 2);
      b.cord([-1, -0.35, 0.3, 1].map(t => [x + 0.006 * sin(i * 7 + t * 3), lerp(top[0], top[1], (t * l) / 0.4 + 0.5) + up, z + t * l]), t => r * (0.86 + 0.16 * ((i * 0.77) % 1)) * (1 - 0.14 * t), { slot: 5, n: 7 }); // prettier-ignore
    }
  return (z, a) => max(0, 2 * r + 3.44 * r * max(0, 1 - max(0, abs(a) - 0.33) / 0.42)) * pillow(a / 0.86, 6);
}
// blankets rolled up, across its back and down a little on both sides
function rolls(b) {
  const Z = [-0.11, 0.03, 0.165],
    r = 0.066;
  Z.forEach((z, i) => {
    const R = r * (i === 1 ? 1.12 : 1);
    b.cord(b.line(18, t => b.round(z, (2 * t - 1) * 0.8, PAD + R * 0.93)), t => R * (0.96 + 0.04 * sin(t * 40)), { slot: [4, 1, 2][i], of: [WOVEN, WOVEN, LEATHER][i], n: 12 }); // prettier-ignore
    for (const a of [-0.5, 0.5]) {
      const q = b.round(z, a, PAD + R * 0.93);
      b.cord(b.line(12, t => { const c = t * 2 * PI; return [q[0] + sin(a) * cos(c) * (R + 0.006), q[1] + cos(a) * cos(c) * (R + 0.006), z + sin(c) * (R + 0.006)]; }), 0.006, { shut: false, n: 4 }); // prettier-ignore
    }
  });
  // a rope goes from the top of one to the next and dips a little in between; at both ends down to the leather
  const top = [[-0.2, 0], [Z[0] - r * 0.95, r * 0.9], [Z[0], 2 * r], [(Z[0] + Z[1]) / 2, 1.8 * r], [Z[1], 2.2 * r], [(Z[1] + Z[2]) / 2, 1.8 * r], [Z[2], 2 * r], [Z[2] + r * 0.95, r * 0.9], [0.26, 0]]; // prettier-ignore
  return z => {
    const i = max(1, top.findIndex(q => q[0] >= z)), // prettier-ignore
      [p, q] = [top[i - 1], top[i]],
      t = (z - p[0]) / (q[0] - p[0]);
    return lerp(p[1], q[1], i === 2 || i === top.length - 2 ? sin((t * PI) / 2) : t);
  };
}

function pack(b, which) {
  saddled(b, { z0: -0.2, z1: 0.27, a: 1.5 });
  const bags = [-1, 1].map(s => pannier(b, s, { deep: [0.13, 0.115, 0.14][which] }));
  if (which !== 1) gourd(b, 1, bags[1]);
  if (which !== 2) coil(b, -1, bags[0]);
  // the two bags hang from each other, over the leather
  for (const z of [-0.07, 0.13]) strap(b, z, -0.98, 0.98, { off: PAD - 0.002, n: 18, wide: 0.045 });
  const high = [sacks, sticks, rolls][which](b);
  // tied down: over the back from ring to ring, and rolls along it, over one after the other
  if (which === 2)
    for (const a of [-0.58, -0.2, 0.2, 0.58]) b.cord(b.line(44, t => { const z = lerp(-0.195, 0.255, t); return b.round(z, a, PAD + high(z, a) + 0.011); }), 0.008, { n: 5 }); // prettier-ignore
  else
    for (const [z, d] of [[-0.11, 0.05], [0.03, -0.05], [0.16, 0.03]]) b.cord(b.line(30, t => { const a = (2 * t - 1) * TIED, Z = z + d * (2 * t - 1); return b.round(Z, a, max(PAD + high(Z, a), LOW - 0.006) + 0.007); }), 0.008, { n: 5 }); // prettier-ignore
  // a strap before its breast, so that nothing slides back; it comes out from under the blanket
  const chest = b.line(36, t => {
      const a = (2 * t - 1) * 2.3,
        y = 0.7 + 0.13 * (abs(a) / 2.3) ** 2;
      return {
        d: [sin(a), 0, -cos(a)],
        y,
        r: [-1, 1].map(k => b.cast([0, (y + k * 0.018) * b.H, -0.19 * b.H], [sin(a), 0, -cos(a)]) / b.H),
      };
    }),
    m = chest.length - 1;
  b.lay(36, 2, (u, v, o) => {
    const q = chest[round(u * m)], r = lerp(...q.r, v) + o; // prettier-ignore
    return [q.d[0] * r, q.y + (v - 0.5) * 0.036, -0.19 + q.d[2] * r];
  }, { off: 0.006, thick: 0.02, slot: 2, from: p => [0, p[1], -0.19], wide: 0.036, long: 1, bones: p => carried(b, p) }); // prettier-ignore
}
// by the skin right under it, wherever that is
const carried = (b, p) => [...b.whose(b.solid, p[0] * b.H, p[1] * b.H, p[2] * b.H, [0, 1, 0]).bones];

function collar(b) {
  saddled(b, { z0: -0.13, z1: 0.06, a: 0.85 });
  // a stuffed ring round the root of its neck, and the two curved woods the traces pull at
  const C = [0, 0.8, -0.34],
    lean = 0.5, // how far back its upper edge is
    // a: round it. It is aslant, so go on outwards until it really is `o` away from the skin
    ring = (a, o) => {
      const d = [sin(a), cos(a) * cos(lean), cos(a) * sin(lean)],
        r = b.cast(C.map(x => x * b.H), d) / b.H; // prettier-ignore
      let p = null;
      for (let i = 0, e = o; i < 12; i++, e += 0.006) {
        p = C.map((c, k) => c + d[k] * (r + e));
        if (b.all(b.solid, ...p.map(v => v * b.H)) > o * 0.85 * b.H) break;
      }
      return p;
    },
    bones = [[AT.chest, 1]];
  b.cord(b.line(32, t => ring(t * 2 * PI, 0.03)), t => 0.034 + 0.01 * (1 - cos(t * 2 * PI)) * 0.5, { slot: 0, of: LEATHER, n: 9, shut: false, bones, uv: (u, v) => [u * 2, v * 0.2] }); // prettier-ignore
  both(s => {
    b.cord(b.line(14, t => { const q = ring(s * lerp(0.12, PI - 0.25, t), 0.06); return [q[0], q[1], q[2] + 0.018]; }), 0.011, { slot: 5, bones }); // prettier-ignore
    // the trace: from there back along its flank, held up by the saddle
    const q = ring(s * 1.75, 0.068);
    b.cord(b.line(16, t => { const z = lerp(q[2] + 0.02, 0.42, t), y = lerp(q[1], 0.66, t); return [s * max(b.side(y, z) + 0.012, lerp(abs(q[0]), 0, t * 4)), y, z]; }), 0.009, { slot: 2, of: LEATHER, n: 5 }); // prettier-ignore
  });
}

export const BURDEN = { pack: { many: 3, made: pack }, collar: { many: 1, made: collar } };
const MADE = new WeakMap();
export function laden(name, rig, which, o) {
  const work = lading(name, rig, which, o);
  for (;;) { const { done, value } = work.next(); if (done) return value; } // prettier-ignore
}
// The same piece by piece, for whoever has a picture to draw meanwhile
export function* lading(name, rig, which = 0, { coarse = false } = {}) {
  let l = MADE.get(rig);
  if (!l) MADE.set(rig, (l = {}));
  const key = `${name} ${which} ${coarse}`;
  if (l[key]) return l[key];
  const b = bench(rig, coarse),
    g = new THREE.BufferGeometry(),
    { out, queue } = b;
  // the back is felt first, a little at a time: everything else lies on it
  for (let z = -0.27; z < 0.34; z += 0.03) {
    for (let a = 0.01; a < 1.7; a += 0.07) b.round(z, a);
    yield;
  }
  BURDEN[name].made(b, which);
  yield;
  for (const sew of queue) yield sew();
  for (const [n, k, size] of [['position', 'pos', 3], ['normal', 'nor', 3], ['aFace', 'face', 4], ['aMat', 'mat', 4], ['aTint', 'tint', 4], ['aMuch', 'much', 4]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[k]), size)); // prettier-ignore
  g.setAttribute('aBone', new THREE.BufferAttribute(new Uint8Array(out.bone), 4));
  g.setIndex(out.index);
  g.userData.pieces = out.pieces; // at which corner each begins (see the tests)
  return (l[key] = g);
}
