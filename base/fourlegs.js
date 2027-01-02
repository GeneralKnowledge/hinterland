// How animals on four legs go and what they do with their bodies, worked out each moment for the bones of rig.js.
// Four rules everything follows:
//   1. A foot that is down stays where it is, on the ground as it is there; the body goes past over it. Nothing slides.
//   2. How often and how long somebody steps follows from their size and speed (Alexander: a step is so many leg lengths at so much of v*v/(g*leg)), and a walk
//      becomes a trot and a gallop by itself. Which foot follows which is the kind's own (`goes`).
//   3. A leg folds as its joints let it: thigh and shank keep in step as the tendons make them, the wrist folds only while the foot is in the air, the blade swings.
//   4. Nothing starts or stops at once: whatever is asked for is only ever approached, faster by a small animal than by a big one.
// What an animal is doing is a few key poses in doings.js, laid over all this.
import { AT, COUNT } from './rig.js';
import { doing } from './doings.js';

const { sin, cos, atan2, hypot, min, max, abs, sqrt, floor, exp, acos, sign, PI } = Math,
  TAU = 2 * PI,
  G = 9.81,
  wrap = a => a - TAU * Math.round(a / TAU),
  lerp = (a, b, t) => a + (b - a) * t,
  cap = (v, a, b) => max(a, min(b, v)),
  soft = (a, b, x) => { const t = cap((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, // prettier-ignore
  frac = v => v - floor(v);

// ---- turning things. q = [x, y, z, w]
const qx = a => [sin(a / 2), 0, 0, cos(a / 2)],
  qy = a => [0, sin(a / 2), 0, cos(a / 2)],
  qz = a => [0, 0, sin(a / 2), cos(a / 2)],
  mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], // prettier-ignore
  turned = (q, v) => {
    const [x, y, z, w] = q,
      a = 2 * (y * v[2] - z * v[1]),
      b = 2 * (z * v[0] - x * v[2]),
      c = 2 * (x * v[1] - y * v[0]);
    return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a];
  },
  add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  // turning upright-plane vectors [y, z] by an angle about x
  R = (a, y, z) => [y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)];

// What is worked out once for each kind: the parts of each leg as they stand.
export function measured(rig) {
  const { J } = rig,
    v = (a, b) => [J[b][1] - J[a][1], J[b][2] - J[a][2]],
    H = rig.H,
    leg = J.thigh0[1],
    m = {
      H,
      leg,
      fore: { hip: J.blade0, blade: v('blade0', 'arm0'), a: v('arm0', 'fore0'), b: v('fore0', 'cannon0'), c: v('cannon0', 'hoof0'), t: v('hoof0', 'tipF0'), X: J.tipF0[0], Z: J.tipF0[2], x: ['blade0', 'arm0', 'fore0', 'cannon0', 'hoof0'].map(b => J[b][0]) }, // prettier-ignore
      hind: { hip: J.thigh0, a: v('thigh0', 'shin0'), b: v('shin0', 'shank0'), c: v('shank0', 'toe0'), t: v('toe0', 'tipH0'), X: J.tipH0[0], Z: J.tipH0[2], x: ['thigh0', 'shin0', 'shank0', 'toe0'].map(b => J[b][0]) }, // prettier-ignore
    };
  // how far the neck goes down until the nose is at the ground; what is missing then, the chest has to give
  const n = J.neck,
    nose = a => {
      const [q1, q2, q3] = bends(a, rig),
        A = R(q1, J.nape[1] - n[1], J.nape[2] - n[2]),
        B = R(q2, J.head[1] - J.nape[1], J.head[2] - J.nape[2]),
        C = R(q3, rig.nose[1] - J.head[1], rig.nose[2] - J.head[2]);
      return n[1] + A[0] + B[0] + C[0];
    };
  let lo = 0,
    hi = 1.45 * (1 - (rig.goes.stiff ?? 0)); // a short thick neck does not fold: more is left to the forelegs
  for (let i = 0; i < 24; i++) nose((lo + hi) / 2) > 0.012 * H ? (lo = (lo + hi) / 2) : (hi = (lo + hi) / 2);
  m.down = hi;
  m.stoop = max(0, nose(hi) - 0.012 * H);
  return m;
}
// neck, nape and face when the head is lowered so far: with hooves the face ends nearly upright, as it does when something grazes; with paws the neck is short, so
// they reach forward with the muzzle and go down in front for the rest
const bends = (a, { dip, like }) => like === 'hoof' ? [-a * 1.22, -a * 1.62, -min(a * 0.95, 1.22 - dip)] : [-a * 1.0, -a * 1.2, -min(a * 0.62, 0.95 - dip)]; // prettier-ignore

// No two of a kind go alike: how long the steps are, how high the feet come, how much hips and shoulders swing and the head nods, how the head and tail are carried,
// how quick they are about anything. From the animal's own number, so that it is known again by it; most are near the middle. Never so much that a kind no longer is itself.
export function manner(K, seed = 0.5) {
  const u = n => frac(sin((seed + 0.31) * 91.7 * n + n * 47.3) * 9173.31),
    d = n => u(n) + u(n + 11) + u(n + 23) - 1.5; // -1.5 to 1.5, mostly within 0.5
  return {
    K: { ...K, lift: K.lift * (1 + 0.28 * d(1)), nods: K.nods * (1 + 0.6 * d(2)), sway: K.sway * (1 + 0.5 * d(3)), bend: K.bend * (1 + 0.22 * d(4)), lag: K.lag + 0.022 * d(5), line: K.line * (1 - 0.2 * abs(d(6))), swish: (K.swish ?? 0.3) * (1 + 0.7 * d(7)), crouch: K.crouch * (1 + 0.3 * d(8)) }, // prettier-ignore
    long: 1 + 0.09 * d(9), // its steps
    tempo: 1 + 0.16 * d(10),
    neck: 0.11 * d(12),
    head: 0.1 * d(13),
    tail: 0.16 * d(14),
    toes: 0.05 * d(15), // how wide it stands
  };
}

const LEGS = [
  ['fore', 0],
  ['fore', 1],
  ['hind', 0],
  ['hind', 1],
]; // right fore, left fore, right hind, left hind
const FLY = 0.1; // of a second between two moments at most, or everything begins anew

export class Gait {
  // rig: from quadrupeds.js. h(x, z): how high the ground is
  constructor(rig, h) {
    this.rig = rig;
    this.m = measured(rig);
    this.h = h;
    this.Q = Array.from({ length: COUNT }, () => [0, 0, 0, 1]);
    this.P = Array.from({ length: COUNT }, () => [0, 0, 0]);
    this.grow = new Float32Array(COUNT).fill(1);
  }
  #begin(o, t) {
    this.yaw = o.yaw;
    const S = { own: manner(this.rig.goes, o.seed), t, x: o.x, z: o.z, yaw: o.yaw, y: o.y, face: o.yaw, vface: 0, vtip: 0, v: o.v ?? 0, turn: 0, ph: o.seed ?? 0, low: o.low ?? 0, vlow: 0, look: o.look ?? 0, vlook: 0, deep: 0, lie: o.lie ?? 0, tip: o.tip ?? 0, tail: o.tail ?? 0, ground: null, adj: 0, run: 0, trot: 0, walk: 1, off: [0.72, 0.22, 0.5, 0], swish: 0, act: null, bend: 0, speed: 0, ears: [0, 0], push: 0, wasY: o.y }; // prettier-ignore
    S.feet = LEGS.map(([part, i]) => {
      const m = this.m[part],
        [x, z] = this.#out(o, (i ? -1 : 1) * m.X, m.Z);
      return {
        x,
        z,
        y: this.#at(x, z, o),
        up: 0,
        t: 1,
        fx: x,
        fz: z,
        fy: 0,
        p: 0,
        tip: 0,
        down: true,
        load: 1,
        first: 1,
      };
    });
    return S;
  }
  // a place beside the animal, out in the world
  #out(o, x, z) {
    const c = cos(this.yaw),
      s = sin(this.yaw),
      k = o.size ?? 1;
    return [o.x + (c * x + s * z) * k, o.z + (-s * x + c * z) * k];
  }
  // the ground there; where the animal stands on something the ground knows nothing of (a ledge, a floor), that
  #at(x, z, o) {
    const g = this.h(x, z),
      far = 0.5 * this.m.leg * (o.size ?? 1) + 0.7 * hypot(x - o.x, z - o.z);
    return lerp(g, o.y, cap(abs(g - o.y) / far - 1, 0, 1)); // from the one to the other little by little, or it would jump on a steep bank
  }
  // o: as Bodies.draw has it. t: the time in seconds. Leaves in Q and P how each bone is turned and where it is, measured from (o.x, o.y, o.z), at its own size.
  pose(o, t, known) {
    let S = known;
    if (!S || t - S.t > 0.6 || t < S.t || hypot(o.x - S.x, o.z - S.z) > 2.5 + 0.4 * (o.v ?? 0))
      S = this.#begin(o, t);
    const { rig, m, Q, P } = this,
      { J } = rig,
      { own } = S,
      { K } = own,
      { H, leg } = m,
      size = o.size ?? 1,
      dt = min(FLY, t - S.t),
      // everything a small one does is quicker
      quick = min(2.2, 1 / sqrt(H * size)) * own.tempo,
      near = (k, to, f) => (S[k] += (to - S[k]) * (1 - exp(-dt * f * quick))),
      spring = (k, to, w) => {
        const f = w * quick,
          v = 'v' + k,
          n = max(1, Math.ceil(dt * f * 2));
        for (let i = 0; i < n; i++) {
          S[v] += ((to - S[k]) * f * f - 2 * f * S[v]) * (dt / n);
          S[k] += S[v] * (dt / n);
        }
      };
    if (dt > 0) {
      const v = o.v ?? 0,
        turn = wrap(o.yaw - S.yaw) / dt;
      S.push += ((v - S.v) / max(dt, 0.004) - S.push) * (1 - exp(-dt * 5));
      S.v += (v - S.v) * (1 - exp(-dt * 12));
      S.turn += (cap(turn, -4, 4) - S.turn) * (1 - exp(-dt * 6));
      // a body has weight: told to face another way at once, it swings round
      S.vface += (cap(turn * 0.6 + S.turn * 0.4 + 9 * wrap(o.yaw - S.face), -7 * quick, 7 * quick) - S.vface) * (1 - exp(-dt * 13)); // prettier-ignore
      S.face = wrap(S.face + S.vface * dt);
      // and it does not go up a step in one moment
      for (const i of [0, 1])
        if (S.ground) for (const l of [S.ground, S.soon]) l[i] -= cap((o.y - S.y) / size, -0.3 * H, 0.3 * H);
    }
    this.yaw = S.face;
    const fall = o.fall ?? 0,
      dead = abs(fall),
      act = doing(o, S, t, dt, rig, m), // what it is at, as far as that is a pose of its own
      A = act.pose,
      v = S.v / size;
    spring('low', fall ? 0.35 : (o.low ?? 0), 4.2);
    spring('look', (o.look ?? 0) * (1 - dead) + A.look, 5);
    const down = S.low + A.low; // its head, by whoever moves it and by what it is at
    near('lie', max(o.lie ?? 0, A.lie), 30);
    spring('tip', o.tip ?? 0, 9);
    near('tail', o.tail ?? 0, 9);
    S.x = o.x;
    S.z = o.z;
    S.yaw = o.yaw;
    S.y = o.y;
    S.t = t;

    // ---- how it goes at this speed
    const Fr = (v * v) / (G * leg),
      lie = S.lie,
      free = 1 - max(soft(0.15, 0.6, lie), dead > 0 ? 1 : 0), // the legs carry it
      goal = { run: soft(1.9, 3.1, Fr), trot: K.trot ? soft(0.42, 0.72, Fr) : 0 };
    if (K.gallop === 'bound') goal.run = soft(0.12, 0.5, Fr);
    const e = 1 - exp(-dt * 7);
    S.run += (goal.run - S.run) * e;
    S.trot += (goal.trot - S.trot) * e;
    const run = S.run,
      trot = S.trot * (1 - run),
      walk = 1 - max(run, S.trot),
      fast = soft(5, 14, Fr),
      going = max(v, abs(S.turn) * leg * 0.55),
      f2 = max(Fr, (going * going) / (G * leg), 0.004),
      stride = (Fr > 2.6 ? 2.05 * f2 ** 0.42 : 2.4 * f2 ** 0.34) * leg * own.long, // metres from one print of a foot to the next
      rate = going > 0.03 ? min(going / stride, 5.5) : 0,
      reach = (K.reach ?? 1.05) * leg,
      duty = min(cap(0.52 * f2 ** -0.14, 0.2, 0.74), reach / stride) * lerp(1, 0.96, run); // for how much of a stride a foot is down
    // when each foot comes down, in strides: right fore, left fore, right hind, left hind
    const bound = K.gallop === 'bound',
      rotary = K.gallop === 'rotary' ? 1 : K.gallop === 'both' ? fast : 0,
      lag = K.lag,
      w = [0.5 + lag, lag, 0.5, 0],
      g = bound ? [0.46, 0.4, 0.03, 0] : [lerp(0.5, 0.4, rotary), lerp(0.36, 0.52, rotary), lerp(0.14, 0.1, rotary), 0], // prettier-ignore
      T = [1, 0.5, 0.5, 0];
    for (let i = 0; i < 4; i++) {
      const to = lerp(lerp(w[i], T[i], S.trot), g[i], run);
      S.off[i] += (to - S.off[i]) * (1 - exp(-dt * 6));
    }
    S.ph += dt * rate;
    const ph = S.ph;

    // ---- feet
    const c = cos(S.face),
      s = sin(S.face),
      k = size,
      stand = rate === 0,
      swing = rate ? cap((1 - duty) / rate, 0.09, 0.7) : 0.34 * sqrt(leg * size) + 0.06,
      hold = rate ? duty / rate : 0,
      ahead = (duty * stride) / 2; // how far in front of its place a foot comes down
    let airborne = 0,
      worst = 0,
      who = -1;
    const home = i => {
      const [part, side] = LEGS[i],
        q = m[part],
        A1 = A.feet[i],
        // one foreleg stands forward of the other to let the head down
        graze = part === 'fore' ? soft(0.55, 1, down) * (1 - min(1, going * 2)) * (side === (((o.seed ?? 0) * 7) % 1 > 0.5 ? 1 : 0) ? -0.17 : 0.07) * H : 0, // prettier-ignore
        wide = (side ? -1 : 1) * (q.X * (1 + own.toes) * (1 - K.line * 0.75 * max(trot * 0.8, run * (bound && part === 'hind' ? -0.4 : 1))) + (part === 'fore' ? soft(0.7, 1, down) * (m.stoop * 0.22 + S.deep * 0.45 * H) : 0)); // prettier-ignore
      return [wide + A1[0] * H, q.Z + graze + A1[2] * H];
    };
    S.trod = 0; // which feet have just come down (1, 2, 4, 8) or just pushed off (16 to 128)
    for (let i = 0; i < 4; i++) {
      const f = S.feet[i],
        p = frac(ph - S.off[i]);
      f.p = p;
      if (f.down) {
        const [hx, hz] = home(i),
          [wx, wz] = this.#out(o, hx, hz),
          far = hypot(wx - f.x, wz - f.z);
        if (free > 0.5 && !stand && p > duty && p < duty + 0.6 * (1 - duty)) lift(f);
        // it is left behind: whatever its turn, it must come along
        else if (free > 0.5 && far > (0.62 * reach + ahead * 0.5) * k) lift(f);
        else if (stand && far > worst) ((worst = far), (who = i));
      }
      if (!f.down) airborne++;
    }
    // standing, a foot that is out of its place is set right, one after the other
    if (stand && who >= 0 && !airborne && worst > (act.still ? 0.03 : 0.06) * H * k && free > 0.5 && !act.held) lift(S.feet[who]); // prettier-ignore
    const high = K.lift * (1 + A.step) * (1 + 0.5 * trot + 1.3 * run) * H * k;
    for (let i = 0; i < 4; i++) {
      const f = S.feet[i];
      if (f.down) {
        f.load += (1 - f.load) * (1 - exp(-dt * 14));
        f.up = 0;
        if (free < 0.5) {
          // lying or fallen, the feet go with it
          const [hx, hz] = home(i),
            [wx, wz] = this.#out(o, hx, hz);
          const e2 = 1 - exp(-dt * 6);
          f.x += (wx - f.x) * e2;
          f.z += (wz - f.z) * e2;
          f.y += (this.#at(f.x, f.z, o) - f.y) * e2;
        }
        continue;
      }
      f.load *= exp(-dt * 20);
      const was = f.t;
      // while it goes, the foot comes down when its turn comes round
      f.t = !stand && f.p > duty ? max(was, min(1, max((f.p - duty) / (1 - duty), was + (dt / swing) * 0.5))) : was + dt / swing; // prettier-ignore
      const left = max(0, 1 - f.t) * swing,
        [hx, hz] = home(i),
        yaw = S.turn * (left + hold / 2),
        cc = cos(yaw),
        ss = sin(yaw),
        X = cc * hx + ss * hz,
        Z = -ss * hx + cc * hz,
        px =
          o.x - s * S.v * left + (c * X + s * (Z - (stand ? 0 : ahead) * min(1, v / max(0.05, going)))) * k,
        pz =
          o.z - c * S.v * left + (-s * X + c * (Z - (stand ? 0 : ahead) * min(1, v / max(0.05, going)))) * k;
      if (f.t >= 1) {
        Object.assign(f, { down: true, t: 1, up: 0 });
        S.trod |= 1 << i;
        f.y = this.#at(f.x, f.z, o);
        continue;
      }
      // towards where it will come down, so that it is there in time however that place moves
      const e1 = f.t * f.t * (3 - 2 * f.t),
        e0 = was * was * (3 - 2 * was),
        part = e0 >= 1 ? 1 : (e1 - e0) / (1 - e0);
      f.x += (px - f.x) * part;
      f.z += (pz - f.z) * part;
      f.fy ??= f.y;
      const to = this.#at(px, pz, o),
        base = lerp(f.fy, to, e1);
      // soon high, and set down gently
      f.up = high * (LEGS[i][0] === 'fore' ? 1 : 0.85) * sin(PI * min(1, f.t ** 0.8)) ** 1.15 * (stand ? 0.6 : 1) + max(0, to - f.fy) * 0.35 * sin(PI * f.t); // prettier-ignore
      f.y = base;
    }
    function lift(f) {
      S.trod |= 16 << S.feet.indexOf(f);
      Object.assign(f, { down: false, t: 0, fx: f.x, fz: f.z, fy: f.y });
    }

    // ---- the ground under it, before and behind
    const under = z => {
      const [x, zz] = this.#out(o, 0, z);
      return (this.#at(x, zz, o) - o.y) / k;
    };
    const gF = under(m.fore.Z),
      gH = under(m.hind.Z);
    if (!S.ground) ((S.ground = [gF, gH]), (S.soon = [gF, gH]));
    const eg = 1 - exp(-dt * (16 + (6 * abs(v)) / sqrt(H)));
    [gF, gH].forEach((g, i) => {
      S.soon[i] += (g - S.soon[i]) * eg;
      S.ground[i] += (S.soon[i] - S.ground[i]) * eg;
    });

    // ---- up and down, and how the back bends
    const D = duty / 2,
      cyc = (off, n = 1) => cos(TAU * n * (ph - off)),
      a = min(1, going / (0.5 * sqrt(leg))),
      still = 1 - min(1, a * 1.3),
      breath = sin(t * own.tempo * (2.2 + 3 * run) * quick + (o.seed ?? 0) * 9),
      // walking it is highest over a leg that stands straight; trotting it is lowest there, for the legs give like springs
      bobF = H * (0.010 * walk * a * cyc(S.off[1] + D, 2) - 0.022 * trot * cyc(S.off[1] + D, 2) - 0.055 * run * cyc((S.off[0] + S.off[1]) / 2 + D)), // prettier-ignore
      bobH = H * (0.012 * walk * a * cyc(D, 2) - 0.022 * trot * cyc(D, 2) - 0.055 * run * cyc((S.off[2] + S.off[3]) / 2 + D)), // prettier-ignore
      gathered = cyc(lerp(0.93, 0.95, rotary)), // hind feet far forward under it
      flex = run * K.bend * (gathered * 0.95 + 0.1) * lerp(0.75, 1, fast),
      crouch = K.crouch * H * (run * 0.8 + 0.25 * trot),
      hop = (o.hop ?? 0) / k + run * max(0, -cyc((S.off[0] + S.off[1]) / 2 + D * 1.0 - 0.02)) * 0.03 * H,
      lift0 = down > 0 ? soft(0.6, 1, down) * (m.stoop * 1.05 + S.deep * H) : 0,
      // front down first, then the hindquarters; dogs and cats sit down first
      [lf, lh] =
        K.ways === 'sits' ? [soft(0.35, 1, lie), soft(0, 0.7, lie)] : [soft(0, 0.7, lie), soft(0.3, 1, lie)],
      downF = lf * (rig.keel.chest - (K.ways === 'sits' ? 0.02 : 0.045) * H) * 0.99,
      downH = lh * (rig.keel.belly + (K.ways === 'sits' ? -0.03 : 0.05) * H) * 0.99;
    let yF = S.ground[0] + bobF - crouch - downF - lift0 + A.chest * H,
      yH = S.ground[1] + bobH - crouch - downH + A.rump * H,
      push = cap(S.push / 12, -0.12, 0.12) * run;
    // On a steep bank it does not lie along the slope: the legs on the upper side fold, those on the lower side stand straight, and the back stays more level.
    // Letting its chest down to drink, it gives a little behind as well.
    const Sz = m.hind.Z - m.fore.Z,
      steep = atan2(S.ground[0] - S.ground[1], Sz),
      eased = sign(steep) * (0.16 + max(0, abs(steep) - 0.16) * 0.4),
      give =
        abs(steep) > 0.16
          ? min(abs(Math.tan(steep) - Math.tan(eased)) * Sz, 0.27 * leg) * free * (1 - 0.5 * run)
          : 0;
    if (steep < 0) yH -= give;
    else yF -= give * 0.7;
    yH -= min(lift0 * 0.35, max(0, 0.3 * leg - give)) * free;
    const tip = S.tip,
      pitch = atan2(yF - yH, Sz) + push, // nose up
      sway = K.sway * a * (walk + 0.35 * trot),
      rollH = -sway * 0.8 * cyc(D) + A.roll,
      rollF = sway * 0.7 * cyc(S.off[1] + D) + A.roll,
      yawH = sway * cyc(0.0) + A.wag,
      yawF = -sway * cyc(0.05) - A.wag * 0.4,
      wag = o.wag ?? 0,
      lean = (o.bank ?? 0) - cap(S.turn * S.v * 0.02, -0.2, 0.2),
      // bending round a corner
      curve = cap(S.turn * lerp(0.22, 0.1, run), -0.32, 0.32),
      side =
        (((o.seed ?? 0) * 13) % 1 > 0.5 ? 1 : -1) * soft(0.55, 1, lie) * (K.ways === 'sits' ? 0.12 : 0.2),
      base = mul(mul(qy(wag), qz(lean)), qx(pitch));
    S.bend += (curve - S.bend) * (1 - exp(-dt * 6));
    // the root is the loin; everything else hangs on it
    const zM = (J.loin[2] - m.fore.Z) / Sz,
      set = (b, q, p) => ((Q[AT[b]] = q), (P[AT[b]] = p)),
      child = (b, of, q) => set(b, q, add(P[AT[of]], turned(Q[AT[of]], sub(J[b], J[of])))),
      arch = flex + A.arch;
    set('loin', mul(base, qx(tip)), [
      A.x * H,
      J.loin[1] + lerp(yF, yH, zM) + arch * 0.09 * H + hop,
      J.loin[2] + A.z * H,
    ]);
    child(
      'pelvis',
      'loin',
      mul(mul(Q[AT.loin], qy(yawH - S.bend)), mul(qz(rollH + side), qx(arch * 0.95 + A.hips))),
    );
    child('chest', 'loin', mul(mul(Q[AT.loin], qy(yawF + S.bend)), mul(qz(rollF + side * 0.3), qx(-arch * 0.55 + A.front)))); // prettier-ignore
    if (tip) {
      // it stands up about its hips, over its hind feet
      const hip = add(P[AT.pelvis], turned(Q[AT.pelvis], sub([0, J.thigh0[1], J.thigh0[2]], J.pelvis))),
        up = min(1, abs(tip)),
        d = [0, J.thigh0[1] + yH + up * 0.06 * H + hop - hip[1], J.thigh0[2] - hip[2] - up * 0.1 * H];
      for (const b of ['loin', 'pelvis', 'chest']) P[AT[b]] = add(P[AT[b]], d);
    }
    this.grow[AT.chest] = 1 + 0.008 * breath * (1 + 1.5 * run) * (dead > 0.9 ? 0 : 1);
    this.grow[AT.loin] = 1 + 0.013 * breath * (1 + 1.5 * run) * (dead > 0.9 ? 0 : 1);

    // ---- neck and head
    const q0 = Q[AT.chest],
      flat = mul(qy(wag + yawF * 0.3 + S.bend), qz(lean * 0.3)),
      low = max(-0.45, down),
      // at a gallop the neck reaches forward and gives against the body, at a walk it goes along with it
      nod = K.nods * a * (walk * cyc(S.off[1] + D + 0.1, 2) + run * 1.7 * cyc(S.off[1] + D * 0.4)) * (1 - 0.6 * max(0, low)), // prettier-ignore
      reachF = run * 0.3 * (1 + 0.5 * (K.ways === 'sits')) * (1 - max(0, low)) + trot * 0.05,
      // held up; let down; it corrects itself until the lips are where they should be
      B = bends(m.down * max(0, low) * (1 + S.adj), rig),
      up = min(0, low), // thrown up, to roar or to look
      look = S.look,
      share = tip * 0.25 + pitch * 0.35 * (1 - max(0, low)),
      lies = lie * (1 - max(0, low)) * 0.12,
      n1 =
        B[0] - reachF + nod + up * -0.35 + share + lies + own.neck * (1 - max(0, low)) + A.neck - dead * 0.5,
      n2 = B[1] - reachF * 1.15 + nod * 0.6 + up * -0.75 + share * 0.6 + A.nape - dead * 0.35,
      n3 =
        B[2] + reachF * 0.25 - nod * 0.35 + up * -1.25 + own.head * (1 - max(0, low)) + A.head + dead * 0.1,
      still3 = 0.012 * sin(t * 0.9 + (o.seed ?? 0) * 40) * still;
    child('neck', 'chest', mul(mul(flat, qy(look * 0.22)), qx(n1)));
    child('nape', 'neck', mul(mul(flat, qy(look * 0.55 + still3 * 2)), qx(n2 + still3)));
    child(
      'head',
      'nape',
      mul(mul(mul(flat, qy(look + still3 * 3)), qx(n3)), qz(A.tilt + 0.1 * look * (1 - max(0, low)))),
    );
    // lips on the ground, or on the water where o.water says how high that is
    if (low > 0.6 && dt > 0 && !dead) {
      const nose = add(P[AT.head], turned(Q[AT.head], sub(rig.nose, J.head))),
        [x, z] = this.#out(o, nose[0], nose[2]),
        want = ((o.water ?? this.#at(x, z, o)) - o.y) / k + 0.012 * H,
        off = (nose[1] - want) * soft(0.6, 0.98, low);
      S.adj = cap(S.adj + (off / H) * dt * 2.4, -0.85, 0.1);
      // lower still: it does not curl its neck under itself but sinks between its forelegs
      S.deep = cap(S.deep + (S.adj > 0.09 || off < 0 ? (off / H) * dt * 2 : 0), 0, 0.2);
    } else ((S.adj *= exp(-dt * 1.5)), (S.deep *= exp(-dt * 2.5)));
    const jaw = max(o.jaw ?? 0, A.jaw);
    child('jaw', 'head', mul(Q[AT.head], qx(-jaw * (rig.open ?? 0.55))));
    child('snout', 'head', Q[AT.head]);
    // ---- ears: back at a run, each for itself otherwise
    for (const i of [0, 1]) {
      const s1 = i ? -1 : 1,
        n = t * 0.7 + (o.seed ?? 0) * 31 + i * 5.3,
        flick = (sin(n) + sin(n * 1.71 + 2) > 1.55 ? sin(t * 19) * 0.35 : 0) * still,
        to = sin(n * 0.43 + i * 2) * 0.4 * still * (1 - dead);
      S.ears[i] += (to + flick - S.ears[i]) * (1 - exp(-dt * 12));
      child('ear' + i, 'head', mul(Q[AT.head], mul(qy(s1 * (S.ears[i] + A.ears * 0.4 - run * 0.5)), qx(run * 0.55 + A.back + 0.5 * dead)))); // prettier-ignore
    }
    // ---- tail: each part follows the one before it
    const wind =
        still * (1 - dead) * sin(t * 1.9 + (o.seed ?? 0) * 21) * (K.swish ?? 0.3) +
        0.22 * sway * 4 * cyc(0.25),
      [t0, t1] = K.tail ?? [0, 0.6],
      raise = own.tail * (K.hangs ? 0.35 : 1) + lerp(t0, t1, S.tail) + run * (K.streams ?? 0.7) + A.tail;
    const wave = (n, l) => 0.12 * run * sin(TAU * (ph - 0.1 * n)) * l;
    if (K.hangs && dt > 0) {
      // long hair on a thin root: every part swings like something hung from the one above it, late and a little too far, by what the body does; and now and then it is
      // flung at a fly, to one side and back
      const T = (S.hang ??= [0, 1, 2].map(() => [0, 0, 0, 0])), // aside, how fast, behind, how fast
        n = t * 0.45 + (o.seed ?? 0) * 57,
        fly = soft(1.25, 1.6, sin(n) + sin(n * 1.618 + 1)) * (1 - run) * (1 - dead) * sin(t * 5.2) * 0.5,
        steps = max(1, Math.ceil(dt * 30)),
        h = dt / steps;
      for (let r = 0; r < steps; r++)
        for (const [i, q] of T.entries()) {
          const w = (6.2 - i * 0.7) * quick,
            up = i
              ? T[i - 1]
              : [
                  (wind + A.sweep + fly) * 1.25 - S.turn * 0.22,
                  0,
                  cap(-S.push * 0.025, -0.25, 0.25) + wave(1, 1.3),
                  0,
                ];
          for (const j of [0, 2]) {
            q[j + 1] += ((up[j] - q[j]) * w * w - 0.55 * w * q[j + 1]) * h;
            q[j] = cap(q[j] + q[j + 1] * h, -1.1, 1.1);
          }
        }
    }
    if (K.hangs) {
      const T = S.hang ?? [0, 0, 0].map(() => [0, 0, 0, 0]),
        fall = raise * (K.curl ?? -0.2);
      // aside is round the way it goes at its root, so that it swings out to the side also when it hangs straight down
      child(
        'tail',
        'pelvis',
        mul(mul(mul(Q[AT.pelvis], qx(-(arch * 0.7) - tip * 0.6)), qz(T[0][0] * 0.6)), qx(-raise + T[0][2])),
      );
      child('tail2', 'tail', mul(mul(Q[AT.tail], qz(T[1][0] * 0.55)), qx(-fall + T[1][2] * 0.7)));
      child('tail3', 'tail2', mul(mul(Q[AT.tail2], qz(T[2][0] * 0.6)), qx(-fall + T[2][2] * 0.8)));
    } else {
      S.swish += (wind - S.turn * 0.12 + A.sweep - S.swish) * (1 - exp(-dt * 5));
      S.swish2 = (S.swish2 ?? 0) + (S.swish - (S.swish2 ?? 0)) * (1 - exp(-dt * 6));
      S.swish3 = (S.swish3 ?? 0) + (S.swish2 - (S.swish3 ?? 0)) * (1 - exp(-dt * 6));
      // it hangs: what the hips do, it does not do with them
      child('tail', 'pelvis', mul(mul(mul(Q[AT.pelvis], qx(-(arch * 0.7) - tip * 0.6)), qy(S.swish)), qx(-raise + wave(1, 1)))); // prettier-ignore
      child(
        'tail2',
        'tail',
        mul(mul(Q[AT.tail], qy(S.swish2 * 0.9)), qx(-raise * (K.curl ?? 0.25) + wave(2, 1.3))),
      );
      child(
        'tail3',
        'tail2',
        mul(mul(Q[AT.tail2], qy(S.swish3 * 1.1)), qx(-raise * (K.curl ?? 0.25) + wave(3, 1.6))),
      );
    }

    // ---- legs
    for (let i = 0; i < 4; i++) {
      const [part, n] = LEGS[i],
        q = m[part],
        f = S.feet[i],
        fr = part === 'fore',
        s1 = n ? -1 : 1,
        own = A.feet[i];
      // where it stands, seen from the animal
      const dx = (f.x - o.x) / k,
        dz = (f.z - o.z) / k;
      let T0 = [c * dx - s * dz, (f.y + f.up - o.y) / k + own[1] * H, s * dx + c * dz];
      if (own[3])
        T0 = [lerp(T0[0], s1 * q.X + own[0] * H, own[3]), T0[1], lerp(T0[2], q.Z + own[2] * H, own[3])]; // held where the movement wants it, now
      if (hop) T0[1] += hop * soft(0.02, 0.2, hop / H) * 0.93;
      const from = fr ? 'chest' : 'pelvis',
        hipB = (fr ? 'blade' : 'thigh') + n;
      let hip = add(P[AT[from]], turned(Q[AT[from]], sub(J[hipB], J[from])));
      // rolling over its toe: how much the last joint is bent
      let roll, fold;
      const go = free * (1 - still);
      if (f.down) {
        const u = f.p / max(0.05, duty);
        roll = -go * soft(0.62, 1.05, u) * lerp(0.5, 0.75, max(trot, run)) * (1 - soft(1.05, 1.4, u)) + 0.16 * f.load * max(trot * 0.6, run) * sin(PI * cap(u, 0, 1)); // prettier-ignore
        fold = 0;
        f.tip = roll;
      } else {
        const u = f.t,
          bell = sin(PI * u ** 0.75);
        roll =
          lerp(f.tip, 0.1, soft(0, 0.95, u)) -
          bell * (fr ? 1.15 : 0.95) * (stand ? 0.45 : lerp(0.75, 1, max(trot, run)));
        fold = bell ** 1.2 * (fr ? lerp(0.85, 1.55, max(trot * 0.6, run)) : 0) * (stand ? 0.6 : 1) * (rig.like === 'hoof' ? 1 : 0.85); // prettier-ignore
      }
      roll += own[4] ?? 0;
      fold += own[5] ?? 0;
      const slope = f.down && free > 0.5 ? cap(atan2(S.ground[0] - S.ground[1], Sz), -0.5, 0.5) * 0.8 : 0,
        flatFoot = rig.like === 'sole';
      // the leg's own plane leans to where the foot is
      const plan = (th, sh) => {
        // th: how far the blade has swung. sh: this much more on tiptoe
        const rr = roll + slope - sh,
          H1 = fr ? add(hip, [0, ...R(th, ...q.blade)]) : hip;
        let e, t1;
        if (flatFoot) {
          // the whole foot is down: wrist or heel is what the leg reaches for
          const u = R(rr, -(q.c[0] + q.t[0]), -(q.c[1] + q.t[1]));
          t1 = [T0[0], T0[1] + u[0] + (J[(fr ? 'tipF' : 'tipH') + n][1]), T0[2] + u[1]]; // prettier-ignore
          e = q.b;
        } else {
          const u = R(rr, -q.t[0], -q.t[1]);
          t1 = [T0[0], T0[1] + u[0] + J[(fr ? 'tipF' : 'tipH') + n][1], T0[2] + u[1]];
          if (fr) {
            const w1 = R(-fold, ...q.c);
            e = [q.b[0] + w1[0], q.b[1] + w1[1]];
          } else e = q.b;
        }
        // thigh and shank turn together, so for the sum they are one
        const a1 = fr || flatFoot ? q.a : [q.a[0] + q.c[0], q.a[1] + q.c[1]],
          x0 = s1 * (q.X - q.x[fr ? 1 : 0]),
          ddx = t1[0] - H1[0] - x0,
          ddy = t1[1] - H1[1],
          ddz = t1[2] - H1[2],
          tilt = Math.atan((-ddx * ddy) / (ddy * ddy + 0.01 * H * H)), // it may be lifted above the hip, too
          y = hypot(ddx, ddy) * (ddy > 0 ? 1 : -1),
          la = hypot(...a1),
          lb = hypot(...e),
          d = hypot(y, ddz);
        return { rr, H1, e, a1, t1, tilt, y, z: ddz, la, lb, d, th };
      };
      let th = 0;
      if (fr)
        th =
          cap(0.42 * atan2(-(T0[2] - hip[2] - (q.Z - q.hip[2])), leg * 0.8), -0.38, 0.38) -
          pitch * 0.2 +
          (own[6] ?? 0);
      let L = plan(th, 0);
      const most = (L.la + L.lb) * 0.992;
      // too far to reach: up on its toes, and then the foot goes up with it
      if (L.d > most && f.down) L = plan(th, cap((L.d - most) / (0.09 * H), 0, 1.0));
      const l = cap(L.d, abs(L.la - L.lb) * 1.02 + 1e-5, L.la + L.lb - 1e-5),
        restA = atan2(L.a1[1], L.a1[0]),
        restB = atan2(L.e[1], L.e[0]),
        to = atan2(L.z, L.y),
        // which side it bends to is as it was made
        bow = sign(q.a[0] * (q.a[1] + q.b[1]) - q.a[1] * (q.a[0] + q.b[0])) || 1,
        A1 = acos(cap((L.la * L.la + l * l - L.lb * L.lb) / (2 * L.la * l), -1, 1)),
        fa = to - bow * A1,
        ta = wrap(fa - restA),
        ay = L.la * cos(fa),
        az = L.la * sin(fa),
        fb = atan2(L.z * (l / L.d) - az, L.y * (l / L.d) - ay),
        tb = wrap(fb - restB);
      // the angles as they stand on their feet, and as they lie
      let deg = fr ? [L.th, ta, tb, flatFoot ? L.rr : tb - fold, flatFoot ? L.rr * 0.3 : L.rr] : [ta, tb, flatFoot ? L.rr : ta, flatFoot ? L.rr * 0.3 : L.rr], // prettier-ignore
        lean1 = L.tilt;
      if (free < 1 || dead) {
        const paws = K.ways === 'sits',
          kk = fr ? (paws ? soft(0.5, 1, lie) : soft(0.12, 0.7, lie)) : soft(0.45, 1, lie),
          q1 = fr
            ? paws
              ? [0.0, -0.62, 1.22, 1.5, 1.55]
              : [-0.05, -0.5, 1.5, -1.45, -1.25]
            : [0.62, -0.72, 1.5, 1.5];
        deg = deg.map((v1, j) => lerp(v1, q1[j], kk));
        lean1 = lerp(lean1, (fr ? (paws ? 0.05 : 0.16) : paws ? 0.24 : 0.42) * s1, kk);
        if (dead) {
          // everything slack, no two legs quite alike
          const h1 = (((o.seed ?? 0) * 17 + i * 0.37) % 1) * 0.5 - 0.25,
            q2 = fr ? [0.05, 0.1 + h1, 0.35 + h1, 0.05 + h1, -0.35] : [0.0 - h1, 0.1, -0.1 - h1, -0.3];
          deg = deg.map((v1, j) => lerp(v1, q2[j], soft(0, 0.6, dead) * (1 - kk)));
          lean1 *= 1 - soft(0, 0.6, dead);
        }
      }
      if (tip > 0.05 && fr) {
        // forelegs that hang down while it stands on the others
        const kk = soft(0.15, 0.7, tip) * (1 - (own[3] ?? 0)),
          h1 = tip * 0.55,
          q1 = flatFoot
            ? [h1 * 0.4, h1 * 0.3, h1 * 0.55 + 0.25]
            : [h1 * 0.6, h1 + 0.1, h1 + 0.75, h1 - 0.45, h1 - 0.8];
        deg = deg.map((v1, j) => lerp(v1, flatFoot && j > 2 ? h1 * 0.4 - 0.7 : q1[j], kk));
        lean1 *= 1 - kk;
      }
      let across = 0;
      if (fr && o.reach && (o.reach[3] ?? 1) === s1) {
        // a paw raised, or struck out with
        const [fwd, over, kk] = o.reach,
          q1 = [0.25 * fwd, 0.55 * fwd, fwd, fwd + 0.1, fwd + 0.1];
        deg = deg.map((v1, j) => lerp(v1, q1[j], kk));
        lean1 *= 1 - kk;
        across = over * kk;
      }
      // the bones, one hanging on the other
      const names = fr ? FORE[n] : HIND[n],
        lay = mul(qy(wag), qz(lean1 + across));

      names.forEach((b, j) => {
        let q1 = j === 0 && fr ? mul(qy(wag), qx(deg[0])) : mul(lay, qx(deg[j]));
        if (j === 0 && fr) q1 = mul(mul(qy(wag), qz(rollF + lean)), qx(deg[0]));
        if (K.turnsIn && fr && j > 2) q1 = mul(q1, qy(s1 * K.turnsIn * (0.6 + 0.4 * walk) * free)); // a bear sets its forepaws down turned inwards
        set(
          b,
          q1,
          j ? add(P[AT[names[j - 1]]], turned(Q[AT[names[j - 1]]], sub(J[b], J[names[j - 1]]))) : hip,
        );
      });
    }

    // ---- dead, on its side; or on its back, for the fun of it
    const over = fall ? 1.5 * fall : A.over;
    if (over) {
      const q1 = qz(over),
        back = J.loin[1] * soft(1.6, 2.8, abs(over)),
        y = max(rig.keel.wide * soft(0, 1.4, abs(over)) * 0.92, fall ? 0 : back * 0.55);
      for (let b = 0; b < COUNT; b++) {
        const p = turned(q1, [P[b][0], P[b][1], P[b][2]]);
        P[b] = [p[0], p[1] + y, p[2]];
        Q[b] = mul(q1, Q[b]);
      }
    }
    return S;
  }
  // into the picture's own numbers: two dots for each bone. x, y, z: where the animal is, measured from where the picture's numbers begin.
  write(out, at, o, x, y, z) {
    const { Q, P, grow } = this,
      { J, at: lies = J, turn } = this.rig, // shape.js has the last two
      q0 = qy(this.yaw), // of the one posed last
      k = o.size ?? 1;
    for (let b = 0; b < COUNT; b++) {
      const own = turn?.[NAMES[b]],
        q = own ? mul(mul(q0, Q[b]), own) : mul(q0, Q[b]),
        g = grow[b] ?? 1,
        r = turned(q, lies[NAMES[b]]),
        p = turned(q0, P[b]),
        i = at + b * 8;
      out[i] = q[0];
      out[i + 1] = q[1];
      out[i + 2] = q[2];
      out[i + 3] = q[3];
      out[i + 4] = x + k * (p[0] - g * r[0]);
      out[i + 5] = y + k * (p[1] - g * r[1]);
      out[i + 6] = z + k * (p[2] - g * r[2]);
      out[i + 7] = k * g;
    }
  }
}
const NAMES = Object.keys(AT),
  FORE = [0, 1].map(i => ['blade', 'arm', 'fore', 'cannon', 'hoof'].map(b => b + i)),
  HIND = [0, 1].map(i => ['thigh', 'shin', 'shank', 'toe'].map(b => b + i));
export { wrap, soft, cap, lerp };
