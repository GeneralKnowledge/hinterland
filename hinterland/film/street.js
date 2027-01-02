// One day of the street inside Meridian's first gate, from the oven to the watch (js/street/). Nobody is put anywhere: each shot looks up in that day's
// own plan who does the thing, and when, and goes there.
import { move } from '../js/director.js';
import { BEGIN, BELL, WEEK, COUNT } from '../js/street/rules.js';

// Everything up to the hour it is made to be: a street goes no further than the rest of the world has come (js/living.js, StreetLife.tend).
export function lived(g, L) {
  g.living.settle();
  g.living.advance(g.date());
  L.tend(true);
}
const life = (g, n) => g.cities[n].street,
  market = d => d % 2 !== 0 && d % WEEK !== COUNT,
  counting = d => ((d % WEEK) + WEEK) % WEEK === COUNT;
// who: (S, g) => [id, u] somebody and the moment of the street's day; or a moment alone. ok: which days will do. back: seconds before that moment.
const shot = (name, who, more) => ({
  name,
  seconds: 5,
  sky: 'clear',
  grade: 'plain',
  stop: 8,
  hand: 0.2,
  ease: 'even',
  ...more,
  from(g) {
    const L = life(g, more.city ?? 0),
      { st } = g,
      off = g.date() - st.T,
      o = {};
    if (!L.today) {
      // a city that nobody has come near yet
      const { x, z } = place(L, ...L.along.at(40));
      g.visit({ x, z, yaw: 0, pitch: 0 });
      while (!L.city.built) L.city.tend(0, true);
      L.tend(true);
    }
    // the next day of the right kind on which somebody does it
    for (let d = Math.floor(L.street.now) + 1; ; d++) {
      if (more.ok && !more.ok(d)) continue;
      st.T = d + 0.0005 - 1 + BEGIN - off;
      lived(g, L);
      const e = typeof who === 'number' ? [null, who] : who(L.street, g, L);
      if (!e) continue;
      const u = e[1] - (more.back ?? 0) / L.city.secs;
      this.day = 0;
      this.T = [d + u - 1 + BEGIN - off, d + u - 1 + BEGIN - off + this.seconds / L.city.secs];
      st.T = this.T[0];
      lived(g, L);
      this.id = e[0];
      const m = L.members.find(m => m.id === e[0]);
      if (m) L.where(m, o);
      else o.x = undefined;
      const w = m && more.high && L.slops.window(L.street.s.people[m.id]);
      if (w) Object.assign(o, w);
      const at = m ? o : place(L, ...(more.stand?.(L.street) ?? L.street.on(0, 40)));
      return {
        x: at.x,
        y: at.y,
        z: at.z,
        yaw: more.faces ? L.turn(L.street.face(L.street.baker, true)) : at.yaw,
      };
    }
  },
  cast: more.stand ? {} : { one: (g, d) => d.near(o => o.p?.id === 3000 + d.shot.id) },
});
// A place on the street, seen along it: behind is towards the gate.
const place = (L, u, v) => {
  const { at, up } = L.city,
    x = at.x + u,
    z = at.z + v;
  return { x, y: up.call(L.city, x, z), z, yaw: L.turn('along', u, v) + Math.PI };
};
// The stretch of somebody's day that fits, and the moment `k` of the way through it (0 to 1), or, with stay, so many seconds after they are there.
const when =
  (fits, { k = 0.5, stay } = {}) =>
  (S, g, L) => {
    for (const [id, way] of Object.entries(S.s.way))
      for (const w of way) {
        const p = S.s.people[id];
        if (p && fits(w, p, S, L))
          return [p.id, stay === undefined ? w[0] + (w[1] - w[0]) * k : w[1] + stay / S.set.secs];
      }
  };

// In the first city or the second.
export const shotsOf = city =>
  [
    [
      'oven',
      0.115,
      {
        faces: true,
        stand: S => S.front(S.baker, 0.5, 0.5),
        cam: [{ at: [-3.5, 1.7, 6], look: [0, 1.3, 0], fov: 48 }],
      },
    ],
    [
      'slops',
      when(w => w[5]?.bucket, { stay: 2 }),
      { cam: move.push({ on: 'one', size: 5, by: 0.8, side: 60, rise: 6, fov: 45 }) },
    ],
    [
      'window',
      when((w, p, S, L) => w[5]?.toss === 'window' && w[0] > 0.16 && w[0] < 0.45 && L.slops.window(p), {
        stay: -1.5,
      }),
      { seconds: 6.5, high: true, cam: [{ at: [2.6, -1.6, -5.2], look: [0.1, 1.2, 0], fov: 42 }] },
    ],
    [
      'step',
      when(w => w[5]?.toss === 'step' && w[0] > 0.145 && w[0] < 0.4, { stay: 0.4 }),
      { cam: move.push({ on: 'one', size: 4.5, side: 20, rise: 3, fov: 45 }) },
    ],
    [
      'pits',
      when(w => w[5]?.night && w[4] === 'pour', { stay: 4 }),
      { cam: move.push({ on: 'one', size: 5, side: 40, rise: 6, fov: 45 }) },
    ],
    [
      'bread',
      0.185,
      {
        faces: true,
        stand: S => S.front(S.baker, 0.5, 1),
        cam: [{ at: [4.5, 1.8, 6], look: [0, 1.1, 0.5], fov: 48 }],
      },
    ],
    [
      'hawker',
      when(w => w[5]?.tray && w[0] > 0.2, { stay: 3 }),
      { cam: move.push({ on: 'one', size: 3, side: 25, rise: 2, fov: 35 }) },
    ],
    [
      'porter',
      when(w => w[5]?.load === 'grain' && w[1] - w[0] > 0.02, { k: 0.8 }),
      { cam: move.track({ on: 'one', size: 3.6, side: 35, rise: 3, fov: 35 }) },
    ],
    [
      'market',
      0.36,
      {
        ok: market,
        stand: S => S.on(0, 55),
        cam: [{ at: [0, 5, 16], look: [0, 0.5, -10], fov: 50 }],
      },
    ],
    ['count', when((w, p, S) => S.of(p).trade === 'reckoner' && w[0] > 0.26 && w[4] === 'idle-talking', { stay: 2 }), { ok: counting, cam: move.push({ on: 'one', size: 6, side: 120, rise: 5, fov: 40 }) }], // prettier-ignore
    [
      'beggar',
      when(w => w[5]?.begs, { stay: 300 }),
      { cam: move.push({ on: 'one', part: 'knees', size: 2.6, side: 25, rise: 5, fov: 40 }) },
    ],
    ['lord', when((w, p, S) => S.s.busy[p.id] === 2 && S.rank(S.of(p)) === 'seat' && w[4] === 'idle-foldarms', { k: 0.6 }), { cam: move.track({ on: 'one', size: 4, side: 25, rise: 3, fov: 38 }) }], // prettier-ignore
    [
      'raker',
      when(w => w[4] === 'rake' && w[0] > 0.25, { stay: 4 }),
      { cam: move.push({ on: 'one', size: 4, side: 50, rise: 6, fov: 40 }) },
    ],
    [
      'evening',
      0.785,
      {
        stand: S => S.on(0, 37),
        cam: [{ at: [0, 2.2, 8], look: [0, 1.6, -10], fov: 50 }],
      },
    ],
    ['watch', when((w, p, S) => w[5]?.light && w[0] > BELL && p.id === S.s.watch[0], { k: 0.4 }), { cam: move.track({ on: 'one', size: 4.5, side: 30, rise: 3, fov: 38 }) }], // prettier-ignore
  ].map(([name, who, more]) => shot(name, who, { city, ...more }));
export const shots = shotsOf(0);
