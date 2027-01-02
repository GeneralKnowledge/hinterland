// A saddle as one was made by hand: a wooden tree with leather drawn over it, high before and behind, flaps that hang down with rounded corners and a seam along the
// edge, two straps with a bent iron in each, a broad girth, and a woollen cloth under all of it. The same leather, linen thread and plain edges as the scrips and
// satchels of bags.js. It is measured on the animal it is for, so it lies on its back and does not hang beside it or sink into it.
//   saddle(rig) -> { P, N, M, I } for plain() in bodies.js. M: 0 leather, 1 cloth, 2 dark leather, 3 thread and iron
const { sin, cos, PI, max, min, hypot, abs, sqrt } = Math,
  mix = (a, b, k) => a + (b - a) * k,
  TURN = 2 * PI,
  A0 = 0.07,
  Z = 0.03;

// What lies on an animal's skin, for a saddle or any other load. on(a, z, off): a place `off` from its skin, a: the angle from straight up, to either side; net, cord:
// a surface and a cord; leaf: a piece of leather that hangs at a side, hem: a seam or a rolled edge round it. Everything ends up in P, N, M, I.
export function tack(rig) {
  const P = [],
    N = [],
    M = [],
    I = [],
    skin = rig.lofts.filter(q => !q.apart && ['trunk', 'fore', 'hind'].includes(q.part)),
    Y = 0.755 * rig.H,
    found = new Map(),
    // how far its skin is from the line through the middle of its trunk. a: 0 straight up, PI / 2 to its side. Both sides are the same; felt for at the corners of a
    // net, and in between it is as good as straight
    felt = (i, j) => {
      const k = i * 1000 + j;
      let r = found.get(k);
      if (r !== undefined) return r;
      const [s, c, z] = [sin(i * A0), cos(i * A0), j * Z];
      r = 0.6;
      for (let n = 0; n < 40; n++) {
        const d = min(...skin.map(q => q.d(s * r, Y + c * r, z)));
        if (d < 1e-3 || r < 0.05) break;
        r -= 0.85 * d;
      }
      found.set(k, r);
      return r;
    },
    far = (a, z) => {
      const p = abs(a) / A0,
        q = z / Z,
        i = Math.floor(p),
        j = Math.floor(q);
      return mix(mix(felt(i, j), felt(i + 1, j), p - i), mix(felt(i, j + 1), felt(i + 1, j + 1), p - i), q - j);
    },
    on = (a, z, off) => {
      const r = far(a, z) + off;
      return [sin(a) * r, Y + cos(a) * r, z];
    },
    // points at(u, v), u and v from 0 to 1; out(p): which way is out there
    net = (slot, across, up, at, out = p => [p[0], p[1] - Y, 0]) => {
      const b = P.length / 3;
      for (let j = 0; j <= up; j++)
        for (let i = 0; i <= across; i++) {
          const u = i / across,
            v = j / up,
            p = at(u, v),
            [a, c, f, g] = [at(min(1, u + 0.02), v), at(max(0, u - 0.02), v), at(u, min(1, v + 0.02)), at(u, max(0, v - 0.02))],
            s = a.map((q, k) => q - c[k]),
            t = f.map((q, k) => q - g[k]),
            n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]],
            l = hypot(...n) || 1,
            o = out(p, u, v),
            way = n[0] * o[0] + n[1] * o[1] + n[2] * o[2] < 0 ? -1 : 1;
          P.push(...p);
          N.push(...n.map(q => (way * q) / l));
          M.push(slot);
        }
      for (let j = 0; j < up; j++)
        for (let i = 0; i < across; i++) {
          const k = b + j * (across + 1) + i,
            faces = (a, c, d) => {
              // the way round that faces the same way as its corners do
              const [A, C, D] = [a, c, d].map(q => P.slice(q * 3, q * 3 + 3)),
                s = C.map((q, x) => q - A[x]),
                t = D.map((q, x) => q - A[x]),
                n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
              I.push(...(n[0] * N[a * 3] + n[1] * N[a * 3 + 1] + n[2] * N[a * 3 + 2] < 0 ? [a, d, c] : [a, c, d]));
            };
          faces(k, k + 1, k + across + 1);
          faces(k + 1, k + across + 2, k + across + 1);
        }
    },
    // a cord along points, r thick
    cord = (slot, l, r, k = 5) => {
      const m = l.length - 1,
        at = (u, v) => {
          const f = v * m,
            i = min(m - 1, Math.floor(f)),
            p = l[i].map((q, x) => mix(q, l[i + 1][x], f - i)),
            d = l[i + 1].map((q, x) => q - l[i][x]),
            h = hypot(...d) || 1,
            t = d.map(q => q / h),
            up = abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0],
            s = up[0] * t[0] + up[1] * t[1] + up[2] * t[2],
            a = up.map((q, x) => q - t[x] * s),
            e = hypot(...a),
            A = a.map(q => q / e),
            B = [t[1] * A[2] - t[2] * A[1], t[2] * A[0] - t[0] * A[2], t[0] * A[1] - t[1] * A[0]];
          return { p, q: p.map((x, y) => x + r * (A[y] * cos(u * TURN) + B[y] * sin(u * TURN))) };
        };
      net(slot, k, m, (u, v) => at(u, v).q, (q, u, v) => at(u, v).p.map((x, y) => q[y] - x)); // prettier-ignore
    },
    both = f => [-1, 1].forEach(f),
    // a piece of leather that hangs at one side from `top` to `low` (both as angles), half as long as `half` says at v, its lower corners rounded
    leaf = (slot, s, top, low, z, half, off, k = 8) => {
      const edge = (t, v) => [mix(top, low, v - 0.14 * max(0, v - 0.5) * 2 * abs(t) ** 2.6), z + t * half(v)],
        at = (t, v, o) => { const [a, c] = edge(t, v); return on(s * a, c, o); }; // prettier-ignore
      net(slot, k, 9, (u, v) => at(2 * u - 1, v, off));
      return at;
    },
    hem = (slot, at, off, r, inset = 1) => cord(slot, [...[0.1, 0.4, 0.7, 0.9].map(v => at(-inset, v * inset, off)), ...[-0.85, -0.5, 0, 0.5, 0.85].map(t => at(t * inset, inset, off)), ...[0.9, 0.7, 0.4, 0.1].map(v => at(inset, v * inset, off))], r); // prettier-ignore
  return { P, N, M, I, Y, on, net, cord, leaf, hem, both };
}

export function saddle(rig) {
  const { P, N, M, I, on, net, cord, leaf, hem, both } = tack(rig);

  // ---- the cloth
  const A = 1.62,
    cloth = (u, v, off) => {
      const t = 2 * u - 1,
        q = 2 * v - 1,
        // it hangs lower in the middle than at its corners, and in soft folds
        a = A * t * (1 - 0.08 * abs(q) ** 3);
      return on(a, -0.03 + 0.305 * q * (1 - 0.05 * abs(t) ** 4), off + 0.005 * sin(q * 9) * t * t);
    };
  net(1, 26, 12, (u, v) => cloth(u, v, 0.012));
  // woven on to it all round: a border of linen
  for (const s of [0, 1]) {
    net(3, 26, 1, (u, v) => cloth(u, mix(s, s ? 0.965 : 0.035, v), 0.0165));
    net(3, 1, 12, (u, v) => cloth(mix(s, s ? 0.985 : 0.015, u), v, 0.0165));
    // the border is as thick as the cloth and turned in at its edge
    net(
      1,
      26,
      1,
      (u, v) => cloth(u, s, 0.0165 * v),
      () => [0, 0, s ? 1 : -1],
    );
    net(
      1,
      1,
      12,
      (u, v) => cloth(s, v, 0.0165 * u),
      () => [0, -1, 0],
    );
  }

  // ---- the girth, all the way under it
  both(s =>
    net(2, 3, 16, (u, v) =>
      on(s * mix(0.9, PI, v), -0.2 + 0.075 * (u - 0.5), 0.0145 - 0.004 * (2 * u - 1) ** 2),
    ),
  );

  // ---- the flaps, a small one over a large one, sewn round the edge
  both(s => {
    const large = leaf(0, s, 0.42, 1.5, -0.065, v => 0.2 - 0.035 * v, 0.025);
    hem(2, large, 0.0235, 0.0055);
    hem(3, large, 0.0255, 0.0018, 0.93);
    // the strap of the stirrup comes out from under the small one and hangs straight down
    const [x, y] = on(s * 1.0, -0.12, 0.034),
      w = max(abs(x), abs(on(s * 1.5, -0.12, 0.034)[0])),
      foot = 0.572 * rig.H;
    net(2, 2, 7, (u, v) => {
      const Y2 = mix(y + 0.05, foot + 0.1, v);
      return [s * mix(abs(x) - 0.01, w, min(1, v * 1.6) ** 0.7), Y2, -0.12 + 0.026 * (u - 0.5)];
    }, () => [s, 0, 0]); // prettier-ignore
    net(2, 2, 7, (u, v) => {
      const Y2 = mix(y + 0.05, foot + 0.1, v);
      return [s * (mix(abs(x) - 0.01, w, min(1, v * 1.6) ** 0.7) - 0.006), Y2, -0.12 + 0.026 * (u - 0.5)];
    }, () => [-s, 0, 0]); // prettier-ignore
    const small = leaf(0, s, 0.4, 0.98, -0.07, v => 0.135 - 0.02 * v, 0.047);
    hem(2, small, 0.0455, 0.005);
    hem(3, small, 0.0475, 0.0017, 0.9);
    // the iron: an arch with a flat tread
    const c = s * (w - 0.003),
      arch = Array.from({ length: 9 }, (_, i) => { const a = mix(-0.5, PI + 0.5, i / 8); return [c + cos(a) * 0.062, foot + 0.035 + sin(a) * 0.066, -0.12]; }); // prettier-ignore
    cord(3, arch, 0.0065);
    net(3, 8, 2, (u, v) => [c + mix(-0.056, 0.056, v), foot + 0.002 + 0.006 * cos(u * TURN), -0.12 + 0.024 * sin(u * TURN)], (q, u) => [0, cos(u * TURN), sin(u * TURN)]); // prettier-ignore
    cord(3, [[c - s * 0.006, foot + 0.112, -0.142], [c, foot + 0.1, -0.12], [c - s * 0.006, foot + 0.112, -0.098]], 0.005); // prettier-ignore
  });

  // ---- the seat: padded, lowest where one sits
  const W = 0.62,
    Z0 = -0.275,
    Z1 = 0.185,
    seat = (u, v) => {
      const t = 2 * u - 1,
        q = 2 * v - 1,
        dip = 0.05 + 0.032 * abs(q) ** 2.2;
      return on(W * t, mix(Z0, Z1, v), 0.03 + dip * sqrt(max(0, 1 - abs(t) ** 3.5)));
    };
  net(0, 16, 12, seat);
  both(s =>
    cord(
      2,
      Array.from({ length: 9 }, (_, i) => on(s * W, mix(Z0, Z1, i / 8), 0.032)),
      0.008,
    ),
  );

  // ---- high before and behind: a board on edge, with leather round it. wide: as an angle; tall; lean: how far its top is from its foot, along; thick
  const board = (z, wide, tall, lean, thick, notch = 0) => {
    const high = t => tall * max(0, 1 - abs(t) ** 2.4) ** 0.6 * (1 - notch * max(0, 1 - (t / 0.3) ** 2)),
      at = (t, k, side) => {
        const h = high(t),
          [x, y] = on(wide * t, z, mix(0.012, 0.03 + h, k));
        return [
          x,
          y,
          z + lean * k * k * (h / tall) + side * thick * (1 - 0.55 * k) * sqrt(max(0, 1 - k ** 6)),
        ];
      };
    for (const side of [-1, 1]) net(0, 18, 7, (u, v) => at(2 * u - 1, v, side), () => [0, 0.25, side]); // prettier-ignore
    cord(
      2,
      Array.from({ length: 19 }, (_, i) => at(mix(-1, 1, i / 18), 0.985, 0)),
      0.0095,
    );
    for (const side of [-1, 1]) cord(3, Array.from({ length: 15 }, (_, i) => at(mix(-0.86, 0.86, i / 14), 0.8, side * 1.02)), 0.0018, 4); // prettier-ignore
  };
  board(Z0, 0.6, 0.135, -0.045, 0.02);
  board(Z1, 0.74, 0.165, 0.065, 0.021);
  return { P, N, M, I };
}
