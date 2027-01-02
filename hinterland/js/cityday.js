// What some of a city's thousand do at an hour of their own: they carry water, sweep before a shop, cry the news, play. city.js moves everybody else from one
// stretch of the day to the next; whoever has something on here goes by the second from stop to stop, by the streets, and comes from their door and
// goes back to it, so that the one hands over to the other while nobody sees them. Nothing is kept: who does what follows from who they are and the date.
//   a sort of work (bearers.js, urchins.js):
//     has(m, D)       [{ from, till, next, says }] what somebody has on that day: parts of the day (from may be a little below 0: before it is light), or null
//                     door: where they are before and afterwards, if that is not behind their own: a stop, out in the street
//     next(n, o)      the nth stop, or null when they go home. o: { t: seconds since they set out, at: the part of the day, left: seconds until `till`, was: the stop before }
//     a stop: { x, z, h, via: as every spot in city.js has them, stay: seconds, or until: a part of the day; act, yaw or look: [x, z]; carry: what is in their
//               hands on the way there, pace: metres a second, in: indoors, live(day): where they are by the hour while they stay (base/games.js);
//               round: a movement that is over in a moment begins again after so many seconds; seat: what they sit on (seat.js) }
import { GEAR } from 'base/crowd.js';
import { smooth } from 'base/random.js';

const { hypot, floor, ceil, atan2, max, min, round, PI } = Math,
  EARLY = 0.1, // a day's work may begin so long before it is light
  ROUND = 1.3, // how much longer the streets are than the crow flies
  HOME = 1.35, // metres a second, when they are done
  WAYS = 4; // ways looked for in one picture, for all of them together: some are long
const far = (a, b) => hypot(a.x - b.x, a.z - b.z);

export class CityDay {
  // slot: how long one of city.js's stretches is, and off(m) how much earlier than the others somebody begins theirs
  constructor(city, { slot, off, sorts }) {
    Object.assign(this, { city, slot, off, sorts, left: 0 });
    this.of = new Map();
  }
  // A new picture is made.
  begin() {
    this.left = WAYS;
  }
  // What somebody has on that day, with the stretches it takes the place of: from k0 up to k1.
  windows(m, D) {
    let e = this.of.get(m.i);
    if (e?.D === D && e.home === m.home) return e.l;
    const { slot } = this,
      off = this.off(m),
      l = [];
    for (const s of this.sorts)
      for (const w of s.has(m, D) ?? []) {
        const k0 = ceil((D + w.from + off) / slot),
          k1 = k0 + max(1, round((w.till - w.from) / slot));
        if (k1 > k0 && l.every(o => k1 < o.k0 || k0 > o.k1)) l.push({ ...w, k0, k1, sort: s, D });
      }
    this.of.set(m.i, (e = { D, home: m.home, l }));
    return l;
  }
  #on(m, k) {
    const day = k * this.slot - this.off(m),
      D = floor(day + EARLY + 1e-6);
    // the stretch before they set out may still belong to the night
    return this.windows(m, D).find(w => k >= w.k0 - 1 && k < w.k1);
  }
  // Where they are in the kth stretch of the day, for city.js: at home behind the door, from just before they set out until they are back.
  spot(m, k) {
    const { home } = m,
      w = this.#on(m, k);
    if (w?.door) return { gear: GEAR.none, ...w.door };
    return w ? { x: home.x, z: home.z, h: home.h, via: home.via, home, act: 'in', in: true, gear: GEAR.none, yaw: undefined } : null; // prettier-ignore
  }
  now(m, day) {
    const k = floor((day + this.off(m)) / this.slot),
      w = this.#on(m, k);
    return w && k >= w.k0 ? w : null;
  }
  // Puts them where they are now into o, as City.where does. False if they have nothing on.
  at(m, day, o) {
    const w = this.now(m, day);
    if (!w) {
      m.does = null;
      return false;
    }
    const { city } = this,
      { secs } = city,
      start = w.k0 * this.slot - this.off(m),
      long = (w.k1 - w.k0) * this.slot * secs,
      t = (day - start) * secs,
      { home } = m,
      door = w.door ?? { x: home.x, z: home.z, h: home.h, via: home.via, home, in: true, act: 'in' };
    let r = m.does;
    if (!r || r.w !== w || t < r.t0) r = m.does = { w, n: 0, t0: 0, was: door, to: null, way: null };
    for (let guard = 0; guard < 400; guard++) {
      if (!r.to) {
        const left = long - r.t0,
          s = r.done ? null : w.next(r.n, { t: r.t0, at: start + r.t0 / secs - w.D, left, was: r.was, m }),
          v = s?.pace ?? 1.25;
        // whoever would not be home in time does not begin it; towards the end they reckon it out, street by street
        if (s && !r.done) {
          const stay = s.until === undefined ? (s.stay ?? 0) : max(0, (w.D + s.until - start) * secs - r.t0),
            need = stay + (far(r.was, s) * ROUND) / v + (far(s, door) * ROUND) / HOME + 4;
          r.done =
            need > left ||
            ((!r.n || need * 4 > left) &&
              stay + this.#long(m, r.was, s) / v + this.#long(m, s, door) / HOME + 3 > left);
        }
        r.done ||= !s;
        r.to = r.done ? { ...door, pace: HOME, carry: s?.back ?? r.was.back, until: 9 } : s;
        r.n++;
        r.way = null;
      }
      const s = r.to,
        v = s.pace ?? 1.25,
        stays = from =>
          s.until === undefined ? from + (s.stay ?? 0) : max(from, (w.D + s.until - start) * secs),
        guess = r.t0 + (far(r.was, s) * ROUND) / v;
      if (!r.way && t > stays(guess) + 0.5 * (guess - r.t0) + 1) {
        // nobody was looking: it does not matter by which streets
        r.t0 = stays(guess);
        r.was = this.#left(r, s, start + r.t0 / secs);
        r.to = null;
        continue;
      }
      if (!r.way) {
        if (this.left <= 0) {
          // their way is looked for in the next picture; until then they are where they were
          if (r.was.in) return this.#put(o, r.was, { hid: true });
          return this.#put(o, r.was, { act: r.was.act ?? 'idle-subtle' });
        }
        this.left--;
        r.way = city.path(r.was, s, (m.q(20) - 0.5) * 1.7);
        r.v = max(v, r.done ? r.way.long / max(1, long - r.t0 - 0.5) : 0);
        r.leg = 0;
      }
      const { L, long: all } = r.way,
        d = (t - r.t0) * r.v,
        since = r.t0 + all / r.v;
      if (d < all) {
        let i = L[r.leg]?.[4] <= d ? r.leg : 0;
        while (i < L.length - 1 && d > L[i + 1][4]) i++;
        r.leg = i;
        const [x0, z0, x1, z1, a, e, h0 = 0, h1 = 0] = L[i],
          u = min(1, (d - a) / e),
          n = L[i + 1],
          near = a + e - d;
        let yaw = atan2(x0 - x1, z0 - z1);
        if (n && near < 0.7) {
          const c = atan2(n[0] - n[2], n[1] - n[3]) - yaw;
          yaw += 0.5 * (1 - near / 0.7) * (c - 2 * PI * round(c / (2 * PI)));
        }
        return this.#put(o, { x: x0 + (x1 - x0) * u, z: z0 + (z1 - z0) * u, h: h0 + (h1 - h0) * u, yaw }, { go: r.v, act: s.carry }); // prettier-ignore
      }
      // whoever plays runs about, and may be further from home by now than when they came
      const end = s.live ? min(stays(since), max(since, long - (far(s.live(day), door) * ROUND * 1.2) / HOME - 6)) : stays(since); // prettier-ignore
      if (t >= end && !r.done) {
        r.t0 = end;
        r.was = this.#left(r, s, start + end / secs, smooth(0, 11, end - since));
        r.to = null;
        continue;
      }
      if (s.in) return this.#put(o, s, { hid: true });
      if (s.live) {
        const q = s.live(day),
          f = smooth(0, 11, t - since);
        if (f < 1) return this.#put(o, { x: s.x + (q.x - s.x) * f, z: s.z + (q.z - s.z) * f, yaw: q.yaw }, { go: q.going || far(q, s) > 0.7 ? 1.2 : 0, act: q.act }); // prettier-ignore
        return this.#put(o, q, { go: q.going ? (q.pace ?? 2.2) : 0, act: q.act });
      }
      this.#put(o, s, { act: s.act });
      o.seat = s.seat;
      if (s.round) o.time = (t - since) % s.round; // over in a moment, and done again after a while
      return true;
    }
    return this.#put(o, door, { hid: true });
  }
  // How many metres it is by the streets, for one who lives at m.home and goes the same ways every day.
  #long(m, a, b) {
    if (m.ways?.home !== m.home || m.ways.l.size > 60) m.ways = { home: m.home, l: new Map() };
    const k = [a.x, a.z, b.x, b.z].map(v => round(v)).join(),
      had = m.ways.l.get(k);
    if (had) return had;
    this.left--;
    const { long } = this.city.path(a, b, (m.q(20) - 0.5) * 1.7);
    m.ways.l.set(k, long);
    return long;
  }
  // Where a stop is left from.
  // f: how far they have joined in with those who play, if not altogether.
  #left(r, s, day, f = 1) {
    if (!s.live) return s;
    const q = s.live(day);
    return { x: s.x + (q.x - s.x) * f, z: s.z + (q.z - s.z) * f, act: q.act, back: s.back };
  }
  #put(o, p, { go = 0, act = null, hid = false }) {
    const { city } = this;
    o.plays = o.cloth = o.torch = o.unarmed = o.ranks = o.seat = o.high = o.time = undefined;
    o.x = city.at.x + p.x;
    o.z = city.at.z + p.z;
    o.y = city.up(o.x, o.z) + (p.h ?? 0);
    o.yaw = p.look ? atan2(p.x - p.look[0], p.z - p.look[1]) : (p.yaw ?? 0);
    o.go = go;
    o.act = act ?? (go ? null : 'idle-subtle');
    o.gear = GEAR.none;
    o.hid = hid;
    return true;
  }
  says(m, n) {
    const w = this.now(m, this.city.now);
    return w ? (w.sort.says?.(m, n, w) ?? null) : null;
  }
  hands(st, l) {
    for (const s of this.sorts) s.hands?.(st, l);
  }
}
