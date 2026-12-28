// Somebody on hands and feet, which nobody has recorded: worked out from where hands and feet meet the ground, at a human's proportions (arms a third shorter
// than legs, so the back slopes and the knees stay bent). Used by Moves.fours in moves.js.
//
// Slowly it is a prowl: one limb at a time, belly low. Fast it is a gallop, and in one stride (ph 0..1) this happens:
//   0 .. .37     one hand and then the other takes the weight, the shoulders sink between them and the hips ride over, high
//   .37 .. .44   everything gathered: the back is round, the feet come through outside the hands
//   .44 .. .86   one foot and then the other lands well forward, the legs fold under the weight and push, the back opens
//   .86 .. 1     off the ground, stretched out, reaching
// A hand or foot that is down stays where it is: it goes back under the body exactly as fast as the body goes forward, over strideOf(v) metres a stride.
const TURN = 6.2831853,
  { sin, cos, min, max, hypot, atan2, acos, asin, PI } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  mix = (a, b, k) => a + (b - a) * k,
  ease = t => t * t * (3 - 2 * t);
// How far one goes in a stride at v metres a second. Faster is mostly longer, not quicker.
export const strideOf = v =>
  v < 1.6 ? 1.05 : v < 6.5 ? mix(1.05, 2.55, (v - 1.6) / 4.9) : min(3.5, 2.55 + (v - 6.5) * 0.2);

// A smooth line round the stride through [ph, value] pairs.
const round = keys => {
  const n = keys.length,
    at = i => [keys[((i % n) + n) % n][0] + Math.floor(i / n), keys[((i % n) + n) % n][1]],
    m = keys.map((_, i) => (at(i + 1)[1] - at(i - 1)[1]) / (at(i + 1)[0] - at(i - 1)[0]));
  return ph => {
    let i = n - 1;
    while (i >= 0 && keys[i][0] > ph) i--;
    const [x0, y0] = at(i),
      [x1, y1] = at(i + 1),
      h = x1 - x0,
      t = (ph - x0) / h,
      a = m[(i + n) % n] * h,
      b = m[(i + 1 + n) % n] * h;
    return y0 + t * (a + t * (3 * (y1 - y0) - 2 * a - b + t * (2 * (y0 - y1) + a + b)));
  };
};
// The gallop: how high hips and shoulders are, and how round the back is.
const HIPS = round([[0, 0.76], [0.14, 0.76], [0.3, 0.73], [0.44, 0.67], [0.58, 0.58], [0.72, 0.63], [0.86, 0.75]]), // prettier-ignore
  SHOULDERS = round([[0, 0.63], [0.15, 0.5], [0.3, 0.54], [0.44, 0.64], [0.6, 0.67], [0.76, 0.78], [0.9, 0.82]]), // prettier-ignore
  BACK = round([
    [0, -0.1],
    [0.18, 0.3],
    [0.4, 0.95],
    [0.55, 0.7],
    [0.75, 0],
    [0.88, -0.3],
  ]),
  // when each comes down, and for how much of the stride it stays
  HAND = { at: [0, 0.1], down: 0.27, reach: 0.86 },
  FOOT = { at: [0.44, 0.52], down: 0.34, reach: 0.3 },
  // the prowl
  SLOW = { hand: [0.02, 0.52], foot: [0.77, 0.27], down: 0.66 };
const ARM = [0.29, 0.24],
  LEG = [0.46, 0.385];

// Fills `out`, a pose of moves.js. part: PART there; rest: how high the hips are at rest. low: 0..1 crouched to spring; leap: 0..1 through a leap, or null.
export function fours(out, part, rest, ph, v, { low = 0, leap = null } = {}) {
  ph -= Math.floor(ph);
  const fast = ease(clamp((v - 1.8) / 2.6)),
    go = min(1, v / 0.5),
    L = strideOf(v),
    beat = sin(ph * TURN);
  let H = mix(0.68 + 0.012 * sin(ph * 2 * TURN) * go, HIPS(ph), fast) - 0.15 * low,
    S = mix(0.59 + 0.012 * sin(ph * 2 * TURN + 2) * go, SHOULDERS(ph), fast) - 0.07 * low,
    bend = mix(0.25, BACK(ph), fast),
    fly = 0;
  if (leap !== null) {
    // gathered, then stretched out through the air with the hands first
    fly = sin(PI * clamp((leap - 0.15) / 0.85));
    H = mix(H, 0.98, fly) - 0.1 * (1 - fly);
    S = mix(S, 1.2, fly);
    bend = mix(0.6, -0.25, fly);
  }
  out.fill(0);
  out[1] = H - rest;
  // a about x (above 0 swings what hangs forward), then outwards about z
  const set = (i, a, roll = 0) => {
      const p = 3 + i * 4,
        s = sin(a / 2),
        c = cos(a / 2),
        t = sin(roll / 2),
        u = cos(roll / 2);
      out[p] = s * u;
      out[p + 1] = s * t;
      out[p + 2] = c * t;
      out[p + 3] = c * u;
    },
    // Two bones from a to b, both [forward, up]: how far each is swung forward from hanging. way: 1 the joint goes forward (a knee), -1 back (an elbow).
    two = (a, b, [l1, l2], way) => {
      const f = b[0] - a[0],
        d = a[1] - b[1],
        l = clamp(hypot(f, d), 0.16, (l1 + l2) * 0.995),
        to = atan2(f, d),
        k = acos(clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l), -1, 1)),
        q = acos(clamp((l2 * l2 + l * l - l1 * l1) / (2 * l2 * l), -1, 1));
      return [to + way * k, to - way * q];
    },
    // One limb: { x: forward of the hips, up: off the ground, down: 0..1 through its time on the ground, or null, air: the same in the air }
    limb = (at, down, reach, high) => {
      const u = ph - at - Math.floor(ph - at),
        far = L * down * go;
      if (u < down) return { x: reach - far * (u / down), up: 0, down: u / down };
      const t = (u - down) / (1 - down);
      return { x: reach - far * (1 - ease(t)), up: sin(PI * t ** 0.8) * high * go, air: t };
    };
  // the back: how steep the line from hips to shoulders is, and bent in the middle by `bend`
  const up = asin(clamp((S - H) / 0.45, -0.6, 0.95)),
    e1 = up + bend * 0.62,
    e2 = up - bend * 0.34;
  set(part.hips, e1 - PI / 2, 0.05 * beat * (1 - fast));
  set(part.chest, e2 - PI / 2, (fast ? 0.1 * sin((ph - 0.05) * TURN) : 0.09 * beat) * go * (1 - fly));
  set(part.head, mix(-0.42, -0.5, fast) + 0.25 * e2 * fast + 0.15 * low + 0.2 * fly);
  const shoulder = [0.15 * cos(e1) + 0.32 * cos(e2), H + 0.15 * sin(e1) + 0.32 * sin(e2)];
  for (const k of [0, 1]) {
    const side = k ? 1 : -1,
      hand = limb(
        mix(SLOW.hand[k], HAND.at[k], fast),
        mix(SLOW.down, HAND.down, fast),
        mix(0.47 + 0.33 * go + 0.1 * low, HAND.reach, fast),
        mix(0.1, 0.24, fast),
      ),
      foot = limb(
        mix(SLOW.foot[k], FOOT.at[k], fast),
        mix(SLOW.down, FOOT.down, fast),
        mix(0.02 + 0.21 * go + 0.16 * low, FOOT.reach, fast),
        mix(0.09, 0.3, fast),
      );
    // the wrist and the ankle rise as the weight rolls over fingers and toes
    const roll = hand.down === undefined ? 1 - ease(hand.air) : ease(clamp((hand.down - 0.45) / 0.55)),
      push = foot.down === undefined ? 1 - ease(foot.air) : ease(clamp((foot.down - 0.35) / 0.65));
    let h = [hand.x, 0.075 + hand.up + 0.09 * roll * go],
      f = [foot.x, 0.125 + foot.up + 0.09 * push * go];
    if (fly) {
      h = [mix(h[0], shoulder[0] + 0.48, fly), mix(h[1], shoulder[1] + 0.06, fly)];
      f = [mix(f[0], -0.68, fly), mix(f[1], H - 0.36 - 0.1 * k, fly)];
    }
    const [ua, fa] = two(shoulder, h, ARM, -1),
      [th, sh] = two([0, H - 0.02], f, LEG, 1);
    set(part.armL + k, ua, side * mix(0.24, 0.16, fast));
    set(part.foreL + k, fa, side * mix(-0.12, -0.14, fast));
    // flat on the ground, then up on the fingers, hanging as it swings, and spread again before it lands
    set(part.handL + k, mix(mix(1.5, mix(0.75, 0.1, fast), hand.down === undefined ? sin(PI * hand.air ** 0.6) : roll), fa + 0.35, fly)); // prettier-ignore
    set(part.thighL + k, th, side * mix(0.24, 0.26, fast));
    set(part.shinL + k, sh, side * mix(-0.1, -0.12, fast));
    set(part.footL + k, mix(-0.3 - mix(0.5, 1, fast) * push * go, -1.5, fly));
  }
  return out;
}
