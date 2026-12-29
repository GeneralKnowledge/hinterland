// Ways of going about that are nobody else's, for peoples who live by themselves (camps.js). Nobody has recorded them: like the run on all fours (fours.js)
// they are worked out from where the feet meet the ground, and a foot that is down stays where it is. `gait` of somebody in a crowd is one of:
//   wary     low, on bent knees, with short steps put down toe first; and every few steps a look back over one shoulder or the other
//   stilts   on poles strapped to the shins, UP metres higher than other people: long and slow, wide at the feet, the arms out; who stands still on them
//            has to go on stepping on the spot
//   march    knees up, heels down, straight, arms swinging; people who go equally fast are in step
//   glide    upright and level, many small steps nobody sees under a gown, the hands in the sleeves
//   bearer   as somebody goes who carries what must not be spilt, or go out: knees soft, hips level, eyes on it; what they carry is for uses.js
// and, for those who stand: `signs`, they speak with their hands (signs: their number); `strikes`, 0..1 through a beat, on the shield they hold before them.
import { noise } from './random.js';
export const UP = 0.92;
const { sin, cos, max, min, hypot, atan2, acos, PI, floor } = Math,
  TURN = 2 * PI,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  ease = t => t * t * (3 - 2 * t),
  THIGH = 0.46,
  SHIN = 0.385,
  ANKLE = 0.085;

// H: how high the hips are, against how they are at rest; step: how far in one stride at v; down: for how much of it a foot is on the ground; lift: how high it
// comes, in metres; toe: how far the toes point down as it lands; wide: how far apart the feet are set; roll, bob: of the hips
const HOW = {
  wary: { H: -0.12, step: v => 0.62 + 0.36 * v, down: 0.62, lift: 0.13, toe: 0.35, wide: 0.1, roll: 0.03, bob: 0.015, lean: 0.52 },
  stilts: { H: -0.03, step: v => 1.35 + 0.5 * v, down: 0.6, lift: 0.27, toe: 0, wide: 0.09, roll: 0.075, bob: 0.02, lean: 0.05 },
  march: { H: -0.015, step: () => 1.5, down: 0.55, lift: 0.3, toe: -0.15, wide: 0.01, roll: 0.02, bob: 0.03, lean: -0.05 },
  glide: { H: -0.02, step: () => 0.6, down: 0.66, lift: 0.025, toe: 0, wide: 0, roll: 0, bob: 0, lean: 0.02 },
  bearer: { H: -0.075, step: v => 0.7 + 0.25 * v, down: 0.64, lift: 0.07, toe: 0.12, wide: 0.03, roll: 0.015, bob: 0, lean: -0.06 },
}; // prettier-ignore

export class Gait {
  constructor(id) {
    this.id = id;
    this.k = 0; // how much of it there is
    this.ph = 0;
    this.name = null;
  }
  // Called with the pose as it is so far, before hands are put on anything. M: Moves; p: the person; v: metres a second.
  bend(M, a, p, v, dt, t, out, o, PART) {
    if (p.gait && HOW[p.gait]) this.name = p.gait;
    const { name } = this,
      high = name === 'stilts',
      goes = v > 0.18,
      on = !!p.gait && !p.down && (high || goes);
    this.k += ((on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * (high ? 30 : 5)));
    if (this.k > 0.01) this.#legs(M, a, p, v, dt, t, PART, out, o);
    if (p.signs !== undefined && !p.down && !goes) signs(M, a, p.signs, t, out, o);
    if (p.strikes !== undefined && !p.down && !goes) strikes(M, a, p.strikes, out, o, PART);
  }
  #legs(M, a, p, v, dt, t, P, out, o) {
    const { name, k: w } = this,
      h = HOW[name],
      high = name === 'stilts',
      s = v / (p.tall ?? 1),
      go = clamp(s / 0.5),
      L = h.step(s),
      still = high ? 1 - go : 0;
    this.ph = (this.ph + (s * dt) / L + 0.42 * still * dt) % 1;
    const { ph } = this,
      beat = sin(ph * TURN),
      b = M.c.fill(0),
      set = (i, x, roll = 0, turn = 0) => {
        // about x (above 0 swings what hangs forward), outwards about z, and round about y
        const q = 3 + i * 4,
          [s1, c1, s2, c2, s3, c3] = [sin(x / 2), cos(x / 2), sin(roll / 2), cos(roll / 2), sin(turn / 2), cos(turn / 2)],
          [X, Y, Z, W] = [s1 * c2, s1 * s2 * -1, c1 * s2, c1 * c2];
        b[q] = c3 * X + s3 * Z;
        b[q + 1] = c3 * Y + s3 * W;
        b[q + 2] = c3 * Z - s3 * X;
        b[q + 3] = c3 * W - s3 * Y;
      }; // prettier-ignore
    b[0] = -beat * (high ? 0.07 : 0.02) * (h.roll ? 1 : 0); // over the foot that is down
    b[1] = h.H + h.bob * cos(ph * 2 * TURN) + (high ? UP : 0);
    b[2] = 0;
    const hip = 0.93 + b[1],
      low = SHIN + (high ? UP + ANKLE : 0);
    for (const k of [0, 1]) {
      const side = k ? 1 : -1,
        u = (ph + 0.5 * k) % 1,
        far = L * h.down * (go || 0.0001),
        air = u < h.down ? null : (u - h.down) / (1 - h.down),
        x = air === null ? far * (0.5 - u / h.down) : far * (-0.5 + ease(air)),
        up = air === null ? 0 : sin(PI * air ** 0.85) * h.lift * max(go, 0.3 * still),
        // the ankle comes up as the weight rolls forward over the toes, and on the march the heel is first
        roll = high
          ? 0
          : (air === null ? ease(clamp((u / h.down - 0.6) / 0.4)) : 1 - ease(clamp(air * 1.4))) * go,
        lands = air === null ? 1 - ease(clamp((u / h.down) * 4)) : ease(air),
        y = high ? up : ANKLE + up + 0.075 * roll + max(0, h.toe) * 0.1 * lands * go,
        d = hip - y,
        l = clamp(hypot(x, d), 0.3, (THIGH + low) * 0.998),
        to = atan2(x, d),
        q = acos(clamp((THIGH ** 2 + l * l - low * low) / (2 * THIGH * l), -1, 1)),
        r = acos(clamp((low * low + l * l - THIGH ** 2) / (2 * low * l), -1, 1)),
        out = side * (h.wide + 0.5 * h.roll * beat * side) * (high ? 1 : 0.9);
      set(P.thighL + k, to + q, out);
      set(P.shinL + k, to - r, out * (high ? 1 : 0.2));
      set(
        P.footL + k,
        high ? to - r : -0.75 * roll - h.toe * lands * go + (name === 'march' && air !== null ? 0.25 : 0),
      );
    }
    const lean = h.lean,
      sway = h.roll * beat;
    set(P.hips, -lean * 0.45, sway, 0.09 * beat * go * (name === 'glide' ? 0 : 1));
    set(P.chest, -lean, -sway * 0.7, -0.1 * beat * go * (name === 'glide' || name === 'bearer' ? 0 : 1));
    set(
      P.head,
      name === 'glide' ? -0.3 : name === 'bearer' ? -0.34 : name === 'march' ? 0.06 : high ? -0.12 : -0.05,
    );
    if (name === 'march')
      for (const k of [0, 1]) {
        const c = (k ? 1 : -1) * cos(ph * TURN) * 0.62 * go;
        set(P.armL + k, c + 0.02, (k ? 1 : -1) * 0.12);
        for (const i of [P.foreL, P.handL]) set(i + k, c + 0.22 + 0.25 * max(0, c), (k ? 1 : -1) * 0.04);
      }
    else if (high)
      for (const k of [0, 1]) {
        const side = k ? 1 : -1,
          wave = 0.12 * noise(this.id + k * 9, t * 0.7) + 0.13 * beat * side;
        set(P.armL + k, 0.2, side * (0.5 + wave));
        for (const i of [P.foreL, P.handL]) set(i + k, 0.75, side * (0.34 + wave));
      }
    else if (name === 'wary')
      for (const k of [0, 1]) {
        const side = k ? 1 : -1;
        set(P.armL + k, -0.12 + 0.12 * beat * side, side * 0.3);
        for (const i of [P.foreL, P.handL]) set(i + k, 0.95 + 0.1 * beat * side, side * 0.02);
      }
    if (name === 'wary') {
      // where they have come from; some of them nearly always look over the same shoulder
      const c = 5.2 + 2 * noise(this.id, 3),
        q = t / c + this.id * 0.618,
        u = q - floor(q),
        side = noise(this.id * 3.1, floor(q)) > -0.15 ? 1 : -1,
        turn = side * ease(clamp(u / 0.1)) * ease(clamp((0.36 - u) / 0.12)),
        q2 = 0.16 * noise(this.id + 5, t * 0.9);
      M.turn(b, [P.chest, P.armL, P.armR, P.foreL, P.foreR, P.handL, P.handR], turn * 0.5, 1);
      M.turn(b, [P.head], turn * 1.65 + q2, 1);
    }
    if (p.gait === undefined || w < 0.999) M.mix(a, b, w);
    else a.set(b);
    if (name === 'glide')
      for (const side of [0, 1]) M.reach(a, side, [side ? -0.07 : 0.07, 1.1 + 0.03 * side, -0.23 - 0.03 * side], [side ? 1 : -1, -0.6, 0.3], out, o, w); // prettier-ignore
    this.lean = 0;
  }
  // The poles they are strapped to, as something for held.js, once the pose is written; none for whoever is not on any.
  props(M, a, PART) {
    if (this.name !== 'stilts' || this.k < 0.5) return null;
    return [0, 1].map(k => {
      const q = 3 + (PART.shinL + k) * 4,
        [x, y, z, w] = [a[q], a[q + 1], a[q + 2], a[q + 3]],
        j = (PART.shinL + k) * 3;
      return {
        thing: 'stilt',
        open: 0,
        T: {
          X: [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
          Y: [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
          Z: [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
          at: [M.at[j], M.at[j + 1], M.at[j + 2]],
        },
      };
    });
  }
}
// Nothing is said aloud: two hands before the chest that go from one shape to the next, wait, and go on.
function signs(M, a, id, t, out, o) {
  const pace = 0.95 + 0.3 * noise(id, 2),
    q = t / pace + id * 0.37,
    u = ease(clamp((q - floor(q)) / 0.55)),
    at = (side, n) => {
      const h = i => noise(id * 1.7 + i * 5 + side * 3, n * 7.3);
      return [(side ? 1 : -1) * (0.11 + 0.13 * h(1)) + 0.05 * h(4), 1.24 + 0.17 * h(2), -0.36 - 0.1 * h(3)];
    };
  for (const side of [0, 1]) {
    const f = at(side, floor(q)),
      g = at(side, floor(q) + 1);
    M.reach(a, side, f.map((v, i) => v + (g[i] - v) * u), [side ? 1 : -1, -0.9, 0.1], out, o, 1); // prettier-ignore
  }
}
// The shield up before the chest, and the flat of the sword against it: 0 is the blow.
function strikes(M, a, u, out, o, P) {
  u -= floor(u);
  const back = u < 0.62 ? ease(u / 0.62) : 1 - ((u - 0.62) / 0.38) ** 2, // drawn slowly, comes down fast
    hit = Math.exp(-u * 16);
  M.turn(a, [P.chest, P.head], -0.07 * hit);
  M.reach(a, 0, [0.02, 1.13, -0.4 + 0.035 * hit], [-1, -0.5, 0.1], out, o, 1);
  M.reach(a, 1, [0.2 + 0.24 * back, 1.12 + 0.33 * back, -0.42 + 0.24 * back], [0.9, -0.7, 0.4], out, o, 1);
  M.along(a, P.handR, [-0.75 + 0.55 * back, 0.35 + 0.8 * back, -0.35]);
}
