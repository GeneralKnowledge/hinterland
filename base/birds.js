// Birds. Each flock has a place it goes round and a mood: sitting, off in a hurry, wheeling about, coming down.
// Every bird keeps its distance, keeps with the others and keeps its line; the wings beat on the graphics card.
import * as THREE from 'base/vendor/three.module.min.js';
import * as G from './glsl-green.js';
import { NEAR } from './kin.js';

export const LOOKS = {
  white: 0,
  dark: 1,
  bright: 2,
  pied: 3,
  heron: 4,
  vulture: 5,
  drake: 6,
  duck: 7,
  sand: 8,
  starling: 9,
  gull: 13,
  pigeon: 14,
  crane: 10,
  goose: 11,
  swallow: 12,
}; // pied: a magpie, with its long tail; heron: legs trailing behind; sand: a sandgrouse
function body() {
  // a bird a metre across the wings, flying towards -z
  const P = [],
    N = [],
    W = [],
    I = [],
    v = (x, y, z, k = 0, s = 0) => {
      P.push(x, y, z);
      const l = Math.hypot(x, y) || 1;
      N.push(x / l, y / l, 0);
      W.push(k, s);
      return P.length / 3 - 1;
    };
  const rings = [
    [-0.3, 0.012],
    [-0.235, 0.035],
    [-0.1, 0.062],
    [0.08, 0.05],
    [0.2, 0.022],
  ].map(([z, r]) =>
    [0, 1, 2, 3].map(i => v(Math.cos(i * 1.5708 + 0.785) * r, Math.sin(i * 1.5708 + 0.785) * r, z)),
  );
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++) {
      const a = rings[j][i],
        b = rings[j][(i + 1) % 4],
        c = rings[j + 1][i],
        d = rings[j + 1][(i + 1) % 4];
      I.push(a, b, c, b, d, c);
    }
  const t0 = v(0, 0.01, 0.17),
    t1 = v(-0.07, 0.01, 0.37),
    t2 = v(0.07, 0.01, 0.37);
  I.push(t0, t1, t2);
  for (const s of [-1, 1]) {
    const q = [
      [0.0, -0.11, 0.09],
      [0.24, -0.15, 0.05],
      [0.45, -0.12, 0.05],
      [0.72, -0.05, 0.08],
      [1, 0.07, 0.1],
    ].map(([k, a, b]) => [v(0, 0, a, k, s), v(0, 0, b, k, s)]);
    for (let j = 0; j < 4; j++) I.push(q[j][0], q[j][1], q[j + 1][0], q[j][1], q[j + 1][1], q[j + 1][0]);
  }
  // Legs, only there while it sits (birdV draws them in): the second number of the wing says that they are one.
  for (const x of [-0.03, 0.03]) {
    const q = [
      v(x - 0.006, 0, 0.02, 0, 3),
      v(x + 0.006, 0, 0.02, 0, 3),
      v(x, -0.17, 0.0, 0, 3),
      v(x, -0.17, -0.05, 0, 3),
    ];
    I.push(q[0], q[1], q[2], q[1], q[3], q[2]);
  }
  const g = new THREE.InstancedBufferGeometry(),
    f = (d, n) => new THREE.BufferAttribute(new Float32Array(d), n);
  g.setAttribute('position', f(P, 3));
  g.setAttribute('normal', f(N, 3));
  g.setAttribute('aWing', f(W, 2));
  g.setIndex(I);
  return g;
}
const R = (a, b) => a + (b - a) * Math.random();
// How a flock flies and sits, as dials. cling: how hard each keeps to its seven nearest; even: how far it turns as they do; wild: how sharply all of them wheel;
// bound: 0..1 a few beats and then the wings shut, up and down, as finches fly; ripple: metres a second at which an alarm goes through them; restless: how
// often in a minute one that sits changes its place; hops: 0..1 how much they go about on the ground when they feed there.
export const WAYS = {
  any: { cling: 0.22, even: 0.7, wild: 1, bound: 0, ripple: 45, restless: 1.2, hops: 0.4 },
  dark: { restless: 1.6, hops: 1 }, // crows
  pied: { restless: 3, hops: 1, bound: 0.15 },
  bright: { restless: 4, bound: 0.75, hops: 1, wild: 1.4 }, // finches
  gull: { cling: 0.12, even: 0.25, wild: 1.5, restless: 2.4, hops: 0.6 }, // each on a line of its own, and never quite still
  starling: { cling: 0.24, even: 2, wild: 2.6, ripple: 60, restless: 5 },
  swallow: { cling: 0.02, even: 0.06, wild: 3.2, own: 7 }, // each hunts for itself
};
export class Birds {
  // ground(x, z): height; perches(x, z, r, n): places to sit; call(kind, x, y, z, loud): a sound
  constructor(stage, { max = 160, ground, perches, call = () => {} }) {
    Object.assign(this, {
      stage,
      max,
      ground,
      perches,
      call,
      flocks: [],
      streams: [],
      lines: [], // of large birds on a journey: skeins.js
      from: { value: new THREE.Vector3() },
      amount: 1,
    });
    const g = (this.g = body()),
      a = n => {
        const q = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n);
        q.setUsage(THREE.DynamicDrawUsage);
        return q;
      };
    this.at = a(4);
    this.how = a(4);
    this.fold = a(2);
    g.setAttribute('aAt', this.at);
    g.setAttribute('aHow', this.how);
    g.setAttribute('aFold', this.fold);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(
      g,
      stage.mat(G.birdV, G.birdF, { uFrom: this.from }, { side: THREE.DoubleSide }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    stage.scene.add(this.mesh);
  }
  // home: { x, z, r } the ground they keep to. high: how far above it they fly. shy: how near someone may come. sits: whether they come down.
  // On what it gives back, `wary` may be set: wary() gives [{ x, y, z }], others that they fly from; `afoot` if somebody else draws them while they
  // stand (waders.js); `pecks` for a flock that feeds where it sits; and `spots`: spots(n) gives [{ x, y, z }] to sit on, instead of the trees.
  flock({
    n = 14,
    look = 'dark',
    size = 0.5,
    home,
    high = 24,
    shy = 26,
    sits = true,
    speed = 9,
    spread = 1,
    ways = {},
    each = 1,
    loose = 2.5,
  }) {
    const f = {
      ways: { ...WAYS.any, ...(WAYS[look] ?? {}), ...(WAYS[ways] ?? ways) },
      look: LOOKS[look],
      kind: look,
      size,
      home,
      high,
      shy,
      sits,
      speed,
      spread,
      each, // how many are drawn for one that thinks, and how far they fly from it
      loose,
      mood: sits ? 'sit' : 'fly',
      left: R(20, 60),
      goal: { x: home.x, y: 0, z: home.z },
      turn: R(0, 6),
      birds: [],
    };
    for (let i = 0; i < n; i++)
      f.birds.push({
        x: home.x + R(-9, 9),
        y: this.ground(home.x, home.z) + high * R(0.7, 1.1),
        z: home.z + R(-9, 9),
        vx: R(-1, 1) * speed,
        vy: 0,
        vz: R(-1, 1) * speed,
        beat: R(0, 6),
        fold: 0,
        spot: null,
        wait: 0,
        yaw: 0,
        roll: 0,
        pitch: 0,
        seed: Math.random(),
      });
    if (sits) this.#settle(f, true);
    this.flocks.push(f);
    return f;
  }
  // Many that leave one hole together, as bats do at dusk: a ribbon that pours out, climbs, wheels over the ground before it and goes off over the
  // country, thicker here and thinner there. from: { x, y, z } the hole; yaw: which way it looks, as a door (its front to -z at 0); n: how many; secs: how long
  // it takes until the last is out; high: how far above the ground they wheel; r: how wide; w: half the width of the hole. It is over by itself: gives { n, t, done }.
  stream({
    from,
    yaw = 0,
    n = 80,
    secs = 18,
    high = 20,
    r = 20,
    w = 0.5,
    size = 0.4,
    look = 'dark',
    speed = 9,
    turns = 1.6,
  }) {
    const f = [-Math.sin(yaw), -Math.cos(yaw)],
      side = Math.random() < 0.5 ? -1 : 1,
      off = yaw + R(-0.7, 0.7), // which way they go in the end
      mid = [from.x + f[0] * (r + 16), from.z + f[1] * (r + 16)],
      P = [];
    // the way of the first, a point for each metre
    let { x, y, z } = from,
      a = yaw,
      round = 0;
    for (let i = 0; i < 700; i++) {
      P.push([x, y, z]);
      const up = this.ground(x, z) + high * (1 + 0.25 * Math.sin(i * 0.05)),
        wheels = i > 12 && round < turns * 6.283;
      let want = off;
      if (i <= 12) want = yaw;
      else if (wheels) {
        // round the middle, and a little towards or away from it
        const dx = x - mid[0],
          dz = z - mid[1],
          d = Math.hypot(dx, dz) || 1,
          k = Math.max(-1, Math.min(1, (d - r * (0.8 + 0.3 * Math.sin(i * 0.021))) / (r * 0.6))),
          gx = -dz * side - dx * k,
          gz = dx * side - dz * k;
        want = Math.atan2(-gx, -gz);
      } else if (Math.hypot(x - from.x, z - from.z) > 190) break;
      const e = Math.atan2(Math.sin(want - a), Math.cos(want - a)),
        turn = Math.max(-0.085, Math.min(0.085, e * 0.12));
      a += turn;
      if (wheels) round += Math.abs(turn);
      x -= Math.sin(a);
      z -= Math.cos(a);
      y = Math.max(y + Math.max(-0.3, Math.min(i < 4 ? 0.1 : 0.62, (up - y) * 0.09)), this.ground(x, z) + Math.min(5, 0.6 + i * 0.4)); // prettier-ignore
    }
    const s = {
      ...{ P, n, size, look: LOOKS[look], speed, w, t: 0, done: false },
      out: secs + (P.length / speed) * 1.05,
      birds: Array.from({ length: n }, () => {
        const q = Math.random();
        // they come in gusts
        return { wait: secs * (q + 0.045 * Math.sin(q * 41)), v: R(0.96, 1.04), a: R(0, 6.283), r: Math.sqrt(Math.random()), seed: Math.random() }; // prettier-ignore
      }),
    };
    this.streams.push(s);
    return s;
  }
  // Those of the streams, from the k-th place on in what is drawn.
  #pour(dt, k, most) {
    const { stage, streams, v, at, how, fold } = this,
      from = this.from.value;
    for (const s of streams) {
      s.t += dt;
      s.done = s.t > s.out;
      const { P } = s;
      for (const b of s.birds) {
        const u = (s.t - b.wait) * s.speed * b.v;
        if (k >= most) break;
        if (u < 0 || u >= P.length - 2) continue;
        const i = Math.floor(u),
          q = u - i,
          p = P[i],
          o = P[i + 1],
          far = P[Math.min(P.length - 1, i + 5)],
          yaw = Math.atan2(p[0] - o[0], p[2] - o[2]),
          bend = Math.atan2(p[0] - far[0], p[2] - far[2]) - yaw,
          t = s.t * 1.7 + b.seed * 40,
          open = Math.min(1, u / 45),
          // the ribbon is as wide as the hole at first, and never as wide in two places
          R = (s.w * 0.7 + open * (1.6 + 1.5 * Math.sin(u * 0.05 + s.t * 0.4))) * b.r,
          a = b.a + 0.5 * Math.sin(u * 0.06) + 0.35 * Math.sin(t),
          across = Math.cos(a) * R * 1.5 + 0.35 * open * Math.sin(t * 2.3),
          x = p[0] + (o[0] - p[0]) * q + Math.cos(yaw) * across,
          y = p[1] + (o[1] - p[1]) * q + Math.sin(a) * R * 0.8 + 0.25 * open * Math.sin(t * 3.1),
          z = p[2] + (o[2] - p[2]) * q - Math.sin(yaw) * across;
        v.center.set(x + from.x, y + from.y, z + from.z);
        v.radius = 1;
        if (!stage.frustum.intersectsSphere(v)) continue;
        const end = Math.min(1, (P.length - u) / 30);
        at.array.set([x, y, z, s.size * (0.85 + 0.3 * b.seed) * end], k * 4);
        how.array.set([yaw + 0.3 * Math.cos(t * 2.3), Math.atan2(o[1] - p[1], 1) * 0.8, Math.max(-1, Math.min(1, Math.atan2(Math.sin(bend), Math.cos(bend)) * 2)) + 0.3 * Math.sin(t * 2.3), s.t * (56 + 12 * b.seed) + b.a], k * 4); // prettier-ignore
        fold.array.set([0, s.look], k * 2);
        k++;
      }
    }
    if (streams.some(s => s.done)) this.streams = streams.filter(s => !s.done);
    return k;
  }
  // Off to another place, all together, and round over it for so many seconds before they come down.
  go(f, home, { high = f.high, round = 20 } = {}) {
    const b = f.birds[0],
      d = Math.hypot(home.x - b.x, home.z - b.z);
    f.home = home;
    f.high = high;
    f.left = d / f.speed + round;
    if (f.mood === 'fly') return;
    f.mood = 'fly';
    for (const b of f.birds) Object.assign(b, { wait: R(0, 3), up: 1, spot: null, away: null });
  }
  // The same without the way there: for one that comes where nobody was looking.
  put(f, home, { high = f.high, round = 0 } = {}) {
    Object.assign(f, { home, high, mood: 'fly', left: round, turn: R(0, 6) });
    const y = this.ground(home.x, home.z) + high;
    for (const b of f.birds)
      Object.assign(b, { x: home.x + R(-0.4, 0.4) * home.r, y: y + R(-3, 3), z: home.z + R(-0.4, 0.4) * home.r, vx: R(-1, 1) * f.speed, vy: 0, vz: R(-1, 1) * f.speed, spot: null, down: false, wait: 0, fold: 0 }); // prettier-ignore
    if (!round && f.sits) this.#settle(f, true);
  }
  // Each to a place of its own, P[i], and not all at once: wait(i) seconds. They stay there until they are sent off or somebody comes.
  to(f, P, wait = () => R(0, 3)) {
    f.birds.forEach((b, i) => Object.assign(b, { spot: { ...P[i % P.length] }, down: false, hop: null, up: 0, away: null, wait: wait(i) })); // prettier-ignore
    f.mood = 'land';
    f.left = 1e4;
  }
  #settle(f, now) {
    const { home } = f,
      a = R(0, 6.28),
      d = f.home.r * Math.sqrt(Math.random()) * 0.8,
      P = f.spots?.(f.birds.length) ?? this.perches(home.x + Math.cos(a) * d, home.z + Math.sin(a) * d, 34 * f.spread, f.birds.length); // prettier-ignore
    if (!P.length) {
      f.mood = 'fly';
      f.left = R(12, 30);
      return;
    }
    f.birds.forEach((b, i) => {
      b.spot = P[i % P.length];
      // beside it, unless it is the very place that matters (`exact`: the rim of a nest)
      if (!b.spot.exact) b.spot = { ...b.spot, x: b.spot.x + R(-0.4, 0.4), z: b.spot.z + R(-0.4, 0.4) };
      b.wait = R(0, 3);
      if (now) {
        Object.assign(b, {
          x: b.spot.x,
          y: b.spot.y,
          z: b.spot.z,
          vx: 0,
          vy: 0,
          vz: 0,
          fold: 1,
          yaw: R(0, 6.28),
          down: true,
        });
      } else b.down = false;
      b.hop = null;
    });
    f.mood = now ? 'sit' : 'land';
    f.left = R(25, 90);
  }
  // Up and away from a place.
  #startle(f, p) {
    f.mood = 'fly';
    f.left = R(16, 38);
    this.call('alarm', f.birds[0].x, f.birds[0].y, f.birds[0].z, f);
    f.birds.forEach(b => {
      b.wait = R(0, 0.3) + Math.hypot(b.x - f.birds[0].x, b.z - f.birds[0].z) / f.ways.ripple + 0.02 * Math.hypot(b.x - p.x, b.z - p.z); // prettier-ignore
      b.up = 1.6;
      b.away = [b.x - p.x, b.z - p.z];
      b.spot = null;
    });
    const a = Math.atan2(f.birds[0].x - p.x, f.birds[0].z - p.z),
      h = f.home;
    f.goal = { x: f.birds[0].x + Math.sin(a) * 60, y: 0, z: f.birds[0].z + Math.cos(a) * 60 };
    if (Math.hypot(f.goal.x - h.x, f.goal.z - h.z) > h.r * 1.6) f.goal = { x: h.x, y: 0, z: h.z };
    f.hold = 5;
  }
  // A large flock by squares, or every one would have to look at every other: about(b) gives those in its own square and the ones round it.
  #sorted(f) {
    const S = 3.2 * (f.size + 0.7 * f.spread),
      m = new Map(),
      key = (i, j) => i * 73856093 + j;
    for (const b of f.birds) {
      if (b.down) continue;
      const k = key(Math.floor(b.x / S), Math.floor(b.z / S)),
        l = m.get(k);
      if (l) l.push(b);
      else m.set(k, [b]);
    }
    const found = new Map();
    return {
      about(b) {
        const i = Math.floor(b.x / S),
          j = Math.floor(b.z / S),
          k = key(i, j);
        let l = found.get(k);
        if (!l) {
          l = [];
          for (let a = i - 1; a <= i + 1; a++) for (let c = j - 1; c <= j + 1; c++) { const q = m.get(key(a, c)); if (q) for (const o of q) if (l.length < 60) l.push(o); } // prettier-ignore
          found.set(k, l);
        }
        return l;
      },
    };
  }
  // The nearest of its flock that are in the air: [{ d, o }].
  #nearest(B, b, G) {
    const L = (this.L ??= []);
    L.length = 0;
    for (const o of G ? G.about(b) : B) {
      if (o === b || o.down) continue;
      const d = (o.x - b.x) ** 2 + (o.y - b.y) ** 2 + (o.z - b.z) ** 2;
      let i = L.length;
      if (i === NEAR) {
        if (d >= L[i - 1].d) continue;
        i--;
      }
      for (; i > 0 && L[i - 1].d > d; i--) L[i] = L[i - 1];
      L[i] = { d, o };
    }
    return L;
  }
  // One that sits goes somewhere else near by: a few hops on the ground, or over to another branch, and sometimes the next one after it.
  #shift(f, b) {
    if (f.pecks) {
      const a = b.yaw + R(-1.3, 1.3),
        d = R(0.3, 1.5) * (0.6 + f.size),
        x = b.x - Math.sin(a) * d,
        z = b.z - Math.cos(a) * d,
        off = (x, z) => Math.hypot(x - f.home.x, z - f.home.z);
      // with something to eat there, nobody hops away from it further than the last of the ring round it
      if ((f.at && off(x, z) > 6 + (f.at.r ?? 0) && off(x, z) > off(b.x, b.z)) || Math.abs(this.ground(x, z) - b.y) > 0.4) return; // prettier-ignore
      b.hop = { x: b.x, z: b.z, X: x, Z: z, t: 0, n: Math.max(1, Math.round(d / (0.5 * f.size + 0.1))) };
      b.yaw = a;
      return;
    }
    const [p] = (f.spots ? null : this.perches(b.x, b.z, 9, 1)) ?? [];
    if (!p || f.birds.some(o => o !== b && Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z) < 0.5)) return;
    Object.assign(b, { spot: p, down: false, up: 0, wait: 0, away: null });
  }
  // p: whoever they are wary of. busy 0..1: how lively it is out (rain and night keep them down).
  update(dt, p, busy = 1) {
    dt = Math.max(1e-4, Math.min(dt, 0.05)); // a frame with no time in it would leave them leaning by 0/0, and unseen for good
    let k = 0;
    this.t = (this.t ?? 0) + dt;
    this.frame = (this.frame ?? 0) + 1;
    const { eye } = this.stage,
      A = this.at.array,
      H = this.how.array,
      F = this.fold.array,
      from = this.from.value.set(-eye.x, -eye.y, -eye.z),
      v = (this.v ??= new THREE.Sphere());
    const most = Math.round(this.max * this.amount);
    for (const f of this.flocks) {
      const far = Math.hypot(f.home.x - eye.x, f.home.z - eye.z) - f.home.r;
      if (far > 900 || !f.birds.length) continue; // all of them may be out
      const B = f.birds;
      f.left -= dt;
      f.hold = (f.hold ?? 0) - dt;
      if (f.mood === 'sit') {
        let near = 1e9;
        for (const b of B) near = Math.min(near, Math.hypot(b.x - p.x, (b.y - p.y) * 0.8, b.z - p.z));
        const other = f
          .wary?.()
          .find(q => B.some(b => Math.hypot(b.x - q.x, b.z - q.z) < f.shy * (q.speed > 4 ? 1.8 : 1))); // whoever comes running is not waited for
        if (other) this.#startle(f, other);
        else if (near < f.shy * (0.6 + 0.4 * Math.min(1, (p.v ?? 2) / 4))) this.#startle(f, p);
        else if (f.left < 0 && Math.random() < busy) {
          f.mood = 'fly';
          f.left = R(18, 45);
          B.forEach(b => {
            b.wait = R(0, 2.5);
            b.up = 1;
            b.spot = null;
            b.away = null;
          });
        } else if (Math.random() < dt * 0.12 * busy) {
          const b = B[Math.floor(Math.random() * B.length)];
          this.call('song', b.x, b.y, b.z, f);
        } else if (busy > 0.3 && !f.still && Math.random() < (dt * f.ways.restless * B.length) / 60) {
          const b = B[Math.floor(Math.random() * B.length)];
          if (b.down && !b.hop) this.#shift(f, b);
        }
      } else if (f.mood === 'fly' && f.left < 0) {
        if (f.sits) this.#settle(f);
        else f.left = 60;
      } else if (f.mood === 'land' && B.every(b => b.down)) f.mood = 'sit';
      if (f.mood === 'fly' && f.hold < 0) {
        f.turn += (dt * f.speed * (1 + (f.ways.wild - 1) * 0.4)) / (f.home.r * 0.55 + 14);
        const r = f.home.r * (0.55 + 0.3 * Math.sin(f.turn * 0.37));
        f.goal.x = f.home.x + Math.cos(f.turn) * r;
        f.goal.z = f.home.z + Math.sin(f.turn * 0.86) * r;
      }
      // how high the ground is there, asked again when they have gone some way: it costs more than all the rest of a flock of one
      if (!f.under || Math.hypot(f.goal.x - f.under[0], f.goal.z - f.under[1]) > 4)
        f.under = [f.goal.x, f.goal.z, this.ground(f.goal.x, f.goal.z)];
      f.goal.y = f.under[2] + f.high * (1 + 0.25 * Math.sin(f.turn * 1.7));
      const G = f.mood === 'fly' && B.length > 50 ? this.#sorted(f) : null,
        { ways } = f;
      for (let i = 0; i < B.length; i++) {
        const b = B[i];
        if (b.wait > 0 && (b.fold > 0.5 || f.mood !== 'land')) {
          b.wait -= dt;
        } else if (!b.down || f.mood === 'fly') {
          b.down = false;
          b.fold += (0 - b.fold) * Math.min(1, dt * 12);
          let tx,
            ty,
            tz,
            want = f.speed,
            pull = 1.3;
          if (b.spot) {
            const dx = b.spot.x - b.x,
              dy = b.spot.y - b.y,
              dz = b.spot.z - b.z,
              d = Math.hypot(dx, dy, dz);
            want = Math.min(f.speed, 1.2 + d * 0.75);
            pull = d < 14 ? 5 : 1.8;
            tx = (dx / d) * want;
            ty = ((dy + Math.min(3, d * 0.12)) / d) * want;
            tz = (dz / d) * want;
            if (d < 0.35) {
              Object.assign(b, {
                x: b.spot.x,
                y: b.spot.y,
                z: b.spot.z,
                vx: 0,
                vy: 0,
                vz: 0,
                down: true,
                fold: 1,
                roll: 0,
                pitch: 0,
              });
            }
          } else {
            const dx = f.goal.x - b.x,
              dy = f.goal.y - b.y,
              dz = f.goal.z - b.z,
              d = Math.hypot(dx, dy, dz) || 1;
            tx = (dx / d) * want;
            ty = (dy / d) * want;
            tz = (dz / d) * want;
            // It minds the seven nearest and nobody else, so that a flock stretches, folds and parts (see kin.js).
            // In a large flock each looks round only every third frame, and keeps to what it saw.
            const looks = !G || !b.seen || (i + this.frame) % 3 === 0;
            const [x0, y0, z0] = [tx, ty, tz];
            const N = looks ? this.#nearest(B, b, G) : [];
            if (N.length) {
              let cx = 0,
                cy = 0,
                cz = 0,
                ax = 0,
                ay = 0,
                az = 0;
              for (const { o } of N) {
                cx += o.x;
                cy += o.y;
                cz += o.z;
                ax += o.vx;
                ay += o.vy;
                az += o.vz;
              }
              const m = 1 / N.length;
              tx += (cx * m - b.x) * ways.cling + (ax * m - b.vx) * ways.even;
              ty += (cy * m - b.y) * 0.18 + (ay * m - b.vy) * 0.5;
              tz += (cz * m - b.z) * ways.cling + (az * m - b.vz) * ways.even;
            }
            for (const o of !looks ? [] : G ? G.about(b) : B)
              if (o !== b) {
                const X = b.x - o.x,
                  Y = b.y - o.y,
                  Z = b.z - o.z,
                  q = X * X + Y * Y + Z * Z,
                  s = 2.2 * f.size + 1.1 * f.spread;
                if (q < s * s * 4 && q > 1e-4) {
                  const w = 5 / (q / (s * s) + 0.15);
                  const l = Math.sqrt(q);
                  tx += (X / l) * w;
                  ty += (Y / l) * w * 0.7;
                  tz += (Z / l) * w;
                }
              }
            if (G) {
              if (looks) b.seen = [tx - x0, ty - y0, tz - z0];
              else [tx, ty, tz] = [x0 + b.seen[0], y0 + b.seen[1], z0 + b.seen[2]];
            }
            if (b.up > 0) {
              b.up -= dt;
              ty += 7;
              if (b.away) {
                const l = Math.hypot(...b.away) || 1;
                tx += (b.away[0] / l) * 8;
                tz += (b.away[1] / l) * 8;
              }
            }
            const own = ways.own ?? 1.4;
            tx += Math.sin(f.turn * 5 + b.seed * 40) * own;
            tz += Math.cos(f.turn * 4.3 + b.seed * 50) * own;
          }
          if (!b.down) {
            const e = 1 - Math.exp(-dt * pull),
              vx = b.vx,
              vz = b.vz;
            b.vx += (tx - b.vx) * e;
            b.vy += (ty - b.vy) * e;
            b.vz += (tz - b.vz) * e;
            const sp = Math.hypot(b.vx, b.vy, b.vz),
              top = f.speed * 1.45;
            if (sp > top) {
              b.vx *= top / sp;
              b.vy *= top / sp;
              b.vz *= top / sp;
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            const g = this.ground(b.x, b.z) + 0.6;
            if (!b.spot && b.y < g) {
              b.y = g;
              b.vy = Math.abs(b.vy);
            }
            b.yaw = Math.atan2(-b.vx, -b.vz);
            const across = (vx * b.vz - vz * b.vx) / (dt * Math.max(4, sp));
            b.roll += (Math.max(-1, Math.min(1, across * 0.16)) - b.roll) * Math.min(1, dt * 5);
            b.pitch = Math.atan2(b.vy, Math.hypot(b.vx, b.vz)) * 0.8;
            // the last metres: breast up, wings and tail spread against the air
            if (b.spot) {
              const d = Math.hypot(b.spot.x - b.x, b.spot.y - b.y, b.spot.z - b.z);
              if (d < 3) b.pitch += (0.75 - b.pitch) * (1 - d / 3);
            }
            // a finch shuts its wings between beats, and drops a little each time
            b.shut = 0;
            if (ways.bound && !b.spot && b.up <= 0) {
              const u = (this.t * (1.5 + 0.4 * b.seed) + b.seed * 9) % 1,
                k = u > 0.62 ? ways.bound : 0;
              b.shut = k;
              b.y += (k ? -1.5 : 0.92) * ways.bound * dt;
              b.pitch += (k ? -0.25 : 0.12) * ways.bound;
            }
            const glide = b.vy < 0.3 && !b.spot && f.size > 0.7 && Math.sin(f.turn * 3 + b.seed * 30) > -0.1;
            b.beat +=
              dt *
              (glide ? 0.4 : (b.up > 0 || b.spot ? 21 : 13 + (3 * b.vy) / f.speed) / Math.sqrt(f.size * 1.7));
            if (glide) b.beat += (0.25 - Math.sin(b.beat)) * dt * 2;
          }
        }
        // On the ground (`pecks` set) it bows to what lies there and looks up again, and now and then turns.
        if (b.down && f.pecks) {
          b.bow = (b.bow ?? 40 * b.seed) + dt;
          b.pitch =
            -0.95 *
            Math.max(0, Math.min(1, Math.sin(b.bow * 1.1) * 2 - 0.7)) *
            (0.75 + 0.25 * Math.sin(b.bow * 13));
          if (Math.random() < dt * 0.25) b.yaw += R(-0.9, 0.9);
        } else if (b.down) b.pitch = 0;
        if (b.hop) {
          const h = b.hop;
          h.t = Math.min(1, h.t + (dt * 3.4) / h.n);
          const k = h.t * h.n,
            q = (Math.floor(k) + Math.min(1, (k % 1) * 1.6)) / h.n,
            u = h.t >= 1 ? 1 : q;
          b.x = h.x + (h.X - h.x) * u;
          b.z = h.z + (h.Z - h.z) * u;
          b.y = this.ground(b.x, b.z) + 0.01 + (h.t < 1 ? 0.16 * f.size * Math.sin(Math.min(1, (k % 1) * 1.6) * Math.PI) : 0); // prettier-ignore
          b.pitch *= 0.2;
          if (h.t >= 1 || !b.down) b.hop = null;
        }
        if (k >= most || (b.down && f.afoot) || i >= (f.show ?? B.length)) continue;
        v.center.set(b.x + from.x, b.y + from.y, b.z + from.z);
        v.radius = 2;
        if (!this.stage.frustum.intersectsSphere(v)) continue;
        A.set([b.x, b.y, b.z, f.size * (0.9 + 0.2 * b.seed)], k * 4);
        H.set([b.yaw, b.pitch, b.roll, b.beat], k * 4);
        F.set(
          [Math.max(b.fold, b.down ? 0 : (b.shut ?? 0) * 0.8), (b.look ?? f.look) + (b.loot ? 0.25 : 0)],
          k * 2,
        ); // one of them may look different from its flock
        k++;
        // `each`: so many more fly with it, each at a place of its own beside it that drifts about, for a flock of a thousand
        for (let j = 1; j < f.each && k < most; j++, k++) {
          const q = b.seed * 97 + j * 2.4,
            u = b.spot || b.down ? 0.22 : 1,
            r = f.loose * u * (0.45 + 0.55 * ((b.seed * 53 + j * 0.618) % 1)),
            a = q + 0.35 * Math.sin(this.t * 0.6 + q),
            e = Math.sin(q * 1.7 + 0.5 * Math.sin(this.t * 0.45 + j));
          // drawn out along the way it flies, so that the flock streams
          const o = Math.cos(a) * r * (b.down ? 1 : 1.7),
            w = Math.sin(a) * r * (b.down ? 1 : 0.75),
            [sy, cy] = [Math.sin(b.yaw), Math.cos(b.yaw)];
          A.set([b.x + sy * o + cy * w, b.y + e * r * 0.6 * (b.down ? 0.3 : 1), b.z + cy * o - sy * w, f.size * (0.9 + 0.2 * ((q * 7) % 1))], k * 4); // prettier-ignore
          H.set([b.yaw + 0.12 * e, b.pitch, b.roll, b.beat + q], k * 4);
          F.set([b.fold, f.look], k * 2);
        }
      }
    }
    if (this.streams.length) k = this.#pour(dt, k, most);
    for (const s of this.lines)
      for (const b of s.birds) {
        v.center.set(b.x + from.x, b.y + from.y, b.z + from.z);
        v.radius = s.size;
        if (k >= most || !this.stage.frustum.intersectsSphere(v)) continue;
        A.set([b.x, b.y, b.z, s.size * (0.94 + 0.12 * b.seed)], k * 4);
        H.set([b.yaw, b.pitch, b.roll, b.beat], k * 4);
        F.set([0, LOOKS[s.look]], k * 2);
        k++;
      }
    this.g.instanceCount = k;
    this.mesh.visible = k > 0;
    this.at.needsUpdate = this.how.needsUpdate = this.fold.needsUpdate = true;
  }
}
