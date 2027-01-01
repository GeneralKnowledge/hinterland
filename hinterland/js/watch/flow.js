// A film in one breath: no cuts, and no story that anybody plays. The camera glides about a place, rises like an eagle, crosses the land while the days rush by
// below it, and comes down at the next. Nothing in it is acted: it goes where something lives at the hour at which that is about, and waits for it.
//   new Flow(g, w, stops) and every frame step(dt), as watch.js asks it.
// A stop: { place(g, w) → what it is about, or null to leave it out, with x and z; day: of the year; T: the hour, from sunrise; sky; secs; say: [[after secs, words]];
//   set(g, it, f): when the camera is on its way and still far off; each(g, it, f, dt); done(g, it, f): true once there is nothing more to wait for;
//   dives: the camera may go under water there;
//   aside(g, it): { x, z } where the traveller stands meanwhile, whom animals would run from: they are only there for whoever is near;
//   passes(t): how many days have gone by after t seconds there;
//   shots: [{ secs, wide, soft, eye(it, f, u) → { x, y, z }, look(it, f, u) → the same }], u 0..1, one flowing into the next;
//     soft: how blurred it is far behind whatever is looked at, as a share of the picture's height; left out, the longer the lens the softer. wide, soft: a number or (it, f, u) → one;
//   over: { days, aurora, high, say, by: [{ x, z }] }: the way from here to the next: how many days to see go by, and places to pass over }
import { sample, water } from '../map.js';
import { Lens, RAYS, GRADES, blurOf } from 'base/lens.js';

const { sin, cos, min, max, hypot, atan2, exp, PI, floor } = Math,
  YEAR = 96,
  BLEND = 4.2, // seconds from one shot into the next
  top = (x, z) => max(sample(x, z), water(x, z)),
  // out of doors, and what is seen is meant to be true: hardly any colour of its own
  GRADE = { ...GRADES.plain, warm: 0.12, hard: 0.12, glow: 0.07, grain: 0.007, edge: 0.14 },
  SOFT = 0.012, // a long lens, wide open
  softOf = wide => SOFT * soft((48 - wide) / 22),
  soft = u => ((u = max(0, min(1, u))), u * u * (3 - 2 * u)),
  mix = (a, b, k) => a + (b - a) * k,
  mix3 = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) }),
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI));

// Round something, from r metres off and h above it: a, the side it is seen from, da: how far it goes round meanwhile.
export const round =
  (r, h, a, da = 0.3, dr = 0) =>
  (p, u) => {
    const q = a + da * (u - 0.5),
      R = r + dr * u;
    return { x: p.x + sin(q) * R, y: p.y + h, z: p.z + cos(q) * R };
  };
// The side from which there is least between it and the camera; the nearest to `want` that will do. more: what counts besides, as less or more than 0.
export function open(g, p, want, r, more = () => 0) {
  const { grove } = g,
    near = grove.around(p.x, p.z, r + 1).map(e => e.d);
  let best = -1e9,
    at = want;
  for (let i = 0; i < 24; i++) {
    const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.262,
      s = sin(a),
      c = cos(a);
    let k = -0.12 * Math.ceil(i / 2) + more(a);
    for (const t of near) {
      const x = t.x - p.x,
        z = t.z - p.z,
        on = x * s + z * c;
      if (on > 0.8 && on < r + 0.8 && Math.abs(x * c - z * s) < 0.9) k -= 1.5;
    }
    for (const q of [0.35, 0.7, 1])
      k -= 1.4 * max(0, top(p.x + s * r * q, p.z + c * r * q) - p.y - 0.5 - 0.6 * q);
    if (k > best) [best, at] = [k, a];
  }
  return at;
}

export class Flow {
  constructor(g, w, stops) {
    Object.assign(this, { g, w, t: 0, u: 0, i: 0, mode: 'stop', words: '', wide: 40, drift: 0 });
    this.stops = stops
      .map(s => ({ ...s, it: s.place(g, w) }))
      .filter(s => s.it)
      .map(s => ({ ...s, day: s.it.day ?? s.day, long: s.shots.reduce((a, q) => a + q.secs, 0) }));
    if (g.stage.renderer) {
      this.lens = new Lens(g.stage, { rays: RAYS.live });
      this.lens.on(true);
    }
    this.was = { wide: [...g.stage.wide], patience: g.stage.patience, eyes: g.stage.eyes };
    g.stage.patience = 5;
    g.stage.wilderness = true; // no city is made for it that it does not fly right over (country.js), and none is changed (city.js)
    // the day of the first, and from then on each a little later in the same year, or in the next
    let day = floor(g.date() / YEAR) * YEAR - g.st.era;
    for (const s of this.stops) {
      while (day + s.day + s.T < g.st.T || (s.at0 = day + s.day + s.T) < (this.stops[this.stops.indexOf(s) - 1]?.at0 ?? 0)) day += YEAR; // prettier-ignore
      s.at = s.at0;
    }
    this.begin(0);
  }
  get stop() {
    return this.stops[this.i];
  }
  // Straight there, without the way: at the start, and for whoever skips.
  begin(i) {
    const { g, w } = this;
    this.i = i = (i + this.stops.length) % this.stops.length;
    const s = this.stop;
    if (g.st.T > s.at) for (const q of this.stops) while (q.at < g.st.T) q.at += YEAR;
    g.st.T = s.at;
    w.day = floor(s.at);
    g.skies.set(s.sky ?? 'clear');
    g.skies.jump();
    const p = this.#beside(s);
    g.visit({ x: p.x, z: p.z, yaw: 0, pitch: 0 });
    g.update(0);
    s.set?.(g, s.it, this);
    g.jumped();
    this.#arrive();
    this.pose = this.#shot(0);
    this.#eye(1);
    this.far = 0;
    this.lens?.cut();
    this.draw(true);
  }
  #arrive() {
    Object.assign(this, { mode: 'stop', t: 0, said: -1, words: '' });
    this.g.air.aurora(this.stop.aurora ?? null);
  }
  #beside(s) {
    return s.aside?.(this.g, s.it, this) ?? { x: s.it.x + 28, z: s.it.z + 12 };
  }
  // Where the camera would be at t seconds of this stop, and what it looks at: one shot, or on the way from one into the next.
  #shot(t, s = this.stop) {
    let at = 0,
      k = 0;
    while (k < s.shots.length - 1 && t > at + s.shots[k].secs) at += s.shots[k++].secs;
    const of = (q, t0) => {
        const u = max(0, min(1.15, (t - t0) / q.secs)),
          p = q.eye(s.it, this, u);
        const wide = num(q.wide ?? 40, s.it, this, u);
        return {
          eye: p,
          look: q.look(s.it, this, u),
          wide,
          soft: num(q.soft ?? softOf(wide), s.it, this, u),
        };
      },
      now = of(s.shots[k], at);
    if (!k || t - at > BLEND) return now;
    const was = of(s.shots[k - 1], at - s.shots[k - 1].secs),
      m = soft((t - at) / BLEND);
    return {
      eye: mix3(was.eye, now.eye, m),
      look: mix3(was.look, now.look, m),
      wide: mix(was.wide, now.wide, m),
      soft: mix(was.soft, now.soft, m),
    };
  }
  // ---- each frame. Gives back what is said now.
  step(dt) {
    const { g } = this;
    this.t += dt;
    const T = g.st.T;
    if (dt) this.lens?.note();
    if (this.mode === 'stop') this.#stay(dt);
    else this.#cross(dt);
    this.#eye(dt);
    g.stage.eyes = 1.6 + (45 * (g.st.T - T)) / max(dt, 0.01); // for the next: whoever sees days rush by is not dazzled by each morning
    g.stage.wide = [this.wide, this.wide];
    g.stage.cam.fov = this.wide * (innerHeight > innerWidth ? 1.35 : 1);
    g.stage.cam.updateProjectionMatrix();
    this.#focus(dt);
    return this.words;
  }
  // The lens: sharp where it looks, and a hand turns the ring after that, a little late. While it flies, what goes by below is drawn out by its speed.
  #focus(dt) {
    const { lens, at, g, pose } = this;
    if (!lens) return;
    const { eye } = g.stage,
      d = max(0.4, hypot(at.look.x - eye.x, at.look.y - eye.y, at.look.z - eye.z));
    this.far = this.far ? this.far * (d / this.far) ** (1 - exp(-dt * 2.6)) : d;
    const fov = g.stage.cam.fov,
      cross = this.mode === 'cross';
    lens.set({
      focus: this.far,
      // the f-number that gives that much
      stop: blurOf(fov, 1, this.far) / max(1e-5, pose.soft ?? 0),
      // a slow machine shows fewer pictures; they are not to be smeared the more for it
      shutter: cross
        ? 0.4 * min(1, 1 / 30 / max(dt, 1e-3)) * soft(this.t / 3) * soft((this.way.secs - this.t) / 3)
        : 0,
      grade: GRADE,
    });
  }
  // In place of the game's own way of drawing.
  draw(full) {
    this.lens?.open();
    this.g.draw(full);
    this.lens?.develop();
  }
  #live(dt, st) {
    const { g } = this,
      n = max(1, Math.ceil(dt / 0.1 - 0.01));
    for (let i = 0; i < n; i++) {
      Object.assign(g.st, st, { hp: 1, pitch: 0 });
      g.st.y = max(sample(g.st.x, g.st.z), water(g.st.x, g.st.z));
      g.update(dt / n);
    }
  }
  #stay(dt) {
    const { g, stop: s } = this;
    if (s.passes) {
      g.st.T = max(g.st.T, s.at + s.passes(this.t)); // days that go by while it stays
      this.w.day = floor(g.st.T);
    }
    this.#live(dt, this.#beside(s));
    s.each?.(g, s.it, this, dt);
    this.pose = this.#shot(this.t);
    // what has been said is not taken back: from one to a later one, or to nothing else
    (s.say ?? []).forEach(([t, say], i) => {
      if (this.t < t || i < this.said) return;
      const o = typeof say === 'function' ? say(g, s.it, this) : say;
      if (o) [this.words, this.said] = [o, i];
    });
    if (this.t > s.long && (s.done?.(g, s.it, this) ?? true)) this.#leave();
    else if (this.t > s.long + (s.waits ?? 30)) this.#leave();
  }
  #leave() {
    const { stop: s } = this,
      n = (this.i + 1) % this.stops.length;
    if (!n) return void (this.over = true);
    const to = this.stops[n],
      a = { ...g_eye(this.g) },
      far = hypot(to.it.x - a.x, to.it.z - a.z);
    this.#route(a, to, s.over ?? {}, far);
    Object.assign(this, { mode: 'cross', t: 0, to: n, T0: this.g.st.T, set: false, first: this.pose });
  }
  // The way: a line that bends, a point for each 1/60 of it, how high the ground is under it, and over that the height.
  #route(a, to, { high, by = [] }, far) {
    const N = 60,
      b = to.it,
      side = (this.i % 2 ? 1 : -1) * min(500, far * 0.16),
      dx = (b.x - a.x) / (far || 1),
      dz = (b.z - a.z) / (far || 1),
      P = [{ x: a.x, z: a.z }, ...by, { x: b.x, z: b.z }];
    // through the places it is to pass, as Catmull and Rom have it
    const on = u => {
      if (P.length === 2) {
        const w = side * sin(PI * u) ** 2;
        return { x: mix(a.x, b.x, u) - dz * w, z: mix(a.z, b.z, u) + dx * w };
      }
      const f = u * (P.length - 1),
        i = min(P.length - 2, floor(f)),
        t = f - i,
        [p, q, r, s] = [P[max(0, i - 1)], P[i], P[i + 1], P[min(P.length - 1, i + 2)]],
        c = k =>
          0.5 *
          (2 * q[k] +
            (r[k] - p[k]) * t +
            (2 * p[k] - 5 * q[k] + 4 * r[k] - s[k]) * t * t +
            (3 * q[k] - p[k] - 3 * r[k] + s[k]) * t ** 3);
      return { x: c('x'), z: c('z') };
    };
    const l = Array.from({ length: N + 1 }, (_, i) => on(i / N)),
      g = l.map(p => top(p.x, p.z)),
      // over a hill it is already up before it comes to it
      ground = g.map((_, i) =>
        max(...[-3, -2, -1, 0, 1, 2, 3].map(d => g[max(0, min(N, i + d))] - 6 * Math.abs(d))),
      );
    this.way = {
      l,
      ground,
      far,
      high: high ?? max(55, min(260, 40 + far * 0.05)),
      secs: min(24, 9 + far / 330),
    };
  }
  #on(u) {
    const { l, ground } = this.way,
      f = max(0, min(1, u)) * (l.length - 1),
      i = min(l.length - 2, floor(f)),
      k = f - i;
    return {
      x: mix(l[i].x, l[i + 1].x, k),
      z: mix(l[i].z, l[i + 1].z, k),
      y: mix(ground[i], ground[i + 1], k),
    };
  }
  #cross(dt) {
    const { g, way, w } = this,
      to = this.stops[this.to],
      o = this.stop.over ?? {},
      u = min(1, this.t / way.secs),
      // it gathers speed, and brakes before it is there
      go = u < 0.5 ? 0.5 * (2 * u) ** 2.6 : 1 - 0.5 * (2 - 2 * u) ** 2.6;
    // the time: all of the days between are lived through by the date; as many as one is to see go by the sky
    const see = o.days ?? 1,
      part = floor(to.at) - floor(this.T0),
      seen = min(part, see),
      hour0 = this.T0 % 1,
      whole = seen + (to.at % 1) - hour0,
      s = soft((u - 0.06) / 0.86) * whole + hour0,
      // the others are left out in the deep of the first night, a few each frame
      skip = s > 0.8 ? soft((s - 0.8) / 0.12) : 0,
      T = floor(this.T0) + s + Math.round((part - seen) * (whole + hour0 > 1 ? skip : soft(u)));
    g.st.T = max(g.st.T, T);
    w.day = floor(g.st.T);
    if (o.aurora) g.air.aurora(o.aurora * soft((0.05 - g.sky.sun.y) / 0.12));
    if (!this.set && u > (o.near ?? 0.45)) {
      this.set = true;
      g.skies.set(to.sky ?? 'clear');
      to.set?.(g, to.it, this);
    }
    // the traveller goes along below, and stops where they are to stand
    const p = this.#on(go),
      stand = this.#beside(to),
      k = soft((u - 0.55) / 0.3);
    this.#live(dt, { x: mix(p.x, stand.x, k), z: mix(p.z, stand.z, k), yaw: 0 });
    if (u > 0.6) to.each?.(g, to.it, this, dt);
    const up = way.high * soft(u / 0.42) * soft((1 - u) / 0.5),
      a = { x: p.x, y: p.y + 3 + up, z: p.z },
      f = this.#on(go + 0.09 + 0.05 * (1 - u)),
      ahead = { x: f.x, y: mix(f.y, a.y, 0.45), z: f.z },
      // from what it was looking at, to where it is going, to what it comes for
      end = this.#shot(0, to),
      out = soft(u / 0.2),
      into = soft((u - 0.62) / 0.38),
      turn = soft((u - 0.03) / 0.2),
      rise = {
        x: mix(this.first.eye.x, a.x, out),
        y: max(mix(this.first.eye.y, a.y, out), p.y + 1.2),
        z: mix(this.first.eye.z, a.z, out),
      };
    this.pose = {
      eye: mix3(rise, end.eye, into),
      look: mix3(turned(rise, this.first.look, ahead, turn), end.look, soft((u - 0.55) / 0.35)),
      wide: mix(mix(this.first.wide, 58, soft(u / 0.25)), end.wide, soft((u - 0.7) / 0.3)),
      soft: mix(mix(this.first.soft, 0, soft(u / 0.15)), end.soft, soft((u - 0.8) / 0.2)),
    };
    // up there it looks ahead, not straight down on what it has just left
    const { eye: e, look: l } = this.pose,
      deep = mix(3, 0.5, soft(u / 0.12) * soft((0.8 - u) / 0.25)) * hypot(l.x - e.x, l.z - e.z);
    l.y = max(l.y, e.y - deep);
    this.words =
      o.say && u > 0.12 && u < 0.85 ? (typeof o.say === 'function' ? o.say(g, to.it, this) : o.say) : '';
    if (u >= 1) {
      this.i = this.to;
      w.day = floor(g.st.T);
      this.#arrive();
    }
  }
  // A trunk between the camera and what it looks at: it goes round, to the side where that is nearest.
  #around(p, dt) {
    const { eye: e, look: l } = p,
      X = e.x - l.x,
      Z = e.z - l.z,
      d = hypot(X, Z);
    if (this.mode !== 'stop' || d < 2 || d > 45) this.round = 0;
    else if ((this.looked = (this.looked ?? 0) - dt) < 0 || dt >= 1) {
      this.looked = 0.25;
      const near = this.g.grove.around(l.x + X / 2, l.z + Z / 2, d / 2 + 5).map(t => t.d),
        was = this.round ?? 0;
      let least = 1e9;
      for (const a of [0, 0.12, -0.12, 0.25, -0.25, 0.4, -0.4, 0.6, -0.6, 0.85, -0.85, 1.1, -1.1]) {
        const c = cos(a),
          s = sin(a),
          x = (X * c + Z * s) / d,
          z = (Z * c - X * s) / d;
        let k = 0.5 * Math.abs(a) + 0.6 * Math.abs(a - was);
        for (const t of near) {
          const on = (t.x - l.x) * x + (t.z - l.z) * z,
            off = Math.abs((t.x - l.x) * z - (t.z - l.z) * x);
          if (on > 1 && on < d + 0.8 && off < 0.5 + 0.35 * (t.s ?? 1) + (0.5 * on) / d) k += 1 + on / d; // the nearer to the camera, the more it hides
        }
        if (k < least) [least, this.round] = [k, a];
      }
    }
    this.turn =
      (this.turn ?? 0) + ((this.round ?? 0) - (this.turn ?? 0)) * (dt >= 1 ? 1 : 1 - exp(-dt * 1.5));
    if (Math.abs(this.turn) < 0.002) return p;
    const c = cos(this.turn),
      s = sin(this.turn),
      x = l.x + X * c + Z * s,
      z = l.z + Z * c - X * s;
    return { ...p, eye: { x, y: e.y + max(-1, min(3, top(x, z) - top(e.x, e.z))), z } };
  }
  // Never in a trunk: it slides along the bark.
  #clear(p) {
    const e = { ...p.eye };
    for (const { d: t, solids } of this.g.grove.around(e.x, e.z, 3)) {
      const x = e.x - t.x,
        z = e.z - t.z,
        d = hypot(x, z) || 0.01,
        r = 0.75 + (solids?.[0].hi[0] ?? 0.4);
      if (d < r) ((e.x = t.x + (x / d) * r), (e.z = t.z + (z / d) * r));
    }
    return { ...p, eye: e };
  }
  #eye(dt) {
    const { g } = this,
      p = this.#clear(this.#around(this.pose, dt)),
      { eye } = g.stage;
    this.drift += dt;
    const d = this.drift,
      k = this.at ? 1 - exp(-dt * 5) : 1;
    // whoever moves is followed as by a hand, not as by a rod
    this.at = this.at && hypot(this.at.look.x - p.look.x, this.at.look.z - p.look.z) < 400 ? { eye: mix3(this.at.eye, p.eye, k), look: mix3(this.at.look, p.look, k) } : { eye: p.eye, look: p.look }; // prettier-ignore
    this.wide = p.wide;
    const { eye: e, look: l } = this.at,
      s = 0.02 * min(1, hypot(e.x - l.x, e.y - l.y, e.z - l.z) / 8);
    eye.x = e.x + s * sin(d * 0.7);
    eye.z = e.z + s * sin(d * 0.53 + 2);
    // over the ground and the water; `dives` of a stop: it may go under there
    const dives = this.mode === 'stop' && this.stop.dives;
    eye.y = max(e.y + s * sin(d * 0.61 + 1), dives ? sample(eye.x, eye.z) + 0.3 : top(eye.x, eye.z) + 0.28);
    // not through a trunk
    for (const { d: t } of g.grove.around(eye.x, eye.z, 1.2)) {
      const x = eye.x - t.x,
        z = eye.z - t.z,
        r = hypot(x, z) || 0.01,
        R = 0.55 + 0.35 * (t.s ?? 1);
      if (r < R && eye.y < sample(t.x, t.z) + 7) [eye.x, eye.z] = [t.x + (x / r) * R, t.z + (z / r) * R];
    }
    const yaw = atan2(eye.x - l.x, eye.z - l.z),
      by = wrap(yaw - (this.yaw ?? yaw));
    this.yaw = yaw;
    eye.yaw = yaw;
    eye.pitch = max(-1.45, min(1.2, atan2(l.y - eye.y, hypot(eye.x - l.x, eye.z - l.z))));
    // it leans into a bend
    this.lean =
      (this.lean ?? 0) +
      ((this.mode === 'cross' && dt ? max(-0.22, min(0.22, (by / dt) * 0.35)) : 0) - (this.lean ?? 0)) *
        (1 - exp(-dt * 1.4));
    eye.roll = this.lean;
    g.stage.looks = { x: eye.x, y: eye.y, z: eye.z, yaw, pitch: eye.pitch, roll: this.lean };
    const lift = eye.y - top(eye.x, eye.z) - 14;
    g.stage.rise(lift > 0 ? lift : 0); // low down everything is there as for somebody on foot
  }
  // On to the next at once.
  skip() {
    if (this.i + 1 >= this.stops.length) return false;
    this.at = null;
    this.begin(this.i + 1);
    return true;
  }
  end() {
    const { g, was } = this;
    this.lens?.on(false);
    g.stage.looks = null;
    g.stage.wilderness = false;
    g.air.aurora(null);
    g.stage.wide = was.wide;
    g.stage.patience = was.patience;
    g.stage.eyes = was.eyes;
    g.stage.cam.fov = was.wide[innerWidth > innerHeight ? 0 : 1];
    g.stage.cam.updateProjectionMatrix();
    g.stage.rise(0, true);
    for (const s of this.stops) s.end?.(g, s.it, this);
  }
}
const num = (v, ...o) => (typeof v === 'function' ? v(...o) : v);
const g_eye = g => ({ x: g.stage.eye.x, y: g.stage.eye.y, z: g.stage.eye.z });
// From looking at a to looking at b, turning on the spot and not looking through the ground between.
function turned(e, a, b, k) {
  const ya = atan2(a.x - e.x, a.z - e.z),
    yb = ya + wrap(atan2(b.x - e.x, b.z - e.z) - ya),
    ra = hypot(a.x - e.x, a.z - e.z),
    rb = hypot(b.x - e.x, b.z - e.z),
    y = mix(ya, yb, k),
    r = mix(max(1, ra), rb, k);
  return { x: e.x + sin(y) * r, y: mix(a.y, b.y, k), z: e.z + cos(y) * r };
}
