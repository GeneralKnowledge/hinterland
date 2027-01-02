// What a hatter, a tailor and a wigmaker make: ten kinds of hat, a coat with a waistcoat under it, wigs, and the robe of a court of law. Each piece sits where it
// belongs on somebody who stands upright. Who wears which is for clothes.js to say, by HAT, SUIT, WIG and ROBE in looks.js. Made for shape() in crowd.js.
// The whole part of a point's mark says for whom it is: of the hats the kind, of a suit and a wig from which number on (2 only for the second), of a robe the same.
//   84, 85 hats (1 to 5, 6 to 10)    86 a coat    87 a wig    88 a robe    89 what is on the arms: 1 a coat's cuffs, 2 a robe's sleeves, 3 their fur. The waistcoat is the tunic underneath, painted (clothes in glsl-folk.js).
// Forward is -z, and somebody's left is -x.
import { before, draws, GILT, ERMINE } from './finery.js';
export const FELT = 20, // black, brown or grey, whichever the hatter had
  CURLS = 21; // horsehair, curled and powdered
const CLOTH = 0,
  WHITE = 7,
  FUR = 10,
  SECOND = 11,
  LINEN = 13,
  { sin, cos, PI, max, min, floor } = Math,
  TURN = 2 * PI;

export function tailoring(o, fine) {
  const { net, cord, ball } = draws(o),
    n = fine ? 16 : 10,
    both = f => [-1, 1].forEach(f),
    marked = k => u => k + 0.9 * u,
    // one row after another, v from the first to the last
    along = (rows, v) => {
      const i = min(rows.length - 2, floor(v * (rows.length - 1))),
        f = v * (rows.length - 1) - i;
      return rows[i].map((a, c) => a + (rows[i + 1][c] - a) * f);
    },
    // rings above each other: [y, half as wide, half as deep, how far back the middle is]
    rings = (bone, mat, rows, mark, k = n) =>
      net(bone, mat, k, rows.length - 1, (u, v) => {
        const [y, w, d, back = 0] = along(rows, v);
        return [sin(u * TURN) * w, y, back + cos(u * TURN) * d];
      }, { mark: marked(mark) }), // prettier-ignore
    // open in front: and how far round it comes, PI all the way
    wrap = (bone, mat, rows, mark, k = n) =>
      net(bone, mat, k, rows.length - 1, (u, v) => {
        const [y, back, w, d, round] = along(rows, v),
          a = (u * 2 - 1) * round;
        return [sin(a) * w, y, back + cos(a) * d];
      }, { mark: marked(mark) }), // prettier-ignore
    // the brim of a hat: wide(a) and up(a) at an angle, 0 behind and PI in front
    brim = (bone, mat, mark, y, wide, up) =>
      net(bone, mat, fine ? 24 : 12, 2, (u, v) => {
        const a = u * TURN,
          r = wide(a) * v;
        return [sin(a) * (0.098 + r), y + up(a) * v * v, cos(a) * (0.115 + r)];
      }, { mark: marked(mark), out: () => [0, 1, 0] }), // prettier-ignore
    band = (bone, mark, y, w = 0.1, d = 0.117) => rings(bone, SECOND, [[y, w + 0.003, d + 0.003], [y + 0.022, w + 0.002, d + 0.002]], mark); // prettier-ignore

  // ---- hats anybody might have
  // 1, flat: a bag of wool on a band, pulled forward over a small peak
  rings(84, SECOND, [[1.712, 0.1, 0.117], [1.735, 0.105, 0.121], [1.757, 0.13, 0.146, -0.006], [1.782, 0.128, 0.144, -0.01], [1.805, 0.085, 0.1, -0.008], [1.812, 0.008, 0.01, -0.006]], 1); // prettier-ignore
  net(84, SECOND, fine ? 8 : 5, 1, (u, v) => {
    const a = PI + (u - 0.5) * 1.9;
    return [sin(a) * (0.1 + 0.025 * v), 1.73 - 0.014 * v, cos(a) * (0.118 + 0.05 * v * cos((u - 0.5) * 2.6))];
  }, { mark: marked(1), out: () => [0, 1, 0] }); // prettier-ignore
  // 2, felt: a broad brim that has been rained on, and a dent where it is taken hold of
  brim(84, FELT, 2, 1.737, a => 0.1 + 0.012 * sin(3 * a), a => 0.022 * sin(2 * a + 0.6) - 0.012); // prettier-ignore
  rings(84, FELT, [[1.735, 0.1, 0.117], [1.79, 0.097, 0.112], [1.838, 0.08, 0.096], [1.846, 0.055, 0.07], [1.83, 0.008, 0.012]], 2); // prettier-ignore
  band(84, 2, 1.737);
  // 3, pointed: turned up behind and at the sides, and drawn out to a point in front, with a feather in it
  brim(84, SECOND, 3, 1.733, a => 0.02 + 0.13 * max(0, -cos(a)) ** 5, a => 0.055 * (0.5 + 0.5 * cos(a)) ** 0.6 + 0.01); // prettier-ignore
  rings(84, SECOND, [[1.73, 0.1, 0.117], [1.79, 0.09, 0.105, 0.002], [1.845, 0.055, 0.07, 0.012], [1.872, 0.006, 0.008, 0.02]], 3); // prettier-ignore
  net(84, WHITE, 2, 4, (u, v) => {
    const w = 0.02 * sin(PI * min(1, 0.15 + v * 0.85)) * (u - 0.5) * 2;
    return [0.108 + 0.02 * v, 1.755 + 0.13 * v + w, -0.03 + 0.2 * v - w];
  }, { mark: 3, out: () => [1, 0, 0] }); // prettier-ignore
  // 4, fur: a thick roll of it round a crown of cloth
  rings(84, FUR, [[1.695, 0.1, 0.115], [1.7, 0.122, 0.138], [1.735, 0.134, 0.15], [1.77, 0.122, 0.138], [1.775, 0.095, 0.11]], 4); // prettier-ignore
  rings(84, SECOND, [[1.765, 0.108, 0.124], [1.81, 0.09, 0.104, 0.004], [1.838, 0.05, 0.06, 0.006], [1.845, 0.005, 0.006, 0.006]], 4); // prettier-ignore
  // 5, knitted: rolled up at the edge, and its end hangs over one ear
  rings(84, SECOND, [[1.7, 0.102, 0.118], [1.712, 0.112, 0.128], [1.734, 0.11, 0.126], [1.738, 0.102, 0.118], [1.79, 0.09, 0.104], [1.822, 0.056, 0.066], [1.832, 0.005, 0.006]], 5); // prettier-ignore
  cord(84, SECOND, [[0.02, 1.8, 0.0, 0.05], [0.07, 1.83, 0.01, 0.04], [0.112, 1.8, 0.02, 0.03], [0.128, 1.75, 0.025, 0.02], [0.13, 1.72, 0.027, 0.006]], 6, 5); // prettier-ignore

  // ---- and those of a city, or of a house with money
  // 6, round: hard, with a small brim that curls
  const curl = a => 0.018 * sin(a) ** 2;
  brim(85, FELT, 6, 1.735, () => 0.04, curl);
  rings(85, FELT, [[1.733, 0.1, 0.117], [1.785, 0.1, 0.116], [1.825, 0.085, 0.099], [1.85, 0.05, 0.06], [1.857, 0.005, 0.006]], 6); // prettier-ignore
  band(85, 6, 1.736);
  // 7, tall: as high as its owner thinks of himself
  brim(85, FELT, 7, 1.735, () => 0.046, curl);
  rings(85, FELT, [[1.733, 0.1, 0.117], [1.8, 0.095, 0.111], [1.9, 0.099, 0.115], [1.925, 0.103, 0.119], [1.927, 0.098, 0.114], [1.924, 0.005, 0.006]], 7); // prettier-ignore
  band(85, 7, 1.736);
  // 8, a roll of cloth, with the rest of it heaped over one side and a tail that hangs to the chest
  {
    const m = fine ? 18 : 11;
    cord(85, SECOND, Array.from({ length: m + 1 }, (_, i) => [sin((i / m) * TURN) * 0.106, 1.745 + 0.006 * sin((i / m) * TURN * 3), cos((i / m) * TURN) * 0.123, 0.031 + 0.004 * sin(i * 2.4)]), 6, 8); // prettier-ignore
    rings(
      85,
      SECOND,
      [
        [1.75, 0.095, 0.11],
        [1.79, 0.085, 0.1],
        [1.81, 0.01, 0.012],
      ],
      8,
    );
    for (const k of [0, 1, 2])
      cord(85, SECOND, [[0.02, 1.795, -0.04 + 0.045 * k, 0.02], [0.09, 1.825 - 0.008 * k, -0.04 + 0.045 * k, 0.028], [0.15, 1.78, -0.045 + 0.05 * k, 0.024], [0.165, 1.715 - 0.015 * k, -0.045 + 0.05 * k, 0.006]], 5, 8); // prettier-ignore
    net(85, SECOND, 2, 5, (u, v) => [-0.135 - 0.015 * sin(v * PI) + 0.004 * u, 1.74 - 0.42 * v, -0.02 - 0.15 * v ** 1.5 + (u - 0.5) * 0.05], { mark: 8, out: () => [-1, 0, 0] }); // prettier-ignore
  }
  // 9, a steeple, and what floats from its tip
  rings(85, SECOND, [[1.722, 0.1, 0.117], [1.738, 0.103, 0.12], [1.8, 0.088, 0.1, 0.03], [1.95, 0.052, 0.056, 0.125], [2.1, 0.012, 0.013, 0.225], [2.105, 0.002, 0.002, 0.228]], 9); // prettier-ignore
  net(85, LINEN, 4, 6, (u, v) => [(u - 0.5) * (0.03 + 0.34 * v ** 0.7), 2.1 - 0.72 * v + 0.05 * sin(v * PI), 0.228 + 0.06 * sin(v * PI) + 0.018 * sin(u * 9 + v * 3) * v], { mark: marked(9), out: () => [0, 0, 1] }); // prettier-ignore
  // 10, cocked: the brim pinned up on three sides
  {
    const tip = a => (0.5 - 0.5 * cos(3 * a)) ** 3; // in front, and over each shoulder
    brim(
      85,
      FELT,
      10,
      1.735,
      a => 0.018 + 0.085 * tip(a),
      a => 0.082 - 0.05 * tip(a),
    );
    rings(85, FELT, [[1.733, 0.1, 0.117], [1.785, 0.097, 0.112], [1.825, 0.07, 0.083], [1.832, 0.006, 0.008]], 10); // prettier-ignore
    const m = fine ? 24 : 12;
    cord(85, SECOND, Array.from({ length: m + 1 }, (_, i) => {
      const a = (i / m) * TURN, r = 0.018 + 0.085 * tip(a); // prettier-ignore
      return [sin(a) * (0.098 + r), 1.737 + 0.082 - 0.05 * tip(a), cos(a) * (0.115 + r), 0.005];
    }), 4, 10); // prettier-ignore
  }

  // ---- a coat, cut by somebody who measured first: open over the waistcoat, and down to the knees behind
  const coat = [[1.5, 0.004, 0.122, 0.1, 2.6], [1.462, 0, 0.19, 0.118, 2.62], [1.38, 0, 0.212, 0.133, 2.6], [1.2, 0, 0.192, 0.142, 2.66], [1.05, 0, 0.17, 0.131, 2.74], [0.95, 0.004, 0.186, 0.148, 2.55], [0.8, 0.01, 0.208, 0.172, 2.15], [0.66, 0.016, 0.226, 0.192, 1.85], [0.56, 0.02, 0.236, 0.204, 1.7]]; // prettier-ignore
  wrap(86, CLOTH, coat, 1);
  wrap(86, CLOTH, [[1.495, 0.004, 0.118, 0.098, 2.35], [1.55, 0.012, 0.078, 0.084, 2.2], [1.552, 0.014, 0.09, 0.096, 2.2], [1.5, 0.006, 0.136, 0.116, 2.4]], 1); // prettier-ignore
  both(s => {
    net(86, CLOTH, 2, 5, (u, v) => {
      // the lapel: from the open edge outwards, widest at the breast
      const t = 0.1 + 0.36 * v,
        [y, back, w, d, round] = along(coat, t),
        a = s * (round - u * 0.42 * sin(PI * min(1, 0.25 + 0.75 * v)) ** 0.8);
      return [sin(a) * (w + 0.008), y, back + cos(a) * (d + 0.009)];
    }, { mark: 1 }); // prettier-ignore
    // cuffs turned back
    net(89, CLOTH, fine ? 10 : 7, 2, (u, v) => {
      const a = u * TURN,
        r = [0.05, 0.061, 0.056][v * 2];
      return [s * 0.236 + sin(a) * (r ?? 0.058), 0.945 + 0.085 * v, 0.0 + cos(a) * ((r ?? 0.058) + 0.004)];
    }, { mark: 1, out: p => [p[0] - s * 0.236, 0, p[2]] }); // prettier-ignore
  });
  // the collar of the shirt, and a cloth tied in it
  rings(86, LINEN, [[1.488, 0.074, 0.076, 0.006], [1.545, 0.066, 0.07, 0.006], [1.547, 0.06, 0.064, 0.006]], 1); // prettier-ignore
  ball(86, LINEN, [0, 1.492, -0.083], 0.021, 1, 6);
  net(86, LINEN, 2, 3, (u, v) => [(u - 0.5) * (0.032 + 0.045 * v), 1.485 - 0.115 * v, before((u - 0.5) * 0.06, 1.485 - 0.115 * v, 0.014 + 0.008 * sin(u * PI))], { mark: 1 }); // prettier-ignore
  // from a button to the pocket, for who has something to hang on it
  cord(86, GILT, Array.from({ length: 7 }, (_, i) => {
    const x = 0.004 + 0.062 * (i / 6), y = 1.17 - 0.045 * sin((i / 6) * PI * 0.8) - 0.02 * (i / 6); // prettier-ignore
    return [x, y, before(x, y, 0.009), 0.0036];
  }), 4, 2); // prettier-ignore

  // ---- a wig, 1 with two curls over each ear and a tail, 2 down over the shoulders
  wrap(87, CURLS, [[1.822, 0.004, 0.012, 0.014, PI], [1.812, 0.002, 0.066, 0.076, PI], [1.778, 0, 0.106, 0.12, PI], [1.738, 0, 0.12, 0.13, PI], [1.728, 0, 0.122, 0.13, 2.45], [1.66, 0.002, 0.12, 0.13, 2.05], [1.58, 0.006, 0.112, 0.12, 1.95], [1.55, 0.01, 0.1, 0.108, 1.85]], 0, n + 2); // prettier-ignore
  both(s => {
    for (const k of [0, 1]) cord(87, CURLS, [[s * 0.112, 1.672 - 0.046 * k, -0.045, 0.01], [s * 0.117, 1.672 - 0.046 * k, -0.04, 0.024], [s * 0.117, 1.672 - 0.046 * k, 0.035, 0.024], [s * 0.112, 1.672 - 0.046 * k, 0.04, 0.01]], 7, 1); // prettier-ignore
    cord(87, CURLS, [[s * 0.088, 1.745, -0.088, 0.02], [s * 0.108, 1.69, -0.07, 0.034], [s * 0.113, 1.6, -0.068, 0.04], [s * 0.108, 1.5, -0.095, 0.044], [s * 0.1, 1.42, -0.135, 0.04], [s * 0.094, 1.33, -0.148, 0.036], [s * 0.094, 1.305, -0.148, 0.01]], 8, 2); // prettier-ignore
  });
  cord(87, CURLS, [[0, 1.58, 0.115, 0.022], [0, 1.52, 0.135, 0.024], [0, 1.42, 0.14, 0.018], [0, 1.36, 0.142, 0.004]], 6, 1); // prettier-ignore
  ball(87, FELT, [0, 1.545, 0.135], 0.026, 1, 6);
  wrap(87, CURLS, [[1.6, 0.004, 0.118, 0.128, 2.0], [1.5, 0.012, 0.14, 0.136, 1.9], [1.41, 0.012, 0.165, 0.15, 1.7], [1.385, 0.012, 0.155, 0.14, 1.6]], 2); // prettier-ignore

  // ---- a robe: wide, to the ground, with sleeves one could hide a loaf in, and two white tabs at the throat
  wrap(88, CLOTH, [[1.53, 0.004, 0.078, 0.084, 2.9], [1.485, 0, 0.185, 0.124, 2.95], [1.4, 0, 0.238, 0.148, 2.95], [1.2, 0, 0.232, 0.162, 2.95], [0.96, 0.004, 0.238, 0.184, 2.95], [0.6, 0.008, 0.276, 0.234, 2.92], [0.3, 0.01, 0.3, 0.268, 2.9], [0.07, 0.014, 0.318, 0.29, 2.88]], 1, n + 4); // prettier-ignore
  both(
    s =>
    net(89, CLOTH, n, 4, (u, v) => {
      const a = u * TURN,
        [y, x, z, w, d] = along([[1.42, 0.212, 0, 0.066, 0.078], [1.25, 0.228, 0, 0.074, 0.088], [1.1, 0.234, 0.004, 0.083, 0.106], [0.97, 0.24, 0.014, 0.094, 0.13], [0.9, 0.242, 0.026, 0.098, 0.145]], v); // prettier-ignore
      return [s * x + sin(a) * w, y - (v > 0.6 ? 0.09 * (v - 0.6) * 2.5 * max(0, cos(a)) : 0), z + cos(a) * d];
    }, { mark: 2, out: p => [p[0] - s * 0.23, 0, p[2]] }), // prettier-ignore
  );
  both(s => net(88, LINEN, 1, 2, (u, v) => [s * (0.02 + 0.008 * v) + (u - 0.5) * 0.034, 1.505 - 0.15 * v, -0.1 - 0.072 * min(1, v * 1.6) - 0.004], { mark: 1 })); // prettier-ignore
  // white fur for who judges: over the shoulders, and round the sleeves
  wrap(88, ERMINE, [[1.535, 0.006, 0.084, 0.09, 2.7], [1.49, 0.002, 0.194, 0.134, 2.75], [1.41, 0, 0.252, 0.158, 2.78], [1.33, 0, 0.254, 0.166, 2.78], [1.325, 0, 0.225, 0.14, 2.78]], 2); // prettier-ignore
  both(
    s =>
    net(89, ERMINE, n, 2, (u, v) => {
      const a = u * TURN,
        [y, w, d] = along([[0.965, 0.1, 0.14], [0.915, 0.107, 0.152], [0.885, 0.102, 0.148]], v);
      return [s * 0.241 + sin(a) * w, y - 0.085 * max(0, cos(a)), 0.022 + cos(a) * d];
    }, { mark: 3, out: p => [p[0] - s * 0.241, 0, p[2]] }), // prettier-ignore
  );
}
