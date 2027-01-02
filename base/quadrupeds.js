// How each animal on four legs is made: where its joints are, how thick it is there, its face, and how it goes (`goes`, for fourlegs.js).
// Everything is measured in the height of its withers (H, in metres). y is up, z is behind; a joint's place is as it stands at ease.
// Which way a leg bends follows from that: an elbow points back and a knee (stifle) forward, the hock points back, and what looks like a knee in front
// is a wrist. Hoofed animals stand on the tips of their toes, dogs and cats on the toes, a bear on its whole foot.
// Sources and what was chosen by eye: base/ANIMALS.md.
import { Loft, BEAD } from './rig.js';
import { lerp } from './random.js';

const { sin, cos, min, max, abs, sqrt, hypot, PI } = Math,
  both = f => [0, 1].flatMap(i => f(i ? -1 : 1, i)),
  ramp = (a, b, x) => max(0, min(1, (x - a) / (b - a))),
  soft = (a, b, x) => { const t = ramp(a, b, x); return t * t * (3 - 2 * t); }; // prettier-ignore

// ---- legs: [y, z from its own foot] of each joint
const HOOF = {
    // blade, shoulder, elbow, wrist, fetlock, tip of the toe
    fore: [[0.87, 0.02], [0.665, -0.125], [0.555, 0.03], [0.305, 0.0], [0.105, 0.006], [0, -0.062]], // prettier-ignore
    // hip, knee, hock, fetlock, tip of the toe
    hind: [[0.8, -0.1], [0.585, -0.185], [0.37, 0.05], [0.11, 0.035], [0, -0.035]], // prettier-ignore
    foreX: [0.05, 0.088, 0.1, 0.09, 0.086, 0.086],
    hindX: [0.075, 0.11, 0.082, 0.082, 0.082],
  },
  PAW = {
    fore: [[0.87, 0.02], [0.68, -0.12], [0.52, 0.03], [0.185, 0.0], [0.05, -0.03], [0.015, -0.1]], // prettier-ignore
    hind: [[0.79, -0.07], [0.54, -0.17], [0.26, 0.075], [0.05, 0.035], [0.015, -0.035]], // prettier-ignore
    foreX: [0.045, 0.076, 0.088, 0.074, 0.07, 0.07],
    hindX: [0.06, 0.098, 0.074, 0.074, 0.074],
  },
  SOLE = {
    fore: [[0.98, 0.05], [0.74, -0.15], [0.51, 0.05], [0.135, 0.01], [0.045, -0.075], [0.02, -0.16]], // prettier-ignore
    hind: [[0.78, 0.0], [0.46, -0.13], [0.115, 0.1], [0.04, -0.05], [0.02, -0.14]], // prettier-ignore
    foreX: [0.13, 0.21, 0.22, 0.205, 0.2, 0.2],
    hindX: [0.13, 0.2, 0.185, 0.185, 0.185],
  };
// how thick: [station, in front, behind, half as wide]; a station is the joint's number and how far on towards the next
const THICK = {
  hoofFore: [[0, 0.03, 0.04, 0.012], [0.5, 0.06, 0.08, 0.036], [1, 0.05, 0.1, 0.054], [1.5, 0.055, 0.075, 0.056], [2, 0.05, 0.055, 0.044], [2.3, 0.042, 0.04, 0.034], [2.7, 0.026, 0.025, 0.023], [2.95, 0.025, 0.021, 0.0215], [3.12, 0.022, 0.019, 0.02], [3.4, 0.0145, 0.0165, 0.0125], [3.8, 0.0145, 0.0175, 0.0125], [4, 0.0185, 0.0225, 0.0175], [4.35, 0.0145, 0.016, 0.0145], [4.6, 0.019, 0.019, 0.019]], // prettier-ignore
  hoofHind: [[0, 0.1, 0.12, 0.055], [0.5, 0.11, 0.15, 0.07], [0.95, 0.055, 0.13, 0.062], [1.35, 0.05, 0.07, 0.046], [1.7, 0.032, 0.034, 0.027], [1.95, 0.026, 0.034, 0.022], [2.12, 0.024, 0.028, 0.0205], [2.45, 0.0165, 0.0195, 0.014], [2.8, 0.016, 0.019, 0.0135], [3, 0.0195, 0.024, 0.018], [3.35, 0.015, 0.0165, 0.0145], [3.6, 0.019, 0.019, 0.019]], // prettier-ignore
  pawFore: [[0, 0.03, 0.035, 0.012], [0.5, 0.06, 0.07, 0.032], [1, 0.05, 0.09, 0.05], [1.5, 0.05, 0.075, 0.05], [2, 0.044, 0.05, 0.04], [2.3, 0.037, 0.038, 0.032], [2.75, 0.024, 0.025, 0.024], [3, 0.024, 0.024, 0.025], [3.5, 0.022, 0.022, 0.024], [4, 0.024, 0.02, 0.028]], // prettier-ignore
  pawHind: [[0, 0.085, 0.1, 0.045], [0.5, 0.1, 0.125, 0.06], [0.95, 0.055, 0.115, 0.054], [1.35, 0.043, 0.06, 0.039], [1.75, 0.024, 0.031, 0.023], [2, 0.022, 0.031, 0.021], [2.25, 0.02, 0.024, 0.02], [2.7, 0.02, 0.02, 0.021], [3, 0.023, 0.019, 0.026]], // prettier-ignore
};
const across = (table, k) => {
  const i = max(0, min(table.length - 2, Math.floor(k))),
    t = k - i;
  return table[i].map ? table[i].map((v, j) => lerp(v, table[i + 1][j], t)) : lerp(table[i], table[i + 1], t);
};

// o: { H, like: HOOF, PAW or SOLE, zf, zr: where the feet stand; trunk: [z, top, bottom, half as wide]; neck: [y, z, above, below, half as wide];
//   head: { long, dip: how far the face hangs, skull: [along 0..1, above, below, half as wide, how square], jaw: the same }, bone, flesh: how strong below and above;
//   tail, more: other lofts, face(F, on): beads; paint; fur; goes }
export function make(o) {
  const { H, like, zf, zr, bone = 1, flesh = 1, head: h } = o,
    J = {},
    lofts = [],
    k = p => p.map(v => v * H),
    fore = (o.fore ?? like.fore).map(([y, z]) => [y, z + zf]),
    hind = (o.hind ?? like.hind).map(([y, z]) => [y, z + zr + (o.hind ? 0 : 0.055)]),
    fx = (o.foreX ?? like.foreX).map(v => v * (o.wide ?? 1)),
    hx = (o.hindX ?? like.hindX).map(v => v * (o.wide ?? 1)),
    hoofed = like === HOOF;
  // ---- the back. tuck: how much higher the breast and belly are than drawn, so that half of a runner's height is leg
  const tuck = o.tuck ?? (hoofed ? 0.045 : 0.02),
    T = o.trunk.map(([z, top, low, w]) => [z, top, low + tuck * soft(0.72, 0.5, low), w]),
    topAt = z => {
      const i = max(0, min(T.length - 2, T.findIndex((s, j) => j && s[0] >= z) - 1));
      return lerp(T[i][1], T[i + 1][1], ramp(T[i][0], T[i + 1][0], z));
    },
    [zb, ze] = [T[0][0], T.at(-1)[0]],
    zl = lerp(zf, zr, 0.72),
    zc = lerp(zf, zr, 0.4);
  J.loin = [0, topAt((zl + zc) / 2) - 0.09, (zl + zc) / 2];
  J.pelvis = [0, topAt(zl) - 0.09, zl];
  J.chest = [0, topAt(zc) - 0.1, zc];
  const trunkBind = u => {
    const i = min(T.length - 2, Math.floor(u)),
      z = lerp(T[i][0], T[i + 1][0], u - i),
      p = soft(zl - 0.13, zl + 0.13, z),
      c = 1 - soft(zc - 0.15, zc + 0.13, z);
    return [['pelvis', p], ['chest', c], ['loin', max(0, 1 - p - c)]]; // prettier-ignore
  };
  // from behind to in front, so that `a` is up
  const R = [...T].reverse();
  lofts.push(new Loft(R.map(([z, top, low, w]) => k([0, lerp(low, top, 0.5), z, (top - low) / 2, (top - low) / 2, w])), { part: 'trunk', bind: u => trunkBind(T.length - 1 - u), n: o.round ?? 22, fine: o.fine ?? 2, sq: o.sq ?? 2.15, ends: [0.55, 0.6] })); // prettier-ignore
  // ---- neck and head
  const [ny, nz] = o.neck[0],
    N = o.neck.map(([y, z, ...r]) => [ny + (y - ny) * (o.necks ?? 1), nz + (z - nz) * (o.necks ?? 1), ...r]), // necks: how much longer it is than drawn
    n = N.length - 1,
    on = t => across(N, t * n);
  J.neck = [0, ...on(0.2).slice(0, 2)];
  J.nape = [0, ...on(0.56).slice(0, 2)];
  J.head = [0, ...N[n].slice(0, 2)];
  lofts.push(new Loft(N.map(([y, z, a, b, w]) => k([0, y, z, a, b, w])), {
      part: 'neck', sq: 2, n: o.round ?? 18, fine: 3, ends: [0, 0.5],
      bind: u => {
        const t = u / n,
          a = soft(0.0, 0.34, t),
          b = soft(0.36, 0.76, t),
          c = soft(0.86, 1.02, t);
        return [['chest', 1 - a], ['neck', a - b], ['nape', b - c], ['head', c]].filter(q => q[1] > 0); // prettier-ignore
      },
    })); // prettier-ignore
  const c = cos(h.dip),
    s = sin(h.dip),
    L = h.long,
    // a place on the head: along the face, above its middle line, aside; in heads
    F = (along, up = 0, x = 0) => k([x * L, J.head[1] + L * (-along * s + up * c), J.head[2] + L * (-along * c - up * s)]), // prettier-ignore
    full = t => 1 + ((h.full ?? 1.18) - 1) * soft(0.45, 0.8, t),
    face = l => l.map(([t, a, b, w, dy = 0]) => [...F(t, dy), a * full(t) * L * H, b * full(t) * L * H, w * full(t) * L * H]),
    sq = l => u => across(l.map(q => q[5] ?? h.sq ?? 2.3), u); // prettier-ignore
  lofts.push(new Loft(face(h.skull), { part: 'head', crisp: 0.62, bind: () => [['head', 1]], n: h.n ?? 20, fine: 3, sq: sq(h.skull), ends: [0.7, h.blunt ?? 0.4], melt: 0.1 * L * H })); // prettier-ignore
  if (h.jaw) {
    J.jaw = [0, J.head[1] + L * (-0.2 * s - 0.1 * c), J.head[2] + L * (-0.2 * c + 0.1 * s)];
    lofts.push(new Loft(face(h.jaw.map(([t, a, ...r]) => [t, max(a, 0.055), ...r])), { part: 'jaw', bind: u => { const t = soft(0, 1.1, u); return [['jaw', t], ['head', 1 - t]]; }, n: 14, crisp: 0.8, fine: 3, sq: 2.4, ends: [0.4, h.chin ?? 0.6], melt: 0.055 * L * H })); // prettier-ignore
  } else J.jaw = J.head;
  J.snout = o.muzzle ? F(0.47).map(v => v / H) : J.head;
  for (const q of h.more ?? []) lofts.push(new Loft(face(q.at).map(p => [p[0] + (q.x ?? 0) * L * H, ...p.slice(1)]), { part: 'head', bind: () => [[q.bone ?? 'head', 1]], n: 10, fine: 2, melt: (q.melt ?? 0.08) * L * H, small: true, ...q.o })); // prettier-ignore
  // ---- legs
  const table = (l, muscle, thin) => l.map(([u, a, b, w]) => { const f = u < 2 ? lerp(muscle, lerp(muscle, thin, 0.4), ramp(1.2, 2, u)) : lerp(lerp(muscle, thin, 0.4), thin, ramp(2, 2.6, u)); return [u, a * f, b * f, w * f]; }), // prettier-ignore
    hindTable = (l, muscle, thin) => l.map(([u, a, b, w]) => { const f = lerp(muscle, thin, ramp(0.9, 1.7, u)); return [u, a * f, b * f, w * f]; }), // prettier-ignore
    foreT = table(o.foreT ?? (hoofed ? THICK.hoofFore : THICK.pawFore), flesh, bone),
    hindT = hindTable(o.hindT ?? (hoofed ? THICK.hoofHind : THICK.pawHind), o.haunch ?? flesh, bone);
  both((side, i) => {
    const names = [['blade', 'arm', 'fore', 'cannon', 'hoof'], ['thigh', 'shin', 'shank', 'toe']]; // prettier-ignore
    for (const [front, joints, xs, thick] of [
      [true, fore, fx, foreT],
      [false, hind, hx, hindT],
    ]) {
      // prettier-ignore
      const ns = names[front ? 0 : 1];
      ns.forEach((b, j) => (J[b + i] = [side * xs[j], ...joints[j]]));
      J[(front ? 'tipF' : 'tipH') + i] = [side * xs.at(-1), ...joints.at(-1)];
      const us = thick.map(q => q[0]),
        real = u => across(us, u),
        bend = front ? 0.16 : 0.18;
      lofts.push(
        new Loft(
          thick.map(([u, a, b, w]) => {
            const [y, z] = across(joints, u);
            return k([side * across(xs, u), y, z, a, b, w]);
          }),
          {
            part: front ? 'fore' : 'hind', side, n: 12, fine: 2, sq: 2, ends: [0.4, 0.5], real, melt: (o.melt ?? 0.07) * H,
            bind: v => {
              const u = real(v),
                j = min(ns.length - 1, Math.round(u)), // the joint nearest
                t = soft(j - bend, j + bend, u);
              // the very top of a leg belongs to the trunk it is under
              if (j === 0) { const g = soft(0, 0.45, u); return [[ns[0] + i, g], [front ? 'chest' : 'pelvis', 1 - g]]; } // prettier-ignore
              return t <= 0 ? [[ns[j - 1] + i, 1]] : t >= 1 ? [[ns[j] + i, 1]] : [[ns[j - 1] + i, 1 - t], [ns[j] + i, t]];
            },
          },
        ),
      ); // prettier-ignore
      const foot = ns.at(-1) + i,
        X = side * xs.at(-1),
        [fy, fz] = joints.at(-2),
        [, tz] = joints.at(-1),
        B = bone * (o.foot ?? 1),
        whole = { bind: () => [[foot, 1]], side };
      if (hoofed) {
        const [y0, z0] = [fy * 0.42, lerp(fz, tz, 0.55)],
          claw = o.solid ? [[0, 0.03]] : [[-0.0125, 0.0135], [0.0125, 0.0135]]; // prettier-ignore
        for (const [x, w] of claw)
          lofts.push(new Loft([[y0, z0, 0.017, 0.02, w * 0.92], [y0 * 0.5, z0 - 0.012, 0.024, 0.024, w * 1.08], [0.003, z0 - 0.022, 0.031, 0.027, w * 1.16]].map(([y, z, a, b, q]) => k([X + x * B, y, z, a * B, b * B, q * B])), { ...whole, part: 'hoof', n: 9, fine: 1, sq: 2.3, ends: [0.3, 0.1], melt: 0.004 * H, apart: true })); // prettier-ignore
      } else {
        const l = like === SOLE ? 1.5 : 1;
        // from the heel of the paw to its toes, flat on the ground
        const from = like === SOLE ? joints.at(-3)[1] + 0.05 : fz + 0.018;
        lofts.push(
          new Loft(
            [[from, 0.028, 0.026, 0.7], [lerp(from, tz, 0.45), 0.034, 0.03, 0.95], [tz + 0.022, 0.026, 0.024, 1]].map(([z, y, r, w], j) => k([X, y * l, z, r * l * B * (j ? 1 : 1.1), y * l * 0.96, w * 0.036 * l * B * (o.pad ?? 1)])), // prettier-ignore
            { part: 'paw', side, n: 12, fine: 2, sq: 2.4, ends: [0.7, 0.5], melt: 0.02 * H, bind: u => (like === SOLE ? [[ns.at(-2) + i, 1 - soft(0.7, 1.5, u)], [foot, soft(0.7, 1.5, u)]] : [[foot, 1]]) }, // prettier-ignore
          ),
        );
        for (const [x, back] of [[-1.5, 0.012], [-0.5, 0], [0.5, 0], [1.5, 0.012]]) // prettier-ignore
          lofts.push(new Loft([[tz + 0.035, 0.022], [tz + 0.004, 0.017]].map(([z, y]) => k([X + x * 0.0185 * l * B * (o.pad ?? 1), y * l, z + back * l, 0.014 * l * B, y * l * 0.95, 0.0105 * l * B * (o.pad ?? 1)])), { ...whole, part: 'paw', n: 8, fine: 1, ends: [0.5, 1], melt: 0.007 * H, small: true, apart: true })); // prettier-ignore
      }
    }
    return [];
  });
  // ---- tail: stations [y, z, thickness], its three bones share it
  const E = o.tail,
    m = E.length - 1;
  for (const [i, b] of ['tail', 'tail2', 'tail3'].entries())
    J[b] = [0, ...across(E, [0, 0.33, 0.66][i] * m).slice(0, 2)];
  lofts.push(new Loft(E.map(([y, z, r, w = r]) => k([0, y, z, r, r, w])), { part: 'tail', apart: o.tailHair, sq: 2, n: o.tailN ?? 9, fine: 2, ends: [0, o.tailEnd ?? 0.8], melt: 0.02 * H, bind: u => { const t = u / m, a = soft(0.2, 0.46, t), b = soft(0.54, 0.8, t), z = 1 - soft(-0.05, 0.12, t); return [['pelvis', z], ['tail', (1 - z) * (1 - a)], ['tail2', (1 - z) * (a - b)], ['tail3', (1 - z) * b]].filter(q => q[1] > 0); } })); // prettier-ignore
  for (const q of o.more ?? []) lofts.push(new Loft(q.at.map(k), { part: q.part ?? 'more', bind: typeof q.bone === 'function' ? q.bone : () => [[q.bone, 1]], n: 12, fine: 2, melt: (q.melt ?? 0.05) * H, ...q.o })); // prettier-ignore
  // ears turn about their roots
  for (const [i, side] of [1, -1].entries())
    J['ear' + i] = F(...h.ear.at).map((v, j) => (v / H) * (j ? 1 : side));
  const scaled = Object.fromEntries(Object.entries(J).map(([b, p]) => [b, k(p)])),
    A = {
      F,
      on: null,
      H,
      L: L * H,
      // eyes: along the face, above its line, how big; iris: a colour, and a pupil of this shape: 'level', 'round' or 'upright'. ahead: how far aside, for eyes that look
      // forward; the rest look to the side
      eyes: (t, up, r, { iris, pupil = 'round', lid = 0, out = 0.25, brow = 0.62, rim = 3, ahead } = {}) =>
        both(side => {
          let [x, y, z] = F(t, up);
          const q = r * L * H;
          if (ahead) [x, y, z] = A.hit(up, ahead);
          else x = A.on.side(y, z);
          const nn = A.on.normal(x, y, z),
            l = hypot(nn[0] + 0.15, nn[1] * 0.6, nn[2] - out),
            w = [(side * (nn[0] + 0.15)) / l, (nn[1] * 0.6) / l, (nn[2] - out) / l],
            sink = nn.map(v => v * q * 0.42),
            at = (a, b, d) => [side * (x - sink[0]) + w[0] * d * q, y - sink[1] + b * q + w[1] * d * q, z - sink[2] + a * q + w[2] * d * q]; // prettier-ignore
          return [
            ...(rim < 0 ? [] : [BEAD.ball(at(0, -0.02, -0.1), [q * 1.34, q * 1.12, q * 0.88], 'head', rim, { wet: false, out: w, fine: true, n: 12 })]), // prettier-ignore
            BEAD.ball(at(0, 0, 0), q, 'head', iris ?? 3, { wet: true, n: 12 }),
            ...(iris === undefined ? [] : [BEAD.ball(at(0, 0, 0.62), { level: [q * 0.62, q * 0.26, q * 0.45], round: [q * 0.5, q * 0.5, q * 0.45], upright: [q * 0.2, q * 0.66, q * 0.45] }[pupil], 'head', 3, { out: w, fine: true, n: 8 })]), // prettier-ignore
            ...(lid < 0 ? [] : [BEAD.ball(at(0, brow, -0.12), [q * 1.4, q * 0.66, q * 1.16], 'head', lid, { wet: false, out: w, n: 10, fine: true })]), // prettier-ignore
          ];
        }),
      // where the front of the face is, so far above its line and aside
      hit: (up, x = 0) => {
        let t = 1.4;
        for (let i = 0; i < 60; i++) {
          const d = A.on.all(...F(t, up, x));
          if (d < 1e-4 || t < 0.3) break;
          t -= max(5e-4, (0.6 * d) / (L * H));
        }
        return F(t, up, x);
      },
      // things on the front of it; r: half as wide, half as high, how far they stand out
      stuck: (up, x, r, slot, wet = false, n = 9, off = 0.6) => {
        const p = A.hit(up, abs(x)),
          d = r[2] * L * H * off;
        return BEAD.ball([Math.sign(x) * p[0], p[1] + d * s, p[2] + d * c], r.map(v => v * L * H), 'head', slot, { n, wet, up: [0, c, -s], out: [x * 1.5, -s, -c], fine: true }); // prettier-ignore
      },
      nostrils: (up, x, r, slot = 3, off = 0.6) =>
        both(side => [A.stuck(up, side * x, r, slot, false, 9, off)]),
      nose: (up, r, slot = 3, wet = true) => [{ ...A.stuck(up, 0, r, slot, wet, 14), fine: false }],
      // the line of the mouth, from one corner round to the other. at: how far along the corner is, and how high; front: how high in front
      mouth: ([t, up], front, r = 0.007) => {
        const sideways = [0, 0.3, 0.6, 0.85].map(k => { const [, y, z] = F(lerp(t, 0.96, k), lerp(up, front, k)); return [A.on.side(y, z), y, z]; }), // prettier-ignore
          mid = A.hit(front, 0),
          R = r * L * H,
          all = [...sideways.map(([x, y, z]) => [-x, y, z, R]), [...mid, R], ...sideways.reverse().map(q => [...q, R])]; // prettier-ignore
        all[0][3] = all.at(-1)[3] = R * 0.2;
        return [BEAD.tube(all, 'head', 3, { n: 4, fine: true })];
      },
      ears: () =>
        both((side, i) => {
          const e = h.ear,
            f = p => F(...p).map((v, j) => v * (j ? 1 : side));
          return [
            BEAD.ear(
              f(e.at),
              f(e.tip),
              e.wide * L * H,
              [side * e.open[0], e.open[1], e.open[2]],
              'ear' + i,
              e,
            ),
          ];
        }),
      horn: (points, slot = 2, q = {}) => both(side => [BEAD.tube(points.map(([t, up, x, r]) => [...F(t, up, x).map((v, j) => v * (j ? 1 : side)), r * L * H]), 'head', slot, q)]), // prettier-ignore
      claws: (slot, r = 1) => both((side, i) => [[J['tipF' + i], 'hoof' + i, 1.25], [J['tipH' + i], 'toe' + i, 0.85]].flatMap(([p, b, l]) => [-1.5, -0.5, 0.5, 1.5].map(x => { const w = (like === SOLE ? 1.5 : 1) * bone * (o.foot ?? 1) * (o.pad ?? 1), q = [p[0] + x * 0.0185 * w, 0.02, p[2] - 0.006 + (abs(x) > 1 ? 0.014 : 0)]; return BEAD.tube([[...q, 0.006 * r], [q[0], q[1] + 0.001, q[2] - 0.018 * r * l, 0.005 * r], [q[0], q[1] - 0.012, q[2] - 0.04 * r * l, 0.0006]].map(k), b, slot, { n: 5, fine: true }); }))), // prettier-ignore
      get teeth() {
        const ball = (t, up, x, r, b) => both(side => [BEAD.ball(F(t, up, side * x), r.map(v => v * L * H), b, 4, { n: 6, wet: false, up: [0, c, -s], out: [0, -s, -c], fine: true })]); // prettier-ignore
        return [ball(0.9, -0.07, 0.05, [0.018, 0.06, 0.02], 'head'), ball(0.86, -0.055, 0.045, [0.016, 0.055, 0.018], 'jaw'), ...[0, 1, 2].flatMap(i => [ball(0.8 - i * 0.07, -0.07, 0.06 + i * 0.008, [0.015, 0.028, 0.03], 'head'), ball(0.76 - i * 0.07, -0.07, 0.05 + i * 0.008, [0.015, 0.026, 0.028], 'jaw')])].flat(); // prettier-ignore
      },
      tube: (pts, b, slot, q) => BEAD.tube(pts.map(k), b, slot, q),
    };
  // what of it fourlegs.js needs besides: how long the parts of the legs are is in the joints
  const low = Math.min(...T.map(q => q[2]));
  return {
    H,
    J: scaled,
    lofts,
    melt: (o.melt ?? 0.07) * H,
    rough:
      o.rough &&
      ((p, part) =>
        o.rough(
          p.map(v => v / H),
          part,
        ) * H),
    paint: (p, nn, q) => o.paint(p.map(v => v / H), nn, { ...q, F: null }), // prettier-ignore
    beads: at => ((A.on = at), (o.face(A) ?? []).concat(A.ears())),
    fur: o.fur && [o.fur].flat().map(f => ({ ...f, long: f.long * H, where: f.where && ((p, b) => f.where(p.clone().divideScalar(H), b)) })), // prettier-ignore
    nose: F(1.02, -0.03),
    // how much of a point of its face goes with its muzzle, for those that are born with longer and shorter ones
    muzzle:
      o.muzzle && (([, y, z]) => soft(0.36, 0.6, -((y / H - J.head[1]) * s + (z / H - J.head[2]) * c) / L)),
    pricked: o.pricked,
    varies: o.varies,
    dip: h.dip,
    like: hoofed ? 'hoof' : like === SOLE ? 'sole' : 'paw',
    keel: { chest: Math.min(...T.filter(q => q[0] < zc).map(q => q[2])) * H, belly: Math.min(...T.filter(q => q[0] > zc).map(q => q[2])) * H, low: low * H, wide: Math.max(...T.map(q => q[3])) * H, long: (ze - zb) * H }, // prettier-ignore
    goes: { ...GOES[o.goes?.of ?? (hoofed ? 'hoof' : like === SOLE ? 'sole' : 'dog')], ...o.goes },
  };
}

// How they go. gallop: which way round the feet come down (Biancardi and Minetti 2012): 'transverse', 'rotary', or 'both', transverse at a canter and rotary at full
// speed; 'bound' for both hind feet at once. trot: false for those that go from walk to canter by a running walk, as bears do. bend: how much the back gives at a
// gallop; sway: how far shoulders and hips swing at a walk; lift: how high the feet come; line: how near the middle the feet are set at a run (0 not at all, 1 in one line);
// crouch: how much lower it is at a gallop; nods: how much the head goes along with a walk. How fast each goes: paces.js.
const GOES = {
  hoof: { gallop: 'transverse', trot: true, bend: 0.1, sway: 0.03, lift: 0.075, line: 0.5, crouch: 0.03, nods: 0.05, lag: 0.22, ways: 'front first' }, // prettier-ignore
  dog: { gallop: 'both', trot: true, bend: 0.34, sway: 0.06, lift: 0.07, line: 0.85, crouch: 0.08, nods: 0.025, lag: 0.2, ways: 'sits' }, // prettier-ignore
  sole: { gallop: 'both', trot: false, bend: 0.26, sway: 0.085, lift: 0.08, line: 0.15, crouch: 0.05, nods: 0.06, lag: 0.16, ways: 'sits', turnsIn: 0.42 }, // prettier-ignore
};
const quads = {};
export { quads as QUADS, HOOF, PAW, SOLE, both, ramp, soft, GOES };
void sqrt;
void PI; // prettier-ignore
