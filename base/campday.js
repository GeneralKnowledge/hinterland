// A working day in a camp in the wild (bands.js), from waking to the evening by the fire: who does what, when, where, and what they carry from one to the
// next. It is worked out in the morning from the band as it is then, as a matter of the day alone, so that everybody who looks sees the same, and it can be
// gone through without any picture. What sort of band it is decides how they go about it: whoever runs like a wolf hunts like one and needs no spear, those
// who keep to the stag eat what the wood grows, those who keep to the raven pick up what others leave, and people who have only just run away set
// snares and carry buckets. Everybody has work they mostly do, from day to day the same.
//
//   const P = plan(b, day, { wake, gathers, land });      day: a whole number; gathers: whether they will tonight
//   at(P, id, u)      where one of them is when u of the day (0..1) has gone: { x, z, yaw, act, fours, seat, high ... }, from the fire, or null
//   yardAt(P, b, u)   what stands in the yard then, as yard() in camp.js takes it
//   P.job.get(id)     what their work is: 'hunt' 'gather' 'seek' 'scout' 'hides' 'watch' 'water' 'needle' 'wood' 'young'
//   P.catch           'deer' | 'small' | null, what the hunt brings home; P.kill: { u, x, z, up: when it is lifted, hung, skinned, gone }
// land, all of it from the fire and turned with the camp, and any of it may be missing: dry(x, z), high(x, z), water: [x, z] the nearest there is.
import { hash } from './random.js';
import { AT, by, onTrunk, way, dens, siteOf, DRUMS } from './camp.js';

const SECS = 2100, // in a day
  DONE = 0.612, // when work is over
  END = 0.7,
  WALK = 1.25,
  LADEN = 1.05,
  LOPE = 5.2,
  { sin, cos, atan2, hypot, PI, min, max, round, floor, ceil } = Math;
export const number = i =>
  typeof i === 'number' ? i : 5e4 + (parseInt(String(i).replace(/\D/g, ''), 10) || 0);
// How a band with these ways comes by its food.
export const living = ({ sign } = {}) => (sign === 'stag' ? 'gather' : sign === 'raven' ? 'seek' : 'hunt');
// What a day with this much luck in it (0.45 .. 1.55) brings home.
export const caught = (ways, luck, n) =>
  luck < 0.72 ? null : luck > (ways.sign ? 1.08 : 1.3) && n > 3 && living(ways) === 'hunt' ? 'deer' : 'small';
// How many loads of wood come in on a day when there are so many, and so many are people.
export const PILE = 9;
export const loads = b => max(0, min(ceil(PILE - (b.wood ?? 4)), 2 * max(1, floor(b.men.length / 3))));

const look = (x, z, X, Z) => atan2(x - X, z - Z); // the yaw that looks from one place at another
class Track {
  constructor(id, x, z, t, many, site, more) {
    Object.assign(this, { id, x, z, t: 0, many, site, legs: [] });
    this.until(t, more);
  }
  #leg(secs, x, z, more) {
    const t1 = this.t + secs / SECS;
    this.legs.push({ t0: this.t, t1, x0: this.x, z0: this.z, x1: x, z1: z, more });
    Object.assign(this, { t: t1, x, z });
  }
  // To a place, at v metres a second, round what stands in the way.
  go([x, z], v = WALK, more = {}) {
    for (const [X, Z] of [...way([this.x, this.z], [x, z], this.many, this.site), [x, z]]) {
      const d = hypot(X - this.x, Z - this.z);
      if (d > 0.05) this.#leg(d / v, X, Z, { ...more, yaw: look(this.x, this.z, X, Z), going: true });
    }
    return this;
  }
  stay(days, more = {}) {
    if (days > 0) this.#leg(days * SECS, this.x, this.z, more);
    return this;
  }
  until(t, more) {
    return this.stay(t - this.t, more);
  }
  // Along f(seconds) => [x, z] for so long.
  along(days, f, more) {
    const t0 = this.t;
    this.legs.push({ t0, t1: t0 + days, f, more: { ...more, going: true } });
    [this.x, this.z] = f(days * SECS);
    this.t += days;
    return this;
  }
}

// Where those practise who live by it (folkways.js `fights`): a ring trodden bare, and posts to strike at beside it. camps.js draws it.
export const HABIT = [9.2, -11.2], // and where they do what they do every day (daymarks.js)
  RING = [-17.2, -1.4],
  POSTS = [
    [-16.2, -5.6],
    [-18.4, -6],
    [-20.4, -5.2],
  ];
export function plan(b, day, { wake = 0.05, gathers = false, land = {}, drills = false, habit = null } = {}) {
  const men = b.men.filter(m => !m.out),
    ways = b.ways ?? {},
    many = b.men.length,
    n = men.length,
    { sign = null, skins = 0, call = 0, ink = null } = ways,
    fours = (ways.fours ?? 0) > 0.3,
    how = living(ways),
    seed = number(b.id ?? 1) + round((b.x ?? 0) * 3 + (b.z ?? 0) * 7), // not who is in it: a day goes on as it was when one of them dies
    h = (id, q) => hash(id, day * 13 + q, 1981),
    dry = land.dry ?? (() => true),
    won = b.today?.day === day ? b.today.got : caught(ways, 0.45 + 1.1 * h(seed, 1), n),
    got = won === 'deer' && (how !== 'hunt' || n < 2) ? 'small' : won,
    P = { day, job: new Map(), who: new Map(), catch: got, kill: null, logs: [], fed: [], beam: null, framed: null, meal: 0 }, // prettier-ignore
    ids = b.men.map(m => number(m.i)),
    seatOf = id => {
      const a = (max(0, ids.indexOf(id)) / max(1, many)) * 2 * PI + 0.4;
      return [sin(a) * 3.1, cos(a) * 3.1, a];
    },
    bed = i => {
      const l = dens(many, siteOf(b)),
        [x, z, y] = l[i % l.length],
        s = i < l.length ? -0.5 : 0.5;
      return [x + cos(y) * s, z - sin(y) * s, { act: 'sleeping', yaw: y + PI / 2, asleep: true }];
    },
    // Somewhere out there about so far away, where one can stand
    out = (q, r, spread = 0.2) => {
      for (let i = 0; i < 14; i++) {
        const a = h(seed, 40 + q) * 2 * PI + i * 0.45 * (i % 2 ? 1 : -1),
          d = r * (1 + spread * (h(seed, 60 + q + i) - 0.5)),
          p = [sin(a) * d, cos(a) * d];
        if (dry(...p) && dry(p[0] * 0.8, p[1] * 0.8) && dry(p[0] * 0.5, p[1] * 0.5)) return p;
      }
      return [sin(1) * min(r, 24), cos(1) * min(r, 24)];
    };
  if (!n) return P;
  // ---- whose work is what. The same people fall to it every day, because it goes by who they are.
  const free = new Set(men),
    take = (job, k, by = id => hash(id, job.length + job.charCodeAt(0), 1982)) => {
      const l = [...free].sort((p, q) => by(number(p.i), p) - by(number(q.i), q)).slice(0, max(0, k));
      for (const m of l) {
        free.delete(m);
        P.job.set(number(m.i), job);
      }
      return l.map(m => number(m.i));
    },
    kids = (b.young ?? []).filter(m => !m.out),
    ageOf = (id, m) => m.age ?? 19 + 34 * hash(id, 3, 1547),
    minder = kids.length && n > 3 ? take('young', 1, (id, m) => -ageOf(id, m)) : [],
    hunters = take(how, max(min(2, n), min(5, round(n * 0.36)))),
    tanner = how === 'hunt' || b.racks?.length ? take('hides', n > 4 ? 1 : 0) : [],
    scout = take('scout', n > 5 ? 1 : 0),
    water = take('water', land.water && n > 6 ? 1 : 0),
    watch = take('watch', n > 7 ? 1 : 0),
    needle = take('needle', n > 8 ? 1 : 0),
    wood = take('wood', 99),
    T = id => P.who.get(id);
  b.men.forEach((m, i) => {
    const id = number(m.i);
    if (m.out) return;
    const [x, z, more] = bed(i),
      t = new Track(id, x, z, wake + 0.012 * hash(id, 1, 1546), many, siteOf(b), more);
    P.who.set(id, t);
  });
  const sit = (t, u, more) => {
      const [x, z, a] = seatOf(t.id);
      if (t.t >= u) return t;
      return t.go([x, z]).until(u, { act: 'sit-ground-idle', sit: 1, yaw: a, ...more });
    },
    stand = (t, p, days, more, v, going) => t.go(p, v, going).stay(days, { yaw: p[2], ...more }),
    kneel = { act: 'fixing-kneeling' };

  // ---- those who bring the food
  const meet = out(1, 17, 0),
    far = out(2, how === 'hunt' ? 190 : 120),
    armed = fours ? { fours: true } : how === 'hunt' ? { gear: 1 } : {},
    v = fours ? LOPE : 1.45,
    [dx, dz] = [far[0] - meet[0], far[1] - meet[1]].map(
      q => q / (hypot(far[0] - meet[0], far[1] - meet[1]) || 1),
    ),
    set = wake + 0.034; // when they all go
  let home = 0;
  hunters.forEach((id, j) => {
    const t = T(id),
      s = (j - (hunters.length - 1) / 2) * 2.4,
      back = Math.abs(s) * 0.8,
      place = ([x, z]) => [x - dz * s - dx * back, z + dx * s - dz * back],
      at0 = place(meet);
    t.go(at0).until(set, { act: fours ? undefined : 'idle-listening', ...armed, yaw: look(...at0, ...far) });
    if (how !== 'hunt') {
      // bent over what grows there, or over what lies about, a few steps further each time
      t.go(place(far), v);
      for (let k = 0; k < 6; k++) {
        const a = h(id, 80 + k) * 6.28;
        t.go([t.x + sin(a) * 5, t.z + cos(a) * 5], 1.1).stay(0.012, { act: how === 'gather' ? 'farm-harvest' : 'fixing-kneeling', yaw: a }); // prettier-ignore
      }
      return;
    }
    // nearer, spread out round it, still; and then all at once
    const a = (j / hunters.length) * 5 + h(seed, 5) * 6,
      K = far,
      ring = r => [K[0] + sin(a) * r, K[1] + cos(a) * r];
    t.go(place([far[0] - dx * 45, far[1] - dz * 45]), v, armed);
    t.go(ring(24), fours ? 1.3 : 1.1, armed).until(set + (fours ? 0.075 : 0.125), { ...armed, act: fours ? undefined : 'idle-listening', yaw: look(...ring(24), ...K) }); // prettier-ignore
    t.go(ring(got === 'deer' ? 1.0 : 6), fours ? 7.5 : 3.2, armed);
  });
  Object.assign(P, { meet, set });
  const there = max(...hunters.map(id => T(id).t));
  if (how === 'hunt') {
    const [x, z] = far;
    if (got === 'deer') P.kill = { u: there - 0.0001, x, z, up: there + 0.014, yaw: h(seed, 6) * 6 };
    hunters.forEach(id => {
      const t = T(id);
      if (got === 'deer') t.until(there + 0.014, { ...kneel, yaw: look(t.x, t.z, x, z) });
      else
        for (let k = 0; k < 3; k++) {
          const a = h(id, 90 + k) * 6.28;
          t.go([x + sin(a) * 16, z + cos(a) * 16], fours ? 3 : 1.2, armed).stay(0.008, k === 2 && got ? { ...kneel } : { ...armed, act: fours ? undefined : 'idle-listening' }); // prettier-ignore
        }
    });
  }
  const load =
    got && { hunt: ['hares', 'hares'], gather: ['basket', 'hamper'], seek: ['sack', 'basket'] }[how];
  if (got === 'deer' && hunters.length > 1) {
    const [first, second, ...rest] = hunters,
      F = T(first),
      S = T(second),
      from = F.legs.length,
      end = by(AT.kill, 0.65, 0.75),
      lag = 2.1 / LADEN / SECS;
    F.go([P.kill.x, P.kill.z]).until(P.kill.up + 0.004, kneel);
    S.go([P.kill.x + dx * 2.1, P.kill.z + dz * 2.1]).until(P.kill.up + 0.004, kneel);
    F.go(end, LADEN, { act: 'slung' });
    home = F.t;
    // the other end of the pole comes along the same way, two steps behind
    for (const l of F.legs.slice(from)) {
      if (l.more.act !== 'slung' || l.t0 + lag >= home) continue;
      const t1 = min(home, l.t1 + lag),
        k = (t1 - l.t0 - lag) / (l.t1 - l.t0),
        x1 = l.x0 + (l.x1 - l.x0) * k,
        z1 = l.z0 + (l.z1 - l.z0) * k;
      if (S.x !== l.x0 || S.z !== l.z0) S.go([l.x0, l.z0], hypot(S.x - l.x0, S.z - l.z0) / max(0.5, (l.t0 + lag - S.t) * SECS), { act: 'under' }); // prettier-ignore
      S.legs.push({ t0: S.t, t1, x0: S.x, z0: S.z, x1, z1, more: { ...l.more, act: 'under' } });
      Object.assign(S, { t: t1, x: x1, z: z1 });
    }
    F.stay(0.008, { act: 'tie', high: 1.75, yaw: end[2] });
    stand(S, by(AT.kill, 0.65, -0.75), 0.006, { act: 'tie', high: 1.75 });
    for (const id of rest) {
      const t = T(id),
        s = h(id, 7) > 0.5 ? 1 : -1;
      t.until(P.kill.up + 0.007, kneel).go([-7.5 + 2.5 * s, 11.9], LADEN * 1.02, armed.gear ? armed : {});
    }
    Object.assign(P.kill, { hung: home + 0.003, skinned: home + 0.06, gone: 0 });
  } else
    hunters.forEach((id, j) => {
      const t = T(id),
        l = load?.[j];
      t.go([sin(j + 1) * 13, cos(j + 1) * 13], l ? 1.2 : fours ? 3.4 : WALK, l ? { act: l } : armed);
      const [x, z, a] = seatOf(id);
      t.go([x * 0.8, z * 0.8], WALK, l ? { act: l } : {}).stay(0.006, l ? { ...kneel, yaw: a } : { yaw: a });
      home = max(home, t.t);
    });
  P.home = home;

  // ---- the hide: off, over the beam, on to a frame
  const racks = b.racks ?? [];
  if (got === 'deer' && hunters.length > 1) {
    const [who, help] = [tanner[0] ?? hunters[0], hunters[1]],
      t = T(who);
    if (t.id !== hunters[0]) {
      // until it comes, there are the others to be rubbed soft
      for (let i = 0; i < racks.length && t.t + 0.05 < home; i++) stand(t, by(AT.frames[i], 0.5), 0.022, { act: 'tie', high: 1.15 }); // prettier-ignore
      if (t.t + 0.02 < home) sit(t, home - 0.012);
    }
    stand(t, by(AT.kill, 0.62, 0.35), 0, {}).until(home + 0.06, { act: 'skin' });
    stand(T(help), by(AT.kill, 0.62, -0.5), 0, {}).until(home + 0.058, { act: 'skin' });
    t.go(by(AT.beam, 0.87), LADEN, { act: 'pelt' });
    const t0 = t.t;
    t.stay(0.07, { act: 'scrape', yaw: AT.beam[2] + PI });
    P.beam = [t0, t.t];
    if (racks.length < AT.frames.length) {
      const f = by(AT.frames[racks.length], 0.5);
      t.go(f, LADEN, { act: 'pelt' }).stay(0.014, { act: 'tie', high: 1.4, yaw: f[2] });
      P.framed = t.t - 0.012;
    }
    // and the meat to the fire
    T(help)
      .go([2.1, 2.2], LADEN, { act: 'armful' })
      .stay(0.006, { ...kneel, yaw: look(2.1, 2.2, 0, 0) });
  } else if (tanner.length) {
    const t = T(tanner[0]),
      raw = racks.findIndex(r => day - r.since < 2);
    if (raw >= 0) {
      stand(t, by(AT.frames[raw], 0.5), 0.008, { act: 'tie', high: 1.4 });
      t.go(by(AT.beam, 0.87), LADEN, { act: 'pelt' });
      const t0 = t.t;
      t.stay(0.09, { act: 'scrape', yaw: AT.beam[2] + PI });
      P.beam = [t0, t.t];
      P.off = [t0 - 0.004, t.t + 0.006, raw];
      const f = by(AT.frames[raw], 0.5);
      t.go(f, LADEN, { act: 'pelt' }).stay(0.014, { act: 'tie', high: 1.4, yaw: f[2] });
    }
    racks.forEach((r, i) => i !== raw && t.t < 0.36 && stand(t, by(AT.frames[i], 0.5), 0.022, { act: 'tie', high: 1.15 })); // prettier-ignore
    if (t.t < 0.3) wood.push(t.id);
  }
  const meal = (P.meal = min(0.53, max(0.45, home + 0.055))),
    food = got || (b.food ?? 9) > n;
  if (P.kill) P.kill.gone = meal + 0.02;

  // ---- eyes and ears
  const post = [0, 1, 2, 3, 4, 5, 6, 7]
      .map(i => [sin(i * 0.785 + 0.3) * 27, cos(i * 0.785 + 0.3) * 27])
      .filter(p => dry(...p))
      .sort((p, q) => (land.high?.(...q) ?? 0) - (land.high?.(...p) ?? 0))[0] ?? [19, 19],
    guard = (t, u) => {
      t.go(post, WALK);
      for (let k = 0; t.t < u; k++) {
        const a = atan2(-post[0], -post[1]) + 1.5 * (h(t.id, 100 + k) - 0.5) + (k % 4 === 3 ? PI : 0);
        t.until(min(u, t.t + 0.016), { yaw: a, watch: true, ...(fours ? { fours: true } : { act: 'idle-listening', gear: 1 }) }); // prettier-ignore
      }
      return t;
    };
  P.post = post;
  if (watch.length) {
    const t = T(watch[0]);
    guard(t, 0.32);
    P.relief = 0.32;
  }
  for (const id of scout) {
    const t = T(id),
      r = fours ? 230 : 130,
      a0 = h(id, 8) * 6.28,
      turn = h(id, 9) > 0.5 ? 1 : -1;
    t.until(wake + 0.02, {});
    for (let k = 0; k <= 14; k++) {
      const a = a0 + (turn * k * 2 * PI) / 14;
      let p = [sin(a) * r, cos(a) * r];
      for (let q = 1; q < 6 && !dry(...p); q++)
        p = [sin(a) * r * (1 - 0.12 * q), cos(a) * r * (1 - 0.12 * q)];
      t.go(p, fours ? LOPE : 1.5, armed);
      if (k % 4 === 2)
        t.stay(0.008, { ...armed, act: fours ? undefined : 'idle-listening', yaw: h(id, 20 + k) * 6 });
    }
    // and tells it to somebody
    t.go([1.2, 4.4], WALK).stay(0.014, { act: 'idle-talking', yaw: look(1.2, 4.4, 0, 0) });
  }
  // ---- water and wood
  for (const id of water) {
    const t = T(id),
      l = { act: sign && sign !== 'stag' ? 'waterskins' : 'buckets' },
      p = by(AT.skins, 0.55);
    for (let k = 0; k < 2 && t.t < 0.3; k++) {
      t.go(p).stay(0.003, { act: 'tie', high: 1.2, yaw: p[2] });
      t.go(land.water, WALK, l).stay(0.009, kneel);
      t.go(p, LADEN, l).stay(0.005, { act: 'tie', high: 1.2, yaw: p[2] });
    }
  }
  let need = loads(b);
  const trip = (t, q) => {
      const p = out(200 + q, 40, 0.5);
      t.go(p, WALK).stay(0.007, kneel);
      const a = h(t.id, 210 + q) * 6.28;
      t.go([p[0] + sin(a) * 4, p[1] + cos(a) * 4]).stay(0.006, kneel);
      const s = by(AT.pile, 0.95, h(t.id, 220 + q) - 0.5);
      t.go(s, LADEN, { act: 'faggot' }).stay(0.004, { ...kneel, yaw: s[2] });
      P.logs.push(t.t - 0.003);
      need--;
    },
    block = [AT.pile[0] + 1.9, AT.pile[1] + 0.9],
    split = (t, days) => stand(t, [block[0], block[1] - 0.8, PI], days, { act: 'split' }),
    // an armful from the pile on to the fire
    feed = t => {
      t.go(by(AT.pile, 0.9)).stay(0.003, kneel);
      const a = 0.35 + 0.3 * h(t.id, 230);
      t.go([sin(a) * 2.3, cos(a) * 2.3], LADEN, { act: 'armful' }).stay(0.005, { ...kneel, yaw: a });
      P.fed.push(t.t);
    },
    roof = (t, q) => {
      // a shelter wants new branches
      const l = dens(many, siteOf(b)),
        [x, z, a] = l[floor(h(t.id, q) * l.length)],
        p = [x + sin(a) * 2.4, z + cos(a) * 2.4];
      t.go(out(240 + q, 30, 0.3)).stay(0.006, kneel);
      t.go(p, LADEN, { act: 'armful' }).stay(0.022, { act: 'tie', high: 0.8, yaw: a });
    };
  let splitting = false;
  wood.forEach((id, j) => {
    const t = T(id);
    if (!j) feed(t);
    for (let k = 0; t.t < meal - 0.085 && k < 6; k++) {
      if (watch.length && j === 1 && t.t > 0.24 && !P.second) {
        P.second = id;
        P.job.set(id, 'watch');
        guard(t, 0.55);
        break;
      }
      if (need > 0) trip(t, j * 7 + k);
      else if (!j && k % 2) feed(t);
      else if (!splitting) {
        splitting = true;
        split(t, 0.04);
      } else if (h(id, 10 + k) < 0.5) roof(t, 10 + k);
      else sit(t, t.t + 0.05);
    }
  });
  // ---- needle and awl
  const sewn = (b.hides ?? 0) > 0 || b.men.some(m => m.made === undefined && day - (m.since ?? -99) < 20),
    piece = k =>
      (sewn && skins > 0.2) || !k ? (skins > 0.2 ? 'sew' : 'whittle') : skins > 0.4 ? 'mask' : 'whittle',
    seated = (t, k, u, act) => {
      const p = onTrunk(k, k ? 0.5 : -0.6);
      return t.go(p).until(u, { act, seat: 'trunk', yaw: p[2] });
    };
  for (const id of needle) {
    const t = T(id);
    seated(t, 0, 0.24, piece(0));
    stand(t, by(AT.skins, 0.55), 0.005, { act: 'tie', high: 1.2 });
    seated(t, 0, meal - 0.01, piece(1));
  }
  // ---- the young, and who has them
  const small = kids.map((m, i) => {
    const id = number(m.i),
      [x, z, more] = bed(i + 1),
      t = new Track(id, x + 0.5, z, wake + 0.03 + 0.01 * i, many, siteOf(b), more);
    P.who.set(id, t);
    P.job.set(id, 'child');
    return t;
  });
  if (minder.length) {
    const t = T(minder[0]),
      R = 8.3,
      a0 = 5.4,
      // one behind another round the camp, as the old one goes; later on their own and faster
      file = (w, k, speed, days, more) => {
        const s = (k * 1.5) / R;
        w.go([sin(a0 - s) * R, cos(a0 - s) * R], WALK);
        w.until(max(P.lesson, w.t), { yaw: a0 });
        return w.along(
          days,
          q => [sin(a0 - s + (q * speed) / R) * R, cos(a0 - s + (q * speed) / R) * R],
          more,
        );
      };
    P.lesson = wake + 0.07;
    const crawl = fours ? { fours: true } : {};
    [t, ...small].forEach((w, k) => file(w, k, 1.0, 0.05, crawl));
    // a row of them, with their heads back
    const row = [t, ...small];
    P.lesson = max(...row.map(w => w.t)) + 0.006;
    row.forEach((w, k) => {
      const p = [-4.6 + 1.1 * k, 7.4 - 0.1 * k];
      w.go(p).until(P.lesson, { yaw: 0.2 });
      for (let q = 0; q < 4; q++)
        w.stay(0.003, { yaw: 0.2 + PI }).stay(0.0024, { yaw: 0.2 + PI, call: call > 0.15 && (k ? q % 2 : !(q % 2)) ? 1 : 0, act: call > 0.15 ? undefined : 'clapping' }); // prettier-ignore
    });
    P.howls =
      call > 0.15 ? [0, 1, 2, 3].map(q => ({ u: P.lesson + 0.003 + q * 0.0054, small: q % 2 === 1 })) : [];
    small.forEach((w, k) => {
      const s = (k * 2.2) / R,
        a = atan2(w.x, w.z);
      w.go([sin(a) * R, cos(a) * R], 2);
      w.along(
        0.03,
        q => [sin(a - s + (q * 2.8) / R) * R, cos(a - s + (q * 2.8) / R) * R],
        fours ? { fours: true } : {},
      );
      w.go(out(300 + k, 21, 0)).stay(0.02, kneel);
      w.go(by(AT.pile, 0.9, k * 0.4), 1, { act: 'armful' }).stay(0.004, kneel);
    });
    sit(t, t.t + 0.08);
    if (t.t < 0.36 && need > 0) trip(t, 77);
  }

  // ---- everybody who is there eats at the same time
  const all = [...P.who.values()];
  for (const t of all) {
    if (t.t > meal + 0.02) continue;
    if (small.includes(t)) {
      const k = small.indexOf(t),
        a = 0.55 + k * 0.5;
      t.go([sin(a) * 4.3, cos(a) * 4.3]).until(meal, { act: 'sit-ground-idle', sit: 1, yaw: a });
      t.until(meal + 0.05, { act: food ? 'gnaw' : 'sit-ground-idle', sit: 1, yaw: a });
      continue;
    }
    // some lie down again, if there is time
    if (meal - t.t > 0.1 && h(t.id, 11) < 0.4) {
      const [x, z, more] = bed(max(0, ids.indexOf(t.id)));
      t.go([x, z]).until(meal - 0.015, more);
    }
    sit(t, meal).until(meal + 0.05, { act: food ? 'gnaw' : 'sit-ground-idle', sit: 1, yaw: seatOf(t.id)[2] });
  }
  // ---- those who live by their fists are at it every day, before anything else is done
  if (drills) {
    const l = all.filter(t => !small.includes(t) && t.t < 0.6 && t.id !== P.second),
      [p, q] = l,
      from = max(p?.t ?? 0, q?.t ?? 0) + 0.012;
    P.drill = l.length > 1 ? [from, from + 0.04] : null;
    l.slice(0, l.length > 1 ? 2 : 0).forEach((t, k) => {
      const s = k ? 1 : -1,
        yaw = s * (PI / 2);
      t.go([RING[0] + 0.55 * s, RING[1]]).until(from, { act: 'fighting-idle', yaw });
      for (let u = 0; t.t < from + 0.04 && u < 60; u++) {
        const mine = h(u, 141) < 0.5 === !!k;
        t.stay(0.00046, { act: mine ? ['punch-jab', 'punch-cross', 'melee-hook'][floor(3 * h(u, 142))] : h(u, 143) < 0.5 ? 'hit-head' : 'fighting-idle', yaw }); // prettier-ignore
        if (u % 5 === 4) t.stay(0.0012, { act: 'fighting-idle', yaw });
      }
    });
    l.slice(2, 2 + POSTS.length).forEach((t, k) => {
      const [x, z] = POSTS[k];
      t.go([x, z + 0.95]).stay(0.036, { act: k % 2 ? 'one-hand-slash-combo' : 'sword-attack', gear: 4, yaw: 0 }); // prettier-ignore
    });
  }
  // ---- what one of them began to do, alone, and cannot leave be; the others have learned it from them
  if (habit) {
    const l = all.filter(t => !small.includes(t) && t.t < 0.6 && t.id !== P.second).slice(0, 5),
      last = 0.045;
    P.habit = l.length ? [min(...l.map(t => t.t)), max(...l.map(t => t.t)) + last + 0.01, habit] : null;
    l.forEach((t, k) => {
      const [x, z] = [HABIT[0] - 0.8 * (k ? 1 : 0) + 0.8 * k, HABIT[1]],
        to = t.t + last,
        face = PI * 0, // they look at it, away from the fire
        in_ = (d, more) => t.go([x, z + d]).until(to, { yaw: face, ...more });
      if (habit === 'walks') {
        const a = atan2(HABIT[0], HABIT[1]) - 0.16 * k;
        t.go([sin(a) * 9.6, cos(a) * 9.6]).along(last, q => [sin(a + (q * WALK) / 9.6) * 9.6, cos(a + (q * WALK) / 9.6) * 9.6]); // prettier-ignore
      } else if (habit === 'piles')
        for (let q = 0; q < 2 && t.t < to; q++) t.go(out(500 + 7 * k + q, 26, 0.3)).stay(0.004, kneel).go([x + 2.4, z + 1.1], LADEN, { act: 'armful' }).stay(0.006, { ...kneel, yaw: face }); // prettier-ignore
      else if (habit === 'digs') in_(1.6, k ? kneel : { act: 'one-hand-dig' });
      else if (habit === 'counts') in_(0.95, { act: 'tie', high: 1.45 });
      else if (habit === 'sweeps') in_(0.4 + 0.5 * k, { act: k ? 'fixing-kneeling' : 'sweep' });
      else if (habit === 'talks')
        in_(1.5 + 0.7 * k, { act: k ? 'sit-ground-idle' : 'idle-talking', ...(k && { sit: 1 }) }); // prettier-ignore
      else if (habit === 'sings') in_(0.5 * k, { act: 'singing', yaw: atan2(-HABIT[0], -HABIT[1]) + PI });
      else if (habit === 'waits') in_(2.6, { act: 'idle-listening', yaw: PI });
      else if (habit === 'silent') in_(0.7 * k, { act: 'sit-ground-idle', sit: 1, yaw: face });
      else {
        const [x, z, more] = bed(max(0, ids.indexOf(t.id))); // sits: they were up all night
        t.go([x, z]).until(to, more);
      }
    });
  }
  // ---- and then either it is a night for it, or there is more to do
  const free2 = all.filter(t => !small.includes(t) && t.t < 0.575 && t.id !== P.second);
  if (gathers) {
    const drummers = ways.drums > 0.3 && many > 4 ? (many > 8 ? 2 : 1) : 0,
      pull = f => {
        const i = free2.findIndex(f ?? (() => true));
        return i < 0 ? null : free2.splice(i, 1)[0];
      };
    for (let i = 0; i < drummers; i++) {
      const t = pull(t => t.id === ids[i]);
      if (t) t.go(DRUMS[i]).until(DONE + 0.03, { act: 'drumming', yaw: 0, gear: 2, soft: true });
    }
    if (ink && free2.length > 3)
      for (const k of [0, 1]) {
        const a = pull(),
          c = pull();
        if (!a || !c) break;
        const [x, z, y] = onTrunk(k, k ? 0.5 : -0.6);
        a.go(onTrunk(k, k ? -0.4 : 0.35)).until(max(a.t, 0.525), { act: 'pigment', seat: 'trunk', yaw: y });
        c.go([x, z]).until(DONE + 0.006, { act: 'sitting-idle', seat: 'trunk', yaw: y });
        a.go([x - sin(y) * 0.72, z - cos(y) * 0.72]).until(DONE + 0.006, { act: 'paint', yaw: y + PI });
      }
    if (skins > 0.4 && free2.length > 3) seated(pull(), 1, DONE, 'mask');
    free2.slice(0, 4).forEach(t => {
      for (let k = 0; k < 3 && t.t < DONE - 0.03; k++) feed(t);
    });
  } else {
    free2.forEach((t, j) => {
      const q = h(t.id, 12);
      if (P.job.get(t.id) === 'needle') seated(t, 0, DONE, piece(1));
      else if (j < 2 && need > 0) trip(t, 400 + j);
      else if (j === 2) split(t, 0.035);
      else if (j === 3) feed(t);
      else if (q < 0.3) roof(t, 30);
      else if (q < 0.45) seated(t, 1, DONE, piece(1));
    });
    small.forEach((w, k) => {
      const a = atan2(w.x, w.z),
        R = 7.9;
      w.go([sin(a) * R, cos(a) * R], 2).along(0.03, q => [sin(a + 0.9 * sin(q * 0.35 + k)) * R, cos(a + 0.9 * sin(q * 0.35 + k)) * R], {}); // prettier-ignore
    });
  }
  for (const t of all) {
    if (small.includes(t)) {
      const a = 0.55 + small.indexOf(t) * 0.5;
      t.go([sin(a) * 4.3, cos(a) * 4.3]).until(END, { act: 'sit-ground-idle', sit: 1, yaw: a });
    } else sit(t, END);
  }
  return P;
}
export function at(P, id, u) {
  const t = P.who.get(id);
  if (!t) return null;
  const { legs } = t;
  let i = t.i ?? 0;
  if (i >= legs.length || legs[i].t0 > u) i = 0;
  while (i < legs.length - 1 && legs[i].t1 <= u) i++;
  t.i = i;
  const l = legs[i];
  if (l.f) {
    const q = max(0, min(l.t1, u) - l.t0) * SECS,
      [x, z] = l.f(q),
      [X, Z] = l.f(q + 0.1);
    return { ...l.more, x, z, yaw: look(x, z, X, Z) };
  }
  const k = max(0, min(1, (u - l.t0) / (l.t1 - l.t0)));
  return { ...l.more, x: l.x0 + (l.x1 - l.x0) * k, z: l.z0 + (l.z1 - l.z0) * k };
}
export function yardAt(P, b, u) {
  const { kill: K } = P,
    racks = (b.racks ?? []).map(r => min(1, (P.day + u - r.since) / 5));
  if (P.off && u > P.off[0] && u < P.off[1]) racks[P.off[2]] = undefined;
  if (P.framed && u > P.framed) racks.push(0.02);
  const n = (b.wood ?? 4) + P.logs.filter(t => t < u).length - 0.5 * P.fed.filter(t => t < u).length;
  return {
    kill: K?.hung && u > K.hung && u < K.gone ? (u < K.skinned ? 'whole' : 'skinned') : null,
    beam: !!P.beam && u > P.beam[0] && u < P.beam[1],
    racks,
    wood: max(0, min(4, round(n / 2.6))),
    skins: living(b.ways) === 'hunt' || racks.length > 0,
  };
}
