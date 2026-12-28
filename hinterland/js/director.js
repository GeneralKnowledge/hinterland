// The camera of a film: shots that are data, played in the game as it is, a frame at a time. Nothing here is a set: what a shot shows is
// the game's own country at an hour of its own day. tools/film.mjs steps it and writes the pictures; film/ holds the lists of shots.
//
// A shot: { name, seconds,
//   T: 0.55 or [0.55, 0.8],   the hour, as a share of the day from dawn, or the hours it runs through: that is a time-lapse
//   day: 3,                   which day, counted from the first (the moon's shape follows from it)
//   sky: 'clear',             a kind of weather from base/air.js
//   from: { x, z, yaw } or (g) => that,   the place that `cam` is measured from: x to its right, z behind it, heights from the ground there
//   cam: [{ t, at: [x, up, z], look: [x, up, z], fov, roll }],   t from 0 to 1; between two of them the camera glides
//   hand: 0.4,                how much a hand shakes that holds the camera; 0 for a stand
//   aurora: 0..1 or [a, b],
//   who: true,                the traveller is in the picture and stays where the shot puts them
//   play: true,               the game takes them for played: they walk by g.body and the days go on
//   set(g, d), each(g, t, dt, d), end(g, d) }   anything else; t in seconds
import { sample, water } from './map.js';
import { lerp, smooth, noise } from 'base/random.js';

const ease = u => u * u * (3 - 2 * u),
  span = (v, u, or) => (v === undefined ? or : Array.isArray(v) ? lerp(v[0], v[1], u) : v);
export class Director {
  constructor(g) {
    this.g = g;
    this.shot = null;
    this.t = 0;
    g.stage.glass = 1; // the lakes give back the mountains and the sky
  }
  // From the shot's own frame into the world, and the height of the ground (or the water) there.
  place([x, up, z]) {
    const { frame: f } = this,
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw);
    return [f.x + x * c + z * s, f.y + up, f.z - x * s + z * c];
  }
  #glide(u) {
    const l = this.shot.cam,
      n = l.length,
      T = i => l[i].t ?? (n > 1 ? i / (n - 1) : 0);
    let i = 0;
    while (i < n - 2 && u > T(i + 1)) i++;
    const a = l[i],
      b = l[Math.min(n - 1, i + 1)],
      p = l[Math.max(0, i - 1)],
      q = l[Math.min(n - 1, i + 2)],
      w = T(Math.min(n - 1, i + 1)) - T(i) || 1,
      raw = Math.max(0, Math.min(1, (u - T(i)) / w)),
      k = this.shot.even ? raw : n > 2 ? raw : ease(raw),
      curve = (P, A, B, Q) =>
        A.map((v, j) => {
          if (n < 3) return lerp(v, B[j], k);
          const m0 = (B[j] - P[j]) / 2,
            m1 = (Q[j] - v) / 2,
            k2 = k * k,
            k3 = k2 * k;
          return (
            (2 * k3 - 3 * k2 + 1) * v + (k3 - 2 * k2 + k) * m0 + (3 * k2 - 2 * k3) * B[j] + (k3 - k2) * m1
          );
        });
    return {
      at: curve(p.at, a.at, b.at, q.at),
      look: curve(p.look, a.look, b.look, q.look),
      fov: lerp(a.fov ?? 40, b.fov ?? 40, k),
      roll: lerp(a.roll ?? 0, b.roll ?? 0, k),
    };
  }
  #aim() {
    const { shot, g, t } = this,
      { eye, cam } = g.stage,
      u = Math.min(1, t / shot.seconds),
      c = this.#glide(u),
      [x, y, z] = this.place(c.at),
      l = this.place(c.look),
      d = Math.hypot(l[0] - x, l[2] - z),
      h = (shot.hand ?? 0.25) * 0.011;
    Object.assign(eye, {
      x,
      z,
      y: Math.max(y, Math.max(sample(x, z), water(x, z)) + 0.25),
      yaw: Math.atan2(x - l[0], z - l[2]) + h * noise(t * 0.7, 3.1, 1901),
      pitch: Math.atan2(l[1] - y, d) + h * noise(t * 0.8, 7.7, 1902),
      roll: c.roll + 0.5 * h * noise(t * 0.5, 5.3, 1903),
    });
    if (Math.abs(cam.fov - c.fov) > 0.001) {
      g.stage.wide = [c.fov, c.fov * 1.25];
      cam.fov = c.fov;
      cam.updateProjectionMatrix();
    }
  }
  #hour() {
    const { shot, g, t } = this,
      u = shot.seconds ? Math.min(1, t / shot.seconds) : 0;
    return (shot.day ?? Math.floor(g.st.T)) + span(shot.T, u, 0.2);
  }
  // Everything as it is at the beginning of a shot. A film is the same every time it is taken.
  begin(shot) {
    const { g } = this,
      { st, stage, skies } = g;
    this.shot = shot;
    this.t = 0;
    const f = (typeof shot.from === 'function' ? shot.from(g) : shot.from) ?? { x: 0, z: 0, y: 0 };
    this.frame = { yaw: 0, ...f, y: f.y ?? sample(f.x, f.z) };
    g.shell.playing = !!shot.play;
    st.night = null;
    st.T = this.#hour();
    skies.set(shot.sky ?? 'fair');
    skies.jump();
    const [cx, cz] = shot.clouds ?? [0.31, 0.62];
    stage.U.uCover.value.z = cx;
    stage.U.uCover.value.w = cz;
    this.#aim();
    const { eye } = stage;
    if (!shot.who) g.visit({ x: eye.x, z: eye.z, yaw: eye.yaw, pitch: 0 });
    shot.set?.(g, this);
    g.quality.auto = false;
    this.step(0);
    for (let i = 0; i < (shot.warm ?? 12); i++) this.step(1 / 24, true); // cloth hangs, smoke has begun to rise
    this.t = 0;
    this.step(0);
    this.draw(true);
  }
  // dt seconds on. still: the shot's own clock stands.
  step(dt, still) {
    const { g, shot } = this,
      { st, stage, one, sky, skies } = g,
      { eye, U } = stage;
    if (!still) this.t += dt;
    const { t } = this,
      fast = Array.isArray(shot.T),
      T = this.#hour();
    if (!shot.play) st.T = T;
    this.#aim();
    if (!shot.who) Object.assign(st, { x: eye.x, z: eye.z, y: sample(eye.x, eye.z) });
    shot.each?.(g, t, dt, this);
    g.update(dt);
    if (!shot.who) {
      one.mesh.visible = stage.bodySeen = false;
      U.uMan.value.w = 0;
    }
    if (fast && dt) {
      // the clouds hurry too, and eyes keep up with the light
      const rush = (shot.T[1] - shot.T[0]) / shot.seconds,
        c = U.uCover.value;
      c.z -= U.uWind.value.x * dt * rush * (shot.rush ?? 0.9);
      c.w -= U.uWind.value.y * dt * rush * (shot.rush ?? 0.9);
      sky.update(T, true);
      stage.light(T, dt * 12, { inside: 0.6 * g.look.shade });
      stage.fresh = true;
    }
    if (shot.aurora !== undefined) g.air.aurora(span(shot.aurora, smooth(0, 1, t / shot.seconds)));
    this.#aim();
    shot.late?.(g, t, dt, this);
  }
  draw(full = false) {
    this.g.draw(full);
  }
  finish() {
    this.shot?.end?.(this.g, this);
    this.shot = null;
  }
}
