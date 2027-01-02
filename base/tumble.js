// Somebody who is knocked over. For as long as the blow has them, a second or two, nobody moves this body: it goes the way it was struck, as a loose body of points
// with bones between them (those of haul.js), stiff to begin with or giving way at the knees, over somebody's foot or against the ropes. As soon as it has
// come to rest, or is being got up from, the game's own movement has it again: they lie there, roll over, sit up, get on to their hands and knees and stand. Nobody
// stays a loose body (Reuben, 30 December 2026).
//
//   new Tumble(a, at, blow)   a: the pose they are in (63 numbers, as acting.js has them); at: { x, z, yaw, tall }
//     blow: { part: 'head' | 'body' | 'legL' | 'legR', to: [x, y, z] which way it drove that, in the world, metres a second; vx, vz: how they were moving;
//             tone: 0..1 how much is left in the legs and the back; awake: they put their hands out; who: a number, no two fall the same;
//             half, wide: how far the ropes are from the middle, and how much of them a body may take; ring: [{ x, z, r }] who stands in the way }
//     step(dt)      a, x, z, yaw are how they are now
//     loose         whether it is still only the blow that moves them
//     lies          'back' | 'belly' | 'left' | 'right' once they lie there: what is on the ground
//     rises(secs)   from now on they get up, however they lie, and stand after so many seconds; `up`: they stand
//     turns()       on to their side, and there they stay
import { PART, JOINT, OFF } from './moves.js';
import { POINTS, BONES, JOINTS, frame } from './haul.js';
import { add, sub, dot, cross, unit, mix } from './grips.js';
import { times, rot, from, pose, over, spun } from './acting.js';
import { turnOver } from './vary.js';
import { hash } from './random.js';

const { min, max, abs, hypot, sin, cos, atan2, exp, PI } = Math,
  smooth = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  back = q => [-q[0], -q[1], -q[2], q[3]],
  one = q => q.map(v => v / (hypot(...q) || 1)),
  qy = a => [0, sin(a / 2), 0, cos(a / 2)],
  taken = (a, i) => [a[3 + i * 4], a[4 + i * 4], a[5 + i * 4], a[6 + i * 4]],
  put = (a, i, q) => q.forEach((v, c) => (a[3 + i * 4 + c] = v)),
  FROM = [-1, 0, 0, 1, 2, 10, 10, 5, 6, 10, 0, 7, 8, 3, 4],
  ORDER = [0, 10, 1, 2, 3, 4, 13, 14, 5, 6, 7, 8, 11, 12, 9],
  N = POINTS.length,
  R = 5,
  [HIP, , BELLY, SHOULDER, , NECK, HEAD, ELBOW, WRIST, KNEE, ANKLE, TOE] = Array(12).keys(),
  STEP = 1 / 100,
  ROUNDS = 8,
  LONG = 2.2, // seconds a loose body has at the most
  LIGHT = POINTS.map(p => 1 / p[3]),
  THICK = POINTS.map(p => p[2]),
  // what a blow takes along, and how much of it
  DRIVES = {
    head: [[HEAD, 1.25], [NECK, 0.8], [SHOULDER, 0.62], [SHOULDER + 1, 0.62], [18, 0.6], [BELLY, 0.3]],
    body: [[BELLY, 0.9], [18, 0.9], [HIP, 0.75], [HIP + 1, 0.75], [17, 0.75], [SHOULDER, 0.45], [SHOULDER + 1, 0.45]],
    legL: [[KNEE, 1], [ANKLE, 1.1], [TOE, 1.1], [HIP, 0.3]],
    legR: [[KNEE + R, 1], [ANKLE + R, 1.1], [TOE + R, 1.1], [HIP + 1, 0.3]],
  }; // prettier-ignore

// Where every joint of a pose is, as the body itself has it.
function joints(a) {
  const J = [];
  for (const i of ORDER) J[i] = i ? add(J[FROM[i]], rot(taken(a, FROM[i]), OFF[i])) : [a[0], JOINT[0][1] + a[1], a[2]]; // prettier-ignore
  return J;
}
const points = a => {
  const J = joints(a);
  return POINTS.map(([part, p]) => add(J[part], rot(taken(a, part), sub(p, JOINT[part]))));
};
// Up, or down, until the lowest of them is on the ground.
function grounded(a, k = 1) {
  const low = min(...points(a).map((p, i) => p[1] - THICK[i]));
  a[1] -= low * k;
  return a;
}

// ---- how they lie, and what comes after it, always with the head forwards
const kept = new Map();
function key(name, t, mirror) {
  const id = name + t + mirror;
  if (!kept.has(id)) {
    const a = pose(name, t, new Float64Array(63));
    if (/^(sitsdown|fallsback)$/.test(name)) spun(a, PI); // those lie with the head the other way
    if (mirror) turnOver(a);
    if (name !== 'getsup') a[0] = a[2] = 0; // from hands and knees on the feet stay where they are, and the hips go to them
    kept.set(id, a);
  }
  return kept.get(id);
}

export class Tumble {
  constructor(a, { x, z, yaw, tall = 1 }, blow = {}) {
    const { part = 'head', to = [0, 0, 0], vx = 0, vz = 0, tone = 0.5, awake = false, who = 0 } = blow;
    Object.assign(this, { x, z, yaw, tall, awake, blow, t: 0, left: 0, loose: true, lies: null, up: false });
    this.h = n => hash(who, n, 5641);
    this.a = Float64Array.from(a);
    const turn = qy(yaw),
      at = points(a).map(p => add([x / tall, 0, z / tall], rot(turn, p)));
    this.p = new Float64Array(at.flat());
    this.o = new Float64Array(N * 3); // where they were one step ago
    const v = at.map(() => [vx / tall, 0, vz / tall]);
    // thrown as a whole: what was hit goes first, and that turns them over
    if (part === 'whole')
      for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) v[i][c] += (to[c] * (1 + (blow.low ? -0.35 : 0.3) * (at[i][1] - 0.9)) * (0.92 + 0.16 * this.h(i))) / tall; // prettier-ignore
    else
      for (const [i, k] of DRIVES[part] ?? DRIVES.head)
        for (let c = 0; c < 3; c++) v[i][c] += (to[c] * k * (0.9 + 0.2 * this.h(i))) / tall;
    // a foot that stands does not go along at once
    for (const i of [ANKLE, TOE, ANKLE + R, TOE + R])
      if (!/leg|whole/.test(part)) for (let c = 0; c < 3; c++) v[i][c] *= 0.25;
    for (let i = 0; i < N * 3; i++) this.o[i] = this.p[i] - v[(i / 3) | 0][i % 3] * STEP;
    // how each part was turned against what it is carried by
    this.q = Array.from({ length: 15 }, (_, i) => one(times(turn, taken(a, i))));
    const [H, C] = this.#frames();
    this.hips = times(back(H), this.q[PART.hips]);
    this.chest = times(back(C), this.q[PART.chest]);
    this.ways = this.#ways();
    // What is still held stiff for a moment, each its own time: the knees, the back, the neck, the arms
    const d = (i, j) => hypot(...sub(this.#at(i), this.#at(j))),
      hard = (i, j, k, long) => ({ i, j, l: d(i, j), k, long });
    this.stiff = [0, 1].flatMap(s => [
      hard(HIP + s, ANKLE + R * s, 0.5 * tone, (0.12 + 0.75 * tone) * (0.6 + 0.8 * this.h(20 + s))),
      hard(SHOULDER + s, WRIST + R * s, 0.1 + 0.15 * tone, 0.25 + 0.5 * tone * this.h(22 + s)),
      hard(SHOULDER + s, HIP + s, 0.4 * tone, 0.2 + 0.8 * tone),
      hard(HEAD, SHOULDER + s, 0.25 * tone, 0.1 + 0.5 * tone),
    ]);
  }
  #at(i) {
    return [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]];
  }
  #frames() {
    const p = i => this.#at(i);
    return [
      frame(p(0), p(1), sub(p(2), mix(p(0), p(1), 0.5))),
      frame(p(3), p(4), sub(mix(p(3), p(4), 0.5), p(2))),
    ];
  }
  // Which way each part goes that hangs from another: [part, its parent, direction].
  #ways() {
    const w = (i, j) => unit(sub(this.#at(j), this.#at(i))),
      l = [[PART.head, PART.chest, w(NECK, HEAD)]];
    for (const s of [0, 1]) {
      const r = R * s;
      l.push(
        [PART.armL + s, PART.chest, w(SHOULDER + s, ELBOW + r)],
        [PART.foreL + s, PART.armL + s, w(ELBOW + r, WRIST + r)],
        [PART.thighL + s, PART.hips, w(HIP + s, KNEE + r)],
        [PART.shinL + s, PART.thighL + s, w(KNEE + r, ANKLE + r)],
        [PART.footL + s, PART.shinL + s, w(ANKLE + r, TOE + r)],
      );
    }
    return l;
  }
  step(dt) {
    this.t += dt;
    if (this.path) return this.#walks(dt);
    if (!this.loose) return this.#stirs();
    this.left = min(0.15, this.left + dt);
    while (this.left >= STEP - 1e-9) {
      this.left -= STEP;
      this.#go();
    }
    this.#writes();
    if (this.t > (this.blow.part === 'whole' ? 5 : LONG) || (this.t > 0.7 && this.#still())) this.#rests();
    return this;
  }
  // How high the ground is under each point, against where they stood when it began; off an edge it is suddenly far down.
  #sills() {
    const s = (this.under ??= new Float64Array(N)),
      { floor } = this.blow,
      { p, tall } = this;
    if (floor) for (let i = 0; i < N; i++) s[i] = floor(p[i * 3] * tall, p[i * 3 + 2] * tall) / tall;
    return s;
  }
  // and under the middle of them: what a pose says is always over the ground they are on
  get sill() {
    return this.blow.floor ? this.blow.floor(this.x, this.z) / this.tall : 0;
  }
  #still() {
    const { p, o } = this;
    let most = 0;
    for (let i = 0; i < N * 3; i += 3) most = max(most, hypot(p[i] - o[i], p[i + 1] - o[i + 1], p[i + 2] - o[i + 2])); // prettier-ignore
    return most / STEP < 0.12 && p[HIP * 3 + 1] - this.sill < 0.3;
  }
  #go() {
    const { p, o, blow } = this,
      sill = this.#sills(),
      most = blow.part === 'whole' ? 0.17 : 0.09,
      t = (this.gone = (this.gone ?? 0) + STEP),
      keep = exp(-0.9 * STEP),
      fall = (9.8 * STEP * STEP) / this.tall;
    for (let i = 0; i < N * 3; i++) {
      const v = max(-most, min(most, (p[i] - o[i]) * keep));
      o[i] = p[i];
      p[i] += v - (i % 3 === 1 ? fall : 0);
    }
    // whoever is still there puts their hands out to where they are going
    if (this.awake && t < 0.9) {
      const b = BELLY * 3,
        vx = (p[b] - o[b]) / STEP,
        vz = (p[b + 2] - o[b + 2]) / STEP,
        k = 0.05 * smooth((p[HEAD * 3 + 1] - 0.25) / 0.5) * smooth(t / 0.2);
      for (const s of [0, 1]) {
        const w = (WRIST + R * s) * 3,
          sh = (SHOULDER + s) * 3;
        p[w] += (p[sh] + 0.35 * vx * 0.6 - p[w]) * k;
        p[w + 1] += (max(0.04, p[sh + 1] - 0.5) - p[w + 1]) * k;
        p[w + 2] += (p[sh + 2] + 0.35 * vz * 0.6 - p[w + 2]) * k;
      }
    }
    const pull = (i, j, least, most, by) => {
      const a = i * 3,
        b = j * 3,
        x = p[b] - p[a],
        y = p[b + 1] - p[a + 1],
        z = p[b + 2] - p[a + 2],
        l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      if (l >= least && l <= most) return;
      const wi = LIGHT[i],
        wj = LIGHT[j],
        k = ((l - (l < least ? least : most)) / l / (wi + wj)) * by;
      p[a] += x * k * wi;
      p[a + 1] += y * k * wi;
      p[a + 2] += z * k * wi;
      p[b] -= x * k * wj;
      p[b + 1] -= y * k * wj;
      p[b + 2] -= z * k * wj;
    };
    const shove = (d, k, ...l) => { for (const [i, w] of l) for (let c = 0; c < 3; c++) p[i * 3 + c] += d[c] * k * w; }; // prettier-ignore
    const firm = min(1, 0.25 + t * 2);
    for (let n = 0; n < ROUNDS; n++) {
      for (const S of this.stiff) if (t < S.long) pull(S.i, S.j, S.l, S.l, S.k * (1 - t / S.long));
      for (const [i, j, a, b] of JOINTS) pull(i, j, a, b, firm);
      for (const [i, j, a] of BONES) pull(i, j, a, a, 1);
      if (n % 2 === 0) {
        const [F, G] = this.#frames(),
          front = rot(F, [0, 0, -1]);
        for (const s of [0, 1]) {
          const h = this.#at(HIP + s),
            kn = this.#at(KNEE + R * s),
            an = this.#at(ANKLE + R * s),
            far = dot(sub(kn, h), front),
            bend = dot(sub(kn, mix(h, an, 0.545)), front);
          if (far < -0.16) shove(front, ((-0.16 - far) / 2) * firm, [KNEE + R * s, 1], [HIP + s, -0.5], [BELLY, -0.5]); // prettier-ignore
          if (bend < 0) shove(front, (-bend / 2) * firm, [KNEE + R * s, 1], [HIP + s, -0.45], [ANKLE + R * s, -0.55]); // prettier-ignore
          // an elbow does not go through to the front
          const sh = this.#at(SHOULDER + s),
            e = this.#at(ELBOW + R * s),
            w = this.#at(WRIST + R * s),
            open = dot(sub(e, mix(sh, w, 0.54)), rot(G, [0, 0, 1]));
          if (open < -0.05) shove(rot(G, [0, 0, 1]), ((-0.05 - open) / 2) * firm, [ELBOW + R * s, 1], [WRIST + R * s, -0.5]); // prettier-ignore
        }
        // the back is not wrung
        const h = mix(this.#at(0), this.#at(1), 0.5),
          c = mix(this.#at(3), this.#at(4), 0.5),
          u = unit(sub(c, h)),
          wrung = dot(cross(rot(F, [1, 0, 0]), rot(G, [1, 0, 0])), u);
        if (abs(wrung) > 0.45) {
          const by = (wrung - 0.45 * Math.sign(wrung)) * 0.4;
          for (const [l, m, k] of [[[SHOULDER, SHOULDER + 1, 18], c, -by], [[HIP, HIP + 1, 17], h, by]]) for (const i of l) shove(cross(u, sub(this.#at(i), m)), k, [i, 1]); // prettier-ignore
        }
      }
      for (let i = 0; i < N; i++) if (p[i * 3 + 1] < THICK[i] + sill[i]) p[i * 3 + 1] = THICK[i] + sill[i];
      if (blow.half) {
        const m = (blow.half - (blow.wide ?? 0.1)) / this.tall;
        for (let i = 0; i < N * 3; i++) if (i % 3 !== 1) p[i] = max(-m, min(m, p[i]));
      }
      // nor through a wall: stops(x, y, z), in metres, gives how far out of it that point has to come (stops.js)
      if (blow.stops)
        for (let i = 0; i < N; i++) {
          const q = blow.stops(p[i * 3] * this.tall, p[i * 3 + 1] * this.tall, p[i * 3 + 2] * this.tall, [
            o[i * 3] * this.tall,
            o[i * 3 + 2] * this.tall,
          ]);
          if (q) ((p[i * 3] += q[0] / this.tall), (p[i * 3 + 2] += q[1] / this.tall));
        }
      // nobody falls through whoever stands there
      for (const O of blow.ring ?? [])
        for (let i = 0; i < N; i++) {
          const x = p[i * 3] - O.x / this.tall,
            z = p[i * 3 + 2] - O.z / this.tall,
            l = hypot(x, z) || 1e-6,
            r = O.r / this.tall;
          if (l < r && i !== TOE && i !== TOE + R) ((p[i * 3] += (x / l) * (r - l) * 0.3), (p[i * 3 + 2] += (z / l) * (r - l) * 0.3)); // prettier-ignore
        }
    }
    // sand holds what lies on it, and gives nothing back
    for (let i = 0; i < N; i++) {
      const a = i * 3;
      if (p[a + 1] > THICK[i] + sill[i] + 0.004) continue;
      const foot = t < 0.35 && (i % R === ANKLE % R || i % R === TOE % R) && i > ELBOW ? 0.2 : 0.55;
      o[a] = p[a] - (p[a] - o[a]) * foot;
      o[a + 2] = p[a + 2] - (p[a + 2] - o[a + 2]) * foot;
      o[a + 1] = p[a + 1] + max(0, o[a + 1] - p[a + 1]) * 0.12 * -1;
    }
  }
  // From the points back to a pose, from the middle of the hips.
  #writes() {
    const { q, a, tall } = this,
      [H, C] = this.#frames(),
      were = q.map(v => v),
      turn = qy(-this.yaw),
      m = add(mix(this.#at(0), this.#at(1), 0.5), rot(H, [0, 0.02, 0])),
      ways = this.#ways();
    q[PART.hips] = one(times(H, this.hips));
    q[PART.chest] = one(times(C, this.chest));
    ways.forEach(([i, dad, d], n) => {
      const by = times(q[dad], back(were[dad]));
      q[i] = one(times(from(unit(rot(by, this.ways[n][2])), d), times(by, were[i])));
    });
    this.ways = ways;
    for (const s of [0, 1]) q[PART.handL + s] = one(times(q[PART.foreL + s], times(back(were[PART.foreL + s]), were[PART.handL + s]))); // prettier-ignore
    this.x = m[0] * tall;
    this.z = m[2] * tall;
    a[0] = a[2] = 0;
    a[1] = m[1] - JOINT[0][1] - this.sill;
    for (let i = 0; i < 15; i++) put(a, i, times(turn, q[i]));
  }
  // It is over: from here on they are somebody again.
  #rests() {
    this.loose = false;
    const [H, C] = this.#frames(),
      up = rot(C, [0, 1, 0]),
      front = rot(C, [0, 0, -1])[1] + 0.5 * rot(H, [0, 0, -1])[1],
      right = rot(C, [1, 0, 0])[1];
    this.lies = front > 0.75 ? 'back' : front < -0.75 ? 'belly' : right > 0 ? 'left' : 'right';
    // they face the way their head lies
    const to = atan2(-up[0], -up[2]);
    spun(this.a, this.yaw - to);
    this.yaw = to;
  }
  // They breathe, and whoever is awake looks for the ground with a hand and lifts their head, each in their own time.
  #stirs() {
    const { a, h } = this;
    this.laid ??= { a: Float64Array.from(a), t: this.t };
    const t = this.t - this.laid.t,
      k = smooth(t / 0.8),
      own = 0.7 + 0.6 * h(40),
      turned = (i, x, y, z) => put(a, i, one(times([x / 2, y / 2, z / 2, 1], taken(this.laid.a, i))));
    a.set(this.laid.a);
    const breath = k * 0.022 * sin(t * 2.6 * own);
    turned(PART.chest, breath, 0, 0);
    if (!this.awake) return this;
    const slow = k * sin(t * own + 6 * h(41)) * max(0, sin(t * 0.6 * own + 6 * h(42))),
      s = h(43) < 0.5 ? 0 : 1;
    turned(PART.head, breath, 0.42 * slow, 0);
    for (const [i, m] of [[PART.armL, 0.12], [PART.foreL, 0.4], [PART.handL, 0.55]]) turned(i + s, 0, m * slow, 0); // prettier-ignore
    turned(PART.shinL + 1 - s, 0, 0.16 * k * sin(t * 0.8 * own + 2), 0);
    return this;
  }
  // The rest is a way through a few poses, from how they lie. Each: [seconds, pose, how much higher in between].
  #through(...path) {
    if (this.loose) this.#rests();
    this.path = path;
    this.laid = null;
    this.was = Float64Array.from(this.a);
    this.i = 0;
    this.u = 0;
  }
  #walks(dt) {
    const [long, to] = this.path[this.i];
    this.u = min(1, this.u + dt / long);
    const a = this.a;
    a.set(this.was);
    over(a, to, smooth(this.u));
    const [x, z] = [a[0], a[2]];
    grounded(a);
    a[0] = x;
    a[2] = z;
    if (this.u >= 1) {
      if (this.i === this.path.length - 1) {
        this.up = this.stands;
        this.path = null;
        const c = cos(this.yaw),
          d = sin(this.yaw);
        this.x += (c * a[0] + d * a[2]) * this.tall;
        this.z += (c * a[2] - d * a[0]) * this.tall;
        a[0] = a[2] = 0;
      } else {
        this.i++;
        this.u = 0;
        this.was = Float64Array.from(a);
      }
    }
    return this;
  }
  // The side they turn over, if they have to.
  get #over() {
    return this.lies === 'left' ? true : this.lies === 'right' ? false : this.h(31) < 0.5;
  }
  turns() {
    const m = this.#over;
    this.#through([1.1 + 0.8 * this.h(32), key('curls', 0.6, !m)], [1.2 + this.h(33), key('lies', 0.5, !m)]);
    this.stands = false;
    this.lies = m ? 'left' : 'right';
  }
  rises(secs = 3) {
    if (this.loose) this.#rests();
    const { lies } = this,
      m = this.h(30) < 0.5,
      haste = secs < 2.4, // somebody with a blade stands over them: no time to wait until the ground stands still
      l = [];
    if (lies === 'back' && this.h(34) < 0.45) {
      // sits up, a hand behind them, and from there round on to a knee
      l.push(
        [1, key('sitsdown', 2.7, m)],
        [haste ? 0.05 : 0.5 + this.h(35), key('sitsdown', 2.7, m)],
        [0.8, key('getsup', 1.5, m)],
      );
    } else {
      if (lies === 'back') l.push([0.9, key('curls', 0.6, !this.#over)]);
      l.push([0.75, key('getsup', 0.4, m)], [0.6, key('getsup', 1, m)]);
      if (!haste && this.h(36) < 0.6) l.push([0.3 + 1.2 * this.h(37), key('getsup', 1, m)]); // on hands and knees, until the ground stands still
      l.push([0.6, key('getsup', 1.5, m)]);
    }
    l.push([0.75, key('getsup', 2.1, m)], [0.55, key('getsup', 2.7, m)]);
    const all = l.reduce((n, e) => n + e[0], 0);
    this.stands = true;
    this.#through(...l.map(([t, a]) => [(t * secs) / all, a]));
  }
  get look() {
    return { x: this.x, z: this.z, yaw: this.yaw, go: 0, plays: { made: this.a, eases: true } };
  }
}
