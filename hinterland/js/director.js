// The camera of a film: shots that are data, played in the game as it is, a frame at a time. Nothing here is a set: what a shot shows is
// the game's own country at an hour of its own day. tools/film.mjs steps it and writes the pictures; film/ holds the lists of shots.
// base/lens.js makes the picture look filmed. js/cinema.js plays a whole film live, in the game.
//
// A shot: { name, seconds,
//   T: 0.55 or [0.55, 0.8],   the hour, as a share of the day from dawn, or the hours it runs through: that is a time-lapse
//   day: 3,                   which day, counted from the first (the moon's shape follows from it, and who is where)
//   sky: 'clear',             a kind of weather from base/air.js
//   from: { x, z, yaw } or (g) => that,   the place that `cam` is measured from: x to its right, z behind it, heights from the ground there
//   cam: [key, key, ...] or a ready-made move, move.push({ ... }): see below
//   ease: 'soft',             'soft' starts and ends gently, 'in' only starts so, 'out' only ends so, 'even' goes on through both cuts.
//                             Cutting away from a camera that is still moving looks better than waiting until it stands
//   hand: 0.4,                how much a hand shakes that holds the camera; 0 for a stand
//   grade: 'gold',            how it is developed: a name from GRADES in base/lens.js, or one's own
//   stop: 2.8,                the f-number: 1.4 leaves only the face sharp, 11 everything. shutter: 0.5, how much movement blurs
//   aurora: 0..1 or [a, b],
//   who: true,                the traveller is in the picture and stays where the shot puts them
//   walk: [[x, z], ...],      the traveller walks this way, in the frame of `from`. pace: metres a second (1.4). It brings `who` with it
//   hold: 0,                  what is in their hand, by its number in base/arms.js; nothing, unless the shot says so
//   cast: { baker: (g, d) => d.near(o => o.p.job === 'baker') },   names for whoever else is followed. 'hero' is always the traveller
//                             walk and cam may both be (g, d) => what they are, for a way that is found in the country, such as a road
//   alone: true,              nobody else is on the road for as long as it lasts
//   tall: { ... },            what is different when the picture is higher than it is wide, as on a telephone held upright
//   play: true,               the game takes them for played: they walk by g.body and the days go on
//   set(g, d), each(g, t, dt, d), late(g, t, dt, d), end(g, d) }   anything else; t in seconds
//
// A key says where the camera is at t (0 to 1; left out, they are spread evenly), in one of two ways that can follow one another in a shot:
//   { t, at: [x, up, z], look: [x, up, z] or 'hero' or ['hero', 'face'], fov, roll }     in the frame of `from`
//   { t, on: 'hero', part: 'face', size: 'close', side: 40, rise: 5, fov, roll, frame: [x, y] }     about somebody, and it goes where they go
//     part: 'face', 'chest', 'hands', 'knees', 'feet', or how high in metres.
//     size: how much of them fills the height of the picture, in metres or as a name from SIZES. The distance follows from it and the lens.
//     side: from where, in degrees: 0 in front of them, 90 to their left, 180 behind, -90 to their right. rise: how far above, in degrees.
//     frame: where in the picture they are, -1 to 1 across and up; [0.33, 0] leaves room on the left. turn: true, and `side` turns when they do.
//   fov is the height of the view in degrees: 12 a long lens, 25 a portrait, 40 ordinary, 60 wide.
//   focus: metres, a name as in `look`, or a place [x, up, z]; left out, whoever or whatever is looked at. A new one in a later key pulls focus.
import { sample, water, out } from './map.js';
import { lerp, smooth, noise } from 'base/random.js';
import { Lens, RAYS } from 'base/lens.js';

const WIDE = 2.39; // a film's picture is so many times as wide as it is high
const RAD = Math.PI / 180,
  wrap = a => a - 6.2831853 * Math.round(a / 6.2831853),
  span = (v, u, or) => (v === undefined ? or : Array.isArray(v) ? lerp(v[0], v[1], u) : v),
  hypot = Math.hypot,
  num = v => typeof v === 'number';
export const SIZES = {
  detail: 0.3,
  close: 0.6,
  chest: 0.95,
  waist: 1.3,
  knees: 1.8,
  full: 2.6,
  wide: 7,
  far: 22,
  vast: 80,
};
const PARTS = { face: 1.6, chest: 1.3, hands: 0.95, knees: 0.5, feet: 0.08 };

// Moves that films are made of. Each takes what a key takes, and gives back a list of keys.
const two = (a, b) => [a, b];
export const move = {
  // Slowly nearer: something matters.
  push: ({ size = 'waist', by = 0.62, ...o } = {}) =>
    two({ ...o, size }, { ...o, size: (SIZES[size] ?? size) * by }),
  // Away from somebody until the country is larger than they are.
  pull: ({ size = 'chest', to = 'far', rise = 6, high = 16, ...o } = {}) =>
    two({ ...o, size, rise }, { ...o, size: to, rise: high }),
  // Round them.
  orbit: ({ side = 150, by = 60, ...o } = {}) => two({ ...o, side }, { ...o, side: side + by }),
  // Along with somebody who walks, drifting a little from one place beside them to another.
  track: ({ side = 80, drift = 16, ...o } = {}) =>
    two({ size: 'full', ...o, side: side - drift / 2 }, { size: 'full', ...o, side: side + drift / 2 }),
  // Up from beside them, on an arm, while they stay in the picture.
  crane: ({ size = 'waist', to = 'far', rise = 2, high = 38, ...o } = {}) =>
    two({ ...o, size, rise }, { ...o, size: to, rise: high, frame: o.frameEnd ?? [0, -0.25] }),
  // The lens closes in while the camera draws back, so that the background comes nearer and they stay as large as they were.
  vertigo: ({ size = 'chest', fov = 55, to = 18, ...o } = {}) =>
    two({ ...o, size, fov }, { ...o, size, fov: to }),
};

// Follows a value without lagging behind one that moves evenly: a camera has weight, but it does not get left behind.
class Glide {
  constructor(k) {
    this.k = k;
    this.p = null;
  }
  to(v, dt) {
    if (!this.p || dt <= 0) {
      if (!this.p) {
        this.p = [...v];
        this.v = v.map(() => 0);
      }
      return this.p;
    }
    if (v.some((q, i) => Math.abs(q - this.p[i]) > 12)) {
      this.p = [...v];
      this.v.fill(0);
      return this.p;
    }
    const q = Math.exp(-this.k * dt),
      a = 1 - q * q,
      b = (1 - q) ** 2;
    v.forEach((w, i) => {
      const g = this.p[i] + this.v[i] * dt,
        r = w - g;
      this.p[i] = g + a * r;
      this.v[i] += (b * r) / dt;
    });
    return this.p;
  }
}
// Between numbers that lie at the times T: a curve through all of them that never turns sharply. w: which of them u lies in and how far.
const curve = (T, V, u) => {
  const n = V.length;
  if (n === 1) return V[0];
  let i = 0;
  while (i < n - 2 && u > T[i + 1]) i++;
  const h = T[i + 1] - T[i] || 1e-6,
    k = Math.max(0, Math.min(1, (u - T[i]) / h)),
    d = j => (V[j + 1] - V[j]) / (T[j + 1] - T[j] || 1e-6),
    m = j => (j === 0 ? d(0) : j === n - 1 ? d(n - 2) : (d(j - 1) + d(j)) / 2),
    k2 = k * k,
    k3 = k2 * k;
  return (
    (2 * k3 - 3 * k2 + 1) * V[i] +
    (k3 - 2 * k2 + k) * h * m(i) +
    (3 * k2 - 2 * k3) * V[i + 1] +
    (k3 - k2) * h * m(i + 1)
  );
};
// Time as the camera feels it: how long it takes to come up to speed and to slow down, as shares of the shot.
const EASE = { soft: [0.35, 0.35], in: [0.4, 0], out: [0, 0.4], even: [0, 0] };
const eased = (u, [a, b]) => {
  const v = 1 / (1 - a / 2 - b / 2);
  if (u < a) return (v * u * u) / (2 * a);
  if (u > 1 - b) return 1 - (v * (1 - u) ** 2) / (2 * b);
  return v * (u - a / 2);
};

// A place by its name, for `from`: at('cities', 'Meridian, the market') as js/visit.js lists them, moved by [x, z] and turned by degrees.
export const at =
  (land, name, [dx, dz] = [0, 0], turn = 0) =>
  g => {
    const p = g.places
        .find(l => l.id === land)
        .list.find(s => s[0].includes(name))[1](),
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw);
    return { x: p.x + dx * c + dz * s, z: p.z - dx * s + dz * c, yaw: p.yaw + turn * RAD };
  };

export class Director {
  // live: it is watched while it is made. Then a cut may not take long: ground that is there already is not made again.
  constructor(g, { lens = true, live = false } = {}) {
    this.g = g;
    this.live = live;
    const { stage } = g,
      { glass, patience, wide } = stage;
    this.was = { glass, patience, wide };
    this.shot = null;
    this.t = 0;
    this.day = Math.floor(g.st.T); // the same for every shot that does not name one, whichever is taken first
    g.stage.glass = 1; // the lakes give back the mountains and the sky
    g.stage.patience = live ? 3 : 40; // ms a frame for ground still being made: nobody is waiting, unless it is live
    this.lens = lens ? new Lens(g.stage, { rays: live ? RAYS.live : RAYS.film }) : null;
    if (live) {
      stage.clip.album = new Map();
      stage.settle = (T, l) => {
        if (l !== undefined) return;
        for (let i = 0; i < 2; i++) stage.clip.update(stage.eye.x, stage.eye.z, T, 0); // what is remembered, then what it lacks at its edges
        stage.frame = 0;
      };
    }
    this.lens?.on(true);
  }
  // The camera goes back to the game.
  close() {
    this.finish();
    const { stage } = this.g;
    this.lens?.on(false);
    Object.assign(stage, this.was);
    if (this.live) {
      stage.clip.album = null;
      delete stage.settle;
    }
    stage.rise(0, true);
    stage.size.w = 0; // and has its own lens again
  }
  // How high the view has to be where the picture is narrower than a film's, so that what was side by side stays in it: part of the way,
  // because people should not get too small either.
  #room(fov, a) {
    return a >= WIDE ? fov : (360 / Math.PI) * Math.atan(Math.tan((fov * RAD) / 2) * (WIDE / a) ** 0.5);
  }
  // From the shot's own frame into the world, and the height of the ground (or the water) there.
  place([x, up, z]) {
    const { frame: f } = this,
      c = Math.cos(f.yaw),
      s = Math.sin(f.yaw);
    return [f.x + x * c + z * s, f.y + up, f.z - x * s + z * c];
  }

  // ---------------------------------------------------------------- who is in it
  // The nearest of the people about for whom fits(o) holds. Whoever it is is followed by name from then on.
  near(fits = () => true, to = this.g.st) {
    const { crowd } = this.g,
      o = crowd.list
        .filter(o => !o.dead && fits(o))
        .sort((a, b) => hypot(a.x - to.x, a.z - to.z) - hypot(b.x - to.x, b.z - to.z))[0];
    if (!o) return null;
    let was = o;
    return () => (was = crowd.list.find(q => q.id === o.id) ?? was);
  }
  // Where somebody is now: { x, y, z, yaw, tall, sit }.
  who(name) {
    const { g } = this;
    if (name === 'hero' || !name)
      return { id: 'hero', x: g.st.x, y: g.st.y, z: g.st.z, yaw: g.one.yaw, tall: 1, sit: g.look.sit };
    let o = this.cast[name];
    if (typeof o === 'function') o = o();
    if (!o) throw new Error(`Nobody in the shot "${this.shot.name}" is called ${name}`);
    return { yaw: 0, tall: 1, sit: 0, id: name, ...o };
  }
  // The same, moving as smoothly as a camera on them should.
  #glided(name) {
    return this.at.get(name) ?? this.#follow(name, 0);
  }
  #follow(name, dt) {
    const o = this.who(name),
      s = (this.soft[name] ??= { p: new Glide(5), yaw: new Glide(1.6), was: o.yaw });
    s.was += wrap(o.yaw - s.was);
    const [x, y, z] = s.p.to([o.x, o.y, o.z], dt),
      r = { ...o, x, y, z, yaw: s.yaw.to([s.was], dt)[0] };
    this.at.set(name, r);
    return r;
  }
  #high(o, part = 'chest') {
    const h = num(part) ? part : PARTS[part];
    return h * (num(part) ? 1 : (o.tall ?? 1)) - (h > 0.6 ? 0.5 * (o.sit ?? 0) : 0);
  }
  // A place that a key names: [x, up, z] in the frame, a name, or a name and a part.
  #spot(v, part) {
    if (Array.isArray(v) && num(v[0])) return this.place(v);
    const [n, p] = Array.isArray(v) ? v : [v, part],
      o = this.#glided(n);
    return [o.x, o.y + this.#high(o, p), o.z];
  }

  // ---------------------------------------------------------------- where the camera is
  #glide(u) {
    const { shot, keys: l, T } = this,
      k = eased(u, Array.isArray(shot.ease) ? shot.ease : EASE[shot.even ? 'even' : (shot.ease ?? 'soft')]),
      of = f => curve(T, l.map(f), k),
      fov = of(q => q.fov ?? shot.fov ?? 40),
      roll = of(q => q.roll ?? 0);
    let at, look, part;
    if (l.every(q => q.on && q.on === l[0].on)) {
      // All about one person: round them, not straight through them.
      const o = this.#glided(l[0].on),
        size = Math.exp(of(q => Math.log(SIZES[q.size] ?? q.size ?? SIZES.waist))),
        side =
          of(q => q.side ?? 140) * RAD +
          (this.turned[l[0].on] ??= o.yaw) +
          (l[0].turn ? o.yaw - this.turned[l[0].on] : 0) +
          this.shift,
        rise = of(q => q.rise ?? 4) * RAD,
        high = of(q => this.#high(o, q.part)),
        d = size / 2 / Math.tan((fov * RAD) / 2),
        c = [o.x, o.y + high, o.z];
      at = [
        c[0] - Math.sin(side) * Math.cos(rise) * d,
        c[1] + Math.sin(rise) * d,
        c[2] - Math.cos(side) * Math.cos(rise) * d,
      ];
      look = c;
      part = c;
    } else {
      const P = l.map(q => {
        if (!q.on) return { at: this.place(q.at), look: this.#spot(q.look) };
        const o = this.#glided(q.on),
          f = (q.fov ?? shot.fov ?? 40) * RAD,
          d = (SIZES[q.size] ?? q.size ?? SIZES.waist) / 2 / Math.tan(f / 2),
          a = (q.side ?? 140) * RAD + (this.turned[q.on] ??= o.yaw) + this.shift,
          r = (q.rise ?? 4) * RAD,
          c = [o.x, o.y + this.#high(o, q.part), o.z];
        return {
          at: [
            c[0] - Math.sin(a) * Math.cos(r) * d,
            c[1] + Math.sin(r) * d,
            c[2] - Math.cos(a) * Math.cos(r) * d,
          ],
          look: c,
        };
      });
      at = [0, 1, 2].map(i =>
        curve(
          T,
          P.map(p => p.at[i]),
          k,
        ),
      );
      look = [0, 1, 2].map(i =>
        curve(
          T,
          P.map(p => p.look[i]),
          k,
        ),
      );
      part = look;
    }
    // what is sharp: distances are mixed as an eye does it, so that a pull of focus is not all in its last moment
    const dist = q => {
      if (num(q.focus)) return q.focus;
      const s = q.focus ? this.#spot(q.focus, 'face') : part;
      return Math.max(0.2, hypot(s[0] - at[0], s[1] - at[1], s[2] - at[2]));
    };
    const pull = shot.pull ?? null, // [from, to]: when in the shot focus is pulled, if it is not to take all of it
      ku = pull ? smooth(pull[0], pull[1], u) : k,
      focus =
        1 /
        curve(
          T,
          l.map(q => 1 / dist(q)),
          ku,
        );
    return {
      at,
      look,
      fov,
      roll,
      focus,
      frame: [0, 1].map(i => of(q => q.frame?.[i] ?? 0)),
      stop: of(q => q.stop ?? shot.stop ?? 2.8),
    };
  }
  #aim() {
    const { shot, g, t } = this,
      { eye, cam } = g.stage,
      c = this.#glide(shot.seconds ? Math.min(1, t / shot.seconds) : 0),
      [x, y0, z] = c.at,
      l = c.look,
      d = hypot(l[0] - x, l[2] - z),
      h = (shot.hand ?? 0.25) * 0.011 * Math.min(1.4, c.fov / 34), // a long lens is on a stand
      low = Math.max(sample(x, z), water(x, z)) + (shot.low ?? 0.25),
      y = Math.max(y0, low),
      f = g.stage.fixed ?? { w: innerWidth, h: innerHeight },
      fov = this.live ? this.#room(c.fov, f.w / f.h) : c.fov,
      tan = Math.tan((fov * RAD) / 2);
    Object.assign(eye, {
      x: x + 0.6 * h * noise(t * 0.6, 1.7, 1904),
      z: z + 0.6 * h * noise(t * 0.6, 4.7, 1905),
      y: y + 0.8 * h * noise(t * 0.7, 9.7, 1906),
      yaw:
        Math.atan2(x - l[0], z - l[2]) +
        Math.atan(c.frame[0] * tan * (f.w / f.h)) +
        h * noise(t * 0.7, 3.1, 1901),
      pitch: Math.atan2(l[1] - y, d) - Math.atan(c.frame[1] * tan) + h * noise(t * 0.8, 7.7, 1902),
      roll: c.roll + 0.5 * h * noise(t * 0.5, 5.3, 1903),
    });
    this.lift = y - low;
    if (Math.abs(cam.fov - fov) > 0.001) {
      g.stage.wide = [fov, fov];
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }
    this.lens?.set({ focus: c.focus, stop: c.stop, fov: c.fov });
  }
  // From which side nothing stands between the camera and whoever it is on, for the whole of the shot. Says what is still in the way.
  // Only for shots whose keys are all `on` somebody. Turns them all by as little as it has to; `fixed: true` in a shot leaves them alone.
  #clearing() {
    const { shot, keys: l, T, g } = this;
    this.shift = 0;
    this.blocked = 0;
    if (!l.every(q => q.on)) return;
    const o = this.#glided(l[0].on),
      path = this.path ?? [],
      along = m => {
        // where they will be after so many metres
        let a = [o.x, o.z];
        for (const p of path) {
          const n = hypot(p[0] - a[0], p[1] - a[1]);
          if (m <= n) return [a[0] + ((p[0] - a[0]) * m) / n, a[1] + ((p[1] - a[1]) * m) / n];
          m -= n;
          a = p;
        }
        return a;
      },
      cost = add => {
        let bad = 0;
        for (let i = 0; i <= 6; i++) {
          const u = i / 6,
            of = f => curve(T, l.map(f), u),
            fov = of(q => q.fov ?? shot.fov ?? 40) * RAD,
            d = Math.exp(of(q => Math.log(SIZES[q.size] ?? q.size ?? SIZES.waist))) / 2 / Math.tan(fov / 2),
            a = of(q => q.side ?? 140) * RAD + o.yaw + add,
            r = of(q => q.rise ?? 4) * RAD,
            [cx, cz] = l[0].on === 'hero' ? along(u * shot.seconds * (shot.pace ?? 1.4)) : [o.x, o.z],
            cy = sample(cx, cz) + 1.2;
          for (let m = 1; m <= d + 0.8; m += Math.max(1, d / 24)) {
            const x = cx - Math.sin(a) * Math.cos(r) * m,
              z = cz - Math.cos(a) * Math.cos(r) * m,
              y = cy + Math.sin(r) * m;
            if (sample(x, z) > y - 0.15) bad += 0.6;
            if (y < sample(x, z) + 14)
              for (const e of g.walls(x, z, 0.6)) {
                const away = hypot(e.d.x - x, e.d.z - z);
                if (e.tree ? away < 0.9 : g.solidAt(x, y, z)) bad += m > d - 1.5 ? 3 : 1;
              }
            else if (out.hue > 2) break;
          }
        }
        return bad;
      };
    let best = cost(0);
    if (best && !shot.fixed)
      for (let k = 1; k <= 10; k++)
        for (const s of [k * 9, -k * 9]) {
          const c = cost(s * RAD) + k * 0.12;
          if (c < best - 0.01) {
            best = c;
            this.shift = s * RAD;
          }
        }
    this.blocked = best;
  }
  #hour() {
    const { shot, g, t } = this,
      u = shot.seconds ? Math.min(1, t / shot.seconds) : 0;
    return (shot.day ?? this.day) + span(shot.T, u, 0.2);
  }

  // ---------------------------------------------------------------- playing it
  // Everything as it is at the beginning of a shot. A film is the same every time it is taken.
  begin(shot) {
    const { g } = this,
      { st, stage, skies } = g,
      f0 = stage.fixed ?? { w: innerWidth, h: innerHeight };
    if (shot.tall && f0.h > f0.w) shot = { ...shot, ...shot.tall };
    this.shot = shot;
    this.t = 0;
    this.cast = {};
    this.soft = {};
    this.turned = {};
    this.at = new Map();
    this.shift = 0;
    this.path = null;
    const f = (typeof shot.from === 'function' ? shot.from(g) : shot.from) ?? { x: 0, z: 0, y: 0 };
    this.frame = { yaw: 0, ...f, y: f.y ?? sample(f.x, f.z) };
    const made = v => (typeof v === 'function' ? v(g, this) : v),
      way = made(shot.walk);
    this.keys = made(shot.cam);
    const n = this.keys.length;
    this.T = this.keys.map((q, i) => q.t ?? (n > 1 ? i / (n - 1) : 0));
    this.hero = !!(shot.who || way);
    const { crowd } = g;
    if (shot.alone) crowd.show = (l, dt) => Object.getPrototypeOf(crowd).show.call(crowd, [], dt);
    g.shell.playing = !!(shot.play || shot.walk);
    st.night = null;
    st.T = this.#hour();
    skies.set(shot.sky ?? 'fair');
    skies.jump();
    const [cx, cz] = shot.clouds ?? [0.31, 0.62];
    stage.U.uCover.value.z = cx;
    stage.U.uCover.value.w = cz;
    g.quality.auto = false;
    st.sword = shot.hold ?? 0;
    const { hands } = g.shell;
    this.want ??= hands.want;
    hands.want = () => ({ x: 0, z: 0, jog: false });
    if (this.hero) {
      const w = way?.map(([x, z]) => this.place([x, 0, z])).map(p => [p[0], p[2]]),
        a = w?.[0] ?? [this.frame.x, this.frame.z],
        b = w?.[1];
      g.visit({ x: a[0], z: a[1], yaw: b ? Math.atan2(a[0] - b[0], a[1] - b[1]) : this.frame.yaw, pitch: 0 });
      this.path = w?.slice(1) ?? null;
      hands.want = () => this.#way();
    } else {
      // The camera's first place, before anybody it may be on is there: near enough for the country about it to be made.
      const q = this.keys[0],
        [x, , z] = q.on ? this.place([0, 0, 0]) : this.place(q.at);
      g.visit({ x, z, yaw: this.frame.yaw, pitch: 0 });
    }
    g.update(0);
    for (const [name, find] of Object.entries(shot.cast ?? {})) this.cast[name] = find(g, this);
    shot.set?.(g, this);
    this.lens?.set({ grade: shot.grade ?? 'film', shutter: shot.shutter ?? 0.5, bright: shot.bright ?? 1 });
    this.#clearing();
    this.lift = 0;
    this.#aim();
    this.#rise(true);
    if (!this.hero || this.lift > 30) {
      const { eye } = stage,
        { x, z } = eye;
      stage.settle(g.landT);
      g.wake(0, true);
      Object.assign(eye, { x, z });
      g.tend(0, true);
    }
    this.step(0);
    for (let i = 0; i < (shot.warm ?? 12); i++) {
      this.step(1 / 24, true); // cloth hangs, smoke has begun to rise
      if (!g.inside()) g.tend(1 / 24, false); // fires are found, doors opened
    }
    this.t = 0;
    stage.sky.update(this.#hour(), true);
    stage.light(this.#hour(), 60, { inside: 0.6 * g.look.shade }); // eyes are used to the light already
    this.lens?.cut();
    this.step(0);
    this.draw(true);
  }
  // Which way the traveller goes: on along the path, and standing at its end.
  #way() {
    const { st } = this.g,
      { path, shot } = this;
    while (path?.length && hypot(path[0][0] - st.x, path[0][1] - st.z) < (path.length > 1 ? 1 : 0.25))
      path.shift();
    if (!path?.length) return { x: 0, z: 0, jog: false };
    const [x, z] = path[0],
      pace = shot.pace ?? 1.4,
      to = Math.atan2(st.x - x, st.z - z);
    st.yaw += wrap(to - st.yaw) * 0.06;
    const a = wrap(to - st.yaw),
      jog = pace > 2.1,
      m = Math.min(1, pace / (jog ? 5.4 : 2.1));
    return { x: -Math.sin(a) * m, z: -Math.cos(a) * m, jog };
  }
  #rise(now) {
    const { stage } = this.g,
      h = this.lift > 30 ? this.lift : 0;
    if (now || h || stage.lift) stage.rise(h, now);
  }
  // dt seconds on. still: the shot's own clock stands.
  step(dt, still) {
    const { g, shot } = this,
      { st, stage, one, sky, skies } = g,
      { eye, U } = stage;
    if (dt) this.lens?.note();
    if (!still) this.t += dt;
    const { t } = this,
      fast = Array.isArray(shot.T),
      T = this.#hour();
    if (!shot.play) st.T = T;
    this.#aim();
    if (!this.hero) Object.assign(st, { x: eye.x, z: eye.z, y: sample(eye.x, eye.z) });
    shot.each?.(g, t, dt, this);
    g.update(dt);
    if (this.hero) {
      one.mesh.visible = stage.bodySeen = true;
      U.uMan.value.w = 1;
    } else {
      one.mesh.visible = stage.bodySeen = false;
      for (const m of [g.fight.mesh, g.fight.board, g.fight.pack]) m.visible = false; // what they carry, too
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
    }
    if (fast || this.lift > 30) stage.fresh = true; // all shadows, every picture, where light or camera hurry: they must not go by jerks
    if (shot.aurora !== undefined) g.air.aurora(span(shot.aurora, smooth(0, 1, t / shot.seconds)));
    for (const n of new Set(['hero', ...Object.keys(this.cast)]))
      if (n !== 'hero' || this.hero) this.#follow(n, dt);
    this.#aim();
    this.#rise(false);
    // the walker's place is not the camera's: what was moved for the one is put right for the other
    U.uMan.value.set(st.x - eye.x, st.y - eye.y, st.z - eye.z, U.uMan.value.w);
    if (this.lens)
      this.lens.movers = [
        ...(this.hero ? [{ id: 'hero', x: g.st.x, y: g.st.y, z: g.st.z, tall: 1.8 }] : []),
        ...g.crowd.list.map(o => ({ id: o.id, x: o.x, y: o.y, z: o.z, tall: 1.8 * (o.tall ?? 1) })),
      ];
    shot.late?.(g, t, dt, this);
  }
  draw(full = false) {
    const { g, lens } = this;
    if (!lens) return g.draw(full);
    lens.open();
    g.draw(full);
    lens.develop();
  }
  finish() {
    const { g, shot } = this;
    if (!shot) return;
    shot.end?.(g, this);
    delete g.crowd.show;
    if (this.want) g.shell.hands.want = this.want;
    this.want = null;
    g.air.aurora?.(null);
    this.shot = null;
  }
}
