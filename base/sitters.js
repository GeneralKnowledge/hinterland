// What somebody draws out of their head, or with somebody sitting before them: a face with nothing behind it, somebody on a chair with their knitting, the bridge
// down by the river. All of it follows from facts about what really is there, and from the hand that draws (some press hard, some tremble, everybody hatches
// their own way), so that a drawing is a few numbers until somebody looks at it. Out come drawings as pen.js has them.
//   drawing({ kind, k, hand, f })    kind: one of KINDS; k: this one drawing; hand: whose it is; f: the facts
//   f of a person  { she, age, cut, beard, grey, hat, glasses, shawl, face: a number of their own }     cut and beard as in looks.js, hat: kerchief | straw | cap | coif | null
//   portrait: the person. home: the person, does (knit | spin | mend | carve | doze), babe, cat, window. span: { sort, long, wood }. mill: { wind }. shore: { boat, stage }.
//   house: { smoke, tree }. beast: { of: cow | sheep | goat | dog | hen }. blaze: { n: how many stand there }. camp: a hooded traveller at a fire.
//   sun: { of: sun | moon } the day it went dark. dark, snow: what somebody saw who came by night
import { hash } from './random.js';
import { Pen } from './pen.js';
import { CUT, BEARD } from './looks.js';

const { sin, cos, min, max, PI, abs, floor } = Math,
  mix = (a, b, u) => a + (b - a) * u;

// ------------------------------------------------------------------ people
// The face, from the front and turned a little to one side; everything about it is theirs, and nothing of it changes from one drawing to the next.
function face(p, f, h, cx, cy, S, to) {
  const u = n => hash(f.face, n, 2921),
    old = max(0, min(1, (f.age - 38) / 32)),
    young = f.age < 14 ? 1 - max(0, f.age - 3) / 11 : 0,
    X = v => cx + S * v,
    Y = v => cy + S * v,
    at = l => l.map(([x, y]) => [X(x), Y(y)]),
    jaw = (f.she ? 0.56 : 0.66) + 0.14 * (u(1) - 0.5) + 0.1 * young,
    chin = 1.12 + 0.16 * (u(2) - 0.5) - 0.17 * young,
    cheek = 0.76 + 0.07 * (u(3) - 0.5),
    t = to * 0.2, // how far the features are to one side
    eye = 0.02 + 0.06 * (u(4) - 0.5) + 0.12 * young,
    far = 0.33 + 0.05 * (u(5) - 0.5),
    nose = eye + 0.42 + 0.12 * (u(6) - 0.5) - 0.12 * young,
    mouth = mix(nose, chin, 0.42),
    wide = 0.24 + 0.08 * (u(7) - 0.5),
    smile = 0.07 * (h(3) - 0.35);
  // one side of the face, the other
  const side = s =>
    at([[s * cheek + t * 0.2, -0.28], [s * cheek * 1.01 + t * 0.2, 0.12], [s * jaw * 1.08 + t * 0.4, 0.55], [s * jaw * 0.72 + t * 0.6, chin * 0.84], [t * 0.8 + s * 0.13, chin]]); // prettier-ignore
  if (f.beard < BEARD.full) p.curve([...side(-1), ...side(1).reverse()], 1.15);
  else for (const s of [-1, 1]) p.curve(side(s).slice(0, 3), 1.1);
  for (const s of [-1, 1]) {
    // the eye that is turned away is narrower
    const e = 0.15 * (1 - 0.22 * s * -to),
      x = t + s * far * (1 - 0.1 * abs(to)),
      down = h(4) < 0.3;
    p.curve(at([[x - e, eye + 0.015], [x - e * 0.4, eye - 0.075], [x + e * 0.4, eye - 0.075], [x + e, eye + 0.02]]), 1.35);
    p.curve(at([[x - e * 0.7, eye + 0.045], [x, eye + 0.07], [x + e * 0.75, eye + 0.04]]), 0.45);
    p.curve(at([[x - e * 0.8, eye - 0.12], [x, eye - 0.155], [x + e * 0.8, eye - 0.115]]), 0.4);
    if (!down) {
      p.round(X(x + t * 0.12), Y(eye - 0.008), S * 0.062, 0.8);
      p.round(X(x + t * 0.12), Y(eye - 0.008), S * 0.03, 1.6);
    }
    // brows: a few short strokes
    const b = eye - 0.25 - 0.03 * (u(8) - 0.5),
      thick = f.she ? 1 : 1.5;
    for (let i = 0; i < 6; i++) {
      const v = i / 5,
        bx = x + s * mix(-0.17, 0.2, v);
      p.line(at([[bx, b - 0.05 * sin(v * 2.6)], [bx + s * 0.075, b - 0.05 * sin((v + 0.2) * 2.6) - 0.012]]), thick * (f.grey > 8 ? 0.6 : 1)); // prettier-ignore
    }
    if (old > 0.25)
      for (let i = 0; i < 3; i++) p.line(at([[x + s * (e + 0.05), eye + 0.02 * (i - 1)], [x + s * (e + 0.05 + 0.12 * old), eye + 0.075 * (i - 1)]]), 0.4); // crow's feet
    if (old > 0.4) p.curve(at([[x - e * 0.6, eye + 0.13], [x, eye + 0.165], [x + e * 0.7, eye + 0.12]]), 0.35);
  } // prettier-ignore
  const n = to >= 0 ? 1 : -1;
  p.curve(
    at([
      [t - n * 0.07, eye - 0.02],
      [t + n * 0.005, eye + 0.18],
      [t + n * (0.1 + 0.03 * u(9)), nose - 0.04],
      [t + n * 0.03, nose + 0.025],
    ]),
    0.85,
  );
  p.curve(
    at([
      [t - n * 0.12, nose - 0.05],
      [t - n * 0.135, nose + 0.01],
      [t - n * 0.06, nose + 0.02],
    ]),
    0.8,
  );
  if (!(f.beard === BEARD.lip || f.beard >= BEARD.full))
    p.line(
      at([
        [t * 1.02, nose + 0.06],
        [t * 1.02, nose + 0.11],
      ]),
      0.35,
    );
  p.curve(
    at([
      [t - wide, mouth - smile],
      [t - wide * 0.4, mouth + 0.012],
      [t, mouth + 0.004],
      [t + wide * 0.4, mouth + 0.012],
      [t + wide, mouth - smile],
    ]),
    1.25,
  );
  p.curve(
    at([
      [t - wide * 0.45, mouth + 0.085],
      [t, mouth + 0.11],
      [t + wide * 0.45, mouth + 0.085],
    ]),
    0.5,
  );
  if (f.she)
    p.curve(
      at([
        [t - wide * 0.6, mouth - 0.025],
        [t - wide * 0.2, mouth - 0.062],
        [t, mouth - 0.045],
        [t + wide * 0.2, mouth - 0.062],
        [t + wide * 0.6, mouth - 0.025],
      ]),
      0.45,
    );
  if (old > 0.15 || f.age > 45)
    for (const s of [-1, 1]) p.curve(at([[t + s * 0.17, nose - 0.02], [t + s * 0.27, nose + 0.12], [t + s * (wide + 0.07), mouth + 0.02]]), 0.45); // prettier-ignore
  if (old > 0.3 && !f.hat)
    for (let i = 0; i < 1 + floor(old * 3); i++)
      p.curve(
        at([
          [t - 0.3, -0.42 - 0.09 * i],
          [t, -0.445 - 0.09 * i],
          [t + 0.32, -0.42 - 0.09 * i],
        ]),
        0.35,
      );
  if (f.glasses) {
    for (const s of [-1, 1]) p.round(X(t + s * far), Y(eye), S * 0.215, 0.9);
    p.curve(at([[t - far + 0.21, eye - 0.03], [t, eye - 0.07], [t + far - 0.21, eye - 0.03]]), 0.9);
  } // prettier-ignore
  // the side that is away from the light
  const s = to >= 0 ? -1 : 1;
  p.hatch(at([[s * cheek * 0.98 + t * 0.2, -0.2], [s * cheek * 0.97 + t * 0.2, 0.14], [s * jaw * 1.02 + t * 0.4, 0.55], [s * jaw * 0.6 + t * 0.6, chin * 0.86], [s * jaw * 0.55 + t * 0.5, 0.5], [s * cheek * 0.72 + t * 0.3, 0.1]]), { gap: S * 0.075, way: p.way, w: 0.4 }); // prettier-ignore
  return { X, Y, at, jaw, chin, cheek, t, nose, mouth, old, eye };
}
// Strands from one line to another: from(v), to(v), v 0 to 1, bulging by `out`.
const strands = (p, n, from, to, bow, w, h) => {
  for (let i = 0; i < n; i++) {
    const v = (i + 0.7 * h(500 + i)) / n,
      a = from(v),
      b = to(v),
      c = bow(v),
      e = 0.72 + 0.28 * h(700 + i);
    p.curve([a, [mix(a[0], b[0], 0.45) + c[0], mix(a[1], b[1], 0.45) + c[1]], [mix(a[0], b[0], e), mix(a[1], b[1], e)]], w * (0.7 + 0.6 * h(900 + i))); // prettier-ignore
  }
};
function head(p, f, h, cx, cy, S, to) {
  const F = face(p, f, h, cx, cy, S, to),
    { X, Y, at, t, chin, jaw } = F,
    much = f.grey > 9 ? 0.5 : f.grey > 4 ? 0.75 : 1,
    w = f.grey > 9 ? 0.5 : 0.8,
    C = f.hat ? null : f.cut,
    arc = (r, a, dy = 0) => [X(t * 0.1 + r * sin(a)), Y(-0.28 - r * cos(a) * 0.98 + dy)];
  if (C !== null && C !== CUT.none) {
    const thin = C === CUT.thin || C === CUT.ring,
      part = 0.35 * (hash(f.face, 20, 2921) - 0.5),
      line = -0.5 + (C === CUT.thin ? -0.22 : 0);
    // the outline of it, never drawn in one go
    if (!thin)
      p.curve(
        [-1.55, -1.1, -0.6, 0, 0.6, 1.1, 1.55].map(a => arc(0.9, a)),
        1,
      );
    else
      p.curve(
        [-1.45, -0.9, -0.4, 0, 0.4, 0.9, 1.45].map(a => arc(0.8, a)),
        0.9,
      );
    if (C !== CUT.ring)
      for (const s of [-1, 1])
        strands(
          p,
          round(30 * much * (thin ? 0.45 : 1)),
          v => [X(t * 0.4 + part + s * 0.02), Y(-1.13 + 0.62 * v * (thin ? 0.4 : 1))],
          v => [X(t * 0.2 + s * mix(0.92, 0.6, v)), Y(mix(-0.1, line + 0.05, v))],
          v => [S * s * 0.27 * (1 - v), -S * 0.3 * (1 - v) ** 1.4],
          w,
          h,
        );
    if (C === CUT.long) {
      const tied = f.she && hash(f.face, 21, 2921) < 0.45 && f.age > 15;
      if (tied) {
        // a plait over the shoulder
        const s = hash(f.face, 22, 2921) < 0.5 ? -1 : 1;
        for (let i = 0; i < 9; i++) {
          const y = 0.25 + i * 0.165,
            x = s * (0.8 - 0.05 * i + 0.02 * i * i * 0.4),
            r = 0.115 - 0.004 * i;
          p.curve(at([[x - r, y], [x, y + 0.13], [x + r * 0.2, y + 0.17]]), 0.8);
          p.curve(at([[x + r, y + 0.05], [x + r * 0.3, y + 0.16], [x - r * 0.4, y + 0.2]]), 0.8);
        } // prettier-ignore
        for (const q of [-1, 1])
          p.curve(
            at([
              [q * 0.86, -0.3],
              [q * 0.89, 0],
              [q * 0.8, 0.22],
            ]),
            0.9,
          );
      } else
        for (const s of [-1, 1])
          strands(
            p,
            round(27 * much),
            v => [X(t * 0.2 + s * mix(0.93, 0.72, v)), Y(-0.36 + 0.12 * v)],
            v => [X(s * mix(1.16, 0.62, v)), Y(1.35 + 0.3 * h(30 + s) + 0.14 * sin(v * 9))],
            v => [S * s * (0.1 + 0.1 * (1 - v)), 0],
            w,
            h,
          );
    } else {
      for (const s of [-1, 1]) {
        strands(p, round(9 * much), v => [X(s * mix(0.93, 0.76, v)), Y(-0.34)], v => [X(s * mix(0.86, 0.74, v)), Y(0.16)], () => [S * s * 0.05, 0], w, h); // prettier-ignore
        p.curve(
          at([
            [s * 0.79, 0.0],
            [s * 0.92, -0.05],
            [s * 0.93, 0.15],
            [s * 0.8, 0.28],
          ]),
          0.8,
        ); // an ear
      }
    }
  }
  if (C === CUT.none)
    p.curve(
      [-1.5, -0.9, -0.4, 0, 0.4, 0.9, 1.5].map(a => arc(0.78, a)),
      1,
    );
  if (f.hat === 'kerchief' || f.hat === 'coif') {
    const c = f.hat === 'coif',
      r = c ? 0.86 : 0.95;
    p.curve(
      [-1.75, -1.1, -0.6, 0, 0.6, 1.1, 1.75].map(a => arc(r, a)),
      1.15,
    );
    p.curve(at([[-0.74, 0.25], [-0.73, -0.25], [-0.52, -0.6], [t * 0.5, -0.72], [0.52, -0.6], [0.73, -0.25], [0.74, 0.25]]), 1); // prettier-ignore
    for (const s of [-1, 1]) {
      if (c) p.curve(at([[s * 0.84, -0.12], [s * 0.8, 0.4], [s * 0.42, chin * 0.98], [t, chin + 0.09]]), 0.8);
      else p.curve(at([[s * 0.95, -0.1], [s * 0.97, 0.55], [s * 0.72, 1.1], [s * 0.95, 1.6]]), 1.1);
      for (let i = 0; i < (c ? 3 : 6); i++)
        p.curve(at([[s * (0.35 + 0.08 * i), -0.96 + 0.1 * i], [s * (0.76 + 0.02 * i), -0.5 + 0.08 * i], [s * (0.78 + 0.02 * i), c ? 0 : 0.3 + 0.1 * i]]), 0.45);
    } // prettier-ignore
    if (!c)
      p.curve(
        at([
          [-0.72, 1.0],
          [t * 0.6 - 0.1, chin + 0.12],
          [0.68, 1.02],
        ]),
        0.9,
      );
  }
  if (f.hat === 'straw') {
    p.round(X(t * 0.3), Y(-0.6), S * 1.55, 1.2, S * 0.36, PI * 0.02, PI * 0.98);
    p.round(X(t * 0.3), Y(-0.6), S * 1.55, 1, S * 0.3, PI * 1.02, PI * 1.98);
    p.curve(at([[-0.76, -0.72], [-0.68, -1.2], [-0.3, -1.42], [0.3, -1.42], [0.68, -1.2], [0.76, -0.72]]), 1.1);
    for (let i = 0; i < 4; i++) p.curve(at([[-0.74 + 0.05 * i, -0.86 - 0.13 * i], [0, -0.74 - 0.13 * i], [0.74 - 0.05 * i, -0.86 - 0.13 * i]]), 0.4);
    for (let i = 0; i < 22; i++) {
      const a = PI * (0.05 + (0.9 * i) / 21);
      p.line([[X(t * 0.3) + S * 1.05 * cos(a), Y(-0.6) + S * 0.22 * sin(a)], [X(t * 0.3) + S * 1.5 * cos(a), Y(-0.6) + S * 0.35 * sin(a)]], 0.35);
    }
  } // prettier-ignore
  if (f.hat === 'cap') {
    p.curve(at([[-0.84, -0.46], [-0.88, -0.86], [-0.42, -1.2], [0.25, -1.24], [0.86, -0.92], [0.84, -0.46]]), 1.15);
    p.curve(at([[-0.86, -0.44], [0, -0.34], [0.86, -0.44]]), 1.1);
    p.curve(at([[-0.86, -0.6], [0, -0.5], [0.86, -0.6]]), 0.7);
    p.hatch(at([[-0.8, -0.65], [-0.84, -0.86], [-0.42, -1.16], [-0.2, -1.18], [-0.35, -0.6]]), { gap: S * 0.09, way: p.way, w: 0.4 });
  } // prettier-ignore
  if (f.hat && f.hat !== 'kerchief' && f.cut === CUT.long)
    for (const s of [-1, 1]) strands(p, round(12 * much), v => [X(s * mix(0.86, 0.72, v)), Y(-0.3)], v => [X(s * mix(1, 0.7, v)), Y(1.2)], () => [S * s * 0.08, 0], w, h); // prettier-ignore
  if (f.beard === BEARD.stubble)
    for (let i = 0; i < 60; i++) {
      const a = h(100 + i) * 2 - 1,
        y = mix(0.55, chin * 0.97, h(200 + i)),
        x = a * jaw * mix(0.95, 0.35, (y - 0.55) / (chin - 0.55)) + t * 0.6;
      if (abs(x - t) < 0.24 && y < F.mouth + 0.13) continue;
      p.line(at([[x, y], [x + 0.01, y + 0.035]]), 0.4);
    } // prettier-ignore
  if (f.beard === BEARD.full || f.beard === BEARD.great || f.beard === BEARD.point) {
    const down = { [BEARD.full]: 0.36, [BEARD.point]: 0.5, [BEARD.great]: 1.05 }[f.beard],
      tip = f.beard === BEARD.point ? 0.12 : 0.5;
    strands(
      p,
      round(46 * much),
      v => {
        const a = v * 2 - 1;
        return [X(t * 0.6 + a * jaw * 1.02), Y(f.beard === BEARD.point && abs(a) > 0.5 ? 0.62 : mix(F.mouth + 0.16, 0.36, abs(a) ** 1.5))]; // prettier-ignore
      },
      v => {
        const a = v * 2 - 1;
        return [X(t * 0.7 + a * jaw * tip * 1.5), Y(chin + down * (1 - 0.6 * abs(a) ** 1.6))];
      },
      v => [S * 0.16 * (v * 2 - 1), 0],
      w,
      h,
    );
  }
  if (f.beard >= BEARD.full || f.beard === BEARD.lip)
    for (const s of [-1, 1]) strands(p, round(9 * much), v => [X(t + s * (0.02 + 0.16 * v)), Y(F.nose + 0.075)], v => [X(t + s * (0.13 + 0.2 * v)), Y(F.mouth + 0.05 - 0.02 * v)], () => [0, 0], w, h); // prettier-ignore
  return F;
}
const round = Math.round;
function portrait(p, f, h) {
  const S = 0.2,
    to = (h(1) < 0.5 ? -1 : 1) * (0.35 + 0.5 * h(2)),
    cx = 0.5 + 0.02 * to,
    cy = 0.46,
    F = head(p, f, h, cx, cy, S, to),
    { at, chin } = F,
    wide = f.age < 14 ? 1.15 : f.she ? 1.5 : 1.75,
    low = 2.9;
  // the neck, the shoulders, and then it stops, because that is all there was to say
  if (f.beard < BEARD.full && f.hat !== 'kerchief') {
    for (const s of [-1, 1]) p.curve(at([[s * 0.42, 0.86], [s * 0.4, 1.2], [s * 0.52, 1.42]]), 0.9);
    p.hatch(at([[-0.38, chin * 0.93], [0.38, chin * 0.93], [0.36, 1.27], [-0.36, 1.27]]), { gap: S * 0.07, way: p.way, w: 0.4 });
  } // prettier-ignore
  for (const s of [-1, 1])
    p.curve(at([[s * 0.5, 1.4], [s * wide * 0.72, 1.62], [s * wide, 1.95], [s * (wide + 0.12), low - 0.1 * h(40)]]), 1.15); // prettier-ignore
  p.curve(
    at([
      [-0.52, 1.4],
      [-0.25, 1.64],
      [F.t * 0.4, 1.74],
      [0.25, 1.64],
      [0.52, 1.4],
    ]),
    1,
  );
  if (f.shawl) {
    for (const s of [-1, 1]) p.curve(at([[s * 0.56, 1.36], [s * 0.4, 1.9], [0.06 * s, 2.45]]), 1.1);
    for (let i = 0; i < 7; i++) {
      const s = i % 2 ? 1 : -1,
        v = 0.7 + 0.12 * i;
      p.curve(at([[s * v * 0.95, 1.55 + 0.03 * i], [s * v * 0.8, 1.95], [s * v * 0.45, 2.35 + 0.05 * i]]), 0.45);
    }
  } else {
    // laced, or a slit with a pin
    p.line(at([[F.t * 0.4, 1.74], [F.t * 0.4 + 0.02, 2.25]]), 0.8);
    if (h(41) < 0.6) for (let i = 0; i < 4; i++) p.line(at([[F.t * 0.4 - 0.08, 1.83 + 0.1 * i], [F.t * 0.4 + 0.1, 1.88 + 0.1 * i]]), 0.6);
    for (const s of [-1, 1]) p.curve(at([[s * wide * 0.7, 1.95], [s * wide * 0.62, 2.3], [s * wide * 0.66, low - 0.15]]), 0.5);
  } // prettier-ignore
  const s = to >= 0 ? -1 : 1;
  p.hatch(at([[s * 0.9, 1.7], [s * wide * 0.98, 1.98], [s * (wide + 0.08), low - 0.2], [s * wide * 0.6, low - 0.35], [s * 0.8, 2.1]]), { gap: S * 0.1, way: p.way, w: 0.42 }); // prettier-ignore
  return 1.12;
}
// Somebody at home, from the side, on a chair by the fire or the window. They have not been told to keep still.
function home(p, f, h) {
  const s = h(1) < 0.5 ? 1 : -1, // which way they look
    X = v => 0.5 + s * v,
    at = l => l.map(([x, y]) => [X(x), y]),
    u = n => hash(f.face, n, 2921),
    does = f.does ?? 'knit',
    doze = does === 'doze',
    fl = 0.84,
    seat = 0.6;
  // the floor, the wall, and what light there is
  p.line(
    at([
      [-0.46, fl + 0.005],
      [-0.2, fl - 0.002],
      [0.46, fl + 0.004],
    ]),
    0.7,
  );
  for (let i = 0; i < 7; i++)
    p.line(
      at([
        [-0.42 + 0.13 * i, fl + 0.02 + 0.01 * (i % 3)],
        [-0.33 + 0.13 * i, fl + 0.022 + 0.01 * (i % 3)],
      ]),
      0.35,
    );
  if (f.window) {
    const [x, y, w, t] = [0.3, 0.2, 0.17, 0.2];
    p.line(at([[x, y], [x + w, y], [x + w, y + t], [x, y + t], [x, y]]), 1);
    p.line(at([[x + w / 2, y], [x + w / 2, y + t]]), 0.7).line(at([[x, y + t / 2], [x + w, y + t / 2]]), 0.7);
    p.line(at([[x - 0.02, y + t + 0.012], [x + w + 0.02, y + t + 0.012]]), 1);
    for (let i = 0; i < 5; i++) p.line(at([[x - 0.01 - 0.05 * i, y + t + 0.05 + 0.035 * i], [x + 0.13 - 0.05 * i, y + t + 0.05 + 0.085 * i]]), 0.3);
  } else {
    // the hearth, and smoke that has blackened the wall
    p.line(at([[0.31, fl], [0.31, 0.5], [0.27, 0.46], [0.47, 0.46]]), 1);
    p.line(at([[0.34, fl], [0.34, 0.56], [0.47, 0.56]]), 0.8);
    p.hatch(at([[0.345, 0.57], [0.47, 0.57], [0.47, 0.74], [0.345, 0.76]]), { gap: 0.011, way: p.way, w: 0.5 });
    for (let i = 0; i < 5; i++) p.curve(at([[0.37 + 0.022 * i, fl - 0.02], [0.36 + 0.022 * i + 0.012 * h(50 + i), fl - 0.06], [0.375 + 0.022 * i, fl - 0.08 - 0.05 * h(60 + i)]]), 0.8);
    p.line(at([[0.35, fl - 0.012], [0.46, fl - 0.024]]), 1.5).line(at([[0.36, fl - 0.026], [0.455, fl - 0.008]]), 1.4);
  } // prettier-ignore
  // the chair
  p.line(
    at([
      [-0.215, 0.33 + 0.02 * u(1)],
      [-0.18, seat],
      [-0.2, fl],
    ]),
    1.3,
  ).line(
    at([
      [0.035, seat + 0.01],
      [0.05, fl],
    ]),
    1.2,
  );
  p.line(
    at([
      [-0.185, seat + 0.012],
      [0.05, seat + 0.012],
    ]),
    1.3,
  ).line(
    at([
      [-0.19, 0.73],
      [0.045, 0.735],
    ]),
    0.8,
  );
  p.line(
    at([
      [-0.15, seat + 0.015],
      [-0.155, fl - 0.025],
    ]),
    0.7,
  );
  // back, neck, head: bent over the work, the older the more
  const old = max(0, min(1, (f.age - 45) / 30)),
    bend = 0.03 + 0.05 * old + (doze ? 0.035 : 0),
    kid = f.age < 14 ? 0.05 : 0,
    top = 0.33 + kid + 0.02 * old,
    hx = -0.045 + bend * 1.4,
    hy = top - 0.115 + bend * 0.7;
  p.curve(
    at([
      [-0.15, seat - 0.005],
      [-0.175, 0.5],
      [-0.155 + bend * 0.3, 0.41 + kid],
      [-0.095 + bend, top],
      [hx - 0.035, hy + 0.055],
    ]),
    1.2,
  );
  p.curve(
    at([
      [hx + 0.035, hy + 0.085],
      [0.005 + bend * 0.7, top + 0.04],
      [0.025 + bend * 0.5, 0.45],
      [0.0, seat - 0.06],
    ]),
    0.95,
  );
  // the head, from the side and a little from the front
  const R = 0.068,
    tilt = bend * 3.2 + (doze ? 0.15 : 0),
    H = l =>
      at(
        l.map(([x, y]) => [
          hx + R * (x * cos(tilt) - y * sin(tilt)),
          hy + R * (y * cos(tilt) + x * sin(tilt)),
        ]),
      );
  p.curve(
    H([
      [0.55, -0.75],
      [0.86, -0.3],
      [0.84, -0.12],
      [1.1 + 0.1 * u(6), 0.2],
      [0.88, 0.28],
      [0.93, 0.44],
      [0.86, 0.55],
      [0.86, 0.78],
      [0.62, 1.02],
      [0.2, 0.86],
      [-0.05, 0.5],
    ]),
    1,
  );
  p.line(
    H([
      [0.55, -0.02],
      [0.78, 0.0],
    ]),
    doze ? 0.8 : 1.3,
  ).line(
    H([
      [0.5, -0.24],
      [0.8, -0.26],
    ]),
    0.9,
  );
  p.line(
    H([
      [0.68, 0.55],
      [0.88, 0.5],
    ]),
    0.8,
  );
  if (f.glasses)
    p.curve(
      H([
        [0.6, 0],
        [0.75, 0.16],
        [0.9, 0],
        [0.75, -0.13],
        [0.6, 0],
        [-0.1, -0.06],
      ]),
      0.6,
    );
  if (f.hat === 'kerchief' || f.hat === 'coif') {
    p.curve(H([[0.62, -0.72], [0.1, -1.18], [-0.65, -0.95], [-1.02, -0.2], [-0.8, 0.6], [-0.5, 1.15]]), 1.1);
    p.curve(H([[0.62, -0.72], [0.36, -0.1], [0.16, 0.55], [0.3, 1.0]]), 0.9);
    for (let i = 0; i < 5; i++) p.curve(H([[0.35 - 0.16 * i, -0.98 + 0.02 * i], [-0.1 - 0.14 * i, -0.2], [-0.12 - 0.12 * i, 0.6]]), 0.4);
  } else {
    if (f.hat === 'straw') p.curve(H([[-1.6, -0.35], [-0.6, -0.7], [0.6, -0.85], [1.6, -0.75], [0.6, -0.6], [-0.6, -0.45], [-1.6, -0.35]]), 1).curve(H([[-0.75, -0.62], [-0.6, -1.3], [0.35, -1.42], [0.68, -0.8]]), 1);
    else p.curve(H([[0.55, -0.75], [0.1, -1.12], [-0.6, -0.95], [-1, -0.3], [-0.85, 0.4], [-0.4, 0.75]]), 1);
    if (f.cut !== CUT.none) {
      const n = f.grey > 9 ? 10 : 18;
      if (f.cut !== CUT.ring && f.hat !== 'straw')
        for (let i = 0; i < n; i++) { const v = i / n; p.curve(H([[mix(0.5, -0.5, v), mix(-0.75, -0.9, v)], [mix(0.15, -0.85, v), -0.45], [mix(0.1, -0.85, v), mix(0.0, 0.35, v)]]), 0.55); }
      if (f.cut === CUT.long && f.she && f.age > 15) {
        p.round(X(hx - R * 1.05), hy + R * 0.25, R * 0.42, 0.9); // a knot of it
        for (let i = 0; i < 4; i++) p.round(X(hx - R * 1.05), hy + R * 0.25, R * (0.1 + 0.08 * i), 0.5, R * (0.1 + 0.08 * i), i, i + 3.4);
      } else if (f.cut === CUT.long) for (let i = 0; i < 9; i++) p.curve(H([[-0.2 - 0.09 * i, 0], [-0.35 - 0.09 * i, 0.7], [-0.3 - 0.11 * i, 1.35]]), 0.55);
    }
  } // prettier-ignore
  if (f.beard >= BEARD.full) for (let i = 0; i < 16; i++) p.curve(H([[0.1 + 0.05 * i, 0.72], [0.22 + 0.045 * i, 1.1], [0.3 + 0.03 * i, (f.beard === BEARD.great ? 1.9 : 1.3) - 0.02 * i]]), 0.55); // prettier-ignore
  // lap and legs: a gown to the floor, or knees and shoes
  if (f.she || f.gown) {
    p.curve(at([[-0.12, seat], [0.05, seat - 0.055], [0.15, seat - 0.035], [0.185, seat + 0.06], [0.205, fl - 0.03]]), 1.2);
    p.curve(at([[-0.1, seat + 0.03], [-0.09, 0.72], [-0.12, fl - 0.015]]), 0.8);
    p.curve(at([[-0.12, fl - 0.015], [0.02, fl - 0.002], [0.12, fl - 0.018], [0.205, fl - 0.03]]), 0.9);
    for (let i = 0; i < 6; i++) p.curve(at([[0.13 - 0.03 * i, seat - 0.01 + 0.006 * i], [0.14 - 0.035 * i, 0.72], [0.17 - 0.05 * i, fl - 0.03]]), 0.5);
    p.curve(at([[0.18, fl - 0.02], [0.235, fl - 0.022], [0.25, fl - 0.004], [0.17, fl - 0.002]]), 1);
    p.hatch(at([[-0.1, seat + 0.04], [0.0, seat + 0.05], [0.0, fl - 0.02], [-0.11, fl - 0.025]]), { gap: 0.012, way: p.way, w: 0.42 });
  } else {
    p.curve(at([[-0.13, seat], [0.05, seat - 0.05], [0.15, seat - 0.04], [0.175, seat + 0.03], [0.155, 0.74], [0.16, fl - 0.04]]), 1.2);
    p.curve(at([[-0.03, seat + 0.01], [0.09, seat + 0.015], [0.105, seat + 0.07], [0.095, 0.74], [0.095, fl - 0.04]]), 1);
    p.curve(at([[0.09, fl - 0.045], [0.165, fl - 0.045], [0.24, fl - 0.018], [0.24, fl - 0.002], [0.09, fl - 0.002], [0.09, fl - 0.045]]), 1.1);
    for (let i = 0; i < 4; i++) p.line(at([[0.095, 0.7 + 0.025 * i], [0.16, 0.69 + 0.025 * i]]), 0.4);
    p.hatch(at([[-0.12, seat - 0.01], [0.09, seat - 0.02], [0.1, seat + 0.012], [-0.1, seat + 0.008]]), { gap: 0.012, way: p.way, w: 0.42 });
  } // prettier-ignore
  // what they have on above it
  const chest = [
    [-0.15, seat - 0.02],
    [-0.168, 0.5],
    [-0.15 + bend * 0.3, 0.42 + kid],
    [-0.105 + bend, top + 0.01],
    [-0.075 + bend, top + 0.03],
    [-0.095 + bend * 0.5, 0.45],
    [-0.1, seat - 0.03],
  ];
  p.hatch(at(chest), { gap: 0.0095, way: p.way, w: 0.45 });
  p.curve(
    at([
      [hx - 0.045, hy + 0.066],
      [hx - 0.012, hy + 0.098],
      [hx + 0.04, hy + 0.1],
    ]),
    1,
  ).curve(
    at([
      [hx - 0.05, hy + 0.076],
      [hx - 0.014, hy + 0.108],
      [hx + 0.038, hy + 0.11],
    ]),
    0.6,
  );
  if (f.shawl || f.she) {
    p.curve(
      at([
        [-0.14 + bend * 0.6, 0.4 + kid],
        [-0.06 + bend * 0.6, 0.45 + kid * 0.5],
        [0.02 + bend * 0.6, top + 0.075],
      ]),
      0.9,
    ).curve(
      at([
        [-0.145 + bend * 0.6, 0.412 + kid],
        [-0.06 + bend * 0.6, 0.465 + kid * 0.5],
        [0.018 + bend * 0.6, top + 0.09],
      ]),
      0.5,
    );
    for (let i = 0; i < 5; i++)
      p.curve(
        at([
          [-0.09 + 0.02 * i + bend, top + 0.03 + 0.008 * i],
          [-0.1 + 0.025 * i + bend * 0.7, 0.4 + kid * 0.8],
          [-0.11 + 0.028 * i + bend * 0.6, 0.43 + kid * 0.6],
        ]),
        0.45,
      );
  } else
    for (let i = 0; i < 4; i++)
      p.curve(
        at([
          [-0.1 + 0.03 * i, 0.555 - 0.006 * i],
          [-0.085 + 0.03 * i, 0.57 - 0.006 * i],
          [-0.07 + 0.03 * i, 0.558 - 0.006 * i],
        ]),
        0.6,
      ); // the belt // prettier-ignore
  // the arm, and what the hands are at
  const [wx, wy] = doze ? [0.06, seat - 0.075] : [0.105 + bend * 0.5, 0.475 + kid * 0.6];
  p.curve(
    at([
      [-0.09 + bend * 0.7, top + 0.035],
      [-0.085 + bend * 0.4, 0.47],
      [-0.045, 0.525 + kid * 0.4],
      [wx, wy + 0.012],
    ]),
    1.1,
  );
  p.curve(
    at([
      [-0.03 + bend * 0.7, top + 0.05],
      [-0.035 + bend * 0.4, 0.45 + kid * 0.6],
      [-0.01, 0.485 + kid * 0.6],
      [wx, wy - 0.02],
    ]),
    0.9,
  );
  p.curve(
    at([
      [wx, wy - 0.02],
      [wx + 0.03, wy - 0.02],
      [wx + 0.038, wy],
      [wx + 0.025, wy + 0.014],
      [wx, wy + 0.012],
    ]),
    0.9,
  );
  p.line(
    at([
      [wx - 0.022, wy - 0.022],
      [wx - 0.018, wy + 0.014],
    ]),
    0.9,
  ).line(
    at([
      [wx - 0.034, wy - 0.02],
      [wx - 0.03, wy + 0.015],
    ]),
    0.6,
  ); // the cuff
  if (does === 'knit') {
    p.line(at([[wx - 0.02, wy + 0.012], [wx + 0.095, wy - 0.05]]), 0.9).line(at([[wx + 0.0, wy - 0.045], [wx + 0.09, wy + 0.012]]), 0.9);
    const q = [[wx + 0.015, wy - 0.012], [wx + 0.07, wy - 0.012], [wx + 0.075, wy + 0.1 + 0.04 * h(70)], [wx + 0.05, wy + 0.11 + 0.04 * h(70)], [wx + 0.005, wy + 0.1]];
    p.curve(at(q), 0.9, true).hatch(at(q), { gap: 0.009, way: 0.7, w: 0.35, gappy: 0 }).hatch(at(q), { gap: 0.009, way: -0.7, w: 0.35, gappy: 0 });
    p.curve(at([[wx + 0.03, wy], [0.23, 0.62], [0.2, 0.74], [0.275, fl - 0.03]]), 0.4); // the thread
    for (let i = 0; i < 4; i++) p.round(X(0.285), fl - 0.024, 0.024, 0.6, 0.008 + 0.0055 * i, i * 0.9, i * 0.9 + 5.5);
  } else if (does === 'spin') {
    p.line(at([[wx - 0.03, wy + 0.05], [wx + 0.045, wy - 0.2]]), 1);
    for (let i = 0; i < 12; i++) p.curve(at([[wx + 0.045, wy - 0.2], [wx + 0.01 + 0.05 * h(80 + i), wy - 0.16], [wx + 0.028 + 0.012 * h(90 + i), wy - 0.11]]), 0.45);
    p.line(at([[wx + 0.035, wy - 0.12], [wx + 0.085, wy + 0.0], [wx + 0.085, 0.7]]), 0.4).line(at([[wx + 0.085, 0.69], [wx + 0.085, 0.76]]), 1.4).round(X(wx + 0.085), 0.755, 0.014, 0.9, 0.005);
  } else if (does === 'mend') {
    const q = [[wx, wy + 0.0], [0.2, 0.56], [0.27, fl - 0.05], [0.33, fl - 0.012], [0.02, fl - 0.012], [0.03, 0.62]];
    p.curve(at(q), 0.8, true).hatch(at(q), { gap: 0.02, way: 0.8, w: 0.45, gappy: 0 }).hatch(at(q), { gap: 0.02, way: -0.75, w: 0.45, gappy: 0 });
    p.line(at([[wx + 0.02, wy - 0.01], [wx + 0.07, wy - 0.035]]), 1.3);
  } else if (does === 'carve') {
    p.line(at([[wx + 0.01, wy - 0.01], [wx + 0.085, wy - 0.03]]), 1.7).line(at([[wx + 0.045, wy - 0.06], [wx + 0.05, wy - 0.015]]), 1.1);
    for (let i = 0; i < 9; i++) p.round(X(0.24 + 0.09 * h(80 + i)), fl - 0.004 - 0.008 * h(90 + i), 0.009, 0.5, 0.005, 0, 4);
  } // prettier-ignore
  if (f.babe && does !== 'mend') {
    // in a basket at their feet
    p.curve(at([[-0.42, fl - 0.075], [-0.4, fl - 0.012], [-0.29, fl - 0.012], [-0.265, fl - 0.08]]), 1.1);
    p.curve(at([[-0.42, fl - 0.075], [-0.34, fl - 0.09], [-0.265, fl - 0.08]]), 0.9).round(X(-0.295), fl - 0.097, 0.018, 0.9);
    p.hatch(at([[-0.41, fl - 0.06], [-0.27, fl - 0.065], [-0.29, fl - 0.015], [-0.395, fl - 0.015]]), { gap: 0.012, way: p.way, w: 0.45 });
  } else if (f.cat) {
    p.curve(at([[-0.34, fl - 0.004], [-0.365, fl - 0.05], [-0.335, fl - 0.08], [-0.33, fl - 0.105], [-0.312, fl - 0.125], [-0.305, fl - 0.108], [-0.287, fl - 0.11], [-0.28, fl - 0.126], [-0.27, fl - 0.1], [-0.285, fl - 0.08], [-0.27, fl - 0.04], [-0.272, fl - 0.004], [-0.34, fl - 0.004]]), 1);
    p.curve(at([[-0.345, fl - 0.008], [-0.4, fl - 0.012], [-0.42, fl - 0.05], [-0.405, fl - 0.07]]), 1.2);
  } // prettier-ignore
  p.hatch(
    at([
      [-0.36, fl + 0.01],
      [0.24, fl + 0.01],
      [0.16, fl + 0.035],
      [-0.3, fl + 0.035],
    ]),
    { gap: 0.013, way: 0.12, w: 0.4 },
  );
  return 0.94;
}

// ------------------------------------------------------------------ places
const tuft = (p, x, y, s, h, n) => {
    for (let i = 0; i < 4; i++) p.curve([[x + s * 0.2 * i, y], [x + s * (0.2 * i + 0.1), y - s * 0.7], [x + s * (0.3 * i + 0.5 * (h(n + i) - 0.3)), y - s * (1 + h(n + 9 + i))]], 0.55); // prettier-ignore
  },
  tree = (p, x, y, s, h, n) => {
    const l = 0.06 * (h(n) - 0.5);
    p.curve(
      [
        [x - 0.025 * s, y],
        [x - 0.012 * s + l * s, y - 0.3 * s],
        [x - 0.02 * s, y - 0.55 * s],
      ],
      1,
    );
    p.curve(
      [
        [x + 0.03 * s, y],
        [x + 0.016 * s + l * s, y - 0.3 * s],
        [x + 0.03 * s, y - 0.5 * s],
      ],
      1,
    );
    // the leaves: a scribble that comes back to where it began
    const m = 15,
      P = Array.from({ length: m }, (_, i) => {
        const a = (i / m) * 2 * PI,
          r = 0.24 * s * (0.75 + 0.45 * h(n + 20 + i));
        return [x + r * cos(a), y - 0.72 * s + r * 0.95 * sin(a)];
      });
    p.curve(P, 0.9, true);
    for (let i = 0; i < 16; i++) {
      const a = 6.28 * h(n + 40 + i),
        r = 0.2 * s * h(n + 60 + i) ** 0.6,
        [X, Y] = [x + r * cos(a), y - 0.7 * s + r * sin(a)];
      p.curve([[X - 0.02 * s, Y], [X, Y - 0.02 * s], [X + 0.02 * s, Y + 0.004 * s], [X + 0.036 * s, Y - 0.012 * s]], 0.5);
    } // prettier-ignore
    p.hatch(
      P.filter(([X, Y]) => X < x + 0.05 * s || Y > y - 0.65 * s),
      { gap: 0.016 * s + 0.003, way: p.way, w: 0.4 },
    );
  },
  hills = (p, y, h, n) => {
    const l = [];
    for (let i = 0; i <= 9; i++) l.push([0.04 + 0.92 * (i / 9), y - 0.05 * h(n + i)]);
    p.curve(l, 0.5);
  },
  water = (p, y0, y1, x0, x1, h, n, m = 22) => {
    for (let i = 0; i < m; i++) {
      const v = h(n + i) ** 1.2,
        y = mix(y0, y1, v),
        x = mix(x0, x1, h(n + 50 + i)),
        L = (0.03 + 0.08 * v) * (0.6 + h(n + 90 + i));
      p.curve([[x, y], [x + L * 0.3, y - 0.003], [x + L * 0.7, y + 0.003], [min(x1, x + L), y]], 0.5);
    } // prettier-ignore
  };
function span(p, f, h) {
  const s = h(1) < 0.5 ? 1 : -1,
    X = v => 0.5 + s * v,
    at = l => l.map(([x, y]) => [X(x), y]),
    L = 0.17 + 0.013 * min(14, f.long ?? 8), // half of it
    n = f.sort === 'slabs' ? 3 : f.sort === 'trunks' ? 5 : round(9 + (f.long ?? 8)),
    y0 = 0.4,
    y1 = 0.47;
  hills(p, 0.24, h, 100);
  if (f.wood) for (const [x, y, q] of [[-0.4, 0.36, 0.42], [-0.29, 0.34, 0.33], [0.41, 0.35, 0.4], [0.3 + 0.05 * h(5), 0.32, 0.27]].slice(0, 2 + round(2 * h(6)))) tree(p, X(x), y, q, h, 200 + round(x * 99)); // prettier-ignore
  // the banks, and the water that comes from behind
  p.curve(
    at([
      [-0.48, 0.36],
      [-L - 0.02, 0.4],
      [-L + 0.03, 0.48],
      [-L - 0.06, 0.62],
    ]),
    1,
  );
  p.curve(
    at([
      [0.48, 0.35],
      [L + 0.02, 0.39],
      [L - 0.03, 0.47],
      [L + 0.08, 0.62],
    ]),
    1,
  );
  p.curve(
    at([
      [-0.06, 0.25],
      [-0.13, 0.275],
      [-0.08, 0.31],
      [-L * 0.75, 0.355],
      [-L - 0.01, 0.4],
    ]),
    0.7,
  ).curve(
    at([
      [-0.04, 0.25],
      [-0.07, 0.275],
      [0.02, 0.305],
      [L * 0.7, 0.35],
      [L + 0.01, 0.39],
    ]),
    0.7,
  );
  water(p, 0.5, 0.64, X(s > 0 ? -L : L) + 0.02, X(s > 0 ? L : -L) - 0.03, h, 300, 26);
  water(p, 0.32, 0.38, 0.45, 0.55, h, 400, 6);
  for (let i = 0; i < 5; i++) for (const q of [-1, 1]) tuft(p, X(q * (L + 0.04 + 0.15 * h(500 + i + q))), 0.43 + 0.16 * h(520 + i - q), 0.022, h, 540 + i * 20 + q); // prettier-ignore
  // it hangs a little, as they do
  const deck = (v, y) => [X(mix(-L - 0.04, L + 0.04, v)), y + 0.016 * sin(v * PI) - 0.004 * h(7)];
  const row = y => Array.from({ length: 7 }, (_, i) => deck(i / 6, y));
  p.curve(row(y0), 1)
    .curve(row(y1), 1.2)
    .curve(row(y1 + 0.022), 1.1);
  p.hatch([...row(y1 + 0.004), ...row(y1 + 0.02).reverse()], {
    gap: 0.008,
    way: p.way,
    w: 0.45,
    gappy: 0.05,
  });
  if (f.sort === 'trunks') {
    // whole trees, laid side by side
    for (let i = 1; i < n; i++) p.curve(row(mix(y0, y1, i / n)), 0.7);
    for (let i = 0; i < n; i++) p.round(...deck(1, mix(y0, y1, (i + 0.5) / n)), 0.011, 0.8, 0.0085);
  } else
    for (let i = 1; i < n; i++) {
      const v = i / n;
      p.line([deck(v + 0.012, y0), deck(v - 0.012, y1), deck(v - 0.012, y1 + 0.02)], f.sort === 'slabs' ? 1.1 : 0.6); // prettier-ignore
    }
  if (f.sort === 'slabs') for (const v of [1 / 3, 2 / 3]) p.curve([deck(v - 0.05, y1 + 0.022), deck(v - 0.06, 0.55), deck(v + 0.06, 0.555), deck(v + 0.04, y1 + 0.022)], 1); // prettier-ignore
  // and under it, itself
  p.hatch([...row(y1 + 0.05), ...row(y1 + 0.085).reverse()], { gap: 0.012, way: 0.05, w: 0.45, gappy: 0.4 });
  if (h(8) < 0.5) {
    // somebody stands on it
    const [x, y] = deck(0.62, y0 + 0.02);
    p.curve([[x - 0.02, y], [x - 0.024, y - 0.07], [x - 0.012, y - 0.1], [x + 0.01, y - 0.1], [x + 0.02, y - 0.06], [x + 0.021, y]], 1).round(x, y - 0.116, 0.013, 1); // prettier-ignore
    p.hatch(
      [
        [x - 0.019, y],
        [x - 0.02, y - 0.08],
        [x, y - 0.09],
        [x + 0.002, y],
      ],
      { gap: 0.007, way: p.way, w: 0.45 },
    );
  }
  return 0.68;
}
function house(p, f, h, x = 0.5, y = 0.52, s = 1) {
  // low, crooked, with a roof that comes down nearly to the ground
  const w = 0.24 * s,
    H = 0.14 * s,
    R = 0.17 * s,
    d = 0.02 * s * (h(11) - 0.5);
  p.line([[x - w, y], [x - w + d, y - H]], 1.1).line([[x + w, y], [x + w + d, y - H]], 1.1).line([[x - w, y], [x, y + 0.004], [x + w, y]], 0.8); // prettier-ignore
  p.curve([[x - w - 0.035 * s, y - H + 0.02 * s], [x - w * 0.62, y - H - R * 0.95], [x, y - H - R - d], [x + w * 0.62, y - H - R * 0.97], [x + w + 0.035 * s, y - H + 0.025 * s]], 1.2); // prettier-ignore
  p.curve([[x - w - 0.035 * s, y - H + 0.02 * s], [x - w * 0.3, y - H + 0.012 * s], [x + w * 0.4, y - H + 0.018 * s], [x + w + 0.035 * s, y - H + 0.025 * s]], 1); // prettier-ignore
  for (let i = 0; i < 34; i++) {
    const v = h(600 + i) * 1.7 - 0.85,
      a = y - H - R * (0.86 - 0.3 * abs(v)) * h(640 + i),
      l = 0.045 * s;
    p.line(
      [
        [x + v * w, a],
        [x + v * w * 1.06, min(y - H + 0.012 * s, a + l)],
      ],
      0.45,
    );
  }
  const D = x + (h(12) < 0.5 ? -1 : 1) * w * 0.3;
  p.line(
    [
      [D - 0.032 * s, y],
      [D - 0.03 * s, y - 0.105 * s],
      [D + 0.03 * s, y - 0.105 * s],
      [D + 0.032 * s, y],
    ],
    1,
  );
  p.hatch([[D - 0.028 * s, y], [D - 0.026 * s, y - 0.1 * s], [D + 0.026 * s, y - 0.1 * s], [D + 0.028 * s, y]], { gap: 0.009 * s, way: PI / 2 - 0.02, w: 0.5, gappy: 0.05 }); // prettier-ignore
  const W = 2 * x - D;
  p.line([[W - 0.022 * s, y - 0.055 * s], [W - 0.022 * s, y - 0.095 * s], [W + 0.022 * s, y - 0.095 * s], [W + 0.022 * s, y - 0.055 * s], [W - 0.022 * s, y - 0.055 * s]], 0.9); // prettier-ignore
  p.hatch([[x - w, y], [x - w + d, y - H], [x - w * 0.72, y - H], [x - w * 0.7, y]], { gap: 0.011, way: p.way, w: 0.42 }); // prettier-ignore
  if (f.smoke !== false)
    for (let i = 0; i < 3; i++) p.curve([[x + 0.04 * s, y - H - R + 0.01], [x + (0.05 + 0.02 * i) * s, y - H - R - 0.05 * s], [x + (0.02 + 0.03 * i) * s, y - H - R - 0.1 * s], [x + (0.08 + 0.04 * i) * s, y - H - R - 0.17 * s]], 0.5); // prettier-ignore
}
function farm(p, f, h) {
  hills(p, 0.27, h, 100);
  if (f.wood) tree(p, h(1) < 0.5 ? 0.14 : 0.87, 0.5, 0.5 + 0.12 * h(2), h, 200);
  house(p, f, h, 0.5 + 0.06 * (h(3) - 0.5), 0.52, 1.15);
  // the path to the door has been walked by everybody in it
  p.curve(
    [
      [0.43, 0.53],
      [0.4, 0.58],
      [0.3, 0.64],
    ],
    0.7,
  ).curve(
    [
      [0.5, 0.53],
      [0.49, 0.59],
      [0.42, 0.65],
    ],
    0.7,
  );
  for (let i = 0; i < 9; i++)
    tuft(p, 0.05 + 0.88 * h(20 + i), 0.55 + 0.09 * h(30 + i), 0.018, h, 700 + 20 * i);
  for (let i = 0; i < 6; i++)
    p.line(
      [
        [0.73 + 0.04 * i, 0.535 + 0.005 * i],
        [0.735 + 0.04 * i, 0.475 + 0.006 * h(40 + i)],
      ],
      1.1,
    ); // a fence, and not all of it
  p.line(
    [
      [0.72, 0.5],
      [0.95, 0.512],
    ],
    0.8,
  );
  return 0.68;
}
function mill(p, f, h) {
  hills(p, 0.33, h, 100);
  const x = 0.5;
  if (f.wind) {
    p.curve([[x - 0.11, 0.66], [x - 0.09, 0.42], [x - 0.07, 0.27]], 1.2).curve([[x + 0.11, 0.66], [x + 0.09, 0.42], [x + 0.07, 0.27]], 1.2);
    p.curve([[x - 0.085, 0.275], [x - 0.03, 0.2], [x + 0.03, 0.2], [x + 0.085, 0.275]], 1.2).line([[x - 0.085, 0.275], [x + 0.085, 0.275]], 1);
    p.hatch([[x - 0.105, 0.65], [x - 0.065, 0.28], [x - 0.02, 0.28], [x - 0.04, 0.65]], { gap: 0.012, way: p.way, w: 0.45 });
    p.line([[x - 0.02, 0.66], [x - 0.018, 0.58], [x + 0.024, 0.58], [x + 0.026, 0.66]], 1);
    const a0 = 1.5 * h(4);
    for (let i = 0; i < 4; i++) {
      const a = a0 + (i * PI) / 2,
        [c, s] = [cos(a), sin(a)],
        P = (r, o) => [x + 0.01 + r * c - o * s, 0.27 + r * s + o * c];
      p.line([P(0, 0), P(0.25, 0)], 1.3).line([P(0.06, 0), P(0.06, 0.045), P(0.25, 0.05), P(0.25, 0)], 0.8);
      for (let j = 1; j < 6; j++) p.line([P(0.06 + 0.032 * j, 0), P(0.06 + 0.032 * j, 0.047)], 0.5);
    }
  } else {
    house(p, { smoke: false }, h, 0.4, 0.56, 1.15);
    const [X, Y, R] = [0.745, 0.5, 0.115];
    p.round(X, Y, R, 1.2).round(X, Y, R * 0.8, 0.9).round(X, Y, 0.014, 1.2);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283 + h(4);
      p.line([[X + 0.016 * cos(a), Y + 0.016 * sin(a)], [X + R * cos(a), Y + R * sin(a)]], 0.7).line([[X + R * 0.8 * cos(a + 0.1), Y + R * 0.8 * sin(a + 0.1)], [X + R * 1.1 * cos(a), Y + R * 1.1 * sin(a)]], 0.9);
    }
    p.line([[0.97, 0.385], [0.75, 0.39]], 1).line([[0.97, 0.4], [0.76, 0.402]], 0.8);
    for (let i = 0; i < 6; i++) p.curve([[X - 0.02 + 0.012 * i, 0.4], [X + 0.06 + 0.012 * i, 0.43], [X + 0.09 + 0.01 * i, 0.58]], 0.45);
    water(p, 0.62, 0.68, 0.5, 0.95, h, 300, 18);
  } // prettier-ignore
  for (let i = 0; i < 8; i++)
    tuft(
      p,
      0.06 + 0.4 * h(20 + i) + (i % 2 && f.wind ? 0.48 : 0),
      0.65 + 0.05 * h(30 + i),
      0.02,
      h,
      700 + 20 * i,
    );
  return 0.75;
}
function shore(p, f, h) {
  hills(p, 0.22, h, 100);
  p.curve(
    [
      [0.03, 0.235],
      [0.3, 0.24],
      [0.6, 0.232],
      [0.97, 0.24],
    ],
    0.8,
  );
  for (let i = 0; i < 26; i++)
    p.line(
      [
        [0.05 + 0.9 * h(10 + i), 0.236],
        [0.05 + 0.9 * h(10 + i) + 0.004, 0.215 - 0.02 * h(40 + i)],
      ],
      0.45,
    ); // the wood on the other side
  water(p, 0.26, 0.6, 0.05, 0.9, h, 300, 40);
  if (f.stage) {
    p.line([[0.02, 0.5], [0.5, 0.42]], 1.2).line([[0.02, 0.56], [0.52, 0.45], [0.5, 0.42]], 1.2);
    for (let i = 1; i < 11; i++) p.line([[0.02 + 0.045 * i, 0.5 - 0.0075 * i], [0.03 + 0.046 * i, 0.556 - 0.0102 * i]], 0.6);
    for (const [x, y] of [[0.16, 0.53], [0.34, 0.488], [0.5, 0.45]]) p.line([[x, y], [x + 0.003, y + 0.075]], 1.4).line([[x + 0.014, y], [x + 0.017, y + 0.07]], 0.9);
  } // prettier-ignore
  if (f.boat) {
    const [x, y] = [0.68 + 0.05 * h(2), 0.42 + 0.06 * h(3)];
    p.curve([[x - 0.14, y - 0.02], [x, y + 0.01], [x + 0.14, y - 0.03]], 1.1).curve([[x - 0.14, y - 0.02], [x - 0.09, y + 0.045], [x + 0.08, y + 0.045], [x + 0.14, y - 0.03]], 1.2);
    p.curve([[x - 0.14, y - 0.02], [x, y - 0.03], [x + 0.14, y - 0.03]], 0.8).line([[x - 0.05, y + 0.002], [x - 0.04, y - 0.027]], 0.8).line([[x + 0.05, y - 0.002], [x + 0.045, y - 0.03]], 0.8);
    p.hatch([[x - 0.12, y], [x, y + 0.012], [x + 0.12, y - 0.015], [x + 0.08, y + 0.042], [x - 0.085, y + 0.042]], { gap: 0.01, way: p.way, w: 0.45 });
    p.hatch([[x - 0.11, y + 0.06], [x + 0.1, y + 0.06], [x + 0.06, y + 0.09], [x - 0.07, y + 0.09]], { gap: 0.011, way: 0.03, w: 0.45, gappy: 0.35 });
    p.line([[x - 0.02, y - 0.02], [x + 0.17, y + 0.06]], 1);
  } // prettier-ignore
  for (let i = 0; i < 12; i++) {
    // reeds
    const x = 0.8 + 0.17 * h(60 + i),
      y = 0.6 + 0.04 * h(80 + i);
    p.curve(
      [
        [x, y],
        [x + 0.005, y - 0.1],
        [x + 0.03 * (h(70 + i) - 0.4), y - 0.17 - 0.06 * h(90 + i)],
      ],
      0.8,
    );
    if (i % 3 === 0)
      p.line(
        [
          [x + 0.012 * (h(70 + i) - 0.4), y - 0.12],
          [x + 0.02 * (h(70 + i) - 0.4), y - 0.155],
        ],
        2.2,
      );
  }
  return 0.68;
}
// ------------------------------------------------------------------ beasts, and what one does not forget
const BEASTS = {
  // body: length, depth; legs; neck: how far out and up; head: length, depth; what hangs or stands
  cow: { L: 0.21, d: 0.105, g: 0.13, n: [0.085, -0.02], q: [0.085, 0.05], horn: 1, tail: 1 },
  sheep: { L: 0.15, d: 0.1, g: 0.065, n: [0.022, 0.008], q: [0.055, 0.036], wool: 1 },
  goat: { L: 0.14, d: 0.075, g: 0.1, n: [0.06, -0.085], q: [0.055, 0.034], horn: 2, chin: 1, tail: 0.3 },
  dog: { L: 0.15, d: 0.052, g: 0.085, n: [0.03, -0.045], q: [0.068, 0.032], tail: -1, ear: 1 },
};
function beast(p, f, h) {
  const s = h(1) < 0.5 ? 1 : -1,
    y = 0.6,
    G = f.of === 'hen' ? 0.95 : { cow: 1.45, dog: 1.6 }[f.of] ?? 1.75, // near, or not so near
    X = v => 0.46 + s * v * G,
    at = l => l.map(([a, b]) => [X(a), y + (b - y) * G]);
  const ring = (x, y1, r, w, q = r, a = 0, e = 2 * PI) => p.round(X(x), y + (y1 - y) * G, r * G, w, q * G, a, e);
  p.curve([[0.08, y + 0.01], [0.4, y + 0.002], [0.92, y + 0.012]], 0.5);
  if (f.of === 'hen') {
    p.curve(at([[-0.2, 0.36], [-0.12, 0.42], [0, 0.42], [0.08, 0.33], [0.1, 0.26], [0.145, 0.24], [0.17, 0.28], [0.16, 0.37], [0.1, 0.48], [0, 0.53], [-0.1, 0.5], [-0.16, 0.44], [-0.2, 0.36]]), 1.2);
    p.line(at([[0.165, 0.27], [0.2, 0.285], [0.167, 0.295]]), 1);
    ring(0.145, 0.272, 0.006, 1.4);
    p.curve(at([[0.115, 0.245], [0.12, 0.215], [0.135, 0.235], [0.145, 0.21], [0.155, 0.235]]), 1);
    p.curve(at([[-0.06, 0.41], [0.0, 0.47], [0.07, 0.45]]), 0.9);
    for (let i = 0; i < 14; i++) p.curve(at([[-0.08 + 0.13 * h(20 + i), 0.42 + 0.06 * h(40 + i)], [-0.07 + 0.13 * h(20 + i), 0.435 + 0.06 * h(40 + i)], [-0.05 + 0.13 * h(20 + i), 0.425 + 0.06 * h(40 + i)]]), 0.5);
    for (const a of [-0.02, 0.03]) p.line(at([[a, 0.52], [a + 0.005, y]]), 1).line(at([[a - 0.02, y + 0.004], [a + 0.005, y - 0.004], [a + 0.035, y + 0.004]]), 0.8);
  } else {
    const B = BEASTS[f.of] ?? BEASTS.sheep,
      { L, d, g } = B,
      b = y - g, // the belly
      t = b - d, // the back
      hx = L * 0.5 + B.n[0],
      hy = t + B.n[1] + (h(2) < 0.35 && f.of !== 'dog' ? 0.12 : 0), // it eats, or it looks up
      q = B.q;
    if (B.wool) {
      const m = 17;
      for (let i = 0; i < m; i++) {
        const a = (i / m) * 6.283;
        ring(L * 0.56 * cos(a), (t + b) / 2 + d * 0.52 * sin(a), 0.021, 0.8, 0.018, (s > 0 ? a : PI - a) - 1.7, (s > 0 ? a : PI - a) + 1.7);
      }
      for (let i = 0; i < 20; i++) ring(L * 0.44 * (2 * h(20 + i) - 1), mix(t, b, 0.15 + 0.7 * h(40 + i)), 0.01, 0.45, 0.008, 6 * h(60 + i), 6 * h(60 + i) + 3.6);
    } else {
      p.curve(at([[-L * 0.5, t + 0.03], [-L * 0.42, t + 0.002], [0, t + 0.012], [L * 0.36, t], [hx - q[0] * 0.3, hy - q[1] * 0.3]]), 1.2);
      p.curve(at([[-L * 0.5, t + 0.03], [-L * 0.52, b - 0.02], [-L * 0.36, b - 0.006], [0, b + 0.008], [L * 0.4, b - 0.012], [L * 0.53, t + d * 0.55], [hx - q[0] * 0.12, hy + q[1] * 0.85]]), 1.2);
      p.hatch(at([[-L * 0.45, b - d * 0.45], [L * 0.42, b - d * 0.4], [L * 0.36, b - 0.012], [0, b + 0.004], [-L * 0.35, b - 0.01]]), { gap: 0.01, way: p.way, w: 0.45 });
    }
    // legs: four, two of them further off
    for (const [x, w, near] of [[-L * 0.42, 0.024, 1], [L * 0.34, 0.021, 1], [-L * 0.24, 0.018, 0], [L * 0.2, 0.016, 0]]) {
      const k = 0.8 * w * (B.d / 0.08), e = near ? 0 : 0.01, step = 0.016 * (h(70 + round(x * 99)) - 0.5);
      p.curve(at([[x - k, b - 0.02], [x - k * 0.5, b + g * 0.45], [x - k * 0.55 + step, y - e]]), near ? 1 : 0.8).curve(at([[x + k * 0.6, b - 0.012], [x + k * 0.35, b + g * 0.45], [x + k * 0.5 + step, y - e]]), near ? 1 : 0.8);
      p.line(at([[x - k * 0.6 + step, y - e], [x + k * 0.7 + step, y - e]]), 1.3);
    }
    // the head
    p.curve(at([[hx - q[0] * 0.3, hy - q[1] * 0.3], [hx, hy - q[1] * 0.55], [hx + q[0] * 0.45, hy - q[1] * 0.1], [hx + q[0] * 0.78, hy + q[1] * 0.45], [hx + q[0] * 0.72, hy + q[1] * 0.85], [hx + q[0] * 0.3, hy + q[1] * 0.8], [hx - q[0] * 0.12, hy + q[1] * 0.85]]), 1.1);
    ring(hx + q[0] * 0.2, hy + q[1] * 0.08, 0.004, 1.6);
    p.line(at([[hx + q[0] * 0.5, hy + q[1] * 0.66], [hx + q[0] * 0.72, hy + q[1] * 0.62]]), 0.6);
    p.curve(at([[hx - q[0] * 0.12, hy - q[1] * 0.35], [hx - q[0] * 0.5, hy - q[1] * (B.ear ? 0.9 : 0.35)], [hx - q[0] * 0.42, hy + q[1] * 0.05], [hx - q[0] * 0.08, hy - q[1] * 0.05]]), 0.9);
    if (B.horn === 1) for (const e of [0, 0.022]) p.curve(at([[hx - 0.004 - e, hy - q[1] * 0.45], [hx + 0.02 - e * 1.4, hy - q[1] * 0.95], [hx + 0.012 - e, hy - q[1] * 1.4]]), 1.2);
    if (B.horn === 2) for (const e of [0, 0.012]) p.curve(at([[hx - e, hy - q[1] * 0.5], [hx - 0.018 - e, hy - q[1] * 1.7], [hx - 0.06 - e, hy - q[1] * 1.9]]), 1.1);
    if (B.chin) for (let i = 0; i < 5; i++) p.line(at([[hx + q[0] * (0.3 + 0.07 * i), hy + q[1] * 0.8], [hx + q[0] * (0.28 + 0.06 * i), hy + q[1] * 1.5]]), 0.6);
    if (B.tail > 0) p.curve(at([[-L * 0.5, t + 0.025], [-L * 0.62, t + 0.05], [-L * 0.6, t + 0.05 + 0.12 * B.tail]]), 1.1);
    if (B.tail < 0) p.curve(at([[-L * 0.5, t + 0.022], [-L * 0.75, t - 0.02], [-L * 0.78, t - 0.075]]), 1.5);
  }
  for (let i = 0; i < 7; i++) tuft(p, 0.1 + 0.8 * h(120 + i), y + 0.015 + 0.03 * h(130 + i), 0.018, h, 700 + 20 * i);
  return 0.72;
} // prettier-ignore
function blaze(p, f, h) {
  // a house that burns, seen from where one could still stand
  const x = 0.5;
  p.line([[x - 0.2, 0.56], [x - 0.2, 0.42], [x - 0.07, 0.3], [x + 0.01, 0.36]], 1.3).line([[x + 0.2, 0.56], [x + 0.205, 0.4], [x + 0.1, 0.29]], 1.3).line([[x - 0.2, 0.42], [x + 0.2, 0.41]], 1);
  for (let i = 0; i < 15; i++) { const a = x - 0.19 + 0.027 * i, t = 0.2 + 0.17 * h(20 + i); p.curve([[a, 0.42], [a - 0.025 * (h(40 + i) - 0.2), mix(0.42, t, 0.4)], [a + 0.03 * (h(60 + i) - 0.3), mix(0.42, t, 0.75)], [a + 0.012, t]], 1); }
  for (let i = 0; i < 9; i++) p.curve([[x - 0.12 + 0.03 * i, 0.22], [x - 0.08 + 0.035 * i, 0.15], [x - 0.12 + 0.05 * i, 0.09], [x + 0.06 * i, 0.03]], 0.5);
  p.hatch([[0.02, 0.05], [0.24, 0.05], [0.26, 0.4], [0.02, 0.5]], { gap: 0.016, way: p.way, w: 0.5 }).hatch([[0.78, 0.05], [0.98, 0.05], [0.98, 0.5], [0.76, 0.42]], { gap: 0.016, way: p.way, w: 0.5 });
  const n = max(2, min(6, f.n ?? 4));
  for (let i = 0; i < n; i++) {
    const a = 0.14 + (0.74 * (i + 0.4 * h(80 + i))) / n, y = 0.64 + 0.03 * h(90 + i), s = 0.8 + 0.4 * h(100 + i), P = [[a - 0.022 * s, y], [a - 0.026 * s, y - 0.07 * s], [a - 0.012 * s, y - 0.1 * s], [a + 0.012 * s, y - 0.1 * s], [a + 0.026 * s, y - 0.07 * s], [a + 0.022 * s, y]];
    p.curve(P, 1.1).round(a, y - 0.118 * s, 0.014 * s, 1.1).hatch(P, { gap: 0.006, way: p.way, w: 0.6, gappy: 0.02 });
  }
  return 0.7;
} // prettier-ignore
function dark(p, f, h) {
  // trees, black, and between two of them something that is not one
  const all = [[0, 0], [1, 0], [1, 0.7], [0, 0.7]],
    x = 0.36 + 0.3 * h(1);
  p.hatch(all, { gap: 0.0125, way: p.way, w: 0.6, gappy: 0.02 });
  p.hatch([[0, 0], [x - 0.09, 0], [x - 0.05, 0.66], [0, 0.7]], { gap: 0.012, way: -p.way, w: 0.55 }).hatch([[x + 0.1, 0], [1, 0], [1, 0.7], [x + 0.07, 0.66]], { gap: 0.012, way: -p.way, w: 0.55 });
  for (let i = 0; i < 9; i++) { const a = 0.06 + 0.105 * i + 0.03 * h(20 + i); if (abs(a - x) < 0.06) continue; const w = 0.012 + 0.012 * h(30 + i); p.line([[a - w, 0], [a - w * 0.9, 0.62 + 0.04 * h(40 + i)]], 1.8).line([[a + w, 0], [a + w * 1.1, 0.62 + 0.04 * h(40 + i)]], 1.8); }
  for (let i = 0; i < 14; i++) p.curve([[x - 0.05 + 0.007 * i, 0.6], [x - 0.045 + 0.0065 * i, 0.42 - 0.05 * sin((i / 13) * PI)], [x - 0.02 + 0.003 * i, 0.32 - 0.03 * sin((i / 13) * PI)]], 1.5);
  for (const s of [-1, 1]) for (let r = 1; r < 4; r++) p.round(x + 0.017 * s, 0.335, 0.0022 * r, 2);
  return 0.7;
} // prettier-ignore
function snow(p, f, h) {
  // nearly nothing. That is how it was
  p.curve(
    [
      [0.05, 0.36],
      [0.4, 0.33],
      [0.95, 0.37],
    ],
    0.4,
  );
  const x = 0.56,
    y = 0.42;
  p.curve([[x - 0.016, y], [x - 0.022, y - 0.05], [x - 0.004, y - 0.075], [x + 0.016, y - 0.05], [x + 0.014, y]], 1.1).round(x + 0.004, y - 0.084, 0.0105, 1.1); // prettier-ignore
  p.hatch(
    [
      [x - 0.014, y],
      [x - 0.02, y - 0.05],
      [x, y - 0.07],
      [x + 0.014, y - 0.05],
      [x + 0.012, y],
    ],
    { gap: 0.006, way: p.way, w: 0.6, gappy: 0 },
  );
  for (let i = 0; i < 13; i++)
    p.round(
      x - 0.02 - 0.035 * i + 0.01 * (i % 2),
      y + 0.008 + 0.013 * i,
      0.004 + 0.0008 * i,
      0.8,
      0.0018 + 0.0004 * i,
    );
  for (let i = 0; i < 70; i++)
    p.line(
      [
        [h(100 + i), 0.66 * h(200 + i)],
        [h(100 + i) - 0.006, 0.66 * h(200 + i) + 0.009],
      ],
      0.45,
    );
  for (const a of [0.12, 0.2, 0.86])
    for (let i = 0; i < 4; i++)
      p.line(
        [
          [a, 0.34],
          [a + 0.02 * (i - 1.5), 0.24 - 0.03 * h(i + a * 100)],
        ],
        0.7,
      );
  return 0.68;
}
// A fire in the open, and one who sits at it in a hood: of: how many trees.
function camp(p, f, h) {
  const s = h(1) < 0.5 ? 1 : -1,
    X = v => 0.5 + s * v,
    at = l => l.map(([x, y]) => [X(x), y]);
  for (const [x, y, q] of [[0.1, 0.42, 0.4], [0.86, 0.4, 0.46], [0.7, 0.36, 0.3], [0.27, 0.37, 0.28]]) tree(p, x + 0.05 * (h(20 + round(x * 99)) - 0.5), y, q, h, 200 + round(x * 99)); // prettier-ignore
  p.curve(
    [
      [0.06, 0.57],
      [0.4, 0.56],
      [0.94, 0.575],
    ],
    0.4,
  );
  // the flames, and the logs under them
  p.line(
    at([
      [0.02, 0.575],
      [0.17, 0.545],
    ]),
    1.8,
  ).line(
    at([
      [0.03, 0.545],
      [0.16, 0.58],
    ]),
    1.8,
  );
  for (let i = 0; i < 9; i++) p.curve(at([[0.05 + 0.011 * i, 0.55], [0.035 + 0.013 * i + 0.012 * h(40 + i), 0.5], [0.07 + 0.007 * i, 0.47 - 0.06 * h(50 + i)]]), 0.9); // prettier-ignore
  for (let i = 0; i < 6; i++)
    p.curve(
      [
        [X(0.1), 0.4 - 0.05 * i],
        [X(0.1 + 0.02 * (h(60 + i) - 0.3)), 0.37 - 0.05 * i],
      ],
      0.5,
    );
  // whoever sits there, knees up, the hood over their eyes, and a pack beside them
  const body = at([[-0.05, 0.575], [-0.2, 0.575], [-0.205, 0.5], [-0.17, 0.42], [-0.125, 0.405], [-0.09, 0.44], [-0.045, 0.485], [-0.025, 0.53], [-0.05, 0.575]]); // prettier-ignore
  p.curve(body, 1.2).hatch(at([[-0.19, 0.57], [-0.195, 0.5], [-0.16, 0.43], [-0.13, 0.45], [-0.12, 0.57]]), { gap: 0.009, way: p.way, w: 0.5 }); // prettier-ignore
  p.curve(
    at([
      [-0.165, 0.42],
      [-0.17, 0.355],
      [-0.135, 0.32],
      [-0.095, 0.335],
      [-0.085, 0.375],
      [-0.105, 0.41],
    ]),
    1.2,
  );
  p.curve(at([[-0.1, 0.345], [-0.112, 0.375], [-0.108, 0.405]]), 0.9).hatch(at([[-0.108, 0.345], [-0.09, 0.345], [-0.088, 0.375], [-0.105, 0.4]]), { gap: 0.005, way: p.way, w: 0.6, gappy: 0 }); // prettier-ignore
  p.curve(
    at([
      [-0.13, 0.46],
      [-0.06, 0.5],
      [0.0, 0.5],
    ]),
    1,
  );
  p.curve(
    at([
      [-0.31, 0.575],
      [-0.315, 0.5],
      [-0.24, 0.495],
      [-0.235, 0.575],
      [-0.31, 0.575],
    ]),
    1,
  ).round(X(-0.278), 0.482, 0.036, 1, 0.014);
  for (let i = 0; i < 7; i++)
    tuft(p, 0.08 + 0.84 * h(120 + i), 0.6 + 0.04 * h(130 + i), 0.018, h, 700 + 20 * i);
  return 0.68;
}
// The day on which it went dark.
function sun(p, f, h) {
  const [x, y, r] = [0.5 + 0.1 * (h(1) - 0.5), 0.24, 0.075];
  p.round(x, y, r, 1.4);
  if (f.of !== 'moon')
    for (const w of [p.way, -p.way, 0.05]) p.hatch(Array.from({ length: 18 }, (_, i) => [x + r * cos(i * 0.349), y + r * sin(i * 0.349)]), { gap: 0.006, way: w, w: 0.8, gappy: 0 }); // prettier-ignore
  else
    for (let i = 0; i < 5; i++)
      p.round(x - 0.03 + 0.06 * h(10 + i), y - 0.03 + 0.06 * h(20 + i), 0.007 + 0.01 * h(30 + i), 0.5);
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * 2 * PI + 0.05 * h(40 + i),
      [c, s] = [cos(a), sin(a)],
      l = 0.03 + 0.09 * h(80 + i);
    p.line(
      [
        [x + c * r * 1.15, y + s * r * 1.15],
        [x + c * (r * 1.15 + l), y + s * (r * 1.15 + l)],
      ],
      0.7,
    );
  }
  hills(p, 0.52, h, 100);
  for (let i = 0; i < 7; i++) {
    const a = 0.14 + 0.115 * i,
      b = 0.6 + 0.02 * h(140 + i);
    p.curve([[a - 0.017, b], [a - 0.018, b - 0.05], [a, b - 0.07], [a + 0.018, b - 0.05], [a + 0.017, b]], 1).round(a, b - 0.085, 0.011, 1); // prettier-ignore
    if (h(150 + i) < 0.5)
      p.line(
        [
          [a + 0.014, b - 0.055],
          [a + 0.035, b - 0.1],
        ],
        0.9,
      ); // one points at it
  }
  return 0.68;
}
const KINDS = { portrait, home, span, farm, mill, shore, beast, blaze, dark, snow, camp, sun };
export const drawing = ({ kind, k, hand = 1, f = {} }) => {
  const h = n => hash(k, n, 2911),
    o = n => hash(hand, n, 2912),
    p = new Pen(floor(k * 7) % 9973, 0.5 + 1.1 * o(1));
  p.way = (o(2) < 0.2 ? 1 : -1) * (0.55 + 0.6 * o(3)); // left-handed people hatch the other way
  const a = KINDS[kind](p, f, h),
    firm = 0.95 + 0.5 * o(4);
  for (const l of p.lines) l.w *= firm;
  return p.done(a);
};
export const CAN = Object.keys(KINDS);
